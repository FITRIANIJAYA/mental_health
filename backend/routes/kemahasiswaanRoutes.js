/**
 * ============================================================================
 * FILE: backend/routes/kemahasiswaanRoutes.js
 * FUNGSI: Daftar endpoint khusus peran Unit Kemahasiswaan (`/api/kemahasiswaan`).
 *
 * Hak akses strictly `roleMiddleware(["unit_kemahasiswaan"])`:
 * - Memantau ringkasan, analitik, & detail hasil screening mahasiswa.
 * - Mengelola seluruh konfigurasi instrumen DASS-21 (`questions`,
 *   `screening_options`, `dass_cutoffs`, `recommendations`).
 * - TIDAK memiliki akses ke akun pengguna (`users`), master fakultas (`faculties`
 *   CRUD), maupun log keamanan sistem (`audit_logs`).
 * ============================================================================
 */

const express = require("express");
const adminController = require("../controllers/adminController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Terapkan autentikasi JWT & otorisasi khusus peran "unit_kemahasiswaan" pada seluruh rute
// Catatan: Handler berasal dari `adminController`, namun dipisahkan rutenya agar batas RBAC jelas
router.use(authMiddleware, roleMiddleware(["unit_kemahasiswaan"]));

// 1. Ringkasan, Analitik, & Pemantauan Mahasiswa (Read-Only Akun + Riwayat & Tindak Lanjut Screening)
router.get("/summary", adminController.getSummary); // Statistik ringkas hasil screening
router.get("/analytics", adminController.getAggregateAnalytics); // Analitik agregat per fakultas, tren, & keparahan
router.get("/students", adminController.getStudentsMonitoring); // Daftar mahasiswa untuk pemantauan konseling
router.get(
  "/students/:studentId/monitoring",
  adminController.getStudentMonitoringDetail
); // Riwayat lengkap & progres 1 mahasiswa
router.get("/screenings/:id", adminController.getScreeningDetail); // Detail 1 hasil screening beserta rincian jawaban
router.put("/screenings/:id/follow-up", adminController.updateScreeningFollowUp); // Perbarui status & catatan tindak lanjut konseling
router.delete("/screenings/:id", adminController.deleteScreening); // Hapus 1 data hasil screening

// 2. CRUD Bank Soal DASS-21 (`questions`)
router.get("/questions", adminController.getQuestions); // Daftar seluruh butir soal
router.post("/questions", adminController.createQuestion); // Tambah butir soal baru
router.put("/questions/:id", adminController.updateQuestion); // Ubah teks, kategori, bobot, atau status aktif soal
router.delete("/questions/:id", adminController.deleteQuestion); // Hapus butir soal

// 3. CRUD Pilihan Jawaban & Skor (`screening_options`)
router.get("/options", adminController.getOptions); // Daftar skala pilihan jawaban
router.post("/options", adminController.createOption); // Tambah opsi pilihan jawaban
router.put("/options/:id", adminController.updateOption); // Ubah label, skor, urutan, atau status opsi
router.delete("/options/:id", adminController.deleteOption); // Hapus opsi pilihan jawaban

// 4. CRUD Aturan Penilaian, Pengali & Kategori (`dass_cutoffs`)
router.get("/cutoffs", adminController.getCutoffs); // Daftar aturan rentang skor (cutoff)
router.post("/cutoffs", adminController.createCutoff); // Tambah aturan cutoff baru
router.put("/cutoffs/:id", adminController.updateCutoff); // Ubah batas skor, pengali, atau label kategori
router.delete("/cutoffs/:id", adminController.deleteCutoff); // Hapus aturan cutoff

// 5. CRUD Teks Rekomendasi (`recommendations`)
router.get("/recommendations", adminController.getRecommendations); // Daftar teks rekomendasi per tingkat keparahan
router.post("/recommendations", adminController.createRecommendation); // Tambah teks rekomendasi baru
router.put("/recommendations/:id", adminController.updateRecommendation); // Ubah judul, pesan, atau catatan tindak lanjut
router.delete("/recommendations/:id", adminController.deleteRecommendation); // Hapus teks rekomendasi

module.exports = router;
