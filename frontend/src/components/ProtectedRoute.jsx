/**
 * ============================================================================
 * FILE: frontend/src/components/ProtectedRoute.jsx
 * FUNGSI: Komponen penjaga rute (Route Guard) berbasis login dan peran (role).
 *
 * Digunakan di `App.jsx` untuk membungkus halaman khusus Mahasiswa atau Admin:
 * 1. Saat sesi masih dicek -> tampilkan layar loading.
 * 2. Jika belum login -> pindahkan otomatis ke `/login`.
 * 3. Jika sudah login tapi role tidak sesuai (misal mahasiswa mencoba buka
 *    halaman admin) -> pindahkan kembali ke dashboard sesuai role masing-masing.
 * 4. Jika lolos semua cek -> tampilkan halaman tujuan (`children`).
 * ============================================================================
 */

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  // 1. Tampilkan indikator loading saat status autentikasi sedang diperiksa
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

  // 2. Jika belum login, arahkan ke halaman Login dan simpan lokasi asal
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Validasi Role: Jika role user tidak diizinkan mengakses halaman ini,
  // arahkan kembali ke dashboard sesuai role masing-masing
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const redirectPath =
      user.role === "admin" ? "/admin/dashboard" : "/mahasiswa/dashboard";
    return <Navigate to={redirectPath} replace />;
  }

  // 4. Jika lolos validasi login dan role, tampilkan children (atau Outlet untuk nested routes)
  return children ? children : <Outlet />;
};

export default ProtectedRoute;
