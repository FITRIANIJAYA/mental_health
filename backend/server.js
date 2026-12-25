/**
 * ============================================================================
 * FILE: backend/server.js
 * FUNGSI: Titik masuk utama (entry point) server backend Express.js.
 *
 * File ini siap dijalankan baik secara lokal (`npm run dev`) maupun sebagai
 * Vercel Serverless Function (`backend/api/index.js`).
 *
 * Pengamanan yang diterapkan:
 * - HTTP Security Headers via `helmet` + menonaktifkan `X-Powered-By`.
 * - CORS ketat (hanya domain yang terdaftar di `CORS_ORIGIN` & domain proyek
 *   Vercel sendiri, bukan wildcard `*.vercel.app`).
 * - Rate limiting global API + rate limiting ketat pada rute autentikasi.
 * - Validasi konfigurasi `JWT_SECRET` dan sinkronisasi kolom keamanan tabel `users`.
 * - Penyembunyian detail error internal di mode produksi.
 * ============================================================================
 */

const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { DataTypes } = require("sequelize");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

// Import koneksi database MySQL, helper auth, dan seluruh model Sequelize (sesuai urutan relasi FK)
const { sequelize, ensureDatabaseExists } = require("./config/db");
const { getJwtSecret } = require("./config/auth");
require("./models/Faculty");
require("./models/User");
require("./models/Question");
require("./models/ScreeningOption");
require("./models/DassCutoff");
require("./models/Recommendation");
require("./models/ScreeningResult");
require("./models/ScreeningAnswer");
require("./models/AuditLog");

// Import rute API dan fungsi pengisi data awal (seeder)
const publicRoutes = require("./routes/publicRoutes");
const authRoutes = require("./routes/authRoutes");
const screeningRoutes = require("./routes/screeningRoutes");
const kemahasiswaanRoutes = require("./routes/kemahasiswaanRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { seedInitialData } = require("./seed");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const isProduction =
  process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

// Diperlukan agar Express & rate-limiter membaca IP klien asli di balik reverse proxy (Vercel)
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Pasang HTTP security headers (anti-clickjacking, XSS protection, nosniff, HSTS, dll.)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Konfigurasi CORS ketat:
// Hanya izinkan origin dari CORS_ORIGIN dan domain milik deployment Vercel proyek ini sendiri
const rawCors = process.env.CORS_ORIGIN || "http://localhost:5173";
const allowAllOrigins = !isProduction && rawCors.trim() === "*";
const allowedOrigins = new Set(
  rawCors
    .split(",")
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter((item) => item && item !== "*")
);

// Tambahkan otomatis domain Vercel milik proyek ini sendiri (bukan semua *.vercel.app)
[
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter(Boolean)
  .forEach((host) => {
    const cleanHost = String(host)
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, "");
    if (cleanHost) {
      allowedOrigins.add(`https://${cleanHost}`);
    }
  });

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowAllOrigins) {
        return callback(null, true);
      }
      const cleanOrigin = origin.replace(/\/$/, "");
      if (allowedOrigins.has(cleanOrigin)) {
        return callback(null, true);
      }
      const corsError = new Error("Origin tidak diizinkan oleh kebijakan CORS.");
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Pembatas request umum untuk seluruh endpoint API (mencegah penyalahgunaan / DoS ringan)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 250,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Terlalu banyak permintaan dalam waktu singkat. Silakan coba lagi beberapa saat.",
  },
});
app.use("/api", apiLimiter);

// Middleware parser JSON & URL-encoded dengan batas payload aman
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: true, limit: "256kb" }));

// Cache Promise inisialisasi database agar proses koneksi + sinkronisasi + seeder
// hanya dijalankan sekali per instance server (pola singleton untuk serverless)
let dbInitPromise = null;

/**
 * Memeriksa apakah index tertentu sudah ada pada tabel MySQL; jika belum ada,
 * index akan dibuat secara idempoten tanpa menimbulkan error duplikasi.
 *
 * @param {string} tableName - Nama tabel MySQL
 * @param {string} indexName - Nama index yang akan dicek/dibuat
 * @param {string[]} columns - Daftar nama kolom pembentuk index
 */
