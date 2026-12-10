/**
 * ============================================================================
 * FILE: backend/server.js
 * FUNGSI: Titik masuk utama (entry point) server backend Express.js.
 *
 * File ini siap dijalankan baik secara lokal (`npm run dev`) maupun sebagai
 * Vercel Serverless Function (`backend/api/index.js`).
 *
 * Cara kerja inisialisasi database:
 * - Secara lokal: `startServer()` menjalankan koneksi, sync, seed, dan listen.
 * - Di Vercel (serverless): middleware `ensureDatabaseReady()` memastikan
 *   koneksi MySQL, sync tabel, dan seed data awal otomatis dijalankan pada
 *   request pertama (cold start) lalu di-cache untuk request berikutnya.
 * ============================================================================
 */

const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

// Import koneksi database MySQL dan seluruh model agar terdaftar di Sequelize
const { sequelize, ensureDatabaseExists } = require("./config/db");
require("./models/User");
require("./models/Question");
require("./models/ScreeningResult");

// Import rute API dan fungsi pengisi data awal (seeder)
const authRoutes = require("./routes/authRoutes");
const screeningRoutes = require("./routes/screeningRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { seedInitialData } = require("./seed");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Konfigurasi CORS agar frontend lokal maupun domain Vercel dapat mengakses API
// Isi CORS_ORIGIN di Vercel dengan URL frontend Anda (pisahkan koma jika lebih dari satu)
const rawCors = process.env.CORS_ORIGIN || "http://localhost:5173";
const allowAllOrigins = rawCors.trim() === "*";
const allowedOrigins = rawCors
  .split(",")
  .map((item) => item.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowAllOrigins) {
        return callback(null, true);
      }
      const cleanOrigin = origin.replace(/\/$/, "");
      // Izinkan origin yang terdaftar di CORS_ORIGIN atau domain preview *.vercel.app
      if (
        allowedOrigins.includes(cleanOrigin) ||
        cleanOrigin.endsWith(".vercel.app")
      ) {
        return callback(null, true);
      }
      return callback(new Error("Origin tidak diizinkan oleh CORS."));
    },
    credentials: true,
  })
);

// Middleware parser JSON & URL-encoded
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Cache Promise inisialisasi database agar tidak dijalankan berulang-ulang di setiap request
let dbInitPromise = null;

/**
 * Menginisialisasi koneksi database, menyinkronkan tabel, dan menjalankan seeder
 * tepat satu kali per instance server (aman untuk lokal maupun Vercel Serverless).
 */
async function initDatabase() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      await ensureDatabaseExists();
      await sequelize.authenticate();
      await sequelize.sync();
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
        "Database MySQL belum terhubung. Periksa pengaturan DATABASE_URL atau DB_HOST/DB_USER/DB_PASSWORD pada Environment Variables.",
    });
  }
}

// Endpoint health check (sekaligus mengecek status koneksi database)
app.get("/api/health", async (req, res) => {
  try {
    await initDatabase();
    return res.status(200).json({
      success: true,
      message: "API Screening Kesehatan Mental Mahasiswa aktif & database MySQL terhubung.",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: `API aktif, namun database MySQL gagal terhubung: ${error.message}`,
      timestamp: new Date().toISOString(),
    });
  }
});

// Registrasi seluruh rute API utama (didahului pengecekan kesiapan database)
app.use("/api/auth", ensureDatabaseReady, authRoutes);
app.use("/api/screening", ensureDatabaseReady, screeningRoutes);
app.use("/api/admin", ensureDatabaseReady, adminRoutes);

// Handler 404 untuk endpoint yang tidak dikenal
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// Global Error Handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || "Terjadi kesalahan internal pada server.",
  });
});

/**
 * Menjalankan server secara lokal (tidak dipanggil saat di-import oleh Vercel Serverless).
 */
async function startServer() {
  try {
    await initDatabase();

    app.listen(PORT, () => {
      console.log(`Server backend berjalan di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Gagal menjalankan server backend:", error.message);
    console.error(
      "Pastikan layanan MySQL aktif dan kredensial di backend/.env sudah sesuai."
    );
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
