/**
 * ============================================================================
 * FILE: frontend/src/pages/mahasiswa/DashboardMahasiswa.jsx
 * FUNGSI: Halaman utama (Dashboard) setelah Mahasiswa berhasil login.
 *
 * Menampilkan:
 * 1. Sapaan personal berisi nama, NIM, fakultas, dan jumlah sesi screening.
 * 2. Dua kartu menu utama: "Mulai Test Screening" dan "Riwayat & Grafik Skor".
 * 3. Ringkasan singkat hasil screening paling terakhir beserta tombol detail.
 * 4. Informasi layanan konseling kampus dan catatan non-diagnostik.
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import screeningService from "../../services/screeningService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

const DashboardMahasiswa = () => {
  // Data profil mahasiswa yang sedang login dari AuthContext
  const { user } = useAuth();

  // State untuk ringkasan riwayat screening di dashboard
  const [latestResult, setLatestResult] = useState(null); // Hasil screening paling baru
  const [totalScreenings, setTotalScreenings] = useState(0); // Total sesi yang pernah diikuti
  const [loading, setLoading] = useState(true); // Status loading saat mengambil data dari server

  // Ambil riwayat screening mahasiswa saat halaman dibuka untuk menampilkan ringkasan terakhir
  useEffect(() => {
    const fetchSummary = async () => {
      try {
        // Panggil API untuk mengambil seluruh riwayat screening milik mahasiswa ini
        const history = await screeningService.getHistory();

        if (Array.isArray(history) && history.length > 0) {
          // Urutkan dari tanggal terbaru ke terlama, lalu ambil data pertama (indeks 0)
          const sortedNewestFirst = [...history].sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
          );
          setTotalScreenings(sortedNewestFirst.length);
          setLatestResult(sortedNewestFirst[0]);
        }
      } catch (error) {
        console.error("Gagal memuat ringkasan screening:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        {/* Header Sapaan Mahasiswa */}
        <div className="hero-banner rounded-3xl p-6 sm:p-9 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
                Dashboard Mahasiswa
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
                Selamat Datang, {user?.name || "Mahasiswa"}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {user?.nim ? `NIM: ${user.nim}` : "Mahasiswa"}
                {user?.faculty ? ` • Fakultas ${user.faculty}` : ""}
              </p>
            </div>

            {/* Badge ringkasan jumlah sesi screening yang telah diselesaikan */}
            <div className="flex items-center gap-3 bg-white px-4 py-3 rounded-2xl shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold text-lg">
                {loading ? "-" : totalScreenings}
              </div>
              <div>
                <p className="text-xs !text-slate-500">Total Screening</p>
                <p className="text-sm font-semibold !text-slate-800">
                  Sesi Selesai
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dua Menu Utama Layanan */}
        <h2 className="text-lg font-bold text-slate-800 mb-4">
          Menu Utama Layanan
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {/* Kartu Menu 1: Menu Test Screening */}
          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs hover:border-teal-300 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-5">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Menu Test Screening
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Isi kuesioner screening psikologis (DASS-21) untuk mengenali
                indikasi tingkat stres, kecemasan, dan suasana hati Anda. Skor
                akan dikalkulasi otomatis setelah seluruh pertanyaan selesai
                diisi.
              </p>
            </div>

            <Link
              to="/mahasiswa/screening"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition"
            >
              <span>Mulai Test Screening</span>
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M14 5l7 7m0 0l-7 7m7-7H3"
                />
              </svg>
            </Link>
          </div>

          {/* Kartu Menu 2: Riwayat & Grafik Skor */}
          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs hover:border-sky-300 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-5">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Riwayat &amp; Grafik Skor Screening
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Lihat visualisasi Spider Chart profil skor per kategori DASS-21
                (Depresi, Kecemasan, Stres) serta daftar riwayat hasil screening
                Anda.
              </p>
            </div>

            <Link
              to="/mahasiswa/riwayat"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition"
            >
              <span>Lihat Grafik Skor Screening</span>
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M14 5l7 7m0 0l-7 7m7-7H3"
                />
              </svg>
            </Link>
          </div>
        </div>

        {/* Ringkasan Hasil Screening Terakhir */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-800">
              Ringkasan Screening Terakhir
            </h2>
            {latestResult && (
              <Link
                to="/mahasiswa/riwayat"
                className="text-xs font-semibold text-teal-600 hover:underline"
              >
                Lihat Semua Riwayat &rarr;
              </Link>
            )}
          </div>

          {/* Tampilkan state loading, ringkasan hasil terbaru, atau pesan jika belum pernah tes */}
          {loading ? (
            <p className="text-sm text-slate-400 py-4">Memuat data...</p>
          ) : latestResult ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Tanggal Tes: {formatIndonesianDate(latestResult.createdAt)}
                </p>
                <p className="text-base font-bold text-slate-800">
                  Total Skor: {latestResult.totalScore ?? "-"}
                  {latestResult.maxScore ? (
                    <span className="text-xs font-normal text-slate-400">
                      {" "}
                      / {latestResult.maxScore}
                    </span>
                  ) : null}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                    latestResult.category
                  )}`}
                >
                  {latestResult.category || "Selesai"}
                </span>
                <Link
                  to={
                    latestResult?._id || latestResult?.id
                      ? `/mahasiswa/hasil/${latestResult._id || latestResult.id}`
                      : "/mahasiswa/hasil"
                  }
                  state={{ result: latestResult }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition"
                >
                  Lihat Hasil Skor
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <p className="text-sm text-slate-500 mb-3">
                Anda belum pernah melakukan test screening.
              </p>
              <Link
                to="/mahasiswa/screening"
                className="inline-block px-4 py-2 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 transition"
              >
                Lakukan Screening Pertama
              </Link>
            </div>
          )}
        </div>

        {/* Info Layanan Konseling & Kontak Tindak Lanjut */}
        <div className="bg-teal-50/70 border border-teal-200/80 rounded-2xl p-5 flex items-start gap-3.5">
          <svg
            className="w-5 h-5 text-teal-600 shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong>Pendampingan Layanan Konseling:</strong> Hasil screening ini
            bersifat deteksi dini mandiri (bukan diagnosis klinis). Apabila
            dibutuhkan tindak lanjut, <strong>Unit Kemahasiswaan Kampus</strong>{" "}
            dapat menghubungi Anda secara rahasia melalui nomor{" "}
            <strong>WhatsApp</strong> atau <strong>Email</strong> yang Anda
            daftarkan. Pastikan nomor WhatsApp Anda di menu <em>Edit Profil</em>{" "}
            selalu aktif.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default DashboardMahasiswa;
