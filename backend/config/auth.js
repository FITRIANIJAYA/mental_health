/**
 * ============================================================================
 * FILE: backend/config/auth.js
 * FUNGSI: Pengaturan terpusat untuk keamanan autentikasi, JWT, dan validasi
 *         kebijakan kata sandi & fakultas mahasiswa Unhas.
 * ============================================================================
 */

const jwt = require("jsonwebtoken");

// Daftar fakultas resmi yang diizinkan saat registrasi mahasiswa
const VALID_FACULTIES = [
  "MIPA",
  "Teknik",
  "Kedokteran",
  "Ekonomi dan Bisnis",
  "Hukum",
  "ISIP",
  "Ilmu Budaya",
  "Pertanian",
  "Peternakan",
  "IKP",
  "Kehutanan",
  "Farmasi",
  "Kesehatan Masyarakat",
  "Kedokteran Gigi",
  "Keperawatan",
  "Vokasi",
];

// Hash bcrypt dummy untuk menjaga waktu respons login tetap konsisten
// saat email/NIM tidak ditemukan (mencegah timing-based user enumeration)
const DUMMY_BCRYPT_HASH =
  "$2b$10$QDY8fFDzWIN9Y9NuCRHj8OXWnIy4T1paR42QUIsjSG9Rb9lPFqhCy";

// Jumlah salt rounds bcrypt untuk hashing password baru
const BCRYPT_ROUNDS = 12;

/**
 * Mengambil kunci rahasia JWT dari Environment Variables tanpa fallback hardcoded.
 * Gagal cepat jika JWT_SECRET belum dikonfigurasi atau terlalu lemah.
 */
function getJwtSecret() {
  const secret = String(process.env.JWT_SECRET || "").trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      "Konfigurasi JWT_SECRET tidak valid. Set JWT_SECRET minimal 32 karakter acak pada Environment Variables."
    );
  }
  return secret;
}

/**
 * Mengambil masa berlaku token JWT (default 1 hari agar risiko token bocor terbatas).
 */
function getJwtExpiresIn() {
  return String(process.env.JWT_EXPIRES_IN || "1d").trim();
}

/**
 * Menerbitkan token JWT yang menyertakan `tv` (tokenVersion) untuk mendukung
 * pembatalan sesi (server-side revocation) saat logout atau ganti kata sandi.
 */
function signUserToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      tv: Number(user.tokenVersion ?? 0),
    },
    getJwtSecret(),
    {
      expiresIn: getJwtExpiresIn(),
      algorithm: "HS256",
    }
  );
}

/**
 * Memvalidasi kekuatan kata sandi:
 * - Minimal 8 karakter, maksimal 72 karakter (batas aman bcrypt)
 * - Tidak boleh hanya spasi
 * - Wajib mengandung minimal 1 huruf dan 1 angka
 */
function validatePasswordStrength(rawPassword) {
  if (typeof rawPassword !== "string" || rawPassword.trim().length === 0) {
    return {
      valid: false,
      message: "Kata sandi tidak boleh kosong atau hanya berisi spasi.",
    };
  }
  if (rawPassword.length < 8) {
    return {
      valid: false,
      message: "Kata sandi minimal harus terdiri dari 8 karakter.",
    };
  }
  if (rawPassword.length > 72) {
    return {
      valid: false,
      message: "Kata sandi maksimal 72 karakter.",
    };
  }
  if (!/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    return {
      valid: false,
      message:
        "Kata sandi harus mengandung kombinasi minimal satu huruf dan satu angka.",
    };
  }
  return { valid: true };
}

/**
 * Menormalisasi & memvalidasi nomor WhatsApp.
 * Menerima format seperti `081234567890`, `+62 812-3456-7890`, atau `6281234567890`.
 */
function normalizeWhatsapp(rawValue, { required = false } = {}) {
  const raw = String(rawValue ?? "").trim();
  if (!raw) {
    if (required) {
      return {
        valid: false,
        value: null,
        message: "Nomor WhatsApp wajib diisi.",
      };
    }
    return { valid: true, value: null };
  }

  const stripped = raw.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  if (!/^[0-9]{9,15}$/.test(stripped)) {
    return {
      valid: false,
      value: null,
      message:
        "Format nomor WhatsApp tidak valid (gunakan 9–15 digit angka, contoh: 081234567890).",
    };
  }

  return { valid: true, value: stripped };
}

module.exports = {
  VALID_FACULTIES,
  DUMMY_BCRYPT_HASH,
  BCRYPT_ROUNDS,
  getJwtSecret,
  getJwtExpiresIn,
  signUserToken,
  validatePasswordStrength,
  normalizeWhatsapp,
};
