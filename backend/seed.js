/**
 * ============================================================================
 * FILE: backend/seed.js
 * FUNGSI: Pengisi data awal database MySQL (Database Seeder) untuk seluruh
 *         tabel konfigurasi & master data agar sistem langsung siap pakai:
 *         1. 16 Fakultas Universitas Hasanuddin (`faculties`)
 *         2. 4 Pilihan Jawaban & Skor DASS-21 (`screening_options`)
 *         3. 20 Aturan Penilaian & Kategori DASS-21 (`dass_cutoffs`)
 *         4. 5 Teks Rekomendasi per Tingkat Keparahan (`recommendations`)
 *         5. 21 Butir Pertanyaan Standar DASS-21 (`questions`)
 *         6. 1 Akun Admin Sistem Default (`users`)
 *         7. 1 Akun Unit Kemahasiswaan Default (`users`)
 *
 * Catatan: Konstanta `DEFAULT_*` juga diekspor agar dapat digunakan sebagai
 * referensi fallback oleh kalkulator DASS-21 dan pengujian otomatis.
 * ============================================================================
 */

const path = require("path");
const bcrypt = require("bcrypt");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
const { sequelize, ensureDatabaseExists } = require("./config/db");

// Import seluruh model dalam urutan dependensi Foreign Key
const Faculty = require("./models/Faculty");
const User = require("./models/User");
const Question = require("./models/Question");
const ScreeningOption = require("./models/ScreeningOption");
const DassCutoff = require("./models/DassCutoff");
const Recommendation = require("./models/Recommendation");
require("./models/ScreeningResult");
require("./models/ScreeningAnswer");
require("./models/AuditLog");

// 16 Fakultas resmi Universitas Hasanuddin (nama lengkap tidak disingkat, urut abjad A–Z)
const DEFAULT_FACULTIES = [
  { code: "Ekonomi dan Bisnis", name: "Fakultas Ekonomi dan Bisnis" },
  { code: "Farmasi", name: "Fakultas Farmasi" },
  { code: "Hukum", name: "Fakultas Hukum" },
  { code: "Ilmu Budaya", name: "Fakultas Ilmu Budaya" },
  { code: "IKP", name: "Fakultas Ilmu Kelautan dan Perikanan" },
  { code: "ISIP", name: "Fakultas Ilmu Sosial dan Ilmu Politik" },
  { code: "Kedokteran", name: "Fakultas Kedokteran" },
  { code: "Kedokteran Gigi", name: "Fakultas Kedokteran Gigi" },
  { code: "Kehutanan", name: "Fakultas Kehutanan" },
  { code: "Keperawatan", name: "Fakultas Keperawatan" },
  { code: "Kesehatan Masyarakat", name: "Fakultas Kesehatan Masyarakat" },
  { code: "MIPA", name: "Fakultas Matematika dan Ilmu Pengetahuan Alam" },
  { code: "Pertanian", name: "Fakultas Pertanian" },
  { code: "Peternakan", name: "Fakultas Peternakan" },
  { code: "Teknik", name: "Fakultas Teknik" },
  { code: "Vokasi", name: "Fakultas Vokasi" },
];

// Pemetaan nama singkatan lama ke nama lengkap resmi agar database eksisting ikut diperbarui otomatis
const LEGACY_ABBREVIATED_FACULTY_NAMES = {
  MIPA: { legacy: "FMIPA", full: "Fakultas Matematika dan Ilmu Pengetahuan Alam" },
  ISIP: { legacy: "FISIP", full: "Fakultas Ilmu Sosial dan Ilmu Politik" },
  IKP: { legacy: "FIKP", full: "Fakultas Ilmu Kelautan dan Perikanan" },
  "Kesehatan Masyarakat": { legacy: "FKM", full: "Fakultas Kesehatan Masyarakat" },
  "Kedokteran Gigi": { legacy: "FKG", full: "Fakultas Kedokteran Gigi" },
  "Ekonomi dan Bisnis": {
    legacy: "Fakultas Ekonomi & Bisnis",
    full: "Fakultas Ekonomi dan Bisnis",
  },
};

