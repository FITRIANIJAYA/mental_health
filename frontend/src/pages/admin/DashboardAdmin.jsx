/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/DashboardAdmin.jsx
 * FUNGSI: Halaman utama (Dashboard) khusus Admin / Unit Kemahasiswaan.
 *
 * Menampilkan:
 * 1. Sidebar navigasi khusus admin (`SidebarAdmin`).
 * 2. 4 Kartu statistik ringkas agregat (jumlah mahasiswa partisipan, total
 *    sesi screening, jumlah pertanyaan aktif, dan sesi kategori perlu perhatian).
 * 3. Dua kartu pintasan fitur utama: "Grafik Analitik Agregat" dan
 *    "Kelola Pertanyaan Kuesioner".
 * 4. Pengingat prinsip kerahasiaan data bahwa admin hanya melihat data anonim.
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import adminService from "../../services/adminService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import SidebarAdmin from "../../components/SidebarAdmin";

const DashboardAdmin = () => {
  // State untuk menyimpan 4 angka statistik agregat + 5 pengisi screening terbaru dari backend
  const [summary, setSummary] = useState({
    totalStudents: 0,
    totalScreenings: 0,
    totalQuestions: 0,
    highRiskCount: 0,
    recentParticipants: [],
  });
  const [loading, setLoading] = useState(true);

  // Ambil ringkasan statistik admin saat halaman pertama kali dibuka
  useEffect(() => {
    const fetchAdminSummary = async () => {
      try {
        const data = await adminService.getSummary();
        if (data) {
          setSummary({
            totalStudents: data.totalStudents ?? 0,
            totalScreenings: data.totalScreenings ?? 0,
            totalQuestions: data.totalQuestions ?? 0,
            highRiskCount: data.highRiskCount ?? 0,
            recentParticipants: Array.isArray(data.recentParticipants)
              ? data.recentParticipants
              : [],
          });
        }
      } catch (error) {
        console.error("Gagal memuat ringkasan dashboard admin:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAdminSummary();
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Navigasi Sidebar Khusus Admin */}
      <SidebarAdmin />

      {/* Konten Utama Dashboard Admin */}
      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Dashboard */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs mb-8">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
            Dashboard Admin 
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
            Selamat Datang Admin
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Panel tata kelola instrumen screening dan analitik statistik
            kesehatan mental mahasiswa secara agregat untuk mendukung kebijakan
            layanan konseling kampus.
          </p>
        </div>

        {/* Kartu Ringkasan Statistik Agregat */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Mahasiswa Partisipan
            </p>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? "-" : summary.totalStudents}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Total Sesi Screening
            </p>
            <p className="text-2xl font-bold text-teal-600">
              {loading ? "-" : summary.totalScreenings}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Butir Pertanyaan Aktif
            </p>
            <p className="text-2xl font-bold text-sky-600">
              {loading ? "-" : summary.totalQuestions}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Perlu Perhatian (Agregat)
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {loading ? "-" : summary.highRiskCount}
            </p>
          </div>
        </div>

        {/* Dua Fitur Utama Admin Sesuai Flowchart */}
        <h2 className="text-lg font-bold text-slate-800 mb-4">
          Menu Utama Pengelola
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Fitur 1: Grafik Analitik Agregat Mental Health */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs hover:border-teal-300 transition flex flex-col justify-between">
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
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Grafik Analitik Agregat Mental Health
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Tinjau distribusi tingkat kesehatan mental mahasiswa secara
                keseluruhan dan per fakultas tanpa membuka identitas pribadi
                mahasiswa untuk mendukung kebijakan layanan konseling.
              </p>
            </div>

            <Link
              to="/admin/analitik"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition"
            >
              <span>Buka Analitik Agregat</span>
              <span>&rarr;</span>
            </Link>
          </div>

          {/* Fitur 2: Kelola Pertanyaan */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs hover:border-sky-300 transition flex flex-col justify-between">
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
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Kelola Pertanyaan Kuesioner
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Tambah, perbarui, nonaktifkan, atau hapus daftar pertanyaan
                instrumen screening psikologis (DASS-21) yang ditampilkan kepada
                mahasiswa saat mengisi kuesioner.
              </p>
            </div>

            <Link
              to="/admin/pertanyaan"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition"
            >
              <span>Kelola Pertanyaan</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>

        {/* Daftar Ringkas Pengisi Screening Terbaru */}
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
              to="/admin/analitik"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline"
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
                    <th className="py-2.5 px-3 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {summary.recentParticipants.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {(item.userName || "M").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800 leading-tight">
                              {item.userName || "Mahasiswa"}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              NIM: {item.nim || "-"}
                            </p>
                          </div>
                        </div>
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
                      <td className="py-3 px-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {formatIndonesianDate(item.createdAt, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Catatan Privasi & Etika Data */}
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
            <strong>Prinsip Kerahasiaan Data:</strong> Data identitas mahasiswa
            pengisi screening hanya diperuntukkan bagi pengelola layanan
            konseling kampus guna keperluan pendampingan dan wajib dijaga
            kerahasiaannya.
          </p>
        </div>
      </main>
    </div>
  );
};

export default DashboardAdmin;
