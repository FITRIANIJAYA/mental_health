/**
 * ============================================================================
 * FILE: frontend/src/pages/NotFoundPage.jsx
 * FUNGSI: Halaman 404 mandiri (standalone, tanpa Navbar/Sidebar/Footer aplikasi)
 *         untuk URL yang tidak tersedia maupun URL di luar hak akses pengguna.
 * ============================================================================
 */

import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardPathByRole } from "../utils/roleUtils";

const NotFoundPage = () => {
  const { user } = useAuth();
  const homePath = user ? getDashboardPathByRole(user.role) : "/";

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "404 — Halaman Tidak Ditemukan";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100 px-6 py-12 select-none">
      <div className="max-w-md w-full text-center">
        <p className="text-7xl sm:text-8xl font-black tracking-tight text-slate-200 leading-none mb-4">
          404
        </p>

        <div className="h-px w-16 bg-slate-700 mx-auto mb-6" />

        <h1 className="text-xl sm:text-2xl font-bold text-white mb-2">
          Halaman Tidak Ditemukan
        </h1>

        <p className="text-sm text-slate-400 leading-relaxed mb-8">
          Halaman yang Anda minta tidak tersedia atau tidak dapat ditemukan di
          server ini.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to={homePath}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-white hover:bg-slate-200 transition"
          >
            {user ? "Kembali ke Dashboard" : "Kembali ke Beranda"}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
