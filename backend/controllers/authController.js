/**
 * ============================================================================
 * FILE: backend/controllers/authController.js
 * FUNGSI: Logika bisnis untuk Registrasi, Login, dan Cek Profil Pengguna
 *         menggunakan database MySQL (Sequelize).
 * ============================================================================
 */

const bcrypt = require("bcrypt"); // Untuk enkripsi & pencocokan password
const jwt = require("jsonwebtoken"); // Untuk membuat token sesi login (JWT)
const { Op } = require("sequelize"); // Operator query Sequelize (seperti OR)
const User = require("../models/User");

// Pola regex sederhana untuk memeriksa apakah format teks adalah email yang valid
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Membersihkan objek user sebelum dikirim ke frontend dengan menghapus field `password`
 * agar hash password tidak pernah bocor keluar server.
 */
function sanitizeUser(userInstance) {
  const data =
    typeof userInstance.toJSON === "function"
      ? userInstance.toJSON()
      : { ...userInstance };
  delete data.password;
  return data;
}

/**
 * POST /api/auth/register
 * Mendaftarkan akun mahasiswa baru:
 * - Memvalidasi kelengkapan data, format email, dan panjang kata sandi.
 * - Mengecek agar NIM dan email belum pernah terdaftar sebelumnya.
 * - Mengenkripsi password dengan bcrypt sebelum menyimpan ke tabel `users`.
 */
async function register(req, res) {
  try {
    const { nim, name, email, faculty, password } = req.body || {};

    // Bersihkan spasi berlebih pada setiap input
    const cleanNim = String(nim || "").trim();
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanFaculty = String(faculty || "").trim();
    const rawPassword = String(password || "");

    // Validasi 1: Semua kolom wajib diisi
    if (!cleanNim || !cleanName || !cleanEmail || !cleanFaculty || !rawPassword) {
      return res.status(400).json({
        success: false,
        message: "NIM, nama lengkap, email, fakultas, dan kata sandi wajib diisi.",
      });
    }

    // Validasi 2: Format email harus valid
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Format email tidak valid.",
      });
    }

    // Validasi 3: Panjang kata sandi minimal 6 karakter
    if (rawPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Kata sandi minimal harus terdiri dari 6 karakter.",
      });
    }

    // Cek apakah email ATAU NIM sudah pernah dipakai pengguna lain
    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ email: cleanEmail }, { nim: cleanNim }],
      },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "NIM atau email tersebut sudah terdaftar. Silakan gunakan data lain atau masuk ke akun Anda.",
      });
    }

    // Enkripsi password sebelum disimpan ke database
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    // Simpan akun baru dengan role otomatis "mahasiswa" (bukan admin)
    const createdUser = await User.create({
      nim: cleanNim,
      name: cleanName,
      email: cleanEmail,
      faculty: cleanFaculty,
      password: hashedPassword,
      role: "mahasiswa", // Pendaftaran publik khusus mahasiswa
    });

    return res.status(201).json({
      success: true,
      message: "Registrasi berhasil! Silakan masuk menggunakan akun baru Anda.",
      data: {
        user: sanitizeUser(createdUser),
      },
    });
  } catch (error) {
    console.error("Error register:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat registrasi.",
    });
  }
}

/**
 * POST /api/auth/login
 * Memverifikasi kredensial pengguna (Email atau NIM + kata sandi),
 * lalu menerbitkan token JWT yang dipakai untuk mengakses fitur terlindungi.
 */
async function login(req, res) {
  try {
    // Mendukung field `identifier`, `email`, atau `nim` agar fleksibel
    const rawIdentifier = req.body?.identifier || req.body?.email || req.body?.nim || "";
    const password = String(req.body?.password || "");
    const cleanIdentifier = String(rawIdentifier).trim();

    if (!cleanIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Email/NIM dan kata sandi wajib diisi.",
      });
    }

    // Cari user yang cocok dengan email ATAU NIM yang dimasukkan
    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: cleanIdentifier.toLowerCase() },
          { nim: cleanIdentifier },
        ],
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email/NIM atau kata sandi tidak sesuai.",
      });
    }

    // Cocokkan password input dengan hash password di database menggunakan bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Email/NIM atau kata sandi tidak sesuai.",
      });
    }

    // Buat token JWT yang memuat id, role, dan email (berlaku default 7 hari)
    const secret = process.env.JWT_SECRET || "mentalcare_unhas_jwt_secret_key_2026";
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        email: user.email,
      },
      secret,
      { expiresIn }
    );

    return res.status(200).json({
      success: true,
      message: "Login berhasil.",
      data: {
        token,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    console.error("Error login:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat login.",
    });
  }
}

/**
 * GET /api/auth/me
 * Mengembalikan data profil pengguna yang sedang login (sudah diisi oleh `authMiddleware`).
 */
async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

module.exports = {
  register,
  login,
  getMe,
};