async function ensureIndexIfMissing(tableName, indexName, columns) {
  const [rows] = await sequelize.query(
    `SHOW INDEX FROM \`${tableName}\` WHERE Key_name = ?;`,
    { replacements: [indexName] }
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    const colSql = columns.map((c) => `\`${c}\``).join(", ");
    await sequelize.query(
      `CREATE INDEX \`${indexName}\` ON \`${tableName}\` (${colSql});`
    );
  }
}

/**
 * Mengambil himpunan (Set) seluruh nama tabel yang sudah ada di database saat ini
 * dalam huruf kecil untuk memudahkan pengecekan keberadaan tabel secara konsisten.
 *
 * @param {import("sequelize").QueryInterface} queryInterface
 * @returns {Promise<Set<string>>}
 */
async function getExistingTableNames(queryInterface) {
  const tables = await queryInterface.showAllTables();
  return new Set(
    (tables || []).map((entry) => {
      if (typeof entry === "string") return entry.toLowerCase();
      if (entry && typeof entry === "object") {
        const name = entry.tableName || Object.values(entry)[0] || "";
        return String(name).toLowerCase();
      }
      return "";
    })
  );
}

/**
 * Menambahkan kolom-kolom baru ke tabel eksisting SEBELUM `sequelize.sync()`
 * agar pembuatan index pada kolom baru (seperti `users.facultyId` dan
 * `screening_results.followUpStatus`) tidak gagal pada database lama.
 */
async function ensureExistingTableColumns() {
  const queryInterface = sequelize.getQueryInterface();
  const existingTables = await getExistingTableNames(queryInterface);

  if (existingTables.has("users")) {
    const tableDesc = await queryInterface.describeTable("users");

    if (!tableDesc.facultyId) {
      await queryInterface.addColumn("users", "facultyId", {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      });
    }

    if (!tableDesc.whatsapp) {
      await queryInterface.addColumn("users", "whatsapp", {
        type: DataTypes.STRING(25),
        allowNull: true,
      });
    }

    if (!tableDesc.tokenVersion) {
      await queryInterface.addColumn("users", "tokenVersion", {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      });
    }

    if (!tableDesc.consentAcceptedAt) {
      await queryInterface.addColumn("users", "consentAcceptedAt", {
        type: DataTypes.DATE,
        allowNull: true,
      });
    }

    // Pastikan ENUM `users.role` mencakup peran `unit_kemahasiswaan`
    const roleType = String(tableDesc.role?.type || "").toLowerCase();
    if (!roleType.includes("unit_kemahasiswaan")) {
      await sequelize.query(
        "ALTER TABLE `users` MODIFY COLUMN `role` ENUM('mahasiswa','unit_kemahasiswaan','admin') NOT NULL DEFAULT 'mahasiswa';"
      );
    }
  }

  if (existingTables.has("screening_results")) {
    const srDesc = await queryInterface.describeTable("screening_results");
    if (!srDesc.followUpStatus) {
      await queryInterface.addColumn("screening_results", "followUpStatus", {
        type: DataTypes.ENUM(
          "belum_dihubungi",
          "sudah_dihubungi",
          "dalam_pendampingan",
          "selesai"
        ),
        allowNull: false,
        defaultValue: "belum_dihubungi",
      });
    }
    if (!srDesc.followUpNote) {
      await queryInterface.addColumn("screening_results", "followUpNote", {
        type: DataTypes.TEXT,
        allowNull: true,
      });
    }
    if (!srDesc.followedUpAt) {
      await queryInterface.addColumn("screening_results", "followedUpAt", {
        type: DataTypes.DATE,
        allowNull: true,
      });
    }
    if (!srDesc.followedUpBy) {
      await queryInterface.addColumn("screening_results", "followedUpBy", {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      });
    }
  }
}

/**
 * Memastikan seluruh index performa tersedia secara idempoten pada database eksisting.
 */
