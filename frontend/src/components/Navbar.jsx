/**
 * ============================================================================
 * FILE: frontend/src/components/Navbar.jsx
 * FUNGSI: Bilah navigasi atas (top navigation bar) yang responsif untuk
 *         tampilan desktop maupun mobile (menu hamburger).
 *
 * Menu yang ditampilkan otomatis menyesuaikan status & peran pengguna:
 * - Guest (belum login): Beranda, Masuk, Registrasi.
 * - Mahasiswa: Dashboard, Test Screening, Riwayat & Grafik Skor, Edit Profil, Ubah Sandi, Logout.
 * - Unit Kemahasiswaan: Dashboard Kemahasiswaan, Analitik, Mahasiswa, DASS-21, Logout.
 * - Admin Sistem: Dashboard Admin, Pengguna, Fakultas, Logout.
 * ============================================================================
 */

import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardPathByRole } from "../utils/roleUtils";
import BrandLogo from "./BrandLogo";
import ChangePasswordModal from "./ChangePasswordModal";
import EditProfileModal from "./EditProfileModal";

const Navbar = () => {
  const { user, logout } = useAuth(); // Ambil info pengguna & fungsi logout dari AuthContext
  const location = useLocation(); // Untuk mendeteksi URL halaman yang sedang aktif
  const navigate = useNavigate(); // Untuk mengarahkan halaman secara programatis
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // State buka/tutup menu HP
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false); // State modal ubah kata sandi
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false); // State modal edit profil

  // Fungsi Logout sesuai alur flowchart -> akhiri sesi di server & kembali ke Halaman Guest ("/")
  const handleLogout = async () => {
    await logout();
    setIsMobileMenuOpen(false);
    navigate("/", { replace: true });
  };

  // Helper untuk memberi sorotan warna hijau-teal pada tautan menu yang sedang aktif
  const isActive = (path) =>
    location.pathname === path
      ? "text-teal-800 font-semibold bg-teal-100/70"
      : "text-slate-600 hover:text-teal-700 hover:bg-slate-100/80";

  return (
    <nav className="glass-nav border-b border-slate-200/70 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo & Nama Aplikasi */}
          <div className="flex items-center">
            <Link
              to={!user ? "/" : getDashboardPathByRole(user.role)}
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
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive("/")}`}
                >
                  Beranda
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-full text-sm font-medium text-teal-700 hover:bg-teal-50 transition"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-full text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition"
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
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/mahasiswa/dashboard"
                  )}`}
                >
                  Dashboard
                </Link>
                <Link
                  to="/mahasiswa/screening"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/mahasiswa/screening"
                  )}`}
                >
                  Test Screening
                </Link>
                <Link
                  to="/mahasiswa/riwayat"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/mahasiswa/riwayat"
                  )}`}
                >
                  Riwayat &amp; Grafik Skor
                </Link>

                <div className="h-5 w-px bg-slate-200 mx-2" />

                <button
                  onClick={() => setIsProfileModalOpen(true)}
                  className="px-3 py-2 rounded-full text-sm font-medium text-slate-600 hover:text-teal-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Edit Profil
                </button>
                <button
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="px-3 py-2 rounded-full text-sm font-medium text-slate-600 hover:text-teal-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Ubah Sandi
                </button>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-full text-sm font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                >
                  Logout
                </button>
              </>
            )}

            {/* 3. MODE UNIT KEMAHASISWAAN */}
            {user && user.role === "unit_kemahasiswaan" && (
              <>
                <Link
                  to="/kemahasiswaan/dashboard"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/kemahasiswaan/dashboard"
                  )}`}
                >
                  Dashboard Kemahasiswaan
                </Link>
                <Link
                  to="/kemahasiswaan/analitik"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/kemahasiswaan/analitik"
                  )}`}
                >
                  Analitik
                </Link>
                <Link
                  to="/kemahasiswaan/mahasiswa"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/kemahasiswaan/mahasiswa"
                  )}`}
                >
                  Mahasiswa
                </Link>
                <Link
                  to="/kemahasiswaan/pengaturan-dass"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/kemahasiswaan/pengaturan-dass"
                  )}`}
                >
                  DASS-21
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-full text-sm font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                >
                  Logout
                </button>
              </>
            )}

            {/* 4. MODE ADMIN SISTEM */}
            {user && user.role === "admin" && (
              <>
                <Link
                  to="/admin/dashboard"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/admin/dashboard"
                  )}`}
                >
                  Dashboard Admin
                </Link>
                <Link
                  to="/admin/pengguna"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/admin/pengguna"
                  )}`}
                >
                  Pengguna
                </Link>
                <Link
                  to="/admin/fakultas"
                  className={`px-3 py-2 rounded-full text-sm transition ${isActive(
                    "/admin/fakultas"
                  )}`}
                >
                  Fakultas
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-full text-sm font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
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
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsProfileModalOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Edit Profil
              </button>
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsPasswordModalOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Ubah Kata Sandi
              </button>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 mt-2"
              >
                Logout
              </button>
            </>
          )}

          {user && user.role === "unit_kemahasiswaan" && (
            <>
              <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100 mb-1">
                Unit Kemahasiswaan: <strong>{user.name || "Pengelola"}</strong>
              </div>
              <Link
                to="/kemahasiswaan/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/kemahasiswaan/dashboard")}`}
              >
                Dashboard Kemahasiswaan
              </Link>
              <Link
                to="/kemahasiswaan/analitik"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/kemahasiswaan/analitik")}`}
              >
                Analitik &amp; Pemantauan
              </Link>
              <Link
                to="/kemahasiswaan/mahasiswa"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/kemahasiswaan/mahasiswa")}`}
              >
                Data Mahasiswa
              </Link>
              <Link
                to="/kemahasiswaan/pertanyaan"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/kemahasiswaan/pertanyaan")}`}
              >
                Kelola Pertanyaan
              </Link>
              <Link
                to="/kemahasiswaan/pengaturan-dass"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/kemahasiswaan/pengaturan-dass")}`}
              >
                Pengaturan DASS-21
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
                Admin Sistem: <strong>{user.name || "Administrator"}</strong>
              </div>
              <Link
                to="/admin/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/dashboard")}`}
              >
                Dashboard Admin
              </Link>
              <Link
                to="/admin/pengguna"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/pengguna")}`}
              >
                Kelola Pengguna
              </Link>
              <Link
                to="/admin/fakultas"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/fakultas")}`}
              >
                Master Fakultas
              </Link>
              <Link
                to="/admin/log-aktivitas"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm ${isActive("/admin/log-aktivitas")}`}
              >
                Log Aktivitas
              </Link>
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsProfileModalOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Edit Profil
              </button>
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsPasswordModalOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Ubah Kata Sandi
              </button>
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

      <EditProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </nav>
  );
};

export default Navbar;