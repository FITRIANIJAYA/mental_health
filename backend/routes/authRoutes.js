/**
 * ============================================================================
 * FILE: backend/routes/authRoutes.js
 * FUNGSI: Daftar endpoint (rute URL) untuk proses autentikasi (`/api/auth`).
 * ============================================================================
 */

const express = require("express");
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Rute publik (tidak perlu login):
router.post("/register", authController.register); // Pendaftaran akun mahasiswa baru
router.post("/login", authController.login); // Masuk dengan Email/NIM dan kata sandi

// Rute terlindungi (wajib menyertakan token JWT lewat `authMiddleware`):
router.get("/me", authMiddleware, authController.getMe); // Mengambil profil pengguna yang sedang login

module.exports = router;
