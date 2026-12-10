/**
 * ============================================================================
 * FILE: frontend/src/components/Navbar.jsx
 * FUNGSI: Bilah navigasi atas (top navigation bar) yang responsif untuk
 *         tampilan desktop maupun mobile (menu hamburger).
 *
 * Menu yang ditampilkan otomatis menyesuaikan status & peran pengguna:
 * - Guest (belum login): Beranda, Masuk, Registrasi.
 * - Mahasiswa: Dashboard, Test Screening, Riwayat & Grafik Skor, Logout.
 * - Admin: Dashboard Admin, Analitik Agregat, Kelola Pertanyaan, Logout.
 * ============================================================================
 */

import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "./BrandLogo";

const Navbar = () => {
  const { user, logout } = useAuth(); // Ambil info pengguna & fungsi logout dari AuthContext
  const location = useLocation(); // Untuk mendeteksi URL halaman yang sedang aktif
  const navigate = useNavigate(); // Untuk mengarahkan halaman secara programatis
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // State buka/tutup menu HP

  // Fungsi Logout sesuai alur flowchart -> akhiri sesi & kembali ke Halaman Guest ("/")
  const handleLogout = () => {
    logout();
    setIsMobileMenuOpen(false);
    navigate("/", { replace: true });
  };

  // Helper untuk memberi sorotan warna hijau-teal pada tautan menu yang sedang aktif
  const isActive = (path) =>
    location.pathname === path
      ? "text-teal-700 font-semibold bg-teal-50"
      : "text-slate-600 hover:text-teal-600 hover:bg-slate-50";

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo & Nama Aplikasi */}
          <div className="flex items-center">
            <Link
              to={
                !user
                  ? "/"
                  : user.role === "admin"
                    ? "/admin/dashboard"
                    : "/mahasiswa/dashboard"
              }
              className="flex items-center gap-2.5"
            >
              <BrandLogo size="md" />
              <div>
                <span className="text-lg font-bold text-slate-800 tracking-tight block leading-none">
                  MentalCare
                </span>
                <span className="text-xs text-slate-500">
                  Screening Kesehatan Mental
                </span>
              </div>
            </Link>
          </div>

          {/* Menu Desktop */}
          <div className="hidden md:flex items-center space-x-2">
            {/* 1. MODE GUEST (Belum Login) */}
            {!user && (
              <>
                <Link
                  to="/"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive("/")}`}
                >
                  Beranda
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-teal-700 hover:bg-teal-50 transition"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition"
                >
                  Registrasi
                </Link>
              </>
            )}

            {/* 2. MODE MAHASISWA */}
            {user && user.role === "mahasiswa" && (
              <>
                <Link
                  to="/mahasiswa/dashboard"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/mahasiswa/dashboard"
                  )}`}
                >
                  Dashboard
                </Link>
                <Link
                  to="/mahasiswa/screening"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/mahasiswa/screening"
                  )}`}
                >
                  Test Screening
                </Link>
                <Link
                  to="/mahasiswa/riwayat"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/mahasiswa/riwayat"
                  )}`}
                >
                  Riwayat &amp; Grafik Skor
                </Link>

                <div className="h-5 w-px bg-slate-200 mx-2" />

                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                >
                  Logout
                </button>
              </>
            )}

            {/* 3. MODE ADMIN */}
            {user && user.role === "admin" && (
              <>
                <Link
                  to="/admin/dashboard"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/admin/dashboard"
                  )}`}
                >
                  Dashboard Admin
                </Link>
                <Link
                  to="/admin/analitik"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/admin/analitik"
                  )}`}
                >
                  Analitik Agregat
                </Link>
                <Link
                  to="/admin/pertanyaan"
                  className={`px-3 py-2 rounded-lg text-sm transition ${isActive(
                    "/admin/pertanyaan"
                  )}`}
                >
                  Kelola Pertanyaan
                </Link>

                <div className="h-5 w-px bg-slate-200 mx-2" />

                <span className="text-sm text-slate-600 px-2">
                  Admin: <strong className="text-slate-800">{user.name || "Pengelola"}</strong>
                </span>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                >
                  Logout
                </button>
              </>
            )}
          </div>

          {/* Tombol Hamburger Mobile */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Menu"
            >
              {isMobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Menu Dropdown Mobile */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 pt-2 pb-4 space-y-1 shadow-lg">
          {!user && (
            <>
              <Link
                to="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/")}`}
              >
                Beranda
              </Link>
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-teal-700 hover:bg-teal-50"
              >
                Masuk
              </Link>
              <Link
                to="/register"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-white bg-teal-600 text-center mt-2"
              >
                Registrasi
              </Link>
            </>
          )}

          {user && user.role === "mahasiswa" && (
            <>
              <Link
                to="/mahasiswa/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/mahasiswa/dashboard")}`}
              >
                Dashboard
              </Link>
              <Link
                to="/mahasiswa/screening"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/mahasiswa/screening")}`}
              >
                Test Screening
              </Link>
              <Link
                to="/mahasiswa/riwayat"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/mahasiswa/riwayat")}`}
              >
                Riwayat &amp; Grafik Skor
              </Link>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 mt-2"
              >
                Logout
              </button>
            </>
          )}

          {user && user.role === "admin" && (
            <>
              <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100 mb-1">
                Admin: <strong>{user.name || "Pengelola"}</strong>
              </div>
              <Link
                to="/admin/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/dashboard")}`}
              >
                Dashboard Admin
              </Link>
              <Link
                to="/admin/analitik"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/analitik")}`}
              >
                Analitik Agregat
              </Link>
              <Link
                to="/admin/pertanyaan"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/pertanyaan")}`}
              >
                Kelola Pertanyaan
              </Link>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 mt-2"
              >
                Logout
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;