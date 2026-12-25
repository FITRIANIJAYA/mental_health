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

router.use(authMiddleware, roleMiddleware(["unit_kemahasiswaan"]));

// 1. Ringkasan, Analitik, & Pemantauan Mahasiswa (Read-Only Akun + Riwayat Screening)
router.get("/summary", adminController.getSummary);
router.get("/analytics", adminController.getAggregateAnalytics);
router.get("/students", adminController.getStudentsMonitoring);
router.get(
  "/students/:studentId/monitoring",
  adminController.getStudentMonitoringDetail
);
router.get("/screenings/:id", adminController.getScreeningDetail);
router.put("/screenings/:id/follow-up", adminController.updateScreeningFollowUp);
router.delete("/screenings/:id", adminController.deleteScreening);

// 2. CRUD Bank Soal DASS-21 (`questions`)
router.get("/questions", adminController.getQuestions);
router.post("/questions", adminController.createQuestion);
router.put("/questions/:id", adminController.updateQuestion);
router.delete("/questions/:id", adminController.deleteQuestion);

// 3. CRUD Pilihan Jawaban & Skor (`screening_options`)
router.get("/options", adminController.getOptions);
router.post("/options", adminController.createOption);
router.put("/options/:id", adminController.updateOption);
router.delete("/options/:id", adminController.deleteOption);

// 4. CRUD Aturan Penilaian, Pengali & Kategori (`dass_cutoffs`)
router.get("/cutoffs", adminController.getCutoffs);
router.post("/cutoffs", adminController.createCutoff);
router.put("/cutoffs/:id", adminController.updateCutoff);
router.delete("/cutoffs/:id", adminController.deleteCutoff);

// 5. CRUD Teks Rekomendasi (`recommendations`)
router.get("/recommendations", adminController.getRecommendations);
router.post("/recommendations", adminController.createRecommendation);
router.put("/recommendations/:id", adminController.updateRecommendation);
router.delete("/recommendations/:id", adminController.deleteRecommendation);

module.exports = router;