// 4 Pilihan Jawaban Standar Skala Likert DASS-21 (0 s.d. 3)
const DEFAULT_SCREENING_OPTIONS = [
  {
    score: 0,
    order: 1,
    label: "Tidak sesuai dengan saya sama sekali, atau tidak pernah",
  },
  {
    score: 1,
    order: 2,
    label: "Sesuai dengan saya sampai tingkat tertentu, atau kadang-kadang",
  },
  {
    score: 2,
    order: 3,
    label:
      "Sesuai dengan saya sampai batas yang dapat dipertimbangkan, atau lumayan sering",
  },
  {
    score: 3,
    order: 4,
    label: "Sangat sesuai dengan saya, atau sering sekali",
  },
];

// Norma resmi DASS-21 (Lovibond & Lovibond, 1995) — setelah skor mentah x2
const DEFAULT_DASS_CUTOFFS = [
  // Depresi
  { aspect: "Depresi", minScore: 0, maxScore: 9, label: "Normal", level: "normal", rank: 0, multiplier: 2 },
  { aspect: "Depresi", minScore: 10, maxScore: 13, label: "Ringan", level: "mild", rank: 1, multiplier: 2 },
  { aspect: "Depresi", minScore: 14, maxScore: 20, label: "Sedang", level: "moderate", rank: 2, multiplier: 2 },
  { aspect: "Depresi", minScore: 21, maxScore: 27, label: "Berat", level: "severe", rank: 3, multiplier: 2 },
  { aspect: "Depresi", minScore: 28, maxScore: null, label: "Sangat Berat", level: "extremely_severe", rank: 4, multiplier: 2 },
  // Kecemasan
  { aspect: "Kecemasan", minScore: 0, maxScore: 7, label: "Normal", level: "normal", rank: 0, multiplier: 2 },
  { aspect: "Kecemasan", minScore: 8, maxScore: 9, label: "Ringan", level: "mild", rank: 1, multiplier: 2 },
  { aspect: "Kecemasan", minScore: 10, maxScore: 14, label: "Sedang", level: "moderate", rank: 2, multiplier: 2 },
  { aspect: "Kecemasan", minScore: 15, maxScore: 19, label: "Berat", level: "severe", rank: 3, multiplier: 2 },
  { aspect: "Kecemasan", minScore: 20, maxScore: null, label: "Sangat Berat", level: "extremely_severe", rank: 4, multiplier: 2 },
  // Stres
  { aspect: "Stres", minScore: 0, maxScore: 14, label: "Normal", level: "normal", rank: 0, multiplier: 2 },
  { aspect: "Stres", minScore: 15, maxScore: 18, label: "Ringan", level: "mild", rank: 1, multiplier: 2 },
  { aspect: "Stres", minScore: 19, maxScore: 25, label: "Sedang", level: "moderate", rank: 2, multiplier: 2 },
  { aspect: "Stres", minScore: 26, maxScore: 33, label: "Berat", level: "severe", rank: 3, multiplier: 2 },
  { aspect: "Stres", minScore: 34, maxScore: null, label: "Sangat Berat", level: "extremely_severe", rank: 4, multiplier: 2 },
  // Umum (cadangan jika admin menambah soal kategori Umum)
  { aspect: "Umum", minScore: 0, maxScore: 28, label: "Normal", level: "normal", rank: 0, multiplier: 2 },
  { aspect: "Umum", minScore: 29, maxScore: 40, label: "Ringan", level: "mild", rank: 1, multiplier: 2 },
  { aspect: "Umum", minScore: 41, maxScore: 60, label: "Sedang", level: "moderate", rank: 2, multiplier: 2 },
  { aspect: "Umum", minScore: 61, maxScore: 80, label: "Berat", level: "severe", rank: 3, multiplier: 2 },
  { aspect: "Umum", minScore: 81, maxScore: null, label: "Sangat Berat", level: "extremely_severe", rank: 4, multiplier: 2 },
];

