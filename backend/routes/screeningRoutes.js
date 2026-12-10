/**
 * ============================================================================
 * FILE: backend/routes/screeningRoutes.js
 * FUNGSI: Daftar endpoint (rute URL) untuk fitur screening (`/api/screening`).
 *
 * Seluruh rute di file ini hanya dapat diakses oleh pengguna yang sudah login
 * DAN memiliki peran (role) "mahasiswa".
 * ============================================================================
 */

const express = require("express");
const screeningController = require("../controllers/screeningController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Terapkan pemeriksaan token JWT dan role "mahasiswa" ke semua rute di bawah ini
router.use(authMiddleware, roleMiddleware(["mahasiswa"]));

router.get("/questions", screeningController.getActiveQuestions); // Ambil daftar soal aktif DASS-21
router.post("/submit", screeningController.submitScreening); // Kirim jawaban & hitung skor DASS-21
router.get("/history", screeningController.getHistory); // Ambil seluruh riwayat screening pribadi
router.get("/history/:id", screeningController.getResultById); // Ambil detail 1 hasil screening berdasarkan ID

module.exports = router;
