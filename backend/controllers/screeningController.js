/**
 * ============================================================================
 * FILE: backend/controllers/screeningController.js
 * FUNGSI: Logika bisnis untuk seluruh aktivitas screening mahasiswa
 *         menggunakan konfigurasi DASS-21 dinamis dari MySQL (`questions`,
 *         `screening_options`, `dass_cutoffs`, `recommendations`) serta
 *         menyimpan detail jawaban ter-normalisasi ke `screening_answers`.
 * ============================================================================
 */

const { sequelize } = require("../config/db");
const Question = require("../models/Question");
const ScreeningResult = require("../models/ScreeningResult");
const ScreeningAnswer = require("../models/ScreeningAnswer");
const {
  loadDassConfigFromDb,
  calculateDass21,
  buildNormTable,
} = require("../utils/dass21Calculator");
const { recordAuditLog } = require("../utils/auditLogger");

function parsePositiveIntId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * GET /api/screening/config
 * Mengembalikan konfigurasi instrumen DASS-21 aktif (pilihan jawaban, norma cutoff,
 * dan rekomendasi) untuk tampilan mahasiswa secara read-only.
 */
async function getScreeningConfig(req, res) {
  try {
    const config = await loadDassConfigFromDb();
    return res.status(200).json({
      success: true,
      data: {
        options: config.options.map((o) => ({
          id: o.id,
          value: o.score,
          score: o.score,
          label: o.label,
          order: o.order,
        })),
        cutoffs: config.cutoffs,
        normTable: buildNormTable(config.cutoffs),
        recommendations: config.recommendations,
      },
    });
  } catch (error) {
    console.error("Error getScreeningConfig:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat konfigurasi instrumen DASS-21.",
    });
  }
}

/**
 * GET /api/screening/questions
 */
async function getActiveQuestions(req, res) {
  try {
    const questions = await Question.findAll({
      where: { isActive: true },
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
 * Memvalidasi jawaban berdasarkan `questions` & `screening_options` aktif di MySQL,
 * menghitung skor menggunakan aturan `dass_cutoffs` & `recommendations` dari DB,
 * lalu menyimpan ke `screening_results` DAN `screening_answers` dalam satu transaksi.
 */
async function submitScreening(req, res) {
  try {
    const { answers } = req.body || {};

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Jawaban kuesioner wajib diisi.",
      });
    }

    const [activeQuestions, dassConfig] = await Promise.all([
      Question.findAll({
        where: { isActive: true },
        order: [
          ["order", "ASC"],
          ["id", "ASC"],
        ],
      }),
      loadDassConfigFromDb(),
    ]);

    if (activeQuestions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Belum ada pertanyaan screening aktif yang tersedia.",
      });
    }

    const activeIdSet = new Set(activeQuestions.map((q) => String(q.id)));
    const allowedScores =
      dassConfig.options.length > 0
        ? new Set(dassConfig.options.map((o) => Number(o.score)))
        : new Set([0, 1, 2, 3]);
    const allowedScoresText = [...allowedScores].sort((a, b) => a - b).join(", ");

    const answerMap = new Map();
    for (const item of answers) {
      const qId = String(item?.questionId ?? "").trim();
      const numScore = Number(item?.score);
      if (
        !qId ||
        !activeIdSet.has(qId) ||
        answerMap.has(qId) ||
        !Number.isInteger(numScore) ||
        !allowedScores.has(numScore)
      ) {
        return res.status(400).json({
          success: false,
          message: `Format jawaban tidak valid. Pastikan seluruh ID pertanyaan sesuai, tidak duplikat, dan bernilai salah satu dari: ${allowedScoresText}.`,
        });
      }
      answerMap.set(qId, numScore);
    }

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

    const normalizedAnswers = activeQuestions.map((q) => ({
      questionId: q.id,
      category: q.category,
      text: q.text,
      score: answerMap.get(String(q.id)),
    }));

    const calculated = calculateDass21(
      activeQuestions,
      normalizedAnswers,
      dassConfig
    );

    // Simpan ke `screening_results` & `screening_answers` secara atomik (transaction)
    const saved = await sequelize.transaction(async (t) => {
      const createdResult = await ScreeningResult.create(
        {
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
          answers: normalizedAnswers.map((a) => ({
            questionId: a.questionId,
            category: a.category,
            score: a.score,
          })),
          answersCount: normalizedAnswers.length,
        },
        { transaction: t }
      );

      await ScreeningAnswer.bulkCreate(
        normalizedAnswers.map((a) => ({
          screeningResultId: createdResult.id,
          questionId: a.questionId,
          questionCategory: a.category,
          questionText: a.text,
          score: a.score,
        })),
        { transaction: t }
      );

      return createdResult;
    });

    await recordAuditLog({
      req,
      userId: req.user.id,
      action: "SCREENING_SUBMIT",
      entityType: "ScreeningResult",
      entityId: saved.id,
      details: { answersCount: normalizedAnswers.length },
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
 */
async function getHistory(req, res) {
  try {
    const results = await ScreeningResult.findAll({
      where: { userId: req.user.id },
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
 */
async function getResultById(req, res) {
  try {
    const resultId = parsePositiveIntId(req.params.id);
    if (!resultId) {
      return res.status(400).json({
        success: false,
        message: "ID hasil screening tidak valid.",
      });
    }

    const result = await ScreeningResult.findOne({
      where: {
        id: resultId,
        userId: req.user.id,
      },
      include: [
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

/**
 * DELETE /api/screening/history/:id
 * Memungkinkan mahasiswa menghapus satu riwayat screening miliknya sendiri.
 */
async function deleteResultById(req, res) {
  try {
    const resultId = parsePositiveIntId(req.params.id);
    if (!resultId) {
      return res.status(400).json({
        success: false,
        message: "ID hasil screening tidak valid.",
      });
    }

    const result = await ScreeningResult.findOne({
      where: {
        id: resultId,
        userId: req.user.id,
      },
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Hasil screening tidak ditemukan.",
      });
    }

    await result.destroy();

    await recordAuditLog({
      req,
      userId: req.user.id,
      action: "SCREENING_DELETE_OWN",
      entityType: "ScreeningResult",
      entityId: resultId,
    });

    return res.status(200).json({
      success: true,
      message: "Riwayat screening berhasil dihapus.",
      data: { id: resultId },
    });
  } catch (error) {
    console.error("Error deleteResultById:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal menghapus riwayat screening.",
    });
  }
}

module.exports = {
  getScreeningConfig,
  getActiveQuestions,
  submitScreening,
  getHistory,
  getResultById,
  deleteResultById,
};
