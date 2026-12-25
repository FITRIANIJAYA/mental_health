/**
 * ============================================================================
 * FILE: backend/models/Question.js
 * FUNGSI: Definisi struktur tabel `questions` di database MySQL.
 *
 * Model ini menyimpan butir-butir pernyataan instrumen screening (standar
 * DASS-21: Depresi, Kecemasan, Stres, atau Umum) yang dapat dikelola
 * (tambah, ubah, aktifkan/nonaktifkan, hapus) oleh Admin.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Question = sequelize.define(
  "Question",
  {
    // ID unik otomatis (Primary Key) untuk setiap pertanyaan
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Teks pernyataan yang akan dibaca dan dijawab oleh mahasiswa
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    // Subskala / aspek psikologis yang diukur oleh pernyataan ini
    category: {
      type: DataTypes.ENUM("Depresi", "Kecemasan", "Stres", "Umum"),
      allowNull: false,
      defaultValue: "Stres",
    },
    // Nomor urut tampilan pertanyaan saat mahasiswa mengerjakan tes
    order: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    },
    // Bobot pengali skor untuk pernyataan ini (standar DASS-21 = 1)
    weight: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 1,
    },
    // Penanda apakah pertanyaan aktif ditampilkan ke mahasiswa (true) atau disembunyikan (false)
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "questions", // Nama tabel fisik di MySQL
    timestamps: true, // Otomatis menyimpan waktu dibuat (`createdAt`) dan diubah (`updatedAt`)
    indexes: [{ name: "idx_questions_active_order", fields: ["isActive", "order"] }],
  }
);

module.exports = Question;
