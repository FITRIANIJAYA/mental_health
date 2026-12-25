/**
 * ============================================================================
 * FILE: frontend/src/components/SidebarAdmin.jsx
 * FUNGSI: Menu navigasi samping (sidebar) khusus untuk seluruh halaman Panel Admin.
 *
 * Fitur:
 * - Menampilkan 4 menu utama Admin Sistem: Dashboard Admin, Kelola Pengguna,
 *   Master Fakultas, dan Log Aktivitas.
 * - Responsif: pada layar HP/tablet tampil sebagai drawer yang bisa dibuka-tutup
 *   melalui tombol hamburger, sedangkan pada layar besar (desktop) menempel tetap
 *   di sisi kiri layar.
 * - Menampilkan info profil admin aktif beserta tombol Edit Profil, Ubah Sandi, dan Logout.
 * ============================================================================
 */

import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "./BrandLogo";
import ChangePasswordModal from "./ChangePasswordModal";
import EditProfileModal from "./EditProfileModal";

const SidebarAdmin = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false); // State buka/tutup drawer sidebar di mobile
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false); // State modal ubah kata sandi
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false); // State modal edit profil

  // Logout sesuai alur flowchart -> cabut sesi di server & kembali ke Halaman Guest
  const handleLogout = async () => {
    await logout();
    setIsOpen(false);
    navigate("/", { replace: true });
  };

  // Daftar item menu navigasi khusus Admin Sistem (Akun, Fakultas, & Keamanan)
  const menuItems = [
    {
      name: "Dashboard Admin",
      path: "/admin/dashboard",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
    },
    {
      name: "Kelola Pengguna",
      path: "/admin/pengguna",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
    },
    {
      name: "Master Fakultas",
      path: "/admin/fakultas",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>
      ),
    },
    {
      name: "Log Aktivitas",
      path: "/admin/log-aktivitas",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
  ];

  // Menentukan apakah path menu sesuai dengan URL halaman yang sedang aktif
  const isActive = (path) => location.pathname === path;

  return (
    <>
      {/* Header Mobile untuk membuka Sidebar */}
      <div className="lg:hidden flex items-center justify-between bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <span className="font-bold text-slate-800 text-sm">Panel Admin</span>
        </div>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none"
          aria-label="Buka Sidebar"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Overlay gelap saat sidebar terbuka di mobile */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden"
        />
      )}

      {/* Kontainer Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-0 lg:h-screen lg:shrink-0 inset-y-0 left-0 z-50 w-64 side-nav text-white overflow-y-auto flex flex-col justify-between transition-transform duration-200 ease-in-out ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
      >
        <div>
          {/* Brand / Logo Sidebar */}
          <div className="h-16 flex items-center justify-between px-6 border-b border-white/10">
            <Link to="/admin/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size="md" />
              <div>
                <span className="text-base font-bold text-white block leading-none">
                  MentalCare
                </span>
                <span className="text-[11px] font-medium text-teal-300 uppercase tracking-wider">
                  Admin Panel
                </span>
              </div>
            </Link>

            <button
              onClick={() => setIsOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-white/60 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Daftar Menu Utama Admin */}
          <div className="px-4 py-6">
            <p className="px-3 text-[11px] font-semibold text-teal-200/60 uppercase tracking-wider mb-3">
              Menu Pengelola
            </p>
            <nav className="space-y-1.5">
              {menuItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${isActive(item.path)
                    ? "bg-white text-teal-800 font-semibold shadow-sm"
                    : "text-teal-50/80 hover:bg-white/10 hover:text-white"
                    }`}
                >
                  <span
                    className={
                      isActive(item.path) ? "text-teal-600" : "text-teal-200/70"
                    }
                  >
                    {item.icon}
                  </span>
                  <span>{item.name}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Bagian Bawah: Info Admin, Ubah Sandi, & Tombol Logout */}
        <div className="p-4 pb-6 border-t border-white/10 bg-black/15">
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-9 h-9 shrink-0 rounded-full bg-teal-300 text-teal-950 flex items-center justify-center font-bold text-sm">
              {(user?.name || "A").charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">
                {user?.name || "Admin"}
              </p>
              <p className="text-xs text-teal-100/60 truncate">
                {user?.email || "admin@unhas.ac.id"}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  setIsOpen(false);
                  setIsProfileModalOpen(true);
                }}
                className="flex items-center justify-center px-2.5 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/10 transition cursor-pointer"
              >
                Edit Profil
              </button>
              <button
                onClick={() => {
                  setIsOpen(false);
                  setIsPasswordModalOpen(true);
                }}
                className="flex items-center justify-center px-2.5 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/10 transition cursor-pointer"
              >
                Ubah Sandi
              </button>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-rose-200 bg-rose-500/10 hover:bg-rose-500/25 border border-rose-300/25 transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      <EditProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </>
  );
};

export default SidebarAdmin;