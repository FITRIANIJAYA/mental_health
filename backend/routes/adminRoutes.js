/**
 * ============================================================================
 * FILE: backend/routes/adminRoutes.js
 * FUNGSI: Daftar endpoint (rute URL) untuk panel pengelola (`/api/admin`).
 *
 * Seluruh rute di file ini hanya dapat diakses oleh pengguna yang sudah login
 * DAN memiliki peran (role) "admin".
 * ============================================================================
 */

const express = require("express");
const adminController = require("../controllers/adminController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Terapkan pemeriksaan token JWT dan role "admin" ke semua rute di bawah ini
router.use(authMiddleware, roleMiddleware(["admin"]));

// Rute statistik & analitik anonim
router.get("/summary", adminController.getSummary); // Ringkasan angka utama dashboard admin
router.get("/analytics", adminController.getAggregateAnalytics); // Data grafik & scatter plot anonim

// Rute CRUD (Create, Read, Update, Delete) untuk mengelola bank soal kuesioner
router.get("/questions", adminController.getQuestions); // Ambil semua soal (aktif & nonaktif)
router.post("/questions", adminController.createQuestion); // Tambah soal baru
router.put("/questions/:id", adminController.updateQuestion); // Ubah isi/kategori/status soal
router.delete("/questions/:id", adminController.deleteQuestion); // Hapus soal berdasarkan ID

module.exports = router;
