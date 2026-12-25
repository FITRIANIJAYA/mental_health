/**
 * ============================================================================
 * FILE: backend/controllers/adminController.js
 * FUNGSI: Logika bisnis khusus Admin (Unit Kemahasiswaan / Konseling).
 *
 * Seluruh endpoint di controller ini dilindungi `authMiddleware` +
 * `roleMiddleware(["admin"])` sehingga HANYA Admin yang dapat mengubah:
 * 1. Bank Soal (`questions`)
 * 2. Skala Pilihan Jawaban & Skor (`screening_options`)
 * 3. Aturan Penilaian, Pengali & Kategori (`dass_cutoffs`)
 * 4. Teks Rekomendasi per Tingkat Keparahan (`recommendations`)
 * 5. Master Data Fakultas (`faculties`)
 * Serta memantau ringkasan statistik, analitik, dan `audit_logs`.
 * ============================================================================
 */

const bcrypt = require("bcrypt");
const { Op } = require("sequelize");
const { sequelize } = require("../config/db");
const User = require("../models/User");
const Faculty = require("../models/Faculty");
const Question = require("../models/Question");
const ScreeningOption = require("../models/ScreeningOption");
const DassCutoff = require("../models/DassCutoff");
const Recommendation = require("../models/Recommendation");
const ScreeningResult = require("../models/ScreeningResult");
const ScreeningAnswer = require("../models/ScreeningAnswer");
const AuditLog = require("../models/AuditLog");
const {
  BCRYPT_ROUNDS,
  validatePasswordStrength,
  normalizeWhatsapp,
} = require("../config/auth");
const {
  loadDassConfigFromDb,
  interpretSubscale,
} = require("../utils/dass21Calculator");
const { recordAuditLog } = require("../utils/auditLogger");

// Pola validasi format input dan daftar nilai enum yang diizinkan di seluruh endpoint admin
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_REGEX = /^[A-Za-z0-9.\-/]{4,30}$/;

const VALID_CATEGORIES = ["Depresi", "Kecemasan", "Stres", "Umum"];
const VALID_LEVELS = ["normal", "mild", "moderate", "severe", "extremely_severe"];
const VALID_ROLES = ["mahasiswa", "unit_kemahasiswaan", "admin"];
const VALID_FOLLOWUP_STATUSES = [
  "belum_dihubungi",
  "sudah_dihubungi",
  "dalam_pendampingan",
  "selesai",
];
const SEVERITY_ORDER = ["Normal", "Ringan", "Sedang", "Berat", "Sangat Berat"];
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Mengonversi parameter ID (dari `req.params`) menjadi bilangan bulat positif.
 * Mengembalikan `null` jika tidak valid.
 */
function parsePositiveIntId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

// ============================================================================
// 0. RINGKASAN TATA KELOLA SISTEM — KHUSUS ADMIN SISTEM
// ============================================================================

/**
 * GET /api/admin/system-summary
 * Mengambil ringkasan tata kelola sistem untuk dashboard Admin: jumlah akun per peran,
 * jumlah fakultas aktif, total catatan audit log, serta 5 log aktivitas terbaru.
 */
async function getSystemSummary(req, res) {
  try {
    const [
      totalMahasiswa,
      totalKemahasiswaan,
      totalAdmins,
      totalFaculties,
      totalAuditLogs,
      recentLogs,
    ] = await Promise.all([
      User.count({ where: { role: "mahasiswa" } }),
      User.count({ where: { role: "unit_kemahasiswaan" } }),
      User.count({ where: { role: "admin" } }),
      Faculty.count({ where: { isActive: true } }),
      AuditLog.count(),
      AuditLog.findAll({
        order: [["createdAt", "DESC"]],
        limit: 5,
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "email", "role"],
          },
        ],
      }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalMahasiswa,
        totalKemahasiswaan,
        totalAdmins,
        totalUsers: totalMahasiswa + totalKemahasiswaan + totalAdmins,
        totalFaculties,
        totalAuditLogs,
        recentLogs,
      },
    });
  } catch (error) {
    console.error("Error getSystemSummary:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat ringkasan sistem admin.",
    });
  }
}

// ============================================================================
// 1. RINGKASAN & ANALITIK ADMIN
// ============================================================================

/**
 * GET /api/admin/summary
 * Mengambil statistik ringkas untuk dashboard Unit Kemahasiswaan: total partisipan unik,
 * total sesi screening, jumlah soal aktif, jumlah hasil berisiko tinggi (sedang ke atas),
 * serta 5 partisipan screening terbaru beserta status tindak lanjutnya.
 */
async function getSummary(req, res) {
  try {
    const [
      totalParticipants,
      totalScreenings,
      totalQuestions,
      highRiskCount,
      recentRows,
    ] = await Promise.all([
      ScreeningResult.count({ distinct: true, col: "userId" }),
      ScreeningResult.count(),
      Question.count({ where: { isActive: true } }),
      ScreeningResult.count({
        where: {
          level: {
            [Op.in]: ["moderate", "severe", "extremely_severe"],
          },
        },
      }),
      ScreeningResult.findAll({
        order: [["createdAt", "DESC"]],
        limit: 5,
        attributes: [
          "id",
          "userId",
          "faculty",
          "totalScore",
          "subScores",
          "category",
          "level",
          "followUpStatus",
          "followUpNote",
          "followedUpAt",
          "createdAt",
        ],
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "nim", "name", "email", "whatsapp", "faculty"],
          },
        ],
      }),
    ]);

    const recentParticipants = recentRows.map((row) => {
      const r = row.toJSON();
      return {
        id: r.id,
        userId: r.userId || r.user?.id,
        userName: r.user?.name || "Mahasiswa",
        nim: r.user?.nim || "-",
        email: r.user?.email || "-",
        whatsapp: r.user?.whatsapp || null,
        faculty: r.faculty || r.user?.faculty || "Lainnya",
        totalScore: Number(r.totalScore) || 0,
        subScores: r.subScores || null,
        category: r.category || "Normal",
        level: r.level || "normal",
        followUpStatus: r.followUpStatus || "belum_dihubungi",
        followUpNote: r.followUpNote || "",
        followedUpAt: r.followedUpAt || null,
        createdAt: r.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        totalParticipants,
        totalScreenings,
        totalQuestions,
        highRiskCount,
        recentParticipants,
      },
    });
  } catch (error) {
    console.error("Error getSummary:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat ringkasan statistik Unit Kemahasiswaan.",
    });
  }
}

/**
 * GET /api/admin/analytics
 * Menghitung data analitik agregat hasil screening dengan filter opsional fakultas
 * dan rentang tanggal (`startDate`, `endDate` dalam zona waktu WITA/+08:00).
 * Mengembalikan distribusi kategori, distribusi fakultas + rata-rata skor,
 * titik scatter plot, serta daftar peserta lengkap.
 */
