/**
 * ============================================================================
 * FILE: backend/config/db.js
 * FUNGSI: Konfigurasi koneksi database MySQL menggunakan Sequelize ORM
 *         yang siap dijalankan baik di komputer lokal (XAMPP/Laragon)
 *         maupun saat di-deploy ke Vercel Serverless (Cloud MySQL).
 *
 * Fitur penting untuk Vercel:
 * 1. Mendukung koneksi via `DATABASE_URL` / `MYSQL_URL` (format standar
 *    Aiven, TiDB Cloud, Railway, Clever Cloud) MAUPUN variabel terpisah
 *    (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
 * 2. Menyertakan `dialectModule: mysql2` secara eksplisit agar bundler Vercel
 *    tidak menghapus driver `mysql2` saat build serverless.
 * 3. Mengaktifkan SSL otomatis untuk host MySQL cloud (non-localhost) atau
 *    bila `DB_SSL=true`.
 * 4. Melewati perintah `CREATE DATABASE` secara aman pada MySQL cloud yang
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
// Ambil connection string tunggal bila tersedia (umum dipakai layanan MySQL cloud)
const DATABASE_URL = (process.env.DATABASE_URL || process.env.MYSQL_URL || "").trim();

/**
 * Mem-parse konfigurasi koneksi dari DATABASE_URL (jika ada) atau dari
 * variabel lingkungan terpisah: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD.
 *
 * @returns {{ host: string, port: number, database: string, username: string, password: string, fromUrl: boolean }}
 */
function resolveDbConfig() {
  if (DATABASE_URL) {
    const parsed = new URL(DATABASE_URL);
    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 3306,
      database: parsed.pathname.replace(/^\//, ""), // Hapus tanda '/' di awal nama database
      username: decodeURIComponent(parsed.username || ""),
      password: decodeURIComponent(parsed.password || ""),
      fromUrl: true,
    };
  }

  // Fallback ke konfigurasi standar lokal (XAMPP/Laragon) bila DATABASE_URL tidak diset
  return {
    host: (process.env.DB_HOST || "localhost").trim(),
    port: Number(process.env.DB_PORT) || 3306,
    database: (process.env.DB_NAME || "mental_health_unhas").trim(),
    username: (process.env.DB_USER || "root").trim(),
    password: process.env.DB_PASSWORD || "",
    fromUrl: false,
  };
}

const dbConfig = resolveDbConfig();
// Cek apakah host mengarah ke komputer lokal (bukan server MySQL cloud)
const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(
  dbConfig.host.toLowerCase()
);

// Aktifkan SSL jika DB_SSL=true, atau otomatis aktif bila terhubung ke MySQL Cloud (bukan localhost)
// Kecuali jika user secara eksplisit mematikan dengan DB_SSL=false
const useSsl =
  process.env.DB_SSL === "true"
    ? true
    : process.env.DB_SSL === "false"
    ? false
    : !isLocalHost;

// Verifikasi sertifikat SSL aktif secara default untuk koneksi MySQL Cloud
// (hanya dinonaktifkan jika user secara eksplisit mengisi DB_SSL_REJECT_UNAUTHORIZED=false)
const sslOptions = useSsl
  ? {
      minVersion: "TLSv1.2",
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
    }
  : undefined;

/**
 * Memastikan database MySQL sudah tersedia sebelum Sequelize terhubung.
 * - Di MySQL lokal (XAMPP/Laragon): membuat database otomatis bila belum ada.
 * - Di Vercel / MySQL Cloud: dilewati secara aman karena database sudah dibuat
 *   oleh penyedia cloud dan biasanya tidak memberi izin CREATE DATABASE.
 */
async function ensureDatabaseExists() {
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
    if (error.code !== "ER_DBACCESS_DENIED_ERROR" && error.code !== "ER_ACCESS_DENIED_ERROR") {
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
};
