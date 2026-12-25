/**
 * ============================================================================
 * FILE: backend/models/ScreeningAnswer.js
 * FUNGSI: Definisi tabel `screening_answers` (normalisasi 3NF detail jawaban
 *         per butir soal untuk setiap sesi screening mahasiswa).
 *
 * Relasi Foreign Key:
 * - `screeningResultId` -> `screening_results.id` (ON DELETE CASCADE)
 * - `questionId`        -> `questions.id` (ON DELETE SET NULL agar riwayat aman)
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const ScreeningResult = require("./ScreeningResult");
const Question = require("./Question");

const ScreeningAnswer = sequelize.define(
  "ScreeningAnswer",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Foreign Key ke sesi hasil screening
    screeningResultId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: ScreeningResult,
        key: "id",
      },
      onDelete: "CASCADE",
    },
    // Foreign Key ke butir pertanyaan DASS-21
    questionId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: Question,
        key: "id",
      },
      onDelete: "SET NULL",
    },
    // Snapshot aspek & teks soal saat dijawab (menjaga integritas historis bila soal diedit/dihapus)
    questionCategory: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    questionText: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Nilai skor yang dipilih mahasiswa (mengacu pada `screening_options.score`)
    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "screening_answers",
    timestamps: true,
  }
);

// Relasi Sequelize antar tabel
ScreeningResult.hasMany(ScreeningAnswer, {
  foreignKey: "screeningResultId",
  as: "answerDetails",
});
ScreeningAnswer.belongsTo(ScreeningResult, {
  foreignKey: "screeningResultId",
  as: "screeningResult",
});

Question.hasMany(ScreeningAnswer, {
  foreignKey: "questionId",
  as: "screeningAnswers",
});
ScreeningAnswer.belongsTo(Question, {
  foreignKey: "questionId",
  as: "question",
});

module.exports = ScreeningAnswer;
