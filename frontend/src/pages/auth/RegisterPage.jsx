/**
 * ============================================================================
 * FILE: frontend/src/pages/auth/RegisterPage.jsx
 * FUNGSI: Halaman Pendaftaran (Registrasi) akun Mahasiswa baru.
 *
 * Cara kerja:
 * 1. Mengumpulkan data NIM, Fakultas, Nama Lengkap, Email, WhatsApp, Kata Sandi,
 *    serta persetujuan privasi (Informed Consent).
 * 2. Memvalidasi kelengkapan kolom, format NIM & WhatsApp, kekuatan kata sandi
 *    (8–72 karakter kombinasi huruf & angka), serta kecocokan konfirmasi sandi.
 * 3. Mengirim data ke `register()` di AuthContext (role otomatis "mahasiswa").
 * 4. Jika berhasil, menampilkan pesan sukses lalu mengalihkan ke `/login`.
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import authService from "../../services/authService";
import { getDashboardPathByRole } from "../../utils/roleUtils";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import BrandLogo from "../../components/BrandLogo";
import AuthShell from "../../components/AuthShell";

// Daftar fakultas cadangan jika API daftar fakultas sedang tidak dapat diakses (nama lengkap, urut A–Z)
const FALLBACK_FACULTIES = [
  { code: "Ekonomi dan Bisnis", name: "Fakultas Ekonomi dan Bisnis" },
  { code: "Farmasi", name: "Fakultas Farmasi" },
  { code: "Hukum", name: "Fakultas Hukum" },
  { code: "Ilmu Budaya", name: "Fakultas Ilmu Budaya" },
  { code: "IKP", name: "Fakultas Ilmu Kelautan dan Perikanan" },
  { code: "ISIP", name: "Fakultas Ilmu Sosial dan Ilmu Politik" },
  { code: "Kedokteran", name: "Fakultas Kedokteran" },
  { code: "Kedokteran Gigi", name: "Fakultas Kedokteran Gigi" },
  { code: "Kehutanan", name: "Fakultas Kehutanan" },
  { code: "Keperawatan", name: "Fakultas Keperawatan" },
  { code: "Kesehatan Masyarakat", name: "Fakultas Kesehatan Masyarakat" },
  { code: "MIPA", name: "Fakultas Matematika dan Ilmu Pengetahuan Alam" },
  { code: "Pertanian", name: "Fakultas Pertanian" },
  { code: "Peternakan", name: "Fakultas Peternakan" },
  { code: "Teknik", name: "Fakultas Teknik" },
  { code: "Vokasi", name: "Fakultas Vokasi" },
];

const RegisterPage = () => {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  // State seluruh kolom input form pendaftaran
  const [formData, setFormData] = useState({
    nim: "",
    name: "",
    email: "",
    whatsapp: "",
    faculty: "",
    password: "",
    confirmPassword: "",
    consentAccepted: false,
  });

  // State daftar fakultas, toggle lihat sandi, pesan error/sukses, dan status submit
  const [faculties, setFaculties] = useState(FALLBACK_FACULTIES);
  const [showPassword, setShowPassword] = useState(false); // Toggle tampilkan/sembunyikan sandi
  const [errorMsg, setErrorMsg] = useState(""); // Pesan kesalahan validasi / server
  const [successMsg, setSuccessMsg] = useState(""); // Pesan sukses sebelum pindah ke login
  const [isSubmitting, setIsSubmitting] = useState(false); // Status loading tombol daftar

  // Muat daftar fakultas aktif secara dinamis dari tabel `faculties` MySQL melalui API publik
  useEffect(() => {
    let isMounted = true;
    authService
      .getPublicFaculties()
      .then((rows) => {
        if (isMounted && Array.isArray(rows) && rows.length > 0) {
          setFaculties(rows);
        }
      })
      .catch(() => {
        // Gunakan daftar cadangan jika offline
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Jika pengguna sudah login, arahkan langsung ke dashboard sesuai role
  if (user) {
    return <Navigate to={getDashboardPathByRole(user.role)} replace />;
  }

  // Memperbarui nilai field `formData` saat input teks/select atau checkbox diubah
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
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
      !formData.whatsapp.trim() ||
      !formData.faculty.trim() ||
      !formData.password.trim()
    ) {
      setErrorMsg("Semua kolom termasuk nomor WhatsApp wajib diisi.");
      return;
    }

    if (!/^[A-Za-z0-9.\-/]{4,30}$/.test(formData.nim.trim())) {
      setErrorMsg("Format NIM tidak valid (4–30 karakter huruf/angka tanpa spasi).");
      return;
    }

    const cleanWhatsapp = formData.whatsapp
      .trim()
      .replace(/[\s\-().]/g, "")
      .replace(/^\+/, "");
    if (!/^[0-9]{9,15}$/.test(cleanWhatsapp)) {
      setErrorMsg(
        "Format nomor WhatsApp tidak valid (gunakan 9–15 digit angka, contoh: 081234567890)."
      );
      return;
    }

    if (formData.password.length < 8 || formData.password.length > 72) {
      setErrorMsg("Kata sandi harus terdiri dari 8 hingga 72 karakter.");
      return;
    }

    if (!/[A-Za-z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      setErrorMsg(
        "Kata sandi harus mengandung kombinasi minimal satu huruf dan satu angka."
      );
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    if (!formData.consentAccepted) {
      setErrorMsg(
        "Anda wajib menyetujui pernyataan privasi (Informed Consent) sebelum mendaftar."
      );
      return;
    }

    // Kirim data pendaftaran ke API melalui fungsi `register()` pada AuthContext
    setIsSubmitting(true);
    const result = await register({
      nim: formData.nim.trim(),
      name: formData.name.trim(),
      email: formData.email.trim(),
      whatsapp: cleanWhatsapp,
      faculty: formData.faculty.trim(),
      password: formData.password,
      consentAccepted: formData.consentAccepted,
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
        <AuthShell
          title="Mulai jaga kesehatan mentalmu"
          subtitle="Buat akun mahasiswa untuk melakukan screening secara mandiri dan rahasia."
        >
          {/* Header Form */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4 lg:hidden">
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
            {/* Baris 1: NIM dan Pilihan Fakultas */}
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
                  {faculties.map((fac) => (
                    <option key={fac.id || fac.code} value={fac.code}>
                      {fac.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Baris 2: Nama Lengkap Mahasiswa */}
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

            {/* Baris 3: Email Mahasiswa dan Nomor WhatsApp Aktif */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div>
                <label
                  htmlFor="whatsapp"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Nomor WhatsApp Aktif
                </label>
                <input
                  id="whatsapp"
                  name="whatsapp"
                  type="tel"
                  autoComplete="tel"
                  value={formData.whatsapp}
                  onChange={handleChange}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 -mt-2">
              Email &amp; nomor WhatsApp aktif digunakan bila Unit Kemahasiswaan
              perlu menghubungi Anda untuk tindak lanjut konseling.
            </p>

            {/* Baris 4: Kata Sandi dan Konfirmasi Sandi */}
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
                  placeholder="Min. 8 karakter (huruf & angka)"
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

            {/* Persetujuan Privasi / Informed Consent */}
            <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/70">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  id="consentAccepted"
                  name="consentAccepted"
                  type="checkbox"
                  checked={formData.consentAccepted}
                  onChange={handleChange}
                  className="w-4 h-4 mt-0.5 text-teal-600 border-slate-300 rounded focus:ring-teal-500 shrink-0"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong>Persetujuan Privasi (Informed Consent):</strong> Saya
                  memahami bahwa hasil screening DASS-21 merupakan deteksi dini
                  mandiri (bukan diagnosis klinis), dan menyetujui bahwa data
                  identitas serta hasil screening saya dapat diakses secara
                  terbatas oleh pengelola{" "}
                  <strong>Layanan Konseling Kemahasiswaan Kampus</strong>{" "}
                  khusus untuk keperluan pemantauan dan pendampingan.
                </span>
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
        </AuthShell>
      </main>

      <Footer />
    </div>
  );
};

export default RegisterPage;