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
const Faculty = require("./Faculty");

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
    // Nomor WhatsApp aktif (wajib saat registrasi mahasiswa untuk tindak lanjut konseling)
    whatsapp: {
      type: DataTypes.STRING(25),
      allowNull: true,
    },
    // Foreign Key ke master data tabel `faculties` (opsional untuk Admin)
    facultyId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: Faculty,
        key: "id",
      },
      onDelete: "SET NULL",
    },
    // Nama/kode fakultas mahasiswa (atau unit kerja untuk admin)
    faculty: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    // Password yang sudah di-hash menggunakan bcrypt (tidak pernah disimpan polos)
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    // Peran pengguna untuk mengatur hak akses: "mahasiswa", "unit_kemahasiswaan", atau "admin"
    role: {
      type: DataTypes.ENUM("mahasiswa", "unit_kemahasiswaan", "admin"),
      allowNull: false,
      defaultValue: "mahasiswa",
    },
    // Versi token JWT: dinaikkan saat logout / ganti password agar token lama otomatis hangus
    tokenVersion: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    // Waktu persetujuan Informed Consent (kebijakan privasi layanan konseling) oleh mahasiswa
    consentAcceptedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "users", // Nama tabel fisik di MySQL
    timestamps: true, // Otomatis membuat kolom `createdAt` dan `updatedAt`
    indexes: [
      { name: "idx_users_role", fields: ["role"] },
      { name: "idx_users_faculty_id", fields: ["facultyId"] },
    ],
  }
);

Faculty.hasMany(User, { foreignKey: "facultyId", as: "users" });
User.belongsTo(Faculty, { foreignKey: "facultyId", as: "facultyRef" });

module.exports = User;
