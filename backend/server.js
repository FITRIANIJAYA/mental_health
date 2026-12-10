/**
 * ============================================================================
 * FILE: backend/server.js
 * FUNGSI: Titik masuk utama (entry point) server backend Express.js.
 *
 * File ini bertugas untuk:
 * 1. Memuat pengaturan lingkungan (environment variables) dari file `.env`.
 * 2. Menyiapkan aplikasi Express beserta middleware (CORS dan parser JSON).
 * 3. Mendaftarkan seluruh rute API (auth, screening, admin, dan health check).
 * 4. Menangani error global dan rute yang tidak ditemukan (404).
 * 5. Menghubungkan database MySQL, menyinkronkan tabel, mengisi data awal,
 *    lalu menjalankan server pada port yang ditentukan.
 * ============================================================================
 */

// Import modul bawaan Node.js & library pihak ketiga
const path = require("path"); // Untuk menyusun alamat/path file lintas sistem operasi
const express = require("express"); // Framework utama pembuat REST API
const cors = require("cors"); // Mengatur izin akses dari domain/port frontend (Vite)
require("dotenv").config({ path: path.resolve(__dirname, ".env") }); // Membaca variabel dari backend/.env

// Import koneksi database dan seluruh model tabel agar terdaftar di Sequelize
const { sequelize, ensureDatabaseExists } = require("./config/db");
require("./models/User");
require("./models/Question");
require("./models/ScreeningResult");

// Import kumpulan rute (endpoint) API dan fungsi pengisi data awal (seeder)
const authRoutes = require("./routes/authRoutes");
const screeningRoutes = require("./routes/screeningRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { seedInitialData } = require("./seed");

// Inisialisasi aplikasi Express dan menentukan port server (default 5000)
const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Konfigurasi CORS agar frontend Vite dapat mengakses API tanpa diblokir browser
// Daftar origin yang diizinkan diambil dari CORS_ORIGIN (dipisahkan koma jika lebih dari satu)
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    // Mengecek apakah alamat asal permintaan (origin) termasuk yang diizinkan
    origin: (origin, callback) => {
      // `!origin` mengizinkan permintaan non-browser (seperti Postman / curl)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin tidak diizinkan oleh CORS."));
    },
    credentials: true, // Mengizinkan pengiriman cookie / header otorisasi
  })
);

// Middleware untuk membaca data JSON dan form-urlencoded dari body request (maksimal 1 MB)
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Endpoint health check: dipakai untuk mengecek apakah server backend sedang aktif
app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "API Screening Kesehatan Mental Mahasiswa aktif.",
    timestamp: new Date().toISOString(),
  });
});

// Registrasi seluruh rute API utama berdasarkan prefiks URL
app.use("/api/auth", authRoutes); // Rute login, registrasi, dan profil pengguna
app.use("/api/screening", screeningRoutes); // Rute ambil soal, kirim jawaban, dan riwayat screening
app.use("/api/admin", adminRoutes); // Rute khusus admin (kelola soal & analitik agregat)

// Handler 404: dijalankan jika URL yang diminta pengguna tidak cocok dengan rute mana pun di atas
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// Global Error Handler: menangkap semua error tak terduga agar server tidak mati mendadak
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
 * Fungsi utama untuk menyalakan server secara berurutan:
 * 1. Pastikan database MySQL sudah ada (buat otomatis jika belum).
 * 2. Uji koneksi Sequelize ke MySQL.
 * 3. Sinkronkan struktur tabel dari model (`users`, `questions`, `screening_results`).
 * 4. Isi data awal (21 soal DASS-21 & akun admin default) jika tabel masih kosong.
 * 5. Mulai mendengarkan request HTTP pada PORT yang ditentukan.
 */
async function startServer() {
  try {
    await ensureDatabaseExists();
    await sequelize.authenticate();
    await sequelize.sync();
    await seedInitialData();

    app.listen(PORT, () => {
      console.log(`Server backend berjalan di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Gagal menjalankan server backend:", error.message);
    console.error(
      "Pastikan layanan MySQL aktif dan kredensial di backend/.env sudah sesuai."
    );
    process.exit(1); // Hentikan proses dengan kode error jika gagal start
  }
}

// Jalankan startServer() hanya jika file ini dieksekusi langsung (misal: `node server.js`),
// bukan saat di-import oleh file lain (misalnya untuk pengujian/testing).
if (require.main === module) {
  startServer();
}

module.exports = app;
