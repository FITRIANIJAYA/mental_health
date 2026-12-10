/**
 * ============================================================================
 * FILE: frontend/src/pages/auth/RegisterPage.jsx
 * FUNGSI: Halaman Pendaftaran (Registrasi) akun Mahasiswa baru.
 *
 * Cara kerja:
 * 1. Mengumpulkan data NIM, Fakultas, Nama Lengkap, Email, dan Kata Sandi.
 * 2. Memvalidasi kelengkapan kolom, panjang sandi minimal 6 karakter, serta
 *    kesesuaian konfirmasi kata sandi di sisi browser.
 * 3. Mengirim data ke `register()` di AuthContext (role otomatis "mahasiswa").
 * 4. Jika berhasil, menampilkan pesan sukses lalu mengalihkan ke `/login`.
 * ============================================================================
 */

import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import BrandLogo from "../../components/BrandLogo";

const RegisterPage = () => {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  // State seluruh kolom input form pendaftaran
  const [formData, setFormData] = useState({
    nim: "",
    name: "",
    email: "",
    faculty: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false); // Toggle tampilkan/sembunyikan sandi
  const [errorMsg, setErrorMsg] = useState(""); // Pesan kesalahan validasi / server
  const [successMsg, setSuccessMsg] = useState(""); // Pesan sukses sebelum pindah ke login
  const [isSubmitting, setIsSubmitting] = useState(false); // Status loading tombol daftar

  // Jika pengguna sudah login, arahkan langsung ke dashboard sesuai role
  if (user) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin/dashboard" : "/mahasiswa/dashboard"}
        replace
      />
    );
  }

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (errorMsg) setErrorMsg("");
  };

  // Proses Registrasi sesuai Flowchart:
  // Berhasil -> Arahkan ke Login | Tidak -> Tetap di Registrasi
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    // Validasi sisi klien
    if (
      !formData.nim.trim() ||
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.faculty.trim() ||
      !formData.password.trim()
    ) {
      setErrorMsg("Semua kolom wajib diisi.");
      return;
    }

    if (formData.password.length < 6) {
      setErrorMsg("Kata sandi minimal harus terdiri dari 6 karakter.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsSubmitting(true);
    const result = await register({
      nim: formData.nim.trim(),
      name: formData.name.trim(),
      email: formData.email.trim(),
      faculty: formData.faculty.trim(),
      password: formData.password,
      role: "mahasiswa", // Default pendaftaran publik sebagai mahasiswa
    });
    setIsSubmitting(false);

    if (result.success) {
      // Cabang "Berhasil" pada Flowchart -> Kembali ke halaman Login
      const successText =
        result.message || "Registrasi berhasil! Silakan masuk dengan akun Anda.";
      setSuccessMsg(`${successText} Mengalihkan ke halaman login...`);
      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registeredMessage: successText },
        });
      }, 1200);
    } else {
      // Cabang "Tidak" pada Flowchart -> Tetap di halaman Registrasi
      setErrorMsg(result.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/80 shadow-xs p-8">
          {/* Header Form */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <BrandLogo size="lg" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">
              Registrasi Akun Mahasiswa
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Buat akun baru untuk mulai melakukan screening kesehatan mental secara mandiri
            </p>
          </div>

          {/* Alert Berhasil */}
          {successMsg && (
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
              <span>{successMsg}</span>
            </div>
          )}

          {/* Alert Gagal ("Tidak" pada Flowchart) */}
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

          {/* Form Registrasi */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nim"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  NIM
                </label>
                <input
                  id="nim"
                  name="nim"
                  type="text"
                  value={formData.nim}
                  onChange={handleChange}
                  placeholder="Contoh: H07123100"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                />
              </div>

              <div>
                <label
                  htmlFor="faculty"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Fakultas
                </label>
                <select
                  id="faculty"
                  name="faculty"
                  value={formData.faculty}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                >
                  <option value="">Pilih Fakultas</option>
                  <option value="MIPA">FMIPA</option>
                  <option value="Teknik">Fakultas Teknik</option>
                  <option value="Kedokteran">Fakultas Kedokteran</option>
                  <option value="Ekonomi dan Bisnis">Fakultas Ekonomi & Bisnis</option>
                  <option value="Hukum">Fakultas Hukum</option>
                  <option value="ISIP">FISIP</option>
                  <option value="Ilmu Budaya">Fakultas Ilmu Budaya</option>
                  <option value="Pertanian">Fakultas Pertanian</option>
                  <option value="Peternakan">Fakultas Peternakan</option>
                  <option value="IKP">FIKP</option>
                  <option value="Kehutanan">Fakultas Kehutanan</option>
                  <option value="Farmasi">Fakultas Farmasi</option>
                  <option value="Kesehatan Masyarakat">FKM</option>
                  <option value="Kedokteran Gigi">FKG</option>
                  <option value="Keperawatan">Fakultas Keperawatan</option>
                  <option value="Vokasi">Fakultas Vokasi</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="name"
                name="name"
                type="text"
                value={formData.name}
                onChange={handleChange}
                placeholder="Masukkan nama lengkap Anda"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email Mahasiswa
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="nama@kampus.ac.id"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                />
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Konfirmasi Sandi
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Ulangi kata sandi"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                />
              </div>
            </div>

            <div className="flex items-center">
              <input
                id="showPassword"
                type="checkbox"
                checked={showPassword}
                onChange={() => setShowPassword(!showPassword)}
                className="w-4 h-4 text-teal-600 border-slate-300 rounded focus:ring-teal-500"
              />
              <label
                htmlFor="showPassword"
                className="ml-2 text-xs text-slate-600 select-none cursor-pointer"
              >
                Tampilkan kata sandi
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !!successMsg}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 shadow-xs transition cursor-pointer mt-2"
            >
              {isSubmitting ? "Mendaftarkan Akun..." : "Daftar Sekarang"}
            </button>
          </form>

          {/* Tautan kembali ke Login */}
          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600">
              Sudah punya akun?{" "}
              <Link
                to="/login"
                className="font-semibold text-teal-600 hover:text-teal-700 hover:underline"
              >
                Masuk di sini
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RegisterPage;