// 5 Rekomendasi tindak lanjut per tingkat keparahan (dapat diubah khusus oleh Admin)
const DEFAULT_RECOMMENDATIONS = [
  {
    level: "normal",
    title: "Kondisi Normal",
    message:
      "Seluruh aspek DASS-21 Anda berada pada rentang Normal. Pertahankan pola istirahat yang baik, aktivitas positif, dan manajemen stres yang sehat.",
    actionNote:
      "Lakukan screening mandiri secara berkala (misalnya sebulan sekali) untuk memantau kesejahteraan mental Anda.",
  },
  {
    level: "mild",
    title: "Indikasi Gejala Ringan",
    message:
      "Terdeteksi indikasi gejala ringan pada salah satu atau lebih aspek DASS-21. Perhatikan kualitas tidur, kelola beban akademik secara bertahap, lakukan relaksasi, dan lakukan screening ulang bila diperlukan.",
    actionNote:
      "Atur jadwal istirahat, olahraga ringan, dan ceritakan kendala kuliah kepada teman dekat atau Dosen PA bila mulai mengganggu aktivitas.",
  },
  {
    level: "moderate",
    title: "Indikasi Gejala Sedang",
    message:
      "Terdeteksi indikasi gejala pada tingkat sedang. Luangkan waktu untuk pemulihan diri, berbagi cerita dengan orang terpercaya, serta pertimbangkan berkonsultasi dengan Dosen Penasihat Akademik atau layanan konseling kampus.",
    actionNote:
      "Disarankan menjadwalkan sesi konsultasi awal dengan Unit Layanan Konseling Kemahasiswaan Unhas.",
  },
  {
    level: "severe",
    title: "Indikasi Gejala Berat",
    message:
      "Terdeteksi tingkat gejala yang tinggi (Berat). Anda sangat disarankan untuk segera menghubungi Layanan Konseling Mahasiswa Kampus, psikolog, atau tenaga profesional kesehatan mental guna mendapatkan pendampingan lebih lanjut.",
    actionNote:
      "Hubungi Layanan Konseling Kemahasiswaan Unhas, Dosen PA, atau layanan Healing119 Kemenkes RI (119 ext. 8).",
  },
  {
    level: "extremely_severe",
    title: "Indikasi Gejala Sangat Berat",
    message:
      "Terdeteksi tingkat gejala yang sangat tinggi (Sangat Berat). Anda sangat disarankan untuk segera menghubungi Layanan Konseling Mahasiswa Kampus, psikolog, atau tenaga profesional kesehatan mental guna mendapatkan pendampingan segera.",
    actionNote:
      "Prioritaskan pendampingan profesional segera melalui Layanan Konseling Unhas, Healing119 (119 ext. 8), atau IGD RS Pendidikan Unhas bila berada dalam kondisi krisis.",
  },
];

// 21 Butir Standar DASS-21 Bahasa Indonesia (Lovibond & Lovibond, 1995)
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
 * Mengisi seluruh data awal secara aman & idempoten (hanya menyisipkan data
 * jika tabel masih kosong atau akun bawaan belum ada, sehingga aman dipanggil
 * berulang kali saat server menyala tanpa menimpa data yang sudah ada).
 */
