/**
 * ============================================================================
 * FILE: backend/config/db.js
 * FUNGSI: Konfigurasi koneksi database MySQL menggunakan Sequelize ORM
 *         yang siap dijalankan baik di komputer lokal (XAMPP/Laragon)
 *         maupun saat di-deploy ke Vercel Serverless (Cloud MySQL).
 *
 * Fitur penting untuk Vercel & MySQL Cloud:
 * 1. Mendukung connection string tunggal (`DATABASE_URL`, `MYSQL_URL`,
 *    `MYSQL_PUBLIC_URL`) maupun variabel terpisah (`DB_HOST`/`MYSQLHOST`,
 *    `DB_PORT`/`MYSQLPORT`, `DB_NAME`/`MYSQLDATABASE`, `DB_USER`/`MYSQLUSER`,
 *    `DB_PASSWORD`/`MYSQLPASSWORD`).
 * 2. Menyertakan `dialectModule: mysql2` secara eksplisit agar bundler Vercel
 *    tidak menghapus driver `mysql2` saat build serverless.
 * 3. Mengaktifkan SSL otomatis untuk host MySQL Cloud (TiDB Cloud, Aiven,
 *    Railway, PlanetScale, Clever Cloud) serta mendukung sertifikat `DB_SSL_CA`
 *    dan penanganan otomatis `ssl-mode=REQUIRED` (Aiven).
 * 4. Melewati perintah `CREATE DATABASE` secara aman pada MySQL Cloud yang
 *    tidak mengizinkan pembuatan database via query.
 * ============================================================================
 */

const path = require("path");
const { Sequelize } = require("sequelize");
const mysql2 = require("mysql2"); // Wajib di-import langsung agar ikut ter-bundle di Vercel
const mysqlPromise = require("mysql2/promise");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

// Deteksi apakah aplikasi berjalan di environment serverless Vercel
const isVercel = Boolean(process.env.VERCEL);

/**
 * Mem-parse konfigurasi koneksi dari connection string (`DATABASE_URL`,
 * `MYSQL_URL`, `MYSQL_PUBLIC_URL`) atau variabel lingkungan terpisah
 * (`DB_*` / `MYSQL*`).
 *
 * @param {NodeJS.ProcessEnv} [env=process.env] - Sumber variabel lingkungan
 * @returns {{ host: string, port: number, database: string, username: string, password: string, sslMode: string, fromUrl: boolean }}
 */
function resolveDbConfig(env = process.env) {
  const rawUrl = String(
    env.DATABASE_URL || env.MYSQL_URL || env.MYSQL_PUBLIC_URL || ""
  ).trim();

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    const dbFromPath = parsed.pathname.replace(/^\//, "");
    const sslMode = String(
      parsed.searchParams.get("ssl-mode") ||
        parsed.searchParams.get("sslmode") ||
        ""
    )
      .trim()
      .toUpperCase();

    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 3306,
      database:
        dbFromPath ||
        String(env.DB_NAME || env.MYSQLDATABASE || "mental_health_unhas").trim(),
      username: decodeURIComponent(parsed.username || ""),
      password: decodeURIComponent(parsed.password || ""),
      sslMode,
      fromUrl: true,
    };
  }

  // Fallback ke variabel terpisah (kompatibel lokal XAMPP/Laragon & Railway/Cloud)
  return {
    host: String(env.DB_HOST || env.MYSQLHOST || "localhost").trim(),
    port: Number(env.DB_PORT || env.MYSQLPORT) || 3306,
    database: String(
      env.DB_NAME || env.MYSQLDATABASE || "mental_health_unhas"
    ).trim(),
    username: String(env.DB_USER || env.MYSQLUSER || "root").trim(),
    password: String(env.DB_PASSWORD ?? env.MYSQLPASSWORD ?? ""),
    sslMode: "",
    fromUrl: false,
  };
}

/**
 * Menentukan apakah host mengarah ke komputer lokal (bukan MySQL Cloud).
 *
 * @param {string} host - Nama host database
 * @returns {boolean}
 */
function isLocalDbHost(host) {
  return ["localhost", "127.0.0.1", "::1"].includes(
    String(host || "").trim().toLowerCase()
  );
}

/**
 * Menyusun opsi SSL untuk koneksi `mysql2` / Sequelize pada MySQL Cloud.
 * - Mendukung sertifikat CA kustom lewat `DB_SSL_CA` (mendukung escape `\n`).
 * - Kompatibel langsung dengan TiDB Cloud (CA publik), Aiven (`ssl-mode=REQUIRED`),
 *   dan Railway tanpa konfigurasi tambahan yang rumit.
 *
 * @param {{ host: string, sslMode?: string }} cfg - Konfigurasi DB hasil resolveDbConfig
 * @param {NodeJS.ProcessEnv} [env=process.env] - Sumber variabel lingkungan
 * @returns {object | undefined} Objek konfigurasi SSL atau undefined jika non-SSL
 */
