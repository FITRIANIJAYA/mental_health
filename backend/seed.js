/**
 * ============================================================================
 * FILE: backend/seed.js
 * FUNGSI: Pengisi data awal database MySQL (Database Seeder).
 *
 * File ini menyediakan:
 * 1. Daftar 21 butir pernyataan standar DASS-21 dalam Bahasa Indonesia.
 * 2. Fungsi `seedInitialData()` untuk mengisi 21 pertanyaan dan 1 akun Admin
 *    default ke database MySQL secara otomatis bila tabel masih kosong.
 * ============================================================================
 */

const path = require("path");
const bcrypt = require("bcrypt"); // Untuk mengenkripsi (hash) password admin sebelum disimpan
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
const { sequelize, ensureDatabaseExists } = require("./config/db");
const User = require("./models/User");
const Question = require("./models/Question");
const ScreeningResult = require("./models/ScreeningResult");

// 21 Butir Standar DASS-21 Bahasa Indonesia (Lovibond & Lovibond, 1995):
// - Stres (S): No. 1, 6, 8, 11, 12, 14, 18 (7 butir)
// - Kecemasan (A): No. 2, 4, 7, 9, 15, 19, 20 (7 butir)
// - Depresi (D): No. 3, 5, 10, 13, 16, 17, 21 (7 butir)
const DASS21_SEED_QUESTIONS = [
  { order: 1, category: "Stres", text: "Saya merasa sulit untuk beristirahat dan menenangkan diri." },
  { order: 2, category: "Kecemasan", text: "Saya menyadari rongga/bibir mulut saya terasa kering." },
  { order: 3, category: "Depresi", text: "Saya sama sekali tidak dapat merasakan perasaan positif apa pun." },
  { order: 4, category: "Kecemasan", text: "Saya mengalami kesulitan bernapas (misalnya napas terlalu cepat atau sesak meskipun tidak melakukan aktivitas fisik)." },
  { order: 5, category: "Depresi", text: "Saya merasa sulit untuk meningkatkan inisiatif dalam melakukan sesuatu." },
  { order: 6, category: "Stres", text: "Saya cenderung menunjukkan reaksi berlebihan terhadap suatu situasi." },
  { order: 7, category: "Kecemasan", text: "Saya merasakan gemetar (misalnya pada tangan)." },
  { order: 8, category: "Stres", text: "Saya merasa telah menghabiskan banyak energi untuk merasa cemas atau tegang." },
  { order: 9, category: "Kecemasan", text: "Saya merasa khawatir dengan situasi di mana saya mungkin menjadi panik dan mempermalukan diri sendiri." },
  { order: 10, category: "Depresi", text: "Saya merasa tidak ada lagi hal yang dapat saya harapkan di masa depan." },
  { order: 11, category: "Stres", text: "Saya merasa diri saya menjadi mudah gelisah." },
  { order: 12, category: "Stres", text: "Saya merasa sulit untuk bersantai." },
  { order: 13, category: "Depresi", text: "Saya merasa sedih, murung, dan tertekan." },
  { order: 14, category: "Stres", text: "Saya sulit untuk bersabar atau tidak dapat memaklumi hal-hal yang menghambat pekerjaan saya." },
  { order: 15, category: "Kecemasan", text: "Saya merasa diri saya hampir menjadi panik." },
  { order: 16, category: "Depresi", text: "Saya merasa tidak mampu antusias terhadap hal apa pun." },
  { order: 17, category: "Depresi", text: "Saya merasa diri saya tidak berharga sebagai seorang manusia." },
  { order: 18, category: "Stres", text: "Saya merasa bahwa diri saya mudah tersinggung atau agak sensitif." },
  { order: 19, category: "Kecemasan", text: "Saya menyadari kerja jantung saya meskipun tidak melakukan aktivitas fisik (misalnya detak jantung meningkat atau berdebar-debar)." },
  { order: 20, category: "Kecemasan", text: "Saya merasa takut tanpa alasan yang jelas." },
  { order: 21, category: "Depresi", text: "Saya merasa bahwa hidup ini tidak berarti." },
];

/**
 * Mengisi data awal secara aman (hanya jika data belum ada, agar tidak duplikat):
 * 1. Memasukkan 21 butir pertanyaan standar DASS-21 jika tabel `questions` masih kosong.
 * 2. Membuat 1 akun Admin default (admin@unhas.ac.id / admin123) jika belum ada admin.
 */
async function seedInitialData() {
  // Cek jumlah pertanyaan di database; jika 0, masukkan seluruh 21 soal DASS-21 sekaligus
  const questionCount = await Question.count();
  if (questionCount === 0) {
    await Question.bulkCreate(
      DASS21_SEED_QUESTIONS.map((q) => ({
        ...q,
        weight: 1, // Bobot standar tiap soal = 1
        isActive: true, // Langsung aktif agar tampil saat screening
      }))
    );
    console.log("Seeder: 21 butir pertanyaan standar DASS-21 berhasil ditambahkan.");
  }

  // Ambil email admin bawaan dari .env (default: admin@unhas.ac.id)
  const adminEmail = (
    process.env.DEFAULT_ADMIN_EMAIL || "admin@unhas.ac.id"
  )
    .trim()
    .toLowerCase();

  // Cek apakah sudah ada pengguna dengan role "admin"
  const existingAdmin = await User.findOne({ where: { role: "admin" } });

  // Jika belum ada admin sama sekali, buat akun admin default
  if (!existingAdmin) {
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || "admin123";
    const adminName = process.env.DEFAULT_ADMIN_NAME || "Admin";
    // Enkripsi password dengan bcrypt (salt rounds = 10) agar aman di database
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await User.create({
      nim: null, // Admin tidak memiliki NIM
      name: adminName,
      email: adminEmail,
      faculty: "Unit Kemahasiswaan",
      password: hashedPassword,
      role: "admin",
    });
    console.log(`Seeder: Akun admin default (${adminEmail}) berhasil dibuat.`);
  }
}

// Jika file ini dijalankan langsung lewat terminal (misalnya `npm run seed`),
// lakukan koneksi database, sinkronisasi tabel, lalu isi data awal.
if (require.main === module) {
  (async () => {
    try {
      await ensureDatabaseExists();
      await sequelize.authenticate();
      await sequelize.sync();
      await seedInitialData();
      console.log("Proses seeding database MySQL selesai.");
      process.exit(0);
    } catch (error) {
      console.error("Gagal menjalankan seeder:", error.message);
      process.exit(1);
    }
  })();
}

module.exports = {
  DASS21_SEED_QUESTIONS,
  seedInitialData,
};
