/**
 * ============================================================================
 * FILE: frontend/src/components/ProtectedRoute.jsx
 * FUNGSI: Penjaga rute ketat berbasis autentikasi dan peran (RBAC).
 *
 * Jika pengguna belum login ATAU mencoba mengakses halaman di luar hak
 * akses perannya (mis. mahasiswa / unit kemahasiswaan membuka `/admin/*`),
 * langsung tampilkan halaman **404 Halaman Tidak Ditemukan** tanpa
 * membocorkan keberadaan halaman tersebut.
 * ============================================================================
 */

import { Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotFoundPage from "../pages/NotFoundPage";

// Props: `children` (halaman yang dilindungi), `allowedRoles` (daftar peran yang diizinkan mengakses rute)
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, loading } = useAuth();

  // 1. Tampilkan indikator loading saat status sesi sedang diverifikasi
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">
            Memverifikasi sesi Anda...
          </p>
        </div>
      </div>
    );
  }

  // 2. Jika belum login -> tampilkan 404 agar URL terlindungi tidak terungkap
  if (!user) {
    return <NotFoundPage />;
  }

  // 3. Jika peran tidak sesuai -> tampilkan 404 (di luar hak akses pengguna)
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <NotFoundPage />;
  }

  // 4. Lolos pemeriksaan -> tampilkan halaman tujuan
  return children ? children : <Outlet />;
};

export default ProtectedRoute;
