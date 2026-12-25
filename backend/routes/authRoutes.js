/**
 * ============================================================================
 * FILE: backend/routes/authRoutes.js
 * FUNGSI: Daftar endpoint (rute URL) untuk proses autentikasi (`/api/auth`)
 *         dilengkapi proteksi rate limiting terhadap brute-force & spam.
 * ============================================================================
 */

const express = require("express");
const { rateLimit } = require("express-rate-limit");
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Pembatas percobaan login: maksimal 10 kali gagal per 15 menit per IP
// `skipSuccessfulRequests: true` memastikan login yang berhasil tidak mengurangi kuota
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Terlalu banyak percobaan login yang gagal. Silakan tunggu 15 menit sebelum mencoba lagi.",
  },
});

// Pembatas registrasi: maksimal 10 pendaftaran akun per 1 jam per IP untuk mencegah spam bot
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Terlalu banyak permintaan registrasi dari alamat IP ini. Silakan coba lagi nanti.",
  },
});

// Pembatas aksi sensitif kata sandi: maksimal 10 permintaan per 15 menit per IP
const passwordActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Terlalu banyak permintaan terkait kata sandi. Silakan tunggu beberapa menit.",
  },
});

// Rute publik (tidak memerlukan token JWT):
router.post("/register", registerLimiter, authController.register); // Pendaftaran akun mahasiswa baru
router.post("/login", loginLimiter, authController.login); // Masuk menggunakan email/NIM & kata sandi

// Rute terlindungi (wajib menyertakan header Authorization: Bearer <token>):
router.get("/me", authMiddleware, authController.getMe); // Ambil profil pengguna yang sedang login
router.put("/profile", authMiddleware, authController.updateProfile); // Perbarui profil (nama, fakultas, WhatsApp)
router.post("/logout", authMiddleware, authController.logout); // Keluar & batalkan token lewat kenaikan tokenVersion
router.put(
  "/change-password",
  authMiddleware,
  passwordActionLimiter,
  authController.changePassword
); // Ganti kata sandi & invalidasi seluruh sesi lama

module.exports = router;
