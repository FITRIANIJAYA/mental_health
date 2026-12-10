/**
 * ============================================================================
 * FILE: backend/middleware/roleMiddleware.js
 * FUNGSI: Middleware pembatas hak akses berdasarkan peran (Role-Based Access Control).
 *
 * Dipasang SETELAH `authMiddleware` untuk memastikan:
 * - Rute khusus mahasiswa hanya boleh diakses pengguna ber-role "mahasiswa".
 * - Rute khusus admin hanya boleh diakses pengguna ber-role "admin".
 *
 * @param {string[]} allowedRoles - Daftar role yang diizinkan, misal: ["admin"]
 * ============================================================================
 */
function roleMiddleware(allowedRoles = []) {
  return (req, res, next) => {
    // Jika `req.user` belum ada, artinya pengguna belum melewati proses login
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Autentikasi diperlukan.",
      });
    }

    // Cek apakah role pengguna termasuk dalam daftar role yang diperbolehkan
    if (
      Array.isArray(allowedRoles) &&
      allowedRoles.length > 0 &&
      !allowedRoles.includes(req.user.role)
    ) {
      // Status 403 (Forbidden): sudah login, tapi tidak punya izin ke fitur ini
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki izin untuk mengakses fitur ini.",
      });
    }

    // Lolos pemeriksaan peran -> lanjutkan ke controller
    return next();
  };
}

module.exports = roleMiddleware;
