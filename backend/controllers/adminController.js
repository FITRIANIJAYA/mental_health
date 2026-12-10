/**
 * ============================================================================
 * FILE: backend/controllers/adminController.js
 * FUNGSI: Logika bisnis khusus Admin (Unit Kemahasiswaan / Konseling)
 *         menggunakan database MySQL (Sequelize).
 *
 * Mencakup:
 * 1. Ringkasan statistik agregat + 5 pengisi terbaru (`getSummary`).
 * 2. Analitik agregat + titik data Scatter Plot + daftar nama mahasiswa
 *    yang telah mengisi screening (`getAggregateAnalytics`).
 * 3. Pengelolaan bank soal kuesioner / CRUD (`getQuestions`, `createQuestion`,
 *    `updateQuestion`, `deleteQuestion`).
 * ============================================================================
 */

const { Op } = require("sequelize");
const User = require("../models/User");
const Question = require("../models/Question");
const ScreeningResult = require("../models/ScreeningResult");
const { interpretSubscale } = require("../utils/dass21Calculator");

// Daftar kategori subskala yang diperbolehkan untuk pertanyaan
const VALID_CATEGORIES = ["Depresi", "Kecemasan", "Stres", "Umum"];
// Urutan baku tingkat keparahan dari terendah ke tertinggi (untuk mengurutkan grafik)
const SEVERITY_ORDER = ["Normal", "Ringan", "Sedang", "Berat", "Sangat Berat"];

/**
 * GET /api/admin/summary
 * Mengambil 4 angka ringkasan utama serta 5 pengisi screening terbaru untuk Dashboard Admin.
 */
async function getSummary(req, res) {
  try {
    const [
      totalStudents,
      totalScreenings,
      totalQuestions,
      highRiskCount,
      recentRows,
    ] = await Promise.all([
      User.count({ where: { role: "mahasiswa" } }), // Jumlah mahasiswa terdaftar
      ScreeningResult.count(), // Total seluruh sesi screening yang pernah dikerjakan
      Question.count({ where: { isActive: true } }), // Jumlah soal aktif saat ini
      ScreeningResult.count({
        where: {
          category: {
            // Sesi dengan kategori Sedang, Berat, atau Sangat Berat (perlu perhatian)
            [Op.in]: ["Sedang", "Berat", "Sangat Berat"],
          },
        },
      }),
      // Ambil 5 sesi screening paling baru beserta identitas mahasiswa pengisinya
      ScreeningResult.findAll({
        order: [["createdAt", "DESC"]],
        limit: 5,
        attributes: ["id", "faculty", "totalScore", "category", "createdAt"],
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "nim", "name", "email", "faculty"],
          },
        ],
      }),
    ]);

    const recentParticipants = recentRows.map((row) => {
      const r = row.toJSON();
      return {
        id: r.id,
        userName: r.user?.name || "Mahasiswa",
        nim: r.user?.nim || "-",
        email: r.user?.email || "-",
        faculty: r.faculty || r.user?.faculty || "Lainnya",
        totalScore: Number(r.totalScore) || 0,
        category: r.category || "Normal",
        createdAt: r.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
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
      message: "Gagal memuat ringkasan statistik admin.",
    });
  }
}

/**
 * GET /api/admin/analytics?faculty=...
 * Mengolah data analitik agregat, titik Scatter Plot per Kategori,
 * serta daftar nama mahasiswa yang telah mengisi screening.
 * Mendukung filter fakultas melalui query string `?faculty=...`.
 */