async function seedInitialData() {
  // 1. Master Fakultas
  if ((await Faculty.count()) === 0) {
    await Faculty.bulkCreate(
      DEFAULT_FACULTIES.map((f) => ({ ...f, isActive: true }))
    );
    console.log("Seeder: 16 master data fakultas Unhas berhasil ditambahkan.");
  } else {
    // Perbarui nama fakultas lama yang masih disingkat (FMIPA, FISIP, FIKP, FKM, FKG, dll.)
    for (const [code, mapping] of Object.entries(LEGACY_ABBREVIATED_FACULTY_NAMES)) {
      await Faculty.update(
        { name: mapping.full },
        { where: { code, name: mapping.legacy } }
      );
    }
  }

  // 2. Pilihan Jawaban & Skor Skala Likert DASS-21
  if ((await ScreeningOption.count()) === 0) {
    await ScreeningOption.bulkCreate(
      DEFAULT_SCREENING_OPTIONS.map((o) => ({ ...o, isActive: true }))
    );
    console.log("Seeder: 4 pilihan skor DASS-21 (0–3) berhasil ditambahkan.");
  }

  // 3. Aturan Penilaian & Kategori DASS-21
  if ((await DassCutoff.count()) === 0) {
    await DassCutoff.bulkCreate(DEFAULT_DASS_CUTOFFS);
    console.log("Seeder: 20 aturan penilaian & kategori DASS-21 berhasil ditambahkan.");
  }

  // 4. Teks Rekomendasi per Tingkat Keparahan
  if ((await Recommendation.count()) === 0) {
    await Recommendation.bulkCreate(DEFAULT_RECOMMENDATIONS);
    console.log("Seeder: 5 teks rekomendasi tindak lanjut DASS-21 berhasil ditambahkan.");
  }

  // 5. 21 Butir Pertanyaan Standar DASS-21
  if ((await Question.count()) === 0) {
    await Question.bulkCreate(
      DASS21_SEED_QUESTIONS.map((q) => ({
        ...q,
        weight: 1,
        isActive: true,
      }))
    );
    console.log("Seeder: 21 butir pertanyaan standar DASS-21 berhasil ditambahkan.");
  }

  // 6. Akun Admin Sistem Default
  // Di mode produksi, pembuatan akun default mewajibkan password dari environment variable
  // agar tidak pernah memakai kata sandi bawaan yang mudah ditebak.
  const isProduction =
    process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || "admin@unhas.ac.id")
    .trim()
    .toLowerCase();
  const existingAdmin = await User.findOne({ where: { role: "admin" } });

  if (!existingAdmin) {
    const adminPassword = String(process.env.DEFAULT_ADMIN_PASSWORD || "").trim();

    if (isProduction && !adminPassword) {
      console.warn(
        "Seeder: DEFAULT_ADMIN_PASSWORD belum diisi di environment produksi. Akun admin default tidak dibuat demi keamanan."
      );
    } else {
      const finalPassword = adminPassword || "AdminUnhas2026";
      const adminName = process.env.DEFAULT_ADMIN_NAME || "Administrator Sistem";
      const hashedPassword = await bcrypt.hash(finalPassword, 12);

      await User.create({
        nim: null,
        name: adminName,
        email: adminEmail,
        facultyId: null,
        faculty: "Administrator Sistem",
        password: hashedPassword,
        role: "admin",
        tokenVersion: 0,
      });
      console.log(`Seeder: Akun admin default (${adminEmail}) berhasil dibuat.`);
    }
  }

  // 7. Akun Unit Kemahasiswaan Default
  const kemahasiswaanEmail = (
    process.env.DEFAULT_KEMAHASISWAAN_EMAIL || "kemahasiswaan@unhas.ac.id"
  )
    .trim()
    .toLowerCase();
  const existingKemahasiswaan = await User.findOne({
    where: { role: "unit_kemahasiswaan" },
  });

  if (!existingKemahasiswaan) {
    const kemahasiswaanPassword = String(
      process.env.DEFAULT_KEMAHASISWAAN_PASSWORD || ""
    ).trim();

    if (isProduction && !kemahasiswaanPassword) {
      console.warn(
        "Seeder: DEFAULT_KEMAHASISWAAN_PASSWORD belum diisi di environment produksi. Akun Unit Kemahasiswaan default tidak dibuat."
      );
    } else {
      const finalPassword = kemahasiswaanPassword || "Kemahasiswaan2026";
      const kemahasiswaanName =
        process.env.DEFAULT_KEMAHASISWAAN_NAME || "Unit Kemahasiswaan Unhas";
      const hashedPassword = await bcrypt.hash(finalPassword, 12);

      await User.create({
        nim: null,
        name: kemahasiswaanName,
        email: kemahasiswaanEmail,
        facultyId: null,
        faculty: "Unit Kemahasiswaan",
        password: hashedPassword,
        role: "unit_kemahasiswaan",
        tokenVersion: 0,
      });
      console.log(
        `Seeder: Akun Unit Kemahasiswaan default (${kemahasiswaanEmail}) berhasil dibuat.`
      );
    }
  }
}

// Jalankan proses seeding secara mandiri hanya jika file ini dieksekusi langsung
// via terminal (`node backend/seed.js`), bukan saat di-import oleh `server.js` atau test.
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
  DEFAULT_FACULTIES,
  DEFAULT_SCREENING_OPTIONS,
  DEFAULT_DASS_CUTOFFS,
  DEFAULT_RECOMMENDATIONS,
  DASS21_SEED_QUESTIONS,
  seedInitialData,
};