async function getAggregateAnalytics(req, res) {
  try {
    const facultyFilter = String(req.query.faculty || "").trim();
    const startDateRaw = String(req.query.startDate || "").trim();
    const endDateRaw = String(req.query.endDate || "").trim();

    // Susun kondisi filter WHERE berdasarkan fakultas dan rentang tanggal (jika diberikan)
    const whereClause = {};
    if (facultyFilter && facultyFilter.toUpperCase() !== "ALL") {
      whereClause.faculty = facultyFilter;
    }

    if (startDateRaw || endDateRaw) {
      const createdAtFilter = {};
      if (startDateRaw) {
        if (!ISO_DATE_REGEX.test(startDateRaw)) {
          return res.status(400).json({
            success: false,
            message: "Format tanggal mulai tidak valid (gunakan YYYY-MM-DD).",
          });
        }
        createdAtFilter[Op.gte] = new Date(`${startDateRaw}T00:00:00.000+08:00`);
      }
      if (endDateRaw) {
        if (!ISO_DATE_REGEX.test(endDateRaw)) {
          return res.status(400).json({
            success: false,
            message: "Format tanggal akhir tidak valid (gunakan YYYY-MM-DD).",
          });
        }
        createdAtFilter[Op.lte] = new Date(`${endDateRaw}T23:59:59.999+08:00`);
      }
      whereClause.createdAt = createdAtFilter;
    }

    const [results, dassConfig] = await Promise.all([
      ScreeningResult.findAll({
        where: whereClause,
        order: [["createdAt", "ASC"]],
        attributes: [
          "id",
          "userId",
          "faculty",
          "totalScore",
          "category",
          "level",
          "subScores",
          "subCategories",
          "followUpStatus",
          "followUpNote",
          "followedUpAt",
          "createdAt",
        ],
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "nim", "name", "email", "whatsapp", "faculty"],
          },
        ],
      }),
      loadDassConfigFromDb(),
    ]);

    // Agregasi hasil screening ke distribusi kategori, fakultas, scatter plot, dan daftar peserta
    const categoryMap = {};
    const facultyMap = {};
    const participantSet = new Set();
    const participants = [];

    const scatterPoints = results.map((row, index) => {
      const r = row.toJSON();
      participantSet.add(r.userId);

      const cat = r.category || "Normal";
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;

      const fac = r.faculty || r.user?.faculty || "Lainnya";
      if (!facultyMap[fac]) {
        facultyMap[fac] = { faculty: fac, count: 0, scoreSum: 0 };
      }
      facultyMap[fac].count += 1;
      facultyMap[fac].scoreSum += Number(r.totalScore) || 0;

      const subScores = r.subScores || { Depresi: 0, Kecemasan: 0, Stres: 0 };
      const subCategories = r.subCategories || {
        Depresi: interpretSubscale("Depresi", subScores.Depresi ?? 0, dassConfig.cutoffs).label,
        Kecemasan: interpretSubscale("Kecemasan", subScores.Kecemasan ?? 0, dassConfig.cutoffs).label,
        Stres: interpretSubscale("Stres", subScores.Stres ?? 0, dassConfig.cutoffs).label,
      };

      participants.push({
        id: r.id,
        userId: r.userId,
        userName: r.user?.name || "Mahasiswa",
        nim: r.user?.nim || "-",
        email: r.user?.email || "-",
        whatsapp: r.user?.whatsapp || null,
        faculty: fac,
        totalScore: Number(r.totalScore) || 0,
        category: cat,
        level: r.level || "normal",
        subScores,
        subCategories,
        followUpStatus: r.followUpStatus || "belum_dihubungi",
        followUpNote: r.followUpNote || "",
        followedUpAt: r.followedUpAt || null,
        createdAt: r.createdAt,
      });

      return {
        sessionIndex: index + 1,
        faculty: fac,
        totalScore: Number(r.totalScore) || 0,
        category: cat,
        subScores,
        subCategories,
        createdAt: r.createdAt,
      };
    });

    // Urutkan daftar peserta dari sesi screening terbaru ke terlama
    participants.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Susun distribusi kategori mengikuti urutan tingkat keparahan baku (Normal -> Sangat Berat)
    const categoryDistribution = SEVERITY_ORDER.filter(
      (cat) => categoryMap[cat] > 0
    ).map((cat) => ({
      category: cat,
      count: categoryMap[cat],
    }));

    Object.entries(categoryMap).forEach(([cat, count]) => {
      if (!SEVERITY_ORDER.includes(cat)) {
        categoryDistribution.push({ category: cat, count });
      }
    });

    const facultyDistribution = Object.values(facultyMap)
      .map((item) => ({
        faculty: item.faculty,
        count: item.count,
        avgScore: item.count > 0 ? item.scoreSum / item.count : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return res.status(200).json({
      success: true,
      data: {
        categoryDistribution,
        facultyDistribution,
        scatterPoints,
        participants,
        totalParticipants: participantSet.size,
        totalScreenings: results.length,
      },
    });
  } catch (error) {
    console.error("Error getAggregateAnalytics:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat data analitik agregat.",
    });
  }
}

// ============================================================================
// 2. CRUD BANK SOAL (`questions`)
// ============================================================================

/**
 * GET /api/admin/questions
 * Mengambil seluruh bank soal kuesioner (aktif maupun nonaktif) berurutan sesuai nomor urut.
 */
async function getQuestions(req, res) {
  try {
    const questions = await Question.findAll({
      order: [
        ["order", "ASC"],
        ["id", "ASC"],
      ],
    });
    return res.status(200).json({ success: true, data: questions });
  } catch (error) {
    console.error("Error getQuestions:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat daftar pertanyaan kuesioner.",
    });
  }
}

/**
 * POST /api/admin/questions
 * Menambahkan pertanyaan kuesioner baru ke tabel `questions` setelah validasi teks,
 * kategori DASS-21, nomor urut (otomatis di akhir jika kosong), dan bobot soal.
 */
