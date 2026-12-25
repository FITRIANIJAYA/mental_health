/**
 * ============================================================================
 * FILE: frontend/src/pages/auth/LoginPage.jsx
 * FUNGSI: Halaman Masuk (Login) untuk Mahasiswa maupun Admin.
 *
 * Cara kerja:
 * - Mahasiswa bisa masuk menggunakan Email atau NIM + kata sandi.
 * - Admin masuk menggunakan Email admin + kata sandi.
 * - Setelah berhasil login, sistem otomatis mengarahkan pengguna ke dashboard
 *   sesuai rolenya (`admin`, `unit_kemahasiswaan`, atau `mahasiswa`).
 * ============================================================================
 */

import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getDashboardPathByRole } from "../../utils/roleUtils";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import BrandLogo from "../../components/BrandLogo";
import AuthShell from "../../components/AuthShell";

const LoginPage = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // State untuk menyimpan input form login
  const [formData, setFormData] = useState({
    identifier: "", // Email atau NIM mahasiswa
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false); // Toggle lihat/sembunyikan sandi
  const [errorMsg, setErrorMsg] = useState(""); // Pesan error jika login gagal
  // Pesan sukses yang dikirim otomatis dari halaman Registrasi (jika baru saja mendaftar)
  const [infoMsg, setInfoMsg] = useState(
    location.state?.registeredMessage || ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false); // Status loading saat tombol ditekan

  // Jika pengguna sudah login, langsung arahkan sesuai role (mahasiswa / unit_kemahasiswaan / admin)
  if (user) {
    return <Navigate to={getDashboardPathByRole(user.role)} replace />;
  }

  // Memperbarui state `formData` setiap kali pengguna mengetik di input
  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (errorMsg) setErrorMsg("");
  };

  // Menangani pengiriman form Login -> validasi -> arahkan ke Dashboard sesuai role
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    // Validasi sederhana agar kolom tidak kosong sebelum dikirim ke server
    if (!formData.identifier.trim() || !formData.password.trim()) {
      setErrorMsg("Email/NIM dan kata sandi wajib diisi.");
      return;
    }

    // Panggil fungsi login dari AuthContext (mengirim request ke API login)
    setIsSubmitting(true);
    const result = await login(formData);
    setIsSubmitting(false);

    // Jika login berhasil, arahkan ke dashboard sesuai role; jika gagal, tampilkan pesan error
    if (result.success) {
      navigate(getDashboardPathByRole(result.user?.role), { replace: true });
    } else {
      setErrorMsg(result.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <AuthShell
          title="Selamat datang kembali"
          subtitle="Kenali kondisi diri Anda, satu langkah kecil dalam satu waktu."
        >
          {/* Header Form */}
          <div className="text-center mb-7">
            <div className="flex justify-center mb-4 lg:hidden">
              <BrandLogo size="lg" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">
              Masuk ke Akun Anda
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Validasi akun untuk mengakses layanan screening kesehatan mental
            </p>
          </div>

          {/* Alert Sukses dari Registrasi */}
          {infoMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-start gap-2.5">
              <svg
                className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Alert Error Validasi */}
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
              <svg
                className="w-5 h-5 text-rose-500 shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Form Login (Input Manual) */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="identifier"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email atau NIM
              </label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                value={formData.identifier}
                onChange={handleChange}
                placeholder="Contoh: mahasiswa@kampus.ac.id atau H07123100"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-4 py-2.5 pr-20 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-400 hover:text-slate-600 text-xs font-medium cursor-pointer"
                >
                  {showPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 shadow-xs transition cursor-pointer"
            >
              {isSubmitting ? "Memvalidasi Akun..." : "Masuk"}
            </button>
          </form>

          {/* Percabangan: Belum punya akun -> Registrasi */}
          <div className="mt-6 pt-6 border-t border-slate-100 text-center space-y-2">
            <p className="text-sm text-slate-600">
              Belum punya akun?{" "}
              <Link
                to="/register"
                className="font-semibold text-teal-600 hover:text-teal-700 hover:underline"
              >
                Registrasi di sini
              </Link>
            </p>
            <p className="text-xs text-slate-400">
              <Link to="/" className="hover:text-slate-600 hover:underline">
                &larr; Kembali ke Halaman Guest
              </Link>
            </p>
          </div>
        </AuthShell>
      </main>

      <Footer />
    </div>
  );
};

export default LoginPage;
