/**
 * ============================================================================
 * FILE: backend/models/ScreeningOption.js
 * FUNGSI: Definisi tabel `screening_options` untuk menyimpan pilihan jawaban
 *         beserta nilai skor skala Likert DASS-21 (default 0, 1, 2, 3).
 *         Hanya Admin yang dapat mengubah data pada tabel ini.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const ScreeningOption = sequelize.define(
  "ScreeningOption",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Nilai skor numerik pilihan jawaban (standar DASS-21: 0, 1, 2, 3)
    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    // Label teks pilihan jawaban yang tampil ke mahasiswa
    label: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    // Urutan tampilan pilihan jawaban
    order: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "screening_options",
    timestamps: true,
  }
);

module.exports = ScreeningOption;
