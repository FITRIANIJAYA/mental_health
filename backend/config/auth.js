/**
 * ============================================================================
 * FILE: backend/config/auth.js
 * FUNGSI: Pengaturan terpusat untuk keamanan autentikasi, JWT, dan validasi
 *         kebijakan kata sandi & fakultas mahasiswa Unhas.
 * ============================================================================
 */

const jwt = require("jsonwebtoken");

// Daftar kode fakultas resmi yang diizinkan saat registrasi mahasiswa (urut abjad sesuai nama fakultas)
const VALID_FACULTIES = [
  "Ekonomi dan Bisnis",
  "Farmasi",
  "Hukum",
  "Ilmu Budaya",
  "IKP",
  "ISIP",
  "Kedokteran",
  "Kedokteran Gigi",
  "Kehutanan",
  "Keperawatan",
  "Kesehatan Masyarakat",
  "MIPA",
  "Pertanian",
  "Peternakan",
  "Teknik",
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
 * Gagal cepat (fail-fast) jika JWT_SECRET belum dikonfigurasi atau kurang dari
 * 32 karakter agar server tidak berjalan dengan kunci penandatanganan yang lemah.
 *
 * @returns {string} Kunci rahasia JWT yang valid
 * @throws {Error} Jika JWT_SECRET kosong atau panjangnya < 32 karakter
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
 * Mengambil masa berlaku token JWT dari variabel lingkungan `JWT_EXPIRES_IN`.
 * Default-nya adalah "1d" (1 hari) agar risiko penyalahgunaan jika token bocor tetap terbatas.
 *
 * @returns {string} Durasi masa berlaku token (format jsonwebtoken, mis. "1d", "12h")
 */
function getJwtExpiresIn() {
  return String(process.env.JWT_EXPIRES_IN || "1d").trim();
}

/**
 * Menerbitkan token JWT untuk pengguna yang berhasil login atau mendaftar.
 * Payload menyertakan `tv` (tokenVersion) guna mendukung pembatalan sesi di sisi server
 * (server-side revocation) saat pengguna logout atau mengganti kata sandi.
 * Algoritma dikunci secara eksplisit ke `HS256` untuk mencegah serangan algorithm confusion.
 *
 * @param {object} user - Objek pengguna dari database (memuat id, role, email, tokenVersion)
 * @returns {string} String token JWT yang sudah ditandatangani
 */
function signUserToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      tv: Number(user.tokenVersion ?? 0), // Versi sesi aktif pengguna
    },
    getJwtSecret(),
    {
      expiresIn: getJwtExpiresIn(),
      algorithm: "HS256",
    }
  );
}

/**
 * Memvalidasi kekuatan kata sandi sebelum di-hash dengan bcrypt:
 * - Minimal 8 karakter, maksimal 72 karakter (batas aman input algoritma bcrypt)
 * - Tidak boleh kosong atau hanya berisi spasi
 * - Wajib mengandung kombinasi minimal 1 huruf dan 1 angka
 *
 * @param {string} rawPassword - Kata sandi mentah dari input pengguna
 * @returns {{ valid: boolean, message?: string }} Status validasi dan pesan kesalahan bila gagal
 */
function validatePasswordStrength(rawPassword) {
  // Cek apakah input berupa string dan bukan sekadar spasi
  if (typeof rawPassword !== "string" || rawPassword.trim().length === 0) {
    return {
      valid: false,
      message: "Kata sandi tidak boleh kosong atau hanya berisi spasi.",
    };
  }
  // Panjang minimal 8 karakter
  if (rawPassword.length < 8) {
    return {
      valid: false,
      message: "Kata sandi minimal harus terdiri dari 8 karakter.",
    };
  }
  // Batas maksimal 72 karakter karena bcrypt memotong input di atas 72 byte
  if (rawPassword.length > 72) {
    return {
      valid: false,
      message: "Kata sandi maksimal 72 karakter.",
    };
  }
  // Wajib memiliki setidaknya satu huruf alfabet dan satu angka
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
 * Menormalisasi & memvalidasi nomor WhatsApp mahasiswa/pengguna.
 * Menerima format seperti `081234567890`, `+62 812-3456-7890`, atau `6281234567890`,
 * lalu menghapus spasi/tanda baca sehingga tersimpan dalam format angka bersih.
 *
 * @param {string|null|undefined} rawValue - Nomor WhatsApp mentah dari form
 * @param {{ required?: boolean }} [options] - Jika `required: true`, nilai kosong ditolak
 * @returns {{ valid: boolean, value: string|null, message?: string }} Hasil normalisasi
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

  // Hapus karakter pemisah umum (spasi, tanda hubung, kurung, titik) dan tanda '+' di awal
  const stripped = raw.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  // Pastikan hanya terdiri dari 9 hingga 15 digit angka murni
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
