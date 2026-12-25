/**
 * ============================================================================
 * FILE: backend/models/Faculty.js
 * FUNGSI: Definisi tabel `faculties` (Master Data Fakultas Universitas).
 *         Dikelola khusus oleh Admin dan dipakai pada form registrasi & filter.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Faculty = sequelize.define(
  "Faculty",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Kode/nama singkat fakultas (disimpan juga di users.faculty & screening_results.faculty)
    code: {
      type: DataTypes.STRING(80),
      allowNull: false,
      unique: true,
    },
    // Nama tampilan lengkap fakultas pada dropdown UI
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "faculties",
    timestamps: true,
  }
);

module.exports = Faculty;
