/**
 * ============================================================================
 * FILE: frontend/src/pages/kemahasiswaan/DashboardKemahasiswaan.jsx
 * FUNGSI: Halaman utama (Dashboard) khusus peran `unit_kemahasiswaan`.
 *         Fokus pada pemantauan hasil screening mahasiswa dan pengelolaan
 *         instrumen psikologis DASS-21 (tanpa akses akun/fakultas/log sistem).
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import kemahasiswaanService from "../../services/kemahasiswaanService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import SidebarKemahasiswaan from "../../components/SidebarKemahasiswaan";
import { buildWhatsAppUrl, buildEmailUrl } from "../../utils/contactLinks";
import {
  getFollowUpLabel,
  getFollowUpBadgeClass,
} from "../../utils/followUpUtils";

const DashboardKemahasiswaan = () => {
  // Mengambil profil petugas Unit Kemahasiswaan yang sedang login dari AuthContext
  const { user } = useAuth();
  // State ringkasan data screening (jumlah mahasiswa, sesi, soal aktif, risiko tinggi, & 5 pengisi terbaru)
  const [summary, setSummary] = useState({
    totalParticipants: 0,
    totalScreenings: 0,
    totalQuestions: 0,
    highRiskCount: 0,
    recentParticipants: [],
  });
  const [loading, setLoading] = useState(true);

  // Memuat ringkasan data screening Unit Kemahasiswaan dari API saat halaman dibuka
  useEffect(() => {
    let isMounted = true;
    kemahasiswaanService
      .getSummary()
      .then((data) => {
        if (!isMounted || !data) return;
        setSummary({
          totalParticipants: data.totalParticipants ?? 0,
          totalScreenings: data.totalScreenings ?? 0,
          totalQuestions: data.totalQuestions ?? 0,
          highRiskCount: data.highRiskCount ?? 0,
          recentParticipants: Array.isArray(data.recentParticipants)
            ? data.recentParticipants
            : [],
        });
      })
      .catch((error) => {
        console.error("Gagal memuat ringkasan Unit Kemahasiswaan:", error);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarKemahasiswaan />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Banner Sambutan Unit Kemahasiswaan */}
        <div className="hero-banner rounded-3xl p-6 sm:p-9 mb-8">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
            Dashboard Unit Kemahasiswaan &amp; Konseling
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
            Selamat Datang, {user?.name || "Unit Kemahasiswaan"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Panel khusus Unit Kemahasiswaan untuk mengelola instrumen screening
            DASS-21 (soal, skor, aturan kategori, rekomendasi) serta memantau
            hasil screening mahasiswa untuk tindak lanjut konseling kampus.
          </p>
        </div>

        {/* 4 Kartu Statistik Screening */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Mahasiswa Sudah Screening
            </p>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? "-" : summary.totalParticipants}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Hanya mahasiswa yang telah mengisi tes
            </p>
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Total Sesi Screening
            </p>
            <p className="text-2xl font-bold text-teal-600">
              {loading ? "-" : summary.totalScreenings}
            </p>
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Butir Pertanyaan Aktif
            </p>
            <p className="text-2xl font-bold text-sky-600">
              {loading ? "-" : summary.totalQuestions}
            </p>
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Perlu Perhatian (Sedang–Sangat Berat)
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {loading ? "-" : summary.highRiskCount}
            </p>
          </div>
        </div>

        {/* 4 Menu Utama Unit Kemahasiswaan */}
        <h2 className="text-lg font-bold text-slate-800 mb-4">
          Menu Utama Unit Kemahasiswaan
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-teal-300 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">
                Analitik &amp; Pemantauan
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                Pantau Scatter Plot, cek skor per mahasiswa, lihat 21 jawaban,
                dan hubungi langsung lewat WhatsApp atau Email.
              </p>
            </div>
            <Link
              to="/kemahasiswaan/analitik"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition"
            >
              <span>Buka Analitik</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-emerald-300 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">
                Data &amp; Riwayat Mahasiswa
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                Lihat daftar mahasiswa yang sudah mengisi tes, Spider Chart
                riwayat skor, serta tombol kontak WhatsApp &amp; Email.
              </p>
            </div>
            <Link
              to="/kemahasiswaan/mahasiswa"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition"
            >
              <span>Buka Data Mahasiswa</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-sky-300 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">
                Kelola Pertanyaan
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                Tambah, ubah teks/bobot, aktifkan/nonaktifkan, atau hapus butir
                pernyataan DASS-21.
              </p>
            </div>
            <Link
              to="/kemahasiswaan/pertanyaan"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition"
            >
              <span>Kelola Soal</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-indigo-300 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">
                Pengaturan DASS-21
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                Atur rentang skor, pengali, kategori, teks rekomendasi, dan
                skala pilihan jawaban.
              </p>
            </div>
            <Link
              to="/kemahasiswaan/pengaturan-dass"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition"
            >
              <span>Atur DASS-21</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>

        {/* 5 Pengisi Screening Terbaru */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Mahasiswa Pengisi Screening Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                5 aktivitas pengisian kuesioner DASS-21 paling baru.
              </p>
            </div>
            <Link
              to="/kemahasiswaan/analitik"
              className="text-xs font-semibold text-teal-600 hover:underline"
            >
              Lihat Semua Pengisi &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 py-4">Memuat data pengisi...</p>
          ) : summary.recentParticipants.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Belum ada mahasiswa yang mengisi screening.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">Nama Mahasiswa</th>
                    <th className="py-2.5 px-3">Fakultas</th>
                    <th className="py-2.5 px-3 text-center">Total Skor</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Tindak Lanjut</th>
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {summary.recentParticipants.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-800 leading-tight">
                          {item.userName || "Mahasiswa"}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          NIM: {item.nim || "-"}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {item.faculty || "Lainnya"}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-teal-700">
                        {item.totalScore ?? 0}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                            item.category
                          )}`}
                        >
                          {item.category || "Normal"}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getFollowUpBadgeClass(
                            item.followUpStatus
                          )}`}
                        >
                          {getFollowUpLabel(item.followUpStatus)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatIndonesianDate(item.createdAt, true)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                        {(() => {
                          const waUrl = buildWhatsAppUrl({
                            whatsapp: item.whatsapp,
                            name: item.userName,
                            nim: item.nim,
                            category: item.category,
                            totalScore: item.totalScore,
                          });
                          const mailUrl = buildEmailUrl({
                            email: item.email,
                            name: item.userName,
                            nim: item.nim,
                            category: item.category,
                            totalScore: item.totalScore,
                          });
                          return (
                            <>
                              {waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                                >
                                  WhatsApp
                                </a>
                              ) : (
                                <span className="inline-block px-2.5 py-1 rounded-lg text-xs text-slate-400 bg-slate-100">
                                  No WA -
                                </span>
                              )}
                              {mailUrl && (
                                <a
                                  href={mailUrl}
                                  className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200"
                                >
                                  Email
                                </a>
                              )}
                            </>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Catatan Kerahasiaan Data Konseling & Informed Consent */}
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-5 flex items-start gap-3.5">
          <svg
            className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
            <strong>Kerahasiaan Data Konseling:</strong> Akses hasil screening
            mahasiswa hanya diberikan kepada Unit Kemahasiswaan untuk keperluan
            pendampingan sesuai *Informed Consent*. Pengelolaan akun pengguna,
            master fakultas, dan log keamanan dilakukan terpisah oleh Admin
            Sistem.
          </p>
        </div>
      </main>
    </div>
  );
};

export default DashboardKemahasiswaan;
