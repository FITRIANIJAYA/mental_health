/**
 * ============================================================================
 * FILE: backend/controllers/screeningController.js
 * FUNGSI: Logika bisnis untuk seluruh aktivitas screening mahasiswa
 *         menggunakan database MySQL (Sequelize).
 *
 * Mencakup:
 * 1. Mengambil daftar pertanyaan DASS-21 yang berstatus aktif.
 * 2. Memvalidasi jawaban, menghitung skor DASS-21 di server, dan menyimpan hasil.
 * 3. Mengambil daftar riwayat screening milik mahasiswa yang sedang login.
 * 4. Mengambil detail satu hasil screening tertentu milik mahasiswa tersebut.
 * ============================================================================
 */

const Question = require("../models/Question");
const ScreeningResult = require("../models/ScreeningResult");
const { calculateDass21 } = require("../utils/dass21Calculator");

/**
 * GET /api/screening/questions
 * Mengambil seluruh daftar pertanyaan kuesioner yang aktif, diurutkan sesuai nomor urut (`order`).
 */
async function getActiveQuestions(req, res) {
  try {
    const questions = await Question.findAll({
      where: { isActive: true }, // Hanya ambil pertanyaan yang diaktifkan Admin
      order: [
        ["order", "ASC"],
        ["id", "ASC"],
      ],
      attributes: ["id", "order", "text", "category", "weight", "isActive"],
    });

    return res.status(200).json({
      success: true,
      data: questions,
    });
  } catch (error) {
    console.error("Error getActiveQuestions:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat daftar pertanyaan kuesioner.",
    });
  }
}

/**
 * POST /api/screening/submit
 * Menerima jawaban kuesioner mahasiswa, melakukan kalkulasi skor DASS-21 (x2)
 * di sisi server agar hasil tidak bisa dimanipulasi, menyimpan ke database,
 * lalu mengembalikan objek hasil lengkapnya.
 */
async function submitScreening(req, res) {
  try {
    const { answers } = req.body || {};

    // Pastikan jawaban dikirim berupa array dan tidak kosong
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Jawaban kuesioner wajib diisi.",
      });
    }

    // Ambil seluruh pertanyaan aktif dari database sebagai acuan validasi
    const activeQuestions = await Question.findAll({
      where: { isActive: true },
      order: [
        ["order", "ASC"],
        ["id", "ASC"],
      ],
    });

    if (activeQuestions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Belum ada pertanyaan screening aktif yang tersedia.",
      });
    }

    // Validasi setiap skor jawaban: wajib bilangan bulat 0, 1, 2, atau 3 (skala Likert DASS-21)
    const answerMap = new Map();
    for (const item of answers) {
      const qId = String(item?.questionId ?? "");
      const numScore = Number(item?.score);
      if (
        !qId ||
        !Number.isInteger(numScore) ||
        numScore < 0 ||
        numScore > 3
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Format jawaban tidak valid. Setiap jawaban harus bernilai 0 hingga 3.",
        });
      }
      answerMap.set(qId, numScore);
    }

    // Pastikan seluruh pertanyaan aktif telah dijawab (tidak ada yang terlewat)
    const missingQuestions = activeQuestions.filter(
      (q) => !answerMap.has(String(q.id))
    );
    if (missingQuestions.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Harap lengkapi seluruh pertanyaan (${
          activeQuestions.length - missingQuestions.length
        }/${activeQuestions.length} terjawab).`,
      });
    }

    // Susun ulang jawaban secara rapi sesuai urutan pertanyaan aktif
    const normalizedAnswers = activeQuestions.map((q) => ({
      questionId: q.id,
      category: q.category,
      score: answerMap.get(String(q.id)),
    }));

    // Hitung skor mentah, skor x2, kategori per subskala, dan rekomendasi
    const calculated = calculateDass21(activeQuestions, normalizedAnswers);

    // Simpan hasil perhitungan ke tabel `screening_results`
    const saved = await ScreeningResult.create({
      userId: req.user.id,
      faculty: req.user.faculty || "Lainnya",
      rawTotalScore: calculated.rawTotalScore,
      totalScore: calculated.totalScore,
      maxScore: calculated.maxScore,
      rawSubScores: calculated.rawSubScores,
      subScores: calculated.subScores,
      subCategories: calculated.subCategories,
      category: calculated.category,
      level: calculated.level,
      recommendation: calculated.recommendation,
      answers: normalizedAnswers,
      answersCount: normalizedAnswers.length,
    });

    return res.status(201).json({
      success: true,
      message: "Screening berhasil diselesaikan dan skor telah dikalkulasi.",
      data: saved,
    });
  } catch (error) {
    console.error("Error submitScreening:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengkalkulasi dan menyimpan hasil screening.",
    });
  }
}

/**
 * GET /api/screening/history
 * Mengambil seluruh riwayat hasil screening milik mahasiswa yang sedang login,
 * diurutkan dari yang paling baru (`createdAt DESC`).
 */
async function getHistory(req, res) {
  try {
    const results = await ScreeningResult.findAll({
      where: { userId: req.user.id }, // Filter ketat: hanya data milik user sendiri
      order: [["createdAt", "DESC"]],
      attributes: [
        "id",
        "userId",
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
        "createdAt",
      ],
    });

    return res.status(200).json({
      success: true,
      data: results,
    });
  } catch (error) {
    console.error("Error getHistory:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat riwayat screening Anda.",
    });
  }
}

/**
 * GET /api/screening/history/:id
 * Mengambil detail satu hasil screening tertentu.
 * Memastikan hasil tersebut benar-benar milik mahasiswa yang sedang login (`userId: req.user.id`).
 */
async function getResultById(req, res) {
  try {
    const result = await ScreeningResult.findOne({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Hasil screening tidak ditemukan.",
      });
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error getResultById:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat detail hasil screening.",
    });
  }
}

module.exports = {
  getActiveQuestions,
  submitScreening,
  getHistory,
  getResultById,
};