function buildSslOptions(cfg, env = process.env) {
  const local = isLocalDbHost(cfg.host);
  const explicitSsl = String(env.DB_SSL || "").trim().toLowerCase();

  let useSsl;
  if (explicitSsl === "true") {
    useSsl = true;
  } else if (explicitSsl === "false" || cfg.sslMode === "DISABLED") {
    useSsl = false;
  } else {
    useSsl = !local;
  }

  if (!useSsl) {
    return undefined;
  }

  const rawCa = String(env.DB_SSL_CA || "").trim();
  if (rawCa) {
    return {
      minVersion: "TLSv1.2",
      ca: rawCa.replace(/\\n/g, "\n"),
      rejectUnauthorized: true,
    };
  }

  const explicitReject = String(env.DB_SSL_REJECT_UNAUTHORIZED || "")
    .trim()
    .toLowerCase();
  if (explicitReject === "false") {
    return { minVersion: "TLSv1.2", rejectUnauthorized: false };
  }
  if (explicitReject === "true") {
    return { minVersion: "TLSv1.2", rejectUnauthorized: true };
  }

  // Aiven memakai CA sendiri dengan query `?ssl-mode=REQUIRED`; izinkan TLS terenkripsi
  // tanpa memaksa file CA lokal apabila `DB_SSL_CA` tidak disediakan.
  const isAivenOrRequiredOnly =
    cfg.sslMode === "REQUIRED" ||
    String(cfg.host || "").toLowerCase().endsWith(".aivencloud.com");

  return {
    minVersion: "TLSv1.2",
    rejectUnauthorized: !isAivenOrRequiredOnly,
  };
}

const dbConfig = resolveDbConfig();
const isLocalHost = isLocalDbHost(dbConfig.host);
const sslOptions = buildSslOptions(dbConfig);

/**
 * Memastikan database MySQL sudah tersedia sebelum Sequelize terhubung.
 * - Di Vercel: menolak secara jelas jika host masih mengarah ke `localhost`
 *   (karena Vercel Serverless tidak bisa mengakses Laragon/XAMPP lokal).
 * - Di MySQL lokal (XAMPP/Laragon): membuat database otomatis bila belum ada.
 * - Di MySQL Cloud: dilewati secara aman karena database sudah dibuat
 *   oleh penyedia cloud dan biasanya tidak memberi izin CREATE DATABASE.
 */
async function ensureDatabaseExists() {
  if (isVercel && isLocalHost) {
    throw new Error(
      "Database MySQL Cloud belum dikonfigurasi di Vercel. Tambahkan DATABASE_URL (atau DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD) pada Vercel Environment Variables lalu Redeploy."
    );
  }

  if (isVercel || !isLocalHost) {
    return;
  }

  let connection;
  try {
    connection = await mysqlPromise.createConnection({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.username,
      password: dbConfig.password,
      ...(sslOptions ? { ssl: sslOptions } : {}),
    });

    await connection.query(
      // Gunakan utf8mb4 agar mendukung karakter Unicode penuh (termasuk simbol/emoji)
      `CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
  } catch (error) {
    // Jika user MySQL tidak punya hak CREATE DATABASE, abaikan agar tetap bisa connect ke DB yang sudah ada
    if (
      error.code !== "ER_DBACCESS_DENIED_ERROR" &&
      error.code !== "ER_ACCESS_DENIED_ERROR"
    ) {
      throw error;
    }
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Instance utama Sequelize ORM yang dipakai oleh seluruh model di folder `backend/models/`
const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: "mysql",
    dialectModule: mysql2, // Eksplisit menyertakan driver mysql2 untuk kompatibilitas bundler Vercel
    logging: false, // Matikan log SQL mentah di terminal agar output tetap bersih
    timezone: "+08:00", // Zona waktu WITA (Makassar / Universitas Hasanuddin)
    dialectOptions: {
      ...(sslOptions ? { ssl: sslOptions } : {}),
      connectTimeout: 20000, // Batas tunggu koneksi awal 20 detik
    },
    pool: {
      max: isVercel ? 3 : 10, // Batasi koneksi pool di Vercel agar tidak melebihi kuota MySQL Cloud
      min: 0,
      acquire: 30000, // Maksimal waktu tunggu mengambil koneksi dari pool (30 detik)
      idle: isVercel ? 5000 : 10000, // Tutup koneksi menganggur lebih cepat pada mode serverless
    },
  }
);

module.exports = {
  sequelize,
  ensureDatabaseExists,
  resolveDbConfig,
  buildSslOptions,
  isLocalDbHost,
};
