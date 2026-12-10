/**
 * ============================================================================
 * FILE: backend/middleware/authMiddleware.js
 * FUNGSI: Middleware pemeriksa identitas (Autentikasi JWT) berbasis MySQL.
 *
 * Middleware ini dipasang pada rute yang mewajibkan pengguna sudah login.
 * Cara kerjanya:
 * 1. Membaca token JWT dari header `Authorization: Bearer <token>`.
 * 2. Memverifikasi keaslian dan masa berlaku token menggunakan kunci rahasia.
 * 3. Mengambil data user terbaru dari database MySQL (tanpa kolom password).
 * 4. Menempelkan data user ke `req.user` agar bisa dipakai oleh controller.
 * ============================================================================
 */

const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authMiddleware(req, res, next) {
  try {
    // 1. Pastikan header Authorization ada dan diawali dengan "Bearer "
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Akses ditolak. Token autentikasi tidak ditemukan.",
      });
    }

    // 2. Ambil string token setelah kata "Bearer " (7 karakter pertama)
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token autentikasi tidak valid.",
      });
    }

    // 3. Verifikasi tanda tangan dan masa berlaku token JWT
    const secret = process.env.JWT_SECRET || "mentalcare_unhas_jwt_secret_key_2026";
    const decoded = jwt.verify(token, secret);

    // 4. Cari pengguna di database berdasarkan ID yang tersimpan di dalam token
    const user = await User.findByPk(decoded.id, {
      attributes: ["id", "nim", "name", "email", "faculty", "role"], // Password sengaja tidak diambil
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Sesi tidak valid. Pengguna tidak ditemukan.",
      });
    }

    // 5. Simpan data pengguna ke objek `req` lalu lanjutkan ke handler berikutnya
    req.user = user.toJSON();
    return next();
  } catch (error) {
    // Bedakan pesan error jika token sudah kedaluwarsa vs token rusak/palsu
    const isExpired = error.name === "TokenExpiredError";
    return res.status(401).json({
      success: false,
      message: isExpired
        ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
        : "Token autentikasi tidak valid.",
    });
  }
}

module.exports = authMiddleware;
