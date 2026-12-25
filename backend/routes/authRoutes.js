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

// Rute publik:
router.post("/register", registerLimiter, authController.register);
router.post("/login", loginLimiter, authController.login);

// Rute terlindungi (wajib token JWT valid):
router.get("/me", authMiddleware, authController.getMe);
router.put("/profile", authMiddleware, authController.updateProfile);
router.post("/logout", authMiddleware, authController.logout);
router.put(
  "/change-password",
  authMiddleware,
  passwordActionLimiter,
  authController.changePassword
);

module.exports = router;
