/**
 * ============================================================================
 * FILE: backend/models/AuditLog.js
 * FUNGSI: Definisi tabel `audit_logs` untuk mencatat aktivitas keamanan dan
 *         administrasi (login berhasil/gagal, logout, ganti/reset sandi,
 *         submit screening, serta perubahan konfigurasi DASS-21 oleh Admin).
 * ============================================================================
 */

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const User = require("./User");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    // Foreign Key ke pelaku aktivitas (NULL jika gagal login akun tidak dikenal)
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "SET NULL",
    },
    // Kode jenis aksi (mis. LOGIN_SUCCESS, LOGIN_FAILED, ADMIN_UPDATE_CUTOFF)
    action: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    // Entitas target yang dipengaruhi (mis. User, Question, DassCutoff, Recommendation)
    entityType: {
      type: DataTypes.STRING(60),
      allowNull: true,
    },
    // ID entitas target
    entityId: {
      type: DataTypes.STRING(60),
      allowNull: true,
    },
    // Alamat IP & info browser klien
    ipAddress: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    // Metadata ringkas (TIDAK pernah menyimpan kata sandi atau token mentah)
    details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  },
  {
    tableName: "audit_logs",
    timestamps: true,
    updatedAt: false, // Log bersifat historis (append-only)
    indexes: [
      { name: "idx_audit_action", fields: ["action"] },
      { name: "idx_audit_created_at", fields: ["createdAt"] },
    ],
  }
);

User.hasMany(AuditLog, { foreignKey: "userId", as: "auditLogs" });
AuditLog.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = AuditLog;
