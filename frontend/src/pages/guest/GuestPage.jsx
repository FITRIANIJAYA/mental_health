/**
 * ============================================================================
 * FILE: frontend/src/pages/guest/GuestPage.jsx
 * FUNGSI: Halaman Utama (Landing Page) untuk pengunjung yang belum login (Guest).
 *
 * Menampilkan:
 * 1. Hero Section: penjelasan singkat layanan screening DASS-21 beserta tombol
 *    menuju halaman Login dan Registrasi.
 * 2. 3 Kartu Keunggulan: instrumen baku, visualisasi Spider Chart, dan privasi.
 * 3. 4 Langkah Alur Penggunaan layanan screening.
 * 4. Disclaimer bahwa screening adalah deteksi dini mandiri, bukan diagnosis klinis.
 *
 * Jika pengguna ternyata sudah login, halaman ini otomatis mengalihkan
 * ke Dashboard Mahasiswa atau Dashboard Admin sesuai rolenya.
 * ============================================================================
 */

import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

const GuestPage = () => {
  const { user } = useAuth(); // Cek apakah ada pengguna yang sedang login

  // Jika pengguna sudah login, langsung arahkan ke dashboard masing-masing
  if (user) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin/dashboard" : "/mahasiswa/dashboard"}
        replace
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-teal-50/90 via-white to-slate-50 border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-tight mb-6">
                Screening Kesehatan Mental Mahasiswa,{" "}
                <span className="text-teal-600">Aman &amp; Rahasia</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-8">
                Lakukan asesmen awal secara mandiri menggunakan instrumen
                screening psikologis baku (DASS-21) dan lihat profil skor
                Depresi, Kecemasan, serta Stres Anda secara jelas tanpa khawatir
                terhadap stigma.
              </p>

              {/* Tombol Aksi Utama menuju Login & Registrasi */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to="/login"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition"
                >
                  Masuk Sekarang
                </Link>
                <Link
                  to="/register"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base font-semibold text-teal-700 bg-white hover:bg-teal-50 border border-teal-200 transition"
                >
                  Registrasi Akun Baru
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Keunggulan Layanan */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Dirancang untuk Kesejahteraan Mental Mahasiswa
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Kartu 1 */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Instrumen Screening Baku
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Kuesioner mengacu pada instrumen psikologis terstandar (DASS-21:
                Depresi, Kecemasan, dan Stres) dengan kalkulasi skor otomatis
                yang cepat dan mudah dipahami.
              </p>
            </div>

            {/* Kartu 2 */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Visualisasi &amp; Riwayat Skor
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Simpan riwayat hasil screening Anda dan lihat profil skor tiap
                kategori (Depresi, Kecemasan, Stres) secara visual melalui
                Spider Chart.
              </p>
            </div>

            {/* Kartu 3 */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Privasi &amp; Tanpa Stigma
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Hasil screening pribadi hanya dapat dilihat oleh Anda. Evaluasi
                untuk pengelola kampus disajikan dalam bentuk analitik agregat
                anonim tanpa membuka identitas individu.
              </p>
            </div>
          </div>
        </section>

        {/* Alur Penggunaan Singkat */}
        <section className="bg-white border-y border-slate-200/80 py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl font-bold text-slate-800 mb-2">
                Alur Layanan Screening Kesehatan Mental
              </h2>
              <p className="text-sm text-slate-500">
                Empat langkah sederhana untuk mendeteksi kondisi kesehatan
                mental Anda secara mandiri.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-center">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mx-auto mb-3">
                  1
                </div>
                <h3 className="font-semibold text-slate-800 mb-1">
                  Registrasi / Login
                </h3>
                <p className="text-sm text-slate-500">
                  Buat akun mahasiswa baru atau masuk menggunakan akun yang sudah
                  terdaftar.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mx-auto mb-3">
                  2
                </div>
                <h3 className="font-semibold text-slate-800 mb-1">
                  Isi Kuesioner
                </h3>
                <p className="text-sm text-slate-500">
                  Jawab pernyataan screening DASS-21 sesuai pengalaman 7 hari
                  terakhir Anda.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mx-auto mb-3">
                  3
                </div>
                <h3 className="font-semibold text-slate-800 mb-1">
                  Kalkulasi &amp; Hasil Skor
                </h3>
                <p className="text-sm text-slate-500">
                  Sistem menghitung skor otomatis beserta interpretasi &amp;
                  rekomendasi awal.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mx-auto mb-3">
                  4
                </div>
                <h3 className="font-semibold text-slate-800 mb-1">
                  Riwayat &amp; Grafik Skor
                </h3>
                <p className="text-sm text-slate-500">
                  Lihat riwayat dan visualisasi Spider Chart skor tiap kategori
                  kapan saja.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Batasan Sistem / Disclaimer Non-Diagnostik */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-6 flex flex-col sm:flex-row items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 mb-1">
                Penting: Screening Bukan Diagnosis Klinis
              </h3>
              <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                Website ini berfungsi sebagai alat bantu deteksi dini kondisi
                kesehatan mental mahasiswa,{" "}
                <strong>bukan pengganti diagnosis klinis</strong> ataupun
                konsultasi dengan psikolog/psikiater. Jika Anda membutuhkan
                bantuan lebih lanjut, silakan hubungi layanan konseling kampus
                atau tenaga profesional.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default GuestPage;
