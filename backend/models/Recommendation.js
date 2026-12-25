/**
 * ============================================================================
 * FILE: backend/models/Recommendation.js
 * FUNGSI: Definisi tabel `recommendations` untuk menyimpan teks rekomendasi
 *         tindak lanjut per tingkat keparahan DASS-21 (normal s.d. sangat berat).
 *         Hanya Admin yang dapat mengubah isi rekomendasi pada tabel ini.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Recommendation = sequelize.define(
  "Recommendation",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Kode level unik sesuai klasifikasi `dass_cutoffs`
    level: {
      type: DataTypes.ENUM(
        "normal",
        "mild",
        "moderate",
        "severe",
        "extremely_severe"
      ),
      allowNull: false,
      unique: true,
    },
    // Judul singkat kategori / tingkat keparahan
    title: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    // Isi teks rekomendasi tindak lanjut yang ditampilkan pada hasil screening
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    // Catatan tambahan / kontak layanan pendampingan (opsional)
    actionNote: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "recommendations",
    timestamps: true,
  }
);

module.exports = Recommendation;
