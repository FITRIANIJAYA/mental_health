/**
 * ============================================================================
 * FILE: backend/models/DassCutoff.js
 * FUNGSI: Definisi tabel `dass_cutoffs` untuk menyimpan aturan penilaian,
 *         rentang skor (minScore - maxScore), pengali (multiplier), label
 *         kategori, dan peringkat keparahan DASS-21 per subskala.
 *         Hanya Admin yang dapat mengubah data pada tabel ini.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const DassCutoff = sequelize.define(
  "DassCutoff",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Subskala/aspek DASS-21 yang dinilai
    aspect: {
      type: DataTypes.ENUM("Depresi", "Kecemasan", "Stres", "Umum"),
      allowNull: false,
    },
    // Batas bawah skor (inklusif) setelah dikalikan multiplier
    minScore: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    // Batas atas skor (inklusif); NULL berarti tak terbatas (>= minScore)
    maxScore: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    // Label kategori yang ditampilkan ke pengguna (mis. Normal, Ringan, Sedang, Berat, Sangat Berat)
    label: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    // Kode level internal yang terhubung dengan tabel `recommendations`
    level: {
      type: DataTypes.ENUM(
        "normal",
        "mild",
        "moderate",
        "severe",
        "extremely_severe"
      ),
      allowNull: false,
    },
    // Urutan keparahan (0 = terendah, 4 = tertinggi) untuk menentukan kategori tertinggi
    rank: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    // Pengali skor subskala (standar resmi DASS-21 = 2 agar setara DASS-42)
    multiplier: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 2,
    },
  },
  {
    tableName: "dass_cutoffs",
    timestamps: true,
    indexes: [{ name: "idx_cutoffs_aspect", fields: ["aspect"] }],
  }
);

module.exports = DassCutoff;