async function ensureSchemaUpgrades() {
  // Pasang seluruh index performa query secara idempoten
  await ensureIndexIfMissing("users", "idx_users_role", ["role"]);
  await ensureIndexIfMissing("users", "idx_users_faculty_id", ["facultyId"]);
  await ensureIndexIfMissing("screening_results", "idx_sr_created_at", ["createdAt"]);
  await ensureIndexIfMissing("screening_results", "idx_sr_faculty", ["faculty"]);
  await ensureIndexIfMissing("screening_results", "idx_sr_level", ["level"]);
  await ensureIndexIfMissing("screening_results", "idx_sr_followup_status", ["followUpStatus"]);
  await ensureIndexIfMissing("audit_logs", "idx_audit_action", ["action"]);
  await ensureIndexIfMissing("audit_logs", "idx_audit_created_at", ["createdAt"]);
  await ensureIndexIfMissing("questions", "idx_questions_active_order", ["isActive", "order"]);
  await ensureIndexIfMissing("dass_cutoffs", "idx_cutoffs_aspect", ["aspect"]);
}

/**
 * Menginisialisasi koneksi database, menyinkronkan tabel, dan menjalankan seeder
 * tepat satu kali per instance server (aman untuk lokal maupun Vercel Serverless).
 */
async function initDatabase() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      // Validasi JWT_SECRET sejak awal agar server tidak berjalan dengan konfigurasi tidak aman
      getJwtSecret();
      await ensureDatabaseExists();
      await sequelize.authenticate();
      await ensureExistingTableColumns();
      await sequelize.sync();
      await ensureSchemaUpgrades();
      await seedInitialData();
    })().catch((err) => {
      // Reset cache bila gagal agar request berikutnya dapat mencoba menghubungkan ulang
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

// Middleware untuk memastikan database sudah siap sebelum memproses rute API apa pun
async function ensureDatabaseReady(req, res, next) {
  try {
    await initDatabase();
    return next();
  } catch (error) {
    console.error("Database initialization error:", error.message);
    return res.status(503).json({
      success: false,
      message:
        "Layanan database belum siap. Silakan coba kembali beberapa saat lagi.",
    });
  }
}

// Endpoint health check (tanpa membocorkan detail error internal di mode produksi)
app.get("/api/health", async (req, res) => {
  try {
    await initDatabase();
    return res.status(200).json({
      success: true,
      message:
        "API Screening Kesehatan Mental Mahasiswa aktif & database MySQL terhubung.",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check error:", error.message);
    const safeCode =
      error.original?.code ||
      error.parent?.code ||
      error.code ||
      error.name ||
      "DB_INIT_ERROR";
    return res.status(503).json({
      success: false,
      message: isProduction
        ? "API aktif, namun koneksi database sedang mengalami gangguan."
        : `API aktif, namun database MySQL gagal terhubung: ${error.message}`,
      code: safeCode,
      timestamp: new Date().toISOString(),
    });
  }
});

// Registrasi seluruh rute API utama (didahului pengecekan kesiapan database)
app.use("/api/public", ensureDatabaseReady, publicRoutes);
app.use("/api/auth", ensureDatabaseReady, authRoutes);
app.use("/api/screening", ensureDatabaseReady, screeningRoutes);
app.use("/api/kemahasiswaan", ensureDatabaseReady, kemahasiswaanRoutes);
app.use("/api/admin", ensureDatabaseReady, adminRoutes);

// Handler 404 untuk endpoint yang tidak dikenal
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// Global Error Handler (sembunyikan detail internal error 500 pada mode produksi)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  const statusCode = err.statusCode || 500;
  const safeMessage =
    isProduction && statusCode >= 500
      ? "Terjadi kesalahan internal pada server."
      : err.message || "Terjadi kesalahan internal pada server.";

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
});

/**
 * Menjalankan server Express secara lokal pada `PORT` yang dikonfigurasi
 * (tidak dipanggil saat file ini di-import sebagai handler oleh Vercel Serverless).
 */
async function startServer() {
  try {
    await initDatabase();

    app.listen(PORT, () => {
      console.log(`Server backend berjalan di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Gagal menjalankan server backend:", error.message || error);
    console.error(
      "Pastikan layanan MySQL aktif dan kredensial/JWT_SECRET di backend/.env sudah sesuai."
    );
    process.exit(1);
  }
}

// Jalankan `startServer()` hanya ketika dijalankan langsung (`node server.js`),
// bukan saat di-import oleh `backend/api/index.js` (Vercel) atau skrip test.
if (require.main === module) {
  startServer();
}

// Ekspor objek Express `app` agar dapat dibungkus sebagai Vercel Serverless Function
module.exports = app;
