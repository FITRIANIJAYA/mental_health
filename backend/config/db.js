/**
 * ============================================================================
 * FILE: backend/config/db.js
 * FUNGSI: Konfigurasi koneksi database MySQL menggunakan Sequelize ORM.
 *
 * File ini membaca kredensial MySQL dari file `.env`, menyediakan fungsi
 * untuk membuat database otomatis jika belum ada, serta mengekspor instance
 * `sequelize` yang dipakai oleh seluruh model.
 * ============================================================================
 */

const path = require("path");
const { Sequelize } = require("sequelize"); // ORM untuk mengelola tabel MySQL via objek JavaScript
const mysql = require("mysql2/promise"); // Driver MySQL berbasis Promise untuk membuat database awal
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

// Membaca pengaturan koneksi database dari variabel lingkungan (.env) dengan nilai default
const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = Number(process.env.DB_PORT) || 3306;
const DB_NAME = process.env.DB_NAME || "mental_health_unhas";
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";

/**
 * Memastikan database MySQL sudah tersedia sebelum Sequelize terhubung.
 * Jika database belum dibuat di MySQL, fungsi ini akan membuatnya otomatis.
 */
async function ensureDatabaseExists() {
  // Buka koneksi sementara ke server MySQL (tanpa memilih nama database dulu)
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
  });

  // Buat database dengan encoding utf8mb4 agar mendukung semua karakter Unicode
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  );
  await connection.end(); // Tutup koneksi sementara setelah selesai
}

// Membuat instance utama Sequelize untuk dipakai di semua model dan controller
const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
  host: DB_HOST,
  port: DB_PORT,
  dialect: "mysql", // Jenis database yang dipakai
  logging: false, // Matikan log query SQL di terminal agar output lebih bersih
  timezone: "+08:00", // Zona waktu WITA (Makassar / Unhas)
  pool: {
    max: 10, // Maksimal 10 koneksi aktif bersamaan
    min: 0, // Minimal koneksi idle
    acquire: 30000, // Batas waktu tunggu koneksi (30 detik)
    idle: 10000, // Koneksi menganggur dilepas setelah 10 detik
  },
});

module.exports = {
  sequelize,
  ensureDatabaseExists,
};
