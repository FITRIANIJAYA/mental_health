/**
 * ============================================================================
 * FILE: backend/routes/screeningRoutes.js
 * FUNGSI: Daftar endpoint untuk fitur screening (`/api/screening`).
 *         Hanya dapat diakses pengguna login dengan role "mahasiswa".
 * ============================================================================
 */

const express = require("express");
const screeningController = require("../controllers/screeningController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Terapkan autentikasi JWT & batasi akses hanya untuk peran "mahasiswa"
router.use(authMiddleware, roleMiddleware(["mahasiswa"]));

// Alur screening mahasiswa: muat konfigurasi & soal -> kirim jawaban -> lihat/kelola riwayat pribadi
router.get("/config", screeningController.getScreeningConfig); // Pilihan skor & norma DASS-21 dari DB
router.get("/questions", screeningController.getActiveQuestions); // Soal aktif DASS-21
router.post("/submit", screeningController.submitScreening); // Kirim jawaban & hitung skor
router.get("/history", screeningController.getHistory); // Riwayat screening pribadi
router.get("/history/:id", screeningController.getResultById); // Detail 1 hasil + jawaban ter-normalisasi
router.delete("/history/:id", screeningController.deleteResultById); // Hapus 1 riwayat milik sendiri

module.exports = router;
