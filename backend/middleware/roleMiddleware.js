/**
 * ============================================================================
 * FILE: backend/middleware/roleMiddleware.js
 * FUNGSI: Middleware pembatas hak akses berdasarkan peran (RBAC).
 *
 * Jika peran pengguna tidak termasuk dalam `allowedRoles`, sistem mengembalikan
 * status **404 (Halaman / Endpoint Tidak Ditemukan)** agar keberadaan endpoint
 * milik peran lain tidak terungkap, sekaligus mencatat upaya akses tersebut
 * ke tabel `audit_logs`.
 * ============================================================================
 */

const { recordAuditLog } = require("../utils/auditLogger");

/**
 * Factory middleware untuk pembatasan hak akses berbasis peran (Role-Based Access Control).
 * Harus dipasang SETELAH `authMiddleware` karena bergantung pada `req.user`.
 *
 * @param {string[]} [allowedRoles=[]] - Daftar peran yang diizinkan (mis. `["admin"]`, `["mahasiswa"]`)
 * @returns {import("express").RequestHandler} Middleware Express pemeriksa peran
 */
function roleMiddleware(allowedRoles = []) {
  return (req, res, next) => {
    // Pastikan pengguna sudah melewati proses autentikasi terlebih dahulu
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Autentikasi diperlukan.",
      });
    }

    // Jika daftar peran dibatasi dan peran pengguna saat ini tidak termasuk di dalamnya
    if (
      Array.isArray(allowedRoles) &&
      allowedRoles.length > 0 &&
      !allowedRoles.includes(req.user.role)
    ) {
      // Catat upaya akses rute di luar wewenang ke audit_logs secara asinkron
      recordAuditLog({
        req,
        userId: req.user.id,
        action: "UNAUTHORIZED_ROUTE_ACCESS",
        entityType: "Route",
        entityId: `${req.method} ${req.originalUrl}`.slice(0, 60),
        details: {
          userRole: req.user.role,
          requiredRoles: allowedRoles,
        },
      });

      // Kembalikan 404 (bukan 403) agar keberadaan endpoint milik peran lain tersamarkan
      return res.status(404).json({
        success: false,
        message: "Halaman atau endpoint tidak ditemukan.",
      });
    }

    // Peran sesuai: izinkan request melanjutkan ke handler/controller tujuan
    return next();
  };
}

module.exports = roleMiddleware;
