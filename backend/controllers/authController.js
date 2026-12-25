/**
 * ============================================================================
 * FILE: backend/controllers/authController.js
 * FUNGSI: Logika bisnis untuk Registrasi, Login, Cek Profil, Logout (pencabutan
 *         sesi di server), dan Ubah Kata Sandi menggunakan MySQL (Sequelize)
 *         serta pencatatan `audit_logs`.
 * ============================================================================
 */

const bcrypt = require("bcrypt");
const { Op } = require("sequelize");
const User = require("../models/User");
const Faculty = require("../models/Faculty");
const {
  DUMMY_BCRYPT_HASH,
  BCRYPT_ROUNDS,
  signUserToken,
  validatePasswordStrength,
  normalizeWhatsapp,
} = require("../config/auth");
const { recordAuditLog } = require("../utils/auditLogger");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_REGEX = /^[A-Za-z0-9.\-/]{4,30}$/;

function sanitizeUser(userInstance) {
  const data =
    typeof userInstance.toJSON === "function"
      ? userInstance.toJSON()
      : { ...userInstance };
  delete data.password;
  delete data.tokenVersion;
  return data;
}

/**
 * POST /api/auth/register
 * Mendaftarkan akun mahasiswa baru dengan validasi fakultas dari DB & Informed Consent.
 */
async function register(req, res) {
  try {
    const { nim, name, email, whatsapp, faculty, password, consentAccepted } =
      req.body || {};

    const cleanNim = String(nim || "").trim();
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanFaculty = String(faculty || "").trim();
    const rawPassword = typeof password === "string" ? password : "";

    if (!cleanNim || !cleanName || !cleanEmail || !cleanFaculty || !rawPassword) {
      return res.status(400).json({
        success: false,
        message:
          "NIM, nama lengkap, email, nomor WhatsApp, fakultas, dan kata sandi wajib diisi.",
      });
    }

    const waCheck = normalizeWhatsapp(whatsapp, { required: true });
    if (!waCheck.valid) {
      return res.status(400).json({
        success: false,
        message: waCheck.message,
      });
    }

    if (consentAccepted !== true) {
      return res.status(400).json({
        success: false,
        message:
          "Anda wajib menyetujui pernyataan privasi (Informed Consent) sebelum mendaftar.",
      });
    }

    if (!NIM_REGEX.test(cleanNim)) {
      return res.status(400).json({
        success: false,
        message:
          "Format NIM tidak valid (4–30 karakter huruf/angka tanpa spasi).",
      });
    }

    if (cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({
        success: false,
        message: "Nama lengkap harus terdiri dari 2 hingga 120 karakter.",
      });
    }

    if (cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Format email tidak valid.",
      });
    }

    // Validasi fakultas langsung ke master data tabel `faculties` di MySQL
    const matchedFaculty = await Faculty.findOne({
      where: {
        isActive: true,
        [Op.or]: [{ code: cleanFaculty }, { name: cleanFaculty }],
      },
    });
    if (!matchedFaculty) {
      return res.status(400).json({
        success: false,
        message: "Pilihan fakultas tidak ditemukan atau sedang nonaktif.",
      });
    }

    const passwordCheck = validatePasswordStrength(rawPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ email: cleanEmail }, { nim: cleanNim }],
      },
      attributes: ["id"],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "NIM atau email tersebut sudah terdaftar. Silakan gunakan data lain atau masuk ke akun Anda.",
      });
    }

    const hashedPassword = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

    const createdUser = await User.create({
      nim: cleanNim,
      name: cleanName,
      email: cleanEmail,
      whatsapp: waCheck.value,
      facultyId: matchedFaculty.id,
      faculty: matchedFaculty.code,
      password: hashedPassword,
      role: "mahasiswa",
      tokenVersion: 0,
      consentAcceptedAt: new Date(),
    });

    await recordAuditLog({
      req,
      userId: createdUser.id,
      action: "REGISTER",
      entityType: "User",
      entityId: createdUser.id,
      details: { faculty: matchedFaculty.code, role: "mahasiswa" },
    });

    return res.status(201).json({
      success: true,
      message: "Registrasi berhasil! Silakan masuk menggunakan akun baru Anda.",
      data: {
        user: sanitizeUser(createdUser),
      },
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message:
          "NIM atau email tersebut sudah terdaftar. Silakan gunakan data lain atau masuk ke akun Anda.",
      });
    }
    console.error("Error register:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat registrasi.",
    });
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res) {
  try {
    const rawIdentifier =
      req.body?.identifier || req.body?.email || req.body?.nim || "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const cleanIdentifier = String(rawIdentifier).trim();

    if (!cleanIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Email/NIM dan kata sandi wajib diisi.",
      });
    }

    if (cleanIdentifier.length > 150 || password.length > 72) {
      return res.status(401).json({
        success: false,
        message: "Email/NIM atau kata sandi tidak sesuai.",
      });
    }

    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: cleanIdentifier.toLowerCase() },
          { nim: cleanIdentifier },
        ],
      },
    });

    const hashToCompare = user ? user.password : DUMMY_BCRYPT_HASH;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !isMatch) {
      await recordAuditLog({
        req,
        userId: user?.id || null,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user?.id || null,
        details: { identifier: cleanIdentifier.slice(0, 80) },
      });
      return res.status(401).json({
        success: false,
        message: "Email/NIM atau kata sandi tidak sesuai.",
      });
    }

    const token = signUserToken(user);

    await recordAuditLog({
      req,
      userId: user.id,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      details: { role: user.role },
    });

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
 * POST /api/auth/logout
 */
