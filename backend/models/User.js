/**
 * ============================================================================
 * FILE: backend/models/User.js
 * FUNGSI: Definisi struktur tabel `users` di database MySQL.
 *
 * Model ini merepresentasikan seluruh pengguna sistem:
 * - Mahasiswa: memiliki NIM, nama, email, fakultas, dan role = "mahasiswa".
 * - Admin (Unit Kemahasiswaan): login dengan email dan role = "admin" (tanpa NIM).
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const User = sequelize.define(
  "User",
  {
    // ID unik otomatis (Primary Key) untuk setiap pengguna
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Nomor Induk Mahasiswa (boleh kosong untuk Admin, namun harus unik jika diisi)
    nim: {
      type: DataTypes.STRING(30),
      allowNull: true,
      unique: true,
    },
    // Nama lengkap pengguna
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    // Alamat email pengguna (wajib, unik, dan divalidasi berformat email)
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    // Nama fakultas mahasiswa (atau unit kerja untuk admin)
    faculty: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    // Password yang sudah di-hash menggunakan bcrypt (tidak pernah disimpan polos)
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    // Peran pengguna untuk mengatur hak akses: "mahasiswa" atau "admin"
    role: {
      type: DataTypes.ENUM("mahasiswa", "admin"),
      allowNull: false,
      defaultValue: "mahasiswa",
    },
  },
  {
    tableName: "users", // Nama tabel fisik di MySQL
    timestamps: true, // Otomatis membuat kolom `createdAt` dan `updatedAt`
  }
);

module.exports = User;