async function createQuestion(req, res) {
  try {
    const { text, category = "Stres", order, weight = 1, isActive = true } =
      req.body || {};

    const cleanText = String(text || "").trim();
    if (!cleanText || cleanText.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Teks pertanyaan wajib diisi (maksimal 1000 karakter).",
      });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Kategori tidak valid. Pilihan: ${VALID_CATEGORIES.join(", ")}.`,
      });
    }

    let nextOrder;
    if (order !== undefined && order !== "") {
      const parsedOrder = Number(order);
      if (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 500) {
        return res.status(400).json({
          success: false,
          message: "Nomor urut harus bilangan bulat 1–500.",
        });
      }
      nextOrder = parsedOrder;
    } else {
      nextOrder = (await Question.count()) + 1;
    }

    const parsedWeight = Number(weight);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 10) {
      return res.status(400).json({
        success: false,
        message: "Bobot soal harus angka positif (maksimal 10).",
      });
    }

    const created = await Question.create({
      text: cleanText,
      category,
      order: nextOrder,
      weight: parsedWeight,
      isActive: Boolean(isActive),
    });

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_CREATE_QUESTION",
      entityType: "Question",
      entityId: created.id,
      details: { category, order: nextOrder },
    });

    return res.status(201).json({
      success: true,
      message: "Pertanyaan kuesioner baru berhasil ditambahkan.",
      data: created,
    });
  } catch (error) {
    console.error("Error createQuestion:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal menambahkan pertanyaan kuesioner.",
    });
  }
}

/**
 * PUT /api/admin/questions/:id
 * Memperbarui data pertanyaan kuesioner secara parsial.
 * Menjaga aturan bisnis agar minimal selalu tersisa 1 pertanyaan aktif.
 */
async function updateQuestion(req, res) {
  try {
    const questionId = parsePositiveIntId(req.params.id);
    if (!questionId) {
      return res.status(400).json({ success: false, message: "ID pertanyaan tidak valid." });
    }

    const question = await Question.findByPk(questionId);
    if (!question) {
      return res.status(404).json({ success: false, message: "Pertanyaan tidak ditemukan." });
    }

    const { text, category, order, weight, isActive } = req.body || {};

    if (text !== undefined) {
      const cleanText = String(text).trim();
      if (!cleanText || cleanText.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "Teks pertanyaan wajib diisi (maksimal 1000 karakter).",
        });
      }
      question.text = cleanText;
    }

    if (category !== undefined) {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({
          success: false,
          message: `Kategori tidak valid. Pilihan: ${VALID_CATEGORIES.join(", ")}.`,
        });
      }
      question.category = category;
    }

    if (order !== undefined) {
      const parsedOrder = Number(order);
      if (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 500) {
        return res.status(400).json({
          success: false,
          message: "Nomor urut harus bilangan bulat 1–500.",
        });
      }
      question.order = parsedOrder;
    }

    if (weight !== undefined) {
      const parsedWeight = Number(weight);
      if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 10) {
        return res.status(400).json({
          success: false,
          message: "Bobot soal harus angka positif (maksimal 10).",
        });
      }
      question.weight = parsedWeight;
    }

    if (isActive !== undefined) {
      const nextActive = Boolean(isActive);
      if (!nextActive && question.isActive) {
        const activeCount = await Question.count({ where: { isActive: true } });
        if (activeCount <= 1) {
          return res.status(400).json({
            success: false,
            message: "Minimal harus tersisa satu pertanyaan aktif.",
          });
        }
      }
      question.isActive = nextActive;
    }

    await question.save();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_UPDATE_QUESTION",
      entityType: "Question",
      entityId: question.id,
      details: { category: question.category, isActive: question.isActive },
    });

    return res.status(200).json({
      success: true,
      message: "Pertanyaan kuesioner berhasil diperbarui.",
      data: question,
    });
  } catch (error) {
    console.error("Error updateQuestion:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui pertanyaan kuesioner.",
    });
  }
}

/**
 * DELETE /api/admin/questions/:id
 * Menghapus pertanyaan kuesioner berdasarkan ID, dengan proteksi agar tidak
 * menghapus satu-satunya pertanyaan aktif yang tersisa di sistem.
 */
async function deleteQuestion(req, res) {
  try {
    const questionId = parsePositiveIntId(req.params.id);
    if (!questionId) {
      return res.status(400).json({ success: false, message: "ID pertanyaan tidak valid." });
    }

    const question = await Question.findByPk(questionId);
    if (!question) {
      return res.status(404).json({ success: false, message: "Pertanyaan tidak ditemukan." });
    }

    if (question.isActive) {
      const activeCount = await Question.count({ where: { isActive: true } });
      if (activeCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "Tidak dapat menghapus satu-satunya pertanyaan aktif yang tersisa.",
        });
      }
    }

    await question.destroy();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_DELETE_QUESTION",
      entityType: "Question",
      entityId: questionId,
    });

    return res.status(200).json({
      success: true,
      message: "Pertanyaan berhasil dihapus.",
      data: { id: questionId },
    });
  } catch (error) {
    console.error("Error deleteQuestion:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal menghapus pertanyaan kuesioner.",
    });
  }
}

// ============================================================================
// 3. CRUD SKALA PILIHAN JAWABAN & SKOR (`screening_options`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/options
 * Mengambil seluruh opsi skala jawaban dan nilai skornya dari tabel `screening_options`.
 */
async function getOptions(req, res) {
  try {
    const options = await ScreeningOption.findAll({
      order: [
        ["order", "ASC"],
        ["score", "ASC"],
      ],
    });
    return res.status(200).json({ success: true, data: options });
  } catch (error) {
    console.error("Error getOptions:", error);
    return res.status(500).json({ success: false, message: "Gagal memuat pilihan skor." });
  }
}

/**
 * POST /api/admin/options
 * Menambahkan opsi pilihan jawaban dan nilai skor baru (bilangan bulat 0-20, unik).
 */
async function createOption(req, res) {
  try {
    const { score, label, order, isActive = true } = req.body || {};
    const parsedScore = Number(score);
    const cleanLabel = String(label || "").trim();

    if (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 20) {
      return res.status(400).json({
        success: false,
        message: "Nilai skor harus bilangan bulat antara 0 hingga 20.",
      });
    }
    if (!cleanLabel || cleanLabel.length > 255) {
      return res.status(400).json({
        success: false,
        message: "Label pilihan wajib diisi (maksimal 255 karakter).",
      });
    }

    const nextOrder =
      order !== undefined && Number.isInteger(Number(order)) && Number(order) > 0
        ? Number(order)
        : (await ScreeningOption.count()) + 1;

    const created = await ScreeningOption.create({
      score: parsedScore,
      label: cleanLabel,
      order: nextOrder,
      isActive: Boolean(isActive),
    });

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_CREATE_OPTION",
      entityType: "ScreeningOption",
      entityId: created.id,
      details: { score: parsedScore, label: cleanLabel },
    });

    return res.status(201).json({
      success: true,
      message: "Pilihan skor berhasil ditambahkan.",
      data: created,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Nilai skor tersebut sudah terdaftar.",
      });
    }
    console.error("Error createOption:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan pilihan skor." });
  }
}

/**
 * PUT /api/admin/options/:id
 * Memperbarui skor, label, urutan, atau status aktif opsi jawaban.
 * Menjaga aturan minimal 2 pilihan skor tetap aktif agar kuesioner dapat dijawab.
 */
async function updateOption(req, res) {
  try {
    const optionId = parsePositiveIntId(req.params.id);
    if (!optionId) {
      return res.status(400).json({ success: false, message: "ID pilihan skor tidak valid." });
    }

    const option = await ScreeningOption.findByPk(optionId);
    if (!option) {
      return res.status(404).json({ success: false, message: "Pilihan skor tidak ditemukan." });
    }

    const { score, label, order, isActive } = req.body || {};

    if (score !== undefined) {
      const parsedScore = Number(score);
      if (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 20) {
        return res.status(400).json({
          success: false,
          message: "Nilai skor harus bilangan bulat antara 0 hingga 20.",
        });
      }
      option.score = parsedScore;
    }

    if (label !== undefined) {
      const cleanLabel = String(label).trim();
      if (!cleanLabel || cleanLabel.length > 255) {
        return res.status(400).json({
          success: false,
          message: "Label pilihan wajib diisi (maksimal 255 karakter).",
        });
      }
      option.label = cleanLabel;
    }

    if (order !== undefined) {
      const parsedOrder = Number(order);
      if (!Number.isInteger(parsedOrder) || parsedOrder < 1) {
        return res.status(400).json({ success: false, message: "Urutan harus bilangan bulat positif." });
      }
      option.order = parsedOrder;
    }

    if (isActive !== undefined) {
      const nextActive = Boolean(isActive);
      if (!nextActive && option.isActive) {
        const activeCount = await ScreeningOption.count({ where: { isActive: true } });
        if (activeCount <= 2) {
          return res.status(400).json({
            success: false,
            message: "Minimal harus terdapat 2 pilihan skor yang aktif.",
          });
        }
      }
      option.isActive = nextActive;
    }

    await option.save();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_UPDATE_OPTION",
      entityType: "ScreeningOption",
      entityId: option.id,
      details: { score: option.score, isActive: option.isActive },
    });

    return res.status(200).json({
      success: true,
      message: "Pilihan skor berhasil diperbarui.",
      data: option,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Nilai skor tersebut sudah digunakan pilihan lain.",
      });
    }
    console.error("Error updateOption:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui pilihan skor." });
  }
}

/**
 * DELETE /api/admin/options/:id
 * Menghapus pilihan skor berdasarkan ID, selama masih tersisa minimal 2 pilihan aktif.
 */
async function deleteOption(req, res) {
  try {
    const optionId = parsePositiveIntId(req.params.id);
    if (!optionId) {
      return res.status(400).json({ success: false, message: "ID pilihan skor tidak valid." });
    }

    const option = await ScreeningOption.findByPk(optionId);
    if (!option) {
      return res.status(404).json({ success: false, message: "Pilihan skor tidak ditemukan." });
    }

    if (option.isActive) {
      const activeCount = await ScreeningOption.count({ where: { isActive: true } });
      if (activeCount <= 2) {
        return res.status(400).json({
          success: false,
          message: "Minimal harus tersisa 2 pilihan skor yang aktif.",
        });
      }
    }

    await option.destroy();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_DELETE_OPTION",
      entityType: "ScreeningOption",
      entityId: optionId,
    });

    return res.status(200).json({
      success: true,
      message: "Pilihan skor berhasil dihapus.",
      data: { id: optionId },
    });
  } catch (error) {
    console.error("Error deleteOption:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus pilihan skor." });
  }
}

// ============================================================================
// 4. CRUD ATURAN PENILAIAN, SKOR, & KATEGORI (`dass_cutoffs`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/cutoffs
 * Mengambil seluruh aturan rentang skor (cutoff) DASS-21 yang diurutkan per aspek,
 * tingkat keparahan (`rank`), dan skor minimum.
 */
async function getCutoffs(req, res) {
  try {
    const cutoffs = await DassCutoff.findAll({
      order: [
        ["aspect", "ASC"],
        ["rank", "ASC"],
        ["minScore", "ASC"],
      ],
    });
    return res.status(200).json({ success: true, data: cutoffs });
  } catch (error) {
    console.error("Error getCutoffs:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat aturan penilaian DASS-21.",
    });
  }
}

/**
 * POST /api/admin/cutoffs
 * Menambahkan aturan penilaian cutoff baru (aspek, rentang min-max, label, level,
 * rank keparahan, dan faktor pengali/multiplier DASS-21).
 */
async function createCutoff(req, res) {
  try {
    const {
      aspect,
      minScore,
      maxScore = null,
      label,
      level,
      rank = 0,
      multiplier = 2,
    } = req.body || {};

    if (!VALID_CATEGORIES.includes(aspect)) {
      return res.status(400).json({
        success: false,
        message: `Aspek tidak valid. Pilihan: ${VALID_CATEGORIES.join(", ")}.`,
      });
    }
    if (!VALID_LEVELS.includes(level)) {
      return res.status(400).json({
        success: false,
        message: `Level tidak valid. Pilihan: ${VALID_LEVELS.join(", ")}.`,
      });
    }

    const cleanLabel = String(label || "").trim();
    if (!cleanLabel || cleanLabel.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Label kategori wajib diisi (maksimal 60 karakter).",
      });
    }

    const parsedMin = Number(minScore);
    const parsedMax =
      maxScore === null || maxScore === "" || maxScore === undefined
        ? null
        : Number(maxScore);
    const parsedRank = Number(rank);
    const parsedMult = Number(multiplier);

    if (!Number.isInteger(parsedMin) || parsedMin < 0) {
      return res.status(400).json({ success: false, message: "Skor minimum harus bilangan bulat >= 0." });
    }
    if (parsedMax !== null && (!Number.isInteger(parsedMax) || parsedMax < parsedMin)) {
      return res.status(400).json({
        success: false,
        message: "Skor maksimum harus bilangan bulat >= skor minimum (atau kosong untuk tak terbatas).",
      });
    }
    if (!Number.isInteger(parsedRank) || parsedRank < 0 || parsedRank > 10) {
      return res.status(400).json({ success: false, message: "Rank keparahan harus 0–10." });
    }
    if (!Number.isFinite(parsedMult) || parsedMult <= 0 || parsedMult > 10) {
      return res.status(400).json({ success: false, message: "Pengali skor harus > 0 dan <= 10." });
    }

    const created = await DassCutoff.create({
      aspect,
      minScore: parsedMin,
      maxScore: parsedMax,
      label: cleanLabel,
      level,
      rank: parsedRank,
      multiplier: parsedMult,
    });

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_CREATE_CUTOFF",
      entityType: "DassCutoff",
      entityId: created.id,
      details: { aspect, minScore: parsedMin, maxScore: parsedMax, label: cleanLabel },
    });

    return res.status(201).json({
      success: true,
      message: "Aturan penilaian baru berhasil ditambahkan.",
      data: created,
    });
  } catch (error) {
    console.error("Error createCutoff:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan aturan penilaian." });
  }
}

/**
 * PUT /api/admin/cutoffs/:id
 * Memperbarui aturan cutoff penilaian DASS-21 secara parsial dengan validasi
 * konsistensi rentang skor (`maxScore >= minScore` atau `null` untuk tak terbatas).
 */
async function updateCutoff(req, res) {
  try {
    const cutoffId = parsePositiveIntId(req.params.id);
    if (!cutoffId) {
      return res.status(400).json({ success: false, message: "ID aturan penilaian tidak valid." });
    }

    const cutoff = await DassCutoff.findByPk(cutoffId);
    if (!cutoff) {
      return res.status(404).json({ success: false, message: "Aturan penilaian tidak ditemukan." });
    }

    const { aspect, minScore, maxScore, label, level, rank, multiplier } =
      req.body || {};

    if (aspect !== undefined) {
      if (!VALID_CATEGORIES.includes(aspect)) {
        return res.status(400).json({ success: false, message: "Aspek tidak valid." });
      }
      cutoff.aspect = aspect;
    }

    if (level !== undefined) {
      if (!VALID_LEVELS.includes(level)) {
        return res.status(400).json({ success: false, message: "Level tidak valid." });
      }
      cutoff.level = level;
    }

    if (label !== undefined) {
      const cleanLabel = String(label).trim();
      if (!cleanLabel || cleanLabel.length > 60) {
        return res.status(400).json({ success: false, message: "Label kategori tidak valid." });
      }
      cutoff.label = cleanLabel;
    }

    const nextMin = minScore !== undefined ? Number(minScore) : cutoff.minScore;
    const nextMax =
      maxScore !== undefined
        ? maxScore === null || maxScore === ""
          ? null
          : Number(maxScore)
        : cutoff.maxScore;

    if (!Number.isInteger(nextMin) || nextMin < 0) {
      return res.status(400).json({ success: false, message: "Skor minimum harus bilangan bulat >= 0." });
    }
    if (nextMax !== null && (!Number.isInteger(nextMax) || nextMax < nextMin)) {
      return res.status(400).json({
        success: false,
        message: "Skor maksimum harus >= skor minimum (atau kosong untuk tak terbatas).",
      });
    }
    cutoff.minScore = nextMin;
    cutoff.maxScore = nextMax;

    if (rank !== undefined) {
      const parsedRank = Number(rank);
      if (!Number.isInteger(parsedRank) || parsedRank < 0 || parsedRank > 10) {
        return res.status(400).json({ success: false, message: "Rank keparahan harus 0–10." });
      }
      cutoff.rank = parsedRank;
    }

    if (multiplier !== undefined) {
      const parsedMult = Number(multiplier);
      if (!Number.isFinite(parsedMult) || parsedMult <= 0 || parsedMult > 10) {
        return res.status(400).json({ success: false, message: "Pengali skor harus > 0 dan <= 10." });
      }
      cutoff.multiplier = parsedMult;
    }

    await cutoff.save();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_UPDATE_CUTOFF",
      entityType: "DassCutoff",
      entityId: cutoff.id,
      details: {
        aspect: cutoff.aspect,
        minScore: cutoff.minScore,
        maxScore: cutoff.maxScore,
        label: cutoff.label,
        multiplier: cutoff.multiplier,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Aturan penilaian DASS-21 berhasil diperbarui.",
      data: cutoff,
    });
  } catch (error) {
    console.error("Error updateCutoff:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui aturan penilaian." });
  }
}

/**
 * DELETE /api/admin/cutoffs/:id
 * Menghapus aturan cutoff berdasarkan ID, dengan proteksi agar setiap aspek
 * selalu memiliki minimal 1 aturan kategori tersisa.
 */
async function deleteCutoff(req, res) {
  try {
    const cutoffId = parsePositiveIntId(req.params.id);
    if (!cutoffId) {
      return res.status(400).json({ success: false, message: "ID aturan penilaian tidak valid." });
    }

    const cutoff = await DassCutoff.findByPk(cutoffId);
    if (!cutoff) {
      return res.status(404).json({ success: false, message: "Aturan penilaian tidak ditemukan." });
    }

    const sameAspectCount = await DassCutoff.count({
      where: { aspect: cutoff.aspect },
    });
    if (sameAspectCount <= 1) {
      return res.status(400).json({
        success: false,
        message: `Minimal harus tersisa satu aturan kategori untuk aspek ${cutoff.aspect}.`,
      });
    }

    await cutoff.destroy();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_DELETE_CUTOFF",
      entityType: "DassCutoff",
      entityId: cutoffId,
    });

    return res.status(200).json({
      success: true,
      message: "Aturan penilaian berhasil dihapus.",
      data: { id: cutoffId },
    });
  } catch (error) {
    console.error("Error deleteCutoff:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus aturan penilaian." });
  }
}

// ============================================================================
// 5. CRUD REKOMENDASI TINDAK LANJUT (`recommendations`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/recommendations
 * Mengambil seluruh teks rekomendasi tindak lanjut berdasarkan tingkat keparahan.
 */
async function getRecommendations(req, res) {
  try {
    const rows = await Recommendation.findAll({ order: [["id", "ASC"]] });
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("Error getRecommendations:", error);
    return res.status(500).json({ success: false, message: "Gagal memuat daftar rekomendasi." });
  }
}

/**
 * POST /api/admin/recommendations
 * Menambahkan data rekomendasi baru untuk satu level keparahan tertentu (unik per level).
 */
async function createRecommendation(req, res) {
  try {
    const { level, title, message, actionNote } = req.body || {};
    if (!VALID_LEVELS.includes(level)) {
      return res.status(400).json({
        success: false,
        message: `Level tidak valid. Pilihan: ${VALID_LEVELS.join(", ")}.`,
      });
    }
    const cleanTitle = String(title || "").trim();
    const cleanMessage = String(message || "").trim();
    if (!cleanTitle || cleanTitle.length > 120) {
      return res.status(400).json({
        success: false,
        message: "Judul rekomendasi wajib diisi (maksimal 120 karakter).",
      });
    }
    if (!cleanMessage || cleanMessage.length > 3000) {
      return res.status(400).json({
        success: false,
        message: "Isi teks rekomendasi wajib diisi (maksimal 3000 karakter).",
      });
    }

    const created = await Recommendation.create({
      level,
      title: cleanTitle,
      message: cleanMessage,
      actionNote: String(actionNote || "").trim() || null,
    });

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_CREATE_RECOMMENDATION",
      entityType: "Recommendation",
      entityId: created.id,
      details: { level, title: cleanTitle },
    });

    return res.status(201).json({
      success: true,
      message: "Rekomendasi baru berhasil ditambahkan.",
      data: created,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Rekomendasi untuk level tersebut sudah ada. Silakan edit data yang tersedia.",
      });
    }
    console.error("Error createRecommendation:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan rekomendasi." });
  }
}

/**
 * PUT /api/admin/recommendations/:id
 * Memperbarui judul, isi pesan rekomendasi, atau catatan tindakan (`actionNote`).
 */
async function updateRecommendation(req, res) {
  try {
    const recId = parsePositiveIntId(req.params.id);
    if (!recId) {
      return res.status(400).json({ success: false, message: "ID rekomendasi tidak valid." });
    }

    const rec = await Recommendation.findByPk(recId);
    if (!rec) {
      return res.status(404).json({ success: false, message: "Data rekomendasi tidak ditemukan." });
    }

    const { title, message, actionNote } = req.body || {};

    if (title !== undefined) {
      const cleanTitle = String(title).trim();
      if (!cleanTitle || cleanTitle.length > 120) {
        return res.status(400).json({
          success: false,
          message: "Judul rekomendasi wajib diisi (maksimal 120 karakter).",
        });
      }
      rec.title = cleanTitle;
    }

    if (message !== undefined) {
      const cleanMessage = String(message).trim();
      if (!cleanMessage || cleanMessage.length > 3000) {
        return res.status(400).json({
          success: false,
          message: "Isi teks rekomendasi wajib diisi (maksimal 3000 karakter).",
        });
      }
      rec.message = cleanMessage;
    }

    if (actionNote !== undefined) {
      rec.actionNote = String(actionNote || "").trim() || null;
    }

    await rec.save();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_UPDATE_RECOMMENDATION",
      entityType: "Recommendation",
      entityId: rec.id,
      details: { level: rec.level, title: rec.title },
    });

    return res.status(200).json({
      success: true,
      message: "Teks rekomendasi berhasil diperbarui.",
      data: rec,
    });
  } catch (error) {
    console.error("Error updateRecommendation:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui rekomendasi." });
  }
}

/**
 * DELETE /api/admin/recommendations/:id
 * Menghapus data rekomendasi berdasarkan ID, dengan menjaga minimal tersisa 1 data.
 */
async function deleteRecommendation(req, res) {
  try {
    const recId = parsePositiveIntId(req.params.id);
    if (!recId) {
      return res.status(400).json({ success: false, message: "ID rekomendasi tidak valid." });
    }
    const rec = await Recommendation.findByPk(recId);
    if (!rec) {
      return res.status(404).json({ success: false, message: "Data rekomendasi tidak ditemukan." });
    }

    const totalRecs = await Recommendation.count();
    if (totalRecs <= 1) {
      return res.status(400).json({
        success: false,
        message: "Minimal harus tersisa satu data rekomendasi.",
      });
    }

    await rec.destroy();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_DELETE_RECOMMENDATION",
      entityType: "Recommendation",
      entityId: recId,
      details: { level: rec.level },
    });

    return res.status(200).json({
      success: true,
      message: "Rekomendasi berhasil dihapus.",
      data: { id: recId },
    });
  } catch (error) {
    console.error("Error deleteRecommendation:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus rekomendasi." });
  }
}

// ============================================================================
// 6. CRUD MASTER FAKULTAS (`faculties`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/faculties
 * Mengambil seluruh master data fakultas (aktif maupun nonaktif).
 */
async function getFaculties(req, res) {
  try {
    const rows = await Faculty.findAll({ order: [["name", "ASC"]] });
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("Error getFaculties:", error);
    return res.status(500).json({ success: false, message: "Gagal memuat daftar fakultas." });
  }
}

/**
 * POST /api/admin/faculties
 * Menambahkan master data fakultas baru dengan kode unik dan nama fakultas.
 */
async function createFaculty(req, res) {
  try {
    const { code, name, isActive = true } = req.body || {};
    const cleanCode = String(code || "").trim();
    const cleanName = String(name || "").trim();

    if (!cleanCode || cleanCode.length > 80) {
      return res.status(400).json({ success: false, message: "Kode fakultas wajib diisi (maks 80 karakter)." });
    }
    if (!cleanName || cleanName.length > 120) {
      return res.status(400).json({ success: false, message: "Nama fakultas wajib diisi (maks 120 karakter)." });
    }

    const created = await Faculty.create({
      code: cleanCode,
      name: cleanName,
      isActive: Boolean(isActive),
    });

    await recordAuditLog({
      req,
      action: "ADMIN_CREATE_FACULTY",
      entityType: "Faculty",
      entityId: created.id,
      details: { code: cleanCode, name: cleanName },
    });

    return res.status(201).json({
      success: true,
      message: "Fakultas baru berhasil ditambahkan.",
      data: created,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ success: false, message: "Kode fakultas tersebut sudah terdaftar." });
    }
    console.error("Error createFaculty:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan fakultas." });
  }
}

/**
 * PUT /api/admin/faculties/:id
 * Memperbarui kode, nama, atau status aktif fakultas.
 * Jika kode fakultas berubah, perubahan otomatis disinkronkan ke tabel `users` dan
 * `screening_results` dalam satu transaksi database agar data historis tetap konsisten.
 */
async function updateFaculty(req, res) {
  try {
    const facId = parsePositiveIntId(req.params.id);
    if (!facId) {
      return res.status(400).json({ success: false, message: "ID fakultas tidak valid." });
    }

    const fac = await Faculty.findByPk(facId);
    if (!fac) {
      return res.status(404).json({ success: false, message: "Fakultas tidak ditemukan." });
    }

    const oldCode = fac.code;
    const { code, name, isActive } = req.body || {};
    if (code !== undefined) {
      const cleanCode = String(code).trim();
      if (!cleanCode || cleanCode.length > 80) {
        return res.status(400).json({ success: false, message: "Kode fakultas tidak valid." });
      }
      fac.code = cleanCode;
    }
    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (!cleanName || cleanName.length > 120) {
        return res.status(400).json({ success: false, message: "Nama fakultas tidak valid." });
      }
      fac.name = cleanName;
    }
    if (isActive !== undefined) {
      const nextActive = Boolean(isActive);
      if (!nextActive && fac.isActive) {
        const activeCount = await Faculty.count({ where: { isActive: true } });
        if (activeCount <= 1) {
          return res.status(400).json({
            success: false,
            message: "Minimal harus tersisa satu fakultas aktif.",
          });
        }
      }
      fac.isActive = nextActive;
    }

    // Simpan perubahan fakultas dan sinkronkan kode baru ke tabel terkait secara atomik
    await sequelize.transaction(async (t) => {
      await fac.save({ transaction: t });
      if (oldCode !== fac.code) {
        await User.update(
          { faculty: fac.code },
          { where: { [Op.or]: [{ facultyId: fac.id }, { faculty: oldCode }] }, transaction: t }
        );
        await ScreeningResult.update(
          { faculty: fac.code },
          { where: { faculty: oldCode }, transaction: t }
        );
      }
    });

    await recordAuditLog({
      req,
      action: "ADMIN_UPDATE_FACULTY",
      entityType: "Faculty",
      entityId: fac.id,
      details: { oldCode, code: fac.code, isActive: fac.isActive },
    });

    return res.status(200).json({
      success: true,
      message: "Data fakultas berhasil diperbarui.",
      data: fac,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ success: false, message: "Kode fakultas sudah digunakan." });
    }
    console.error("Error updateFaculty:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui fakultas." });
  }
}

/**
 * DELETE /api/admin/faculties/:id
 * Menghapus master data fakultas, dengan proteksi minimal 1 fakultas tetap aktif.
 */
async function deleteFaculty(req, res) {
  try {
    const facId = parsePositiveIntId(req.params.id);
    if (!facId) {
      return res.status(400).json({ success: false, message: "ID fakultas tidak valid." });
    }

    const fac = await Faculty.findByPk(facId);
    if (!fac) {
      return res.status(404).json({ success: false, message: "Fakultas tidak ditemukan." });
    }

    if (fac.isActive) {
      const activeCount = await Faculty.count({ where: { isActive: true } });
      if (activeCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "Tidak dapat menghapus satu-satunya fakultas aktif.",
        });
      }
    }

    await fac.destroy();

    await recordAuditLog({
      req,
      action: "ADMIN_DELETE_FACULTY",
      entityType: "Faculty",
      entityId: facId,
    });

    return res.status(200).json({
      success: true,
      message: "Fakultas berhasil dihapus.",
      data: { id: facId },
    });
  } catch (error) {
    console.error("Error deleteFaculty:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus fakultas." });
  }
}

// ============================================================================
// 7. LOG AKTIVITAS & KEAMANAN (`audit_logs`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/audit-logs
 * Mengambil daftar log aktivitas keamanan dengan dukungan paginasi (`page`, `limit`
 * maks 200) dan filter jenis aksi (`action`), dilengkapi info pengguna pelakunya.
 */
async function getAuditLogs(req, res) {
  try {
    const rawLimit = Number(req.query.limit) || 50;
    const limit = Math.min(Math.max(rawLimit, 1), 200);
    const rawPage = Number(req.query.page) || 1;
    const page = Math.max(Math.floor(rawPage), 1);
    const offset = (page - 1) * limit;
    const actionFilter = String(req.query.action || "").trim();

    const where =
      actionFilter && actionFilter !== "ALL" ? { action: actionFilter } : {};

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "name", "email", "role"],
        },
      ],
    });

    const totalPages = Math.max(Math.ceil(count / limit), 1);

    return res.status(200).json({
      success: true,
      data: rows,
      pagination: {
        page,
        limit,
        total: count,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Error getAuditLogs:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat log aktivitas keamanan.",
    });
  }
}

// ============================================================================
// 8. CRUD PENGGUNA (`users`) — KHUSUS ADMIN
// ============================================================================

/**
 * GET /api/admin/users
 * Mengambil seluruh daftar akun pengguna beserta jumlah sesi screening yang pernah
 * dilakukan masing-masing pengguna (`screeningsCount`), tanpa menyertakan password.
 */
async function getUsers(req, res) {
  try {
    const users = await User.findAll({
      order: [["createdAt", "DESC"]],
      attributes: [
        "id",
        "nim",
        "name",
        "email",
        "whatsapp",
        "facultyId",
        "faculty",
        "role",
        "consentAcceptedAt",
        "createdAt",
      ],
      include: [
        {
          model: ScreeningResult,
          as: "screeningResults",
          attributes: ["id"],
        },
      ],
    });

    const data = users.map((u) => {
      const plain = u.toJSON();
      return {
        ...plain,
        screeningsCount: Array.isArray(plain.screeningResults)
          ? plain.screeningResults.length
          : 0,
        screeningResults: undefined,
      };
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error getUsers:", error);
    return res.status(500).json({ success: false, message: "Gagal memuat daftar pengguna." });
  }
}

/**
 * POST /api/admin/users
 * Membuat akun pengguna baru oleh Admin (peran `mahasiswa`, `unit_kemahasiswaan`,
 * atau `admin`). Untuk peran mahasiswa, NIM, WhatsApp, dan fakultas aktif wajib valid.
 */
async function createUser(req, res) {
  try {
    const { nim, name, email, whatsapp, faculty, password, role = "mahasiswa" } =
      req.body || {};

    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanRole = VALID_ROLES.includes(role) ? role : "mahasiswa";
    const cleanNim = cleanRole === "mahasiswa" ? String(nim || "").trim() : null;
    const cleanFaculty = String(faculty || "").trim();
    const rawPassword = typeof password === "string" ? password : "";

    if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({ success: false, message: "Nama lengkap wajib diisi (2–120 karakter)." });
    }
    if (!cleanEmail || cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Format email tidak valid." });
    }
    const waCheck = normalizeWhatsapp(whatsapp, {
      required: cleanRole === "mahasiswa",
    });
    if (!waCheck.valid) {
      return res.status(400).json({ success: false, message: waCheck.message });
    }
    if (cleanRole === "mahasiswa") {
      if (!cleanNim || !NIM_REGEX.test(cleanNim)) {
        return res.status(400).json({
          success: false,
          message: "NIM mahasiswa wajib diisi (4–30 karakter huruf/angka tanpa spasi).",
        });
      }
    }

    const pwCheck = validatePasswordStrength(rawPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ success: false, message: pwCheck.message });
    }

    let facultyId = null;
    let finalFaculty =
      cleanFaculty ||
      (cleanRole === "admin"
        ? "Administrator Sistem"
        : cleanRole === "unit_kemahasiswaan"
        ? "Unit Kemahasiswaan"
        : "");
    if (cleanRole === "mahasiswa") {
      const matchedFaculty = await Faculty.findOne({
        where: {
          isActive: true,
          [Op.or]: [{ code: cleanFaculty }, { name: cleanFaculty }],
        },
      });
      if (!matchedFaculty) {
        return res.status(400).json({ success: false, message: "Fakultas mahasiswa wajib dipilih dari daftar aktif." });
      }
      facultyId = matchedFaculty.id;
      finalFaculty = matchedFaculty.code;
    }

    const hashedPassword = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);
    const created = await User.create({
      nim: cleanNim,
      name: cleanName,
      email: cleanEmail,
      whatsapp: waCheck.value,
      facultyId,
      faculty: finalFaculty,
      password: hashedPassword,
      role: cleanRole,
      tokenVersion: 0,
      consentAcceptedAt: cleanRole === "mahasiswa" ? new Date() : null,
    });

    await recordAuditLog({
      req,
      action: "ADMIN_CREATE_USER",
      entityType: "User",
      entityId: created.id,
      details: { role: cleanRole, email: cleanEmail },
    });

    const safe = created.toJSON();
    delete safe.password;
    delete safe.tokenVersion;

    return res.status(201).json({
      success: true,
      message: `Akun ${cleanRole} berhasil ditambahkan.`,
      data: safe,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Email atau NIM tersebut sudah terdaftar.",
      });
    }
    console.error("Error createUser:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan akun pengguna." });
  }
}

/**
 * PUT /api/admin/users/:id
 * Memperbarui profil, peran, atau reset kata sandi pengguna oleh Admin.
 * Melindungi akun admin sendiri agar tidak diturunkan perannya, menjaga minimal
 * 1 admin di sistem, dan menaikkan `tokenVersion` saat sandi di-reset agar sesi lama gugur.
 */
async function updateUser(req, res) {
  try {
    const userId = parsePositiveIntId(req.params.id);
    if (!userId) {
      return res.status(400).json({ success: false, message: "ID pengguna tidak valid." });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Pengguna tidak ditemukan." });
    }

    const { nim, name, email, whatsapp, faculty, role, newPassword } =
      req.body || {};

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (cleanName.length < 2 || cleanName.length > 120) {
        return res.status(400).json({ success: false, message: "Nama lengkap harus 2–120 karakter." });
      }
      user.name = cleanName;
    }

    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 150) {
        return res.status(400).json({ success: false, message: "Format email tidak valid." });
      }
      user.email = cleanEmail;
    }

    if (whatsapp !== undefined) {
      const waCheck = normalizeWhatsapp(whatsapp, { required: false });
      if (!waCheck.valid) {
        return res.status(400).json({ success: false, message: waCheck.message });
      }
      user.whatsapp = waCheck.value;
    }

    // Proteksi peran admin: tidak boleh menurunkan peran diri sendiri atau admin terakhir
    const nextRole = VALID_ROLES.includes(role) ? role : user.role;
    if (user.role === "admin" && nextRole !== "admin") {
      if (user.id === req.user.id) {
        return res.status(400).json({
          success: false,
          message: "Anda tidak dapat menurunkan peran akun Anda sendiri.",
        });
      }
      const adminCount = await User.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "Minimal harus tersisa satu akun Admin di sistem.",
        });
      }
    }
    user.role = nextRole;

    if (nextRole === "mahasiswa") {
      if (nim !== undefined) {
        const cleanNim = String(nim).trim();
        if (!NIM_REGEX.test(cleanNim)) {
          return res.status(400).json({
            success: false,
            message: "Format NIM tidak valid (4–30 karakter tanpa spasi).",
          });
        }
        user.nim = cleanNim;
      }
      if (faculty !== undefined) {
        const cleanFaculty = String(faculty).trim();
        const matchedFaculty = await Faculty.findOne({
          where: {
            isActive: true,
            [Op.or]: [{ code: cleanFaculty }, { name: cleanFaculty }],
          },
        });
        if (!matchedFaculty) {
          return res.status(400).json({ success: false, message: "Fakultas tidak ditemukan atau nonaktif." });
        }
        user.facultyId = matchedFaculty.id;
        user.faculty = matchedFaculty.code;
      }
    } else {
      user.nim = null;
      user.facultyId = null;
      if (faculty !== undefined) {
        const defaultUnit =
          nextRole === "unit_kemahasiswaan"
            ? "Unit Kemahasiswaan"
            : "Administrator Sistem";
        user.faculty = String(faculty).trim().slice(0, 100) || defaultUnit;
      }
    }

    // Jika admin mengisi kata sandi baru, hash ulang dan naikkan `tokenVersion` untuk mencabut sesi lama
    if (typeof newPassword === "string" && newPassword.length > 0) {
      const pwCheck = validatePasswordStrength(newPassword);
      if (!pwCheck.valid) {
        return res.status(400).json({ success: false, message: pwCheck.message });
      }
      user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      user.tokenVersion = Number(user.tokenVersion ?? 0) + 1;
    }

    await user.save();

    await recordAuditLog({
      req,
      action: "ADMIN_UPDATE_USER",
      entityType: "User",
      entityId: user.id,
      details: {
        role: user.role,
        passwordResetByAdmin: Boolean(newPassword),
      },
    });

    const safe = user.toJSON();
    delete safe.password;
    delete safe.tokenVersion;

    return res.status(200).json({
      success: true,
      message: "Data pengguna berhasil diperbarui.",
      data: safe,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Email atau NIM tersebut sudah digunakan akun lain.",
      });
    }
    console.error("Error updateUser:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui pengguna." });
  }
}

/**
 * DELETE /api/admin/users/:id
 * Menghapus akun pengguna berdasarkan ID. Melarang penghapusan akun sendiri
 * serta melarang penghapusan satu-satunya akun Admin yang tersisa di sistem.
 */
async function deleteUser(req, res) {
  try {
    const userId = parsePositiveIntId(req.params.id);
    if (!userId) {
      return res.status(400).json({ success: false, message: "ID pengguna tidak valid." });
    }
    if (userId === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "Anda tidak dapat menghapus akun Anda sendiri.",
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Pengguna tidak ditemukan." });
    }

    if (user.role === "admin") {
      const adminCount = await User.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "Tidak dapat menghapus satu-satunya akun Admin.",
        });
      }
    }

    await user.destroy();

    await recordAuditLog({
      req,
      action: "ADMIN_DELETE_USER",
      entityType: "User",
      entityId: userId,
      details: { role: user.role, email: user.email },
    });

    return res.status(200).json({
      success: true,
      message: "Akun pengguna berhasil dihapus.",
      data: { id: userId },
    });
  } catch (error) {
    console.error("Error deleteUser:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus pengguna." });
  }
}

// ============================================================================
// 9. DETAIL & HAPUS HASIL SCREENING (`screening_results` + `screening_answers`)
// ============================================================================

/**
 * GET /api/admin/screenings/:id
 * Mengambil detail satu hasil screening lengkap dengan identitas mahasiswa
 * dan rincian jawaban per pertanyaan (`answerDetails`).
 */
async function getScreeningDetail(req, res) {
  try {
    const resultId = parsePositiveIntId(req.params.id);
    if (!resultId) {
      return res.status(400).json({ success: false, message: "ID hasil screening tidak valid." });
    }

    const row = await ScreeningResult.findByPk(resultId, {
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "nim", "name", "email", "whatsapp", "faculty"],
        },
        {
          model: ScreeningAnswer,
          as: "answerDetails",
          attributes: [
            "id",
            "questionId",
            "questionCategory",
            "questionText",
            "score",
          ],
        },
      ],
    });

    if (!row) {
      return res.status(404).json({ success: false, message: "Hasil screening tidak ditemukan." });
    }

    return res.status(200).json({ success: true, data: row });
  } catch (error) {
    console.error("Error getScreeningDetail:", error);
    return res.status(500).json({ success: false, message: "Gagal memuat detail hasil screening." });
  }
}

/**
 * DELETE /api/admin/screenings/:id
 * Menghapus satu data hasil screening berdasarkan ID dan mencatatnya ke audit log.
 */
async function deleteScreening(req, res) {
  try {
    const resultId = parsePositiveIntId(req.params.id);
    if (!resultId) {
      return res.status(400).json({ success: false, message: "ID hasil screening tidak valid." });
    }

    const row = await ScreeningResult.findByPk(resultId);
    if (!row) {
      return res.status(404).json({ success: false, message: "Hasil screening tidak ditemukan." });
    }

    await row.destroy();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_DELETE_SCREENING",
      entityType: "ScreeningResult",
      entityId: resultId,
    });

    return res.status(200).json({
      success: true,
      message: "Data hasil screening berhasil dihapus.",
      data: { id: resultId },
    });
  } catch (error) {
    console.error("Error deleteScreening:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus hasil screening." });
  }
}

/**
 * PATCH /api/admin/screenings/:id/follow-up
 * Memperbarui status dan catatan tindak lanjut konseling untuk satu hasil screening,
 * sekaligus mencatat waktu tindak lanjut (`followedUpAt`) dan petugas (`followedUpBy`).
 */
async function updateScreeningFollowUp(req, res) {
  try {
    const resultId = parsePositiveIntId(req.params.id);
    if (!resultId) {
      return res.status(400).json({
        success: false,
        message: "ID hasil screening tidak valid.",
      });
    }

    const row = await ScreeningResult.findByPk(resultId);
    if (!row) {
      return res.status(404).json({
        success: false,
        message: "Data hasil screening tidak ditemukan.",
      });
    }

    const { followUpStatus, followUpNote } = req.body || {};
    if (!VALID_FOLLOWUP_STATUSES.includes(followUpStatus)) {
      return res.status(400).json({
        success: false,
        message: `Status tindak lanjut tidak valid. Pilihan: ${VALID_FOLLOWUP_STATUSES.join(", ")}.`,
      });
    }

    const cleanNote = String(followUpNote ?? "").trim();
    if (cleanNote.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Catatan tindak lanjut maksimal 1000 karakter.",
      });
    }

    row.followUpStatus = followUpStatus;
    row.followUpNote = cleanNote || null;
    row.followedUpAt = followUpStatus === "belum_dihubungi" ? null : new Date();
    row.followedUpBy = req.user.id;
    await row.save();

    await recordAuditLog({
      req,
      action: "KEMAHASISWAAN_UPDATE_FOLLOWUP",
      entityType: "ScreeningResult",
      entityId: row.id,
      details: { followUpStatus },
    });

    return res.status(200).json({
      success: true,
      message: "Status tindak lanjut konseling berhasil diperbarui.",
      data: {
        id: row.id,
        followUpStatus: row.followUpStatus,
        followUpNote: row.followUpNote || "",
        followedUpAt: row.followedUpAt,
        followedUpBy: row.followedUpBy,
      },
    });
  } catch (error) {
    console.error("Error updateScreeningFollowUp:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui status tindak lanjut konseling.",
    });
  }
}

// ============================================================================
// 10. PEMANTAUAN DATA & RIWAYAT MAHASISWA YANG SUDAH TES (READ-ONLY)
//     KHUSUS UNIT KEMAHASISWAAN — Mahasiswa yang belum tes TIDAK ditampilkan
// ============================================================================

/**
 * GET /api/admin/students-monitoring
 * Menampilkan daftar pemantauan mahasiswa khusus Unit Kemahasiswaan (read-only).
 * Hanya menyertakan mahasiswa yang sudah pernah mengikuti screening (>= 1 sesi),
 * menghitung selisih skor dengan tes sebelumnya (`scoreDelta`), serta ringkasan risiko.
 */
async function getStudentsMonitoring(req, res) {
  try {
    const [students, allResults] = await Promise.all([
      User.findAll({
        where: { role: "mahasiswa" },
        order: [["createdAt", "DESC"]],
        attributes: [
          "id",
          "nim",
          "name",
          "email",
          "whatsapp",
          "faculty",
          "consentAcceptedAt",
          "createdAt",
        ],
      }),
      ScreeningResult.findAll({
        order: [["createdAt", "DESC"]],
        attributes: [
          "id",
          "userId",
          "faculty",
          "totalScore",
          "maxScore",
          "subScores",
          "subCategories",
          "category",
          "level",
          "followUpStatus",
          "followUpNote",
          "followedUpAt",
          "createdAt",
        ],
      }),
    ]);

    // Kelompokkan seluruh hasil screening berdasarkan `userId` (urutan sudah DESC dari query)
    const resultsByUser = new Map();
    for (const row of allResults) {
      const r = row.toJSON();
      if (!resultsByUser.has(r.userId)) {
        resultsByUser.set(r.userId, []);
      }
      resultsByUser.get(r.userId).push(r);
    }

    const highRiskLevels = new Set(["moderate", "severe", "extremely_severe"]);
    let highRiskStudentsCount = 0;
    let totalScreenings = 0;

    // Hanya tampilkan mahasiswa yang SUDAH pernah melakukan tes screening (>= 1 sesi)
    const data = [];
    for (const s of students) {
      const st = s.toJSON();
      const list = resultsByUser.get(st.id) || [];
      if (list.length === 0) {
        continue;
      }

      const latestScreening = list[0];
      const prevScreening = list[1] || null;
      const scoreDelta = prevScreening
        ? Number(latestScreening.totalScore) - Number(prevScreening.totalScore)
        : null;

      totalScreenings += list.length;
      if (highRiskLevels.has(latestScreening.level)) {
        highRiskStudentsCount += 1;
      }

      data.push({
        ...st,
        totalScreenings: list.length,
        latestScreening,
        scoreDelta,
      });
    }

    // Urutkan berdasarkan aktivitas screening paling baru
    data.sort(
      (a, b) =>
        new Date(b.latestScreening.createdAt) -
        new Date(a.latestScreening.createdAt)
    );

    return res.status(200).json({
      success: true,
      data: {
        students: data,
        summary: {
          totalTestedStudents: data.length,
          totalScreenings,
          highRiskStudentsCount,
          normalMildStudentsCount: data.length - highRiskStudentsCount,
        },
      },
    });
  } catch (error) {
    console.error("Error getStudentsMonitoring:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat daftar pemantauan mahasiswa.",
    });
  }
}

/**
 * GET /api/admin/students-monitoring/:studentId
 * Mengambil profil mahasiswa beserta seluruh riwayat screening-nya secara lengkap
 * untuk halaman detail pemantauan Unit Kemahasiswaan (menolak jika belum pernah tes).
 */
async function getStudentMonitoringDetail(req, res) {
  try {
    const studentId = parsePositiveIntId(req.params.studentId);
    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "ID mahasiswa tidak valid.",
      });
    }

    const student = await User.findOne({
      where: { id: studentId, role: "mahasiswa" },
      attributes: [
        "id",
        "nim",
        "name",
        "email",
        "whatsapp",
        "faculty",
        "consentAcceptedAt",
        "createdAt",
      ],
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Data mahasiswa tidak ditemukan.",
      });
    }

    const screenings = await ScreeningResult.findAll({
      where: { userId: studentId },
      order: [["createdAt", "DESC"]],
      attributes: [
        "id",
        "faculty",
        "rawTotalScore",
        "totalScore",
        "maxScore",
        "rawSubScores",
        "subScores",
        "subCategories",
        "category",
        "level",
        "recommendation",
        "answersCount",
        "followUpStatus",
        "followUpNote",
        "followedUpAt",
        "createdAt",
      ],
    });

    // Akun mahasiswa yang belum pernah mengikuti tes tidak ditampilkan di Unit Kemahasiswaan
    if (screenings.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Mahasiswa ini belum memiliki riwayat screening.",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        student: student.toJSON(),
        screenings,
      },
    });
  } catch (error) {
    console.error("Error getStudentMonitoringDetail:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat detail riwayat pemantauan mahasiswa.",
    });
  }
}

module.exports = {
  getSystemSummary,
  getSummary,
  getAggregateAnalytics,
  getStudentsMonitoring,
  getStudentMonitoringDetail,
  getQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  getOptions,
  createOption,
  updateOption,
  deleteOption,
  getCutoffs,
  createCutoff,
  updateCutoff,
  deleteCutoff,
  getRecommendations,
  createRecommendation,
  updateRecommendation,
  deleteRecommendation,
  getFaculties,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  getAuditLogs,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getScreeningDetail,
  deleteScreening,
  updateScreeningFollowUp,
};