async function getAggregateAnalytics(req, res) {
  try {
    // Jika admin memilih fakultas tertentu (selain "ALL"), saring data berdasarkan fakultas tsb
    const facultyFilter = String(req.query.faculty || "").trim();
    const whereClause =
      facultyFilter && facultyFilter.toUpperCase() !== "ALL"
        ? { faculty: facultyFilter }
        : {};

    // Ambil seluruh hasil screening yang cocok beserta data profil mahasiswa pengisinya
    const results = await ScreeningResult.findAll({
      where: whereClause,
      order: [["createdAt", "ASC"]],
      attributes: [
        "id",
        "userId",
        "faculty",
        "totalScore",
        "category",
        "subScores",
        "subCategories",
        "createdAt",
      ],
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "nim", "name", "email", "faculty"],
        },
      ],
    });

    const categoryMap = {}; // Penghitung jumlah sesi per kategori (Normal, Ringan, dst.)
    const facultyMap = {}; // Penghitung jumlah sesi & total skor per fakultas
    const participantSet = new Set(); // Set untuk menghitung jumlah mahasiswa unik
    const participants = []; // Daftar rinci mahasiswa yang telah mengisi screening

    // Ubah setiap baris hasil screening menjadi titik data grafik & entri daftar pengisi
    const scatterPoints = results.map((row, index) => {
      const r = row.toJSON();
      participantSet.add(r.userId);

      // Akumulasi jumlah per kategori
      const cat = r.category || "Normal";
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;

      // Akumulasi jumlah dan total skor per fakultas (untuk hitung rata-rata)
      const fac = r.faculty || r.user?.faculty || "Lainnya";
      if (!facultyMap[fac]) {
        facultyMap[fac] = { faculty: fac, count: 0, scoreSum: 0 };
      }
      facultyMap[fac].count += 1;
      facultyMap[fac].scoreSum += Number(r.totalScore) || 0;

      // Pastikan subScores dan subCategories tersedia (hitung ulang jika data lama belum punya)
      const subScores = r.subScores || { Depresi: 0, Kecemasan: 0, Stres: 0 };
      const subCategories = r.subCategories || {
        Depresi: interpretSubscale("Depresi", subScores.Depresi ?? 0).label,
        Kecemasan: interpretSubscale("Kecemasan", subScores.Kecemasan ?? 0).label,
        Stres: interpretSubscale("Stres", subScores.Stres ?? 0).label,
      };

      const userName = r.user?.name || "Mahasiswa";
      const userNim = r.user?.nim || "-";
      const userEmail = r.user?.email || "-";

      // Simpan ke daftar pengisi screening untuk tabel Admin
      participants.push({
        id: r.id,
        userId: r.userId,
        userName,
        nim: userNim,
        email: userEmail,
        faculty: fac,
        totalScore: Number(r.totalScore) || 0,
        category: cat,
        subScores,
        subCategories,
        createdAt: r.createdAt,
      });

      // Kembalikan titik data untuk Scatter Plot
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

    // Urutkan daftar pengisi dari yang paling baru mengisi
    participants.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Susun distribusi kategori sesuai urutan keparahan baku (Normal -> Sangat Berat)
    const categoryDistribution = SEVERITY_ORDER.filter(
      (cat) => categoryMap[cat] > 0
    ).map((cat) => ({
      category: cat,
      count: categoryMap[cat],
    }));

    // Sertakan juga jika ada kategori lain di luar daftar baku
    Object.entries(categoryMap).forEach(([cat, count]) => {
      if (!SEVERITY_ORDER.includes(cat)) {
        categoryDistribution.push({ category: cat, count });
      }
    });

    // Hitung rata-rata skor tiap fakultas dan urutkan dari fakultas dengan partisipasi terbanyak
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

/**
 * GET /api/admin/questions
 * Mengambil seluruh butir pertanyaan (baik yang aktif maupun nonaktif) untuk dikelola admin.
 */
async function getQuestions(req, res) {
  try {
    const questions = await Question.findAll({
      order: [
        ["order", "ASC"],
        ["id", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: questions,
    });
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
 * Menambahkan butir pertanyaan kuesioner baru ke database.
 */
async function createQuestion(req, res) {
  try {
    const { text, category = "Stres", order, weight = 1, isActive = true } =
      req.body || {};

    // Pastikan teks pertanyaan tidak kosong
    const cleanText = String(text || "").trim();
    if (!cleanText) {
      return res.status(400).json({
        success: false,
        message: "Teks pertanyaan tidak boleh kosong.",
      });
    }

    // Validasi kategori; jika tidak valid, gunakan default "Stres"
    const cleanCategory = VALID_CATEGORIES.includes(category)
      ? category
      : "Stres";

    // Jika nomor urut tidak diisi, otomatis taruh di urutan paling belakang
    const nextOrder =
      order !== undefined && Number(order) > 0
        ? Number(order)
        : (await Question.count()) + 1;

    const created = await Question.create({
      text: cleanText,
      category: cleanCategory,
      order: nextOrder,
      weight: Number(weight) > 0 ? Number(weight) : 1,
      isActive: Boolean(isActive),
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
 * Memperbarui isi, kategori, urutan, bobot, atau status aktif pertanyaan berdasarkan ID.
 */
async function updateQuestion(req, res) {
  try {
    const question = await Question.findByPk(req.params.id);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Pertanyaan tidak ditemukan.",
      });
    }

    const { text, category, order, weight, isActive } = req.body || {};

    // Hanya perbarui kolom yang dikirimkan oleh frontend
    if (text !== undefined) {
      const cleanText = String(text).trim();
      if (!cleanText) {
        return res.status(400).json({
          success: false,
          message: "Teks pertanyaan tidak boleh kosong.",
        });
      }
      question.text = cleanText;
    }

    if (category !== undefined && VALID_CATEGORIES.includes(category)) {
      question.category = category;
    }

    if (order !== undefined && Number(order) > 0) {
      question.order = Number(order);
    }

    if (weight !== undefined && Number(weight) > 0) {
      question.weight = Number(weight);
    }

    if (isActive !== undefined) {
      question.isActive = Boolean(isActive);
    }

    await question.save();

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
 * Menghapus permanen satu butir pertanyaan kuesioner berdasarkan ID.
 */
async function deleteQuestion(req, res) {
  try {
    const question = await Question.findByPk(req.params.id);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Pertanyaan tidak ditemukan.",
      });
    }

    await question.destroy();

    return res.status(200).json({
      success: true,
      message: "Pertanyaan berhasil dihapus.",
      data: { id: Number(req.params.id) },
    });
  } catch (error) {
    console.error("Error deleteQuestion:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal menghapus pertanyaan kuesioner.",
    });
  }
}

module.exports = {
  getSummary,
  getAggregateAnalytics,
  getQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
};
