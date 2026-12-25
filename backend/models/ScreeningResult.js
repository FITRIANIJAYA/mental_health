/**
 * ============================================================================
 * FILE: backend/models/ScreeningResult.js
 * FUNGSI: Definisi struktur tabel `screening_results` di database MySQL.
 *
 * Model ini menyimpan hasil setiap sesi screening DASS-21 yang dikerjakan
 * mahasiswa, termasuk skor mentah, skor x2 per subskala, kategori per subskala,
 * total skor, kategori indikasi tertinggi, serta rekomendasi tindak lanjut.
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const User = require("./User");

const ScreeningResult = sequelize.define(
  "ScreeningResult",
  {
    // ID unik otomatis (Primary Key) untuk setiap hasil screening
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Foreign Key yang merujuk ke ID mahasiswa pada tabel `users`
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "CASCADE", // Jika akun user dihapus, hasil screening-nya ikut terhapus
    },
    // Fakultas mahasiswa saat mengerjakan tes (dipakai untuk statistik agregat per fakultas)
    faculty: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    // Jumlah skor mentah seluruh jawaban sebelum dikalikan 2 (rentang standar 0 - 63)
    rawTotalScore: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    // Total skor skala DASS-42 (rawTotalScore x 2, rentang standar 0 - 126)
    totalScore: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    // Skor maksimal yang mungkin dicapai berdasarkan jumlah soal yang dijawab
    maxScore: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 126,
    },
    // Objek JSON berisi skor mentah per subskala, misal: { Depresi: 5, Kecemasan: 3, Stres: 6 }
    rawSubScores: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
    // Objek JSON berisi skor x2 per subskala (setara DASS-42), misal: { Depresi: 10, ... }
    subScores: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
    // Objek JSON berisi label kategori tiap subskala, misal: { Depresi: "Ringan", ... }
    subCategories: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
    // Kategori tingkat indikasi tertinggi dari seluruh subskala (Normal/Ringan/Sedang/Berat/Sangat Berat)
    category: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "Normal",
    },
    // Kode level internal untuk mempermudah warna badge & logika ("normal", "mild", "moderate", "severe", "extremely_severe")
    level: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "normal",
    },
    // Pesan saran/rekomendasi tindak lanjut sesuai level hasil screening
    recommendation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Daftar jawaban mentah mahasiswa dalam format JSON (array of { questionId, score })
    answers: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    // Total jumlah pertanyaan yang dijawab pada sesi screening ini
    answersCount: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    // Status tindak lanjut pendampingan oleh Unit Kemahasiswaan (via WA/Email/konseling)
    followUpStatus: {
      type: DataTypes.ENUM(
        "belum_dihubungi",
        "sudah_dihubungi",
        "dalam_pendampingan",
        "selesai"
      ),
      allowNull: false,
      defaultValue: "belum_dihubungi",
    },
    // Catatan singkat konselor Unit Kemahasiswaan (hanya tampil di Unit Kemahasiswaan)
    followUpNote: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Waktu terakhir status tindak lanjut diperbarui
    followedUpAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // ID petugas Unit Kemahasiswaan yang terakhir memperbarui tindak lanjut
    followedUpBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "SET NULL",
    },
  },
  {
    tableName: "screening_results", // Nama tabel fisik di MySQL
    timestamps: true, // Otomatis menyimpan waktu tes (`createdAt`) dan pembaruan (`updatedAt`)
    indexes: [
      { name: "idx_sr_created_at", fields: ["createdAt"] },
      { name: "idx_sr_faculty", fields: ["faculty"] },
      { name: "idx_sr_level", fields: ["level"] },
      { name: "idx_sr_followup_status", fields: ["followUpStatus"] },
    ],
  }
);

// Relasi antar tabel: Satu User (mahasiswa) bisa memiliki banyak ScreeningResult
User.hasMany(ScreeningResult, { foreignKey: "userId", as: "screeningResults" });
// Setiap satu ScreeningResult dimiliki oleh satu User
ScreeningResult.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = ScreeningResult;