async function logout(req, res) {
  try {
    await User.increment("tokenVersion", {
      by: 1,
      where: { id: req.user.id },
    });

    await recordAuditLog({
      req,
      userId: req.user.id,
      action: "LOGOUT",
      entityType: "User",
      entityId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: "Logout berhasil dan sesi Anda telah diakhiri di server.",
    });
  } catch (error) {
    console.error("Error logout:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal mengakhiri sesi di server.",
    });
  }
}

/**
 * PUT /api/auth/change-password
 */
async function changePassword(req, res) {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === "string"
        ? req.body.currentPassword
        : "";
    const newPassword =
      typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Kata sandi saat ini dan kata sandi baru wajib diisi.",
      });
    }

    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.",
      });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pengguna tidak ditemukan.",
      });
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: "Kata sandi saat ini tidak sesuai.",
      });
    }

    user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.tokenVersion = Number(user.tokenVersion ?? 0) + 1;
    await user.save();

    const freshToken = signUserToken(user);

    await recordAuditLog({
      req,
      userId: user.id,
      action: "CHANGE_PASSWORD",
      entityType: "User",
      entityId: user.id,
    });

    return res.status(200).json({
      success: true,
      message:
        "Kata sandi berhasil diperbarui. Seluruh sesi di perangkat lain telah diakhiri.",
      data: {
        token: freshToken,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    console.error("Error changePassword:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengubah kata sandi.",
    });
  }
}

/**
 * PUT /api/auth/profile
 * Memungkinkan pengguna (Mahasiswa / Admin) memperbarui nama & fakultas profil sendiri.
 */
async function updateProfile(req, res) {
  try {
    const cleanName = String(req.body?.name || "").trim();
    const cleanFaculty = String(req.body?.faculty || "").trim();
    const hasWhatsappInput = req.body?.whatsapp !== undefined;

    if (cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({
        success: false,
        message: "Nama lengkap harus terdiri dari 2 hingga 120 karakter.",
      });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pengguna tidak ditemukan.",
      });
    }

    if (hasWhatsappInput) {
      const waCheck = normalizeWhatsapp(req.body.whatsapp, {
        required: user.role === "mahasiswa",
      });
      if (!waCheck.valid) {
        return res.status(400).json({
          success: false,
          message: waCheck.message,
        });
      }
      user.whatsapp = waCheck.value;
    }

    user.name = cleanName;

    if (user.role === "mahasiswa") {
      if (!cleanFaculty) {
        return res.status(400).json({
          success: false,
          message: "Fakultas wajib dipilih.",
        });
      }
      const matchedFaculty = await Faculty.findOne({
        where: {
          isActive: true,
          [Op.or]: [{ code: cleanFaculty }, { name: cleanFaculty }],
        },
      });
      if (!matchedFaculty) {
        return res.status(400).json({
          success: false,
          message: "Pilihan fakultas tidak ditemukan atau sedang nonaktif.",
        });
      }
      user.facultyId = matchedFaculty.id;
      user.faculty = matchedFaculty.code;
    } else if (cleanFaculty) {
      user.faculty = cleanFaculty.slice(0, 100);
    }

    await user.save();

    await recordAuditLog({
      req,
      userId: user.id,
      action: "UPDATE_PROFILE",
      entityType: "User",
      entityId: user.id,
      details: { name: user.name, faculty: user.faculty },
    });

    return res.status(200).json({
      success: true,
      message: "Profil berhasil diperbarui.",
      data: {
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    console.error("Error updateProfile:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui profil.",
    });
  }
}

/**
 * GET /api/auth/me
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
  logout,
  changePassword,
  updateProfile,
  getMe,
};
