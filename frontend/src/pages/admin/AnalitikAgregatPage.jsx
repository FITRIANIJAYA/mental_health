/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/AnalitikAgregatPage.jsx
 * FUNGSI: Halaman Grafik Analitik Agregat Kesehatan Mental khusus Admin.
 *
 * Fitur utama:
 * 1. Filter berdasarkan fakultas ("Semua Fakultas" atau fakultas tertentu).
 * 2. 3 Grafik Scatter Plot per subskala DASS-21 (Depresi, Kecemasan, Stres).
 * 3. 1 Grafik Scatter Plot keseluruhan untuk Total Skor DASS-21 (0 - 126).
 * 4. Tabel rekapitulasi jumlah sesi dan persentase per kategori keparahan.
 * 5. Tabel daftar nama mahasiswa yang telah mengisi screening (lengkap dengan
 *    pencarian nama/NIM, fakultas, rincian skor, kategori, dan waktu pengisian).
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Scatter } from "react-chartjs-2";
import kemahasiswaanService from "../../services/kemahasiswaanService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import SidebarKemahasiswaan from "../../components/SidebarKemahasiswaan";
import ConfirmModal from "../../components/ConfirmModal";
import FollowUpModal from "../../components/FollowUpModal";
import PaginationBar from "../../components/PaginationBar";
import { buildWhatsAppUrl, buildEmailUrl } from "../../utils/contactLinks";
import { downloadCsv } from "../../utils/exportCsv";
import {
  FOLLOWUP_OPTIONS,
  getFollowUpLabel,
  getFollowUpBadgeClass,
} from "../../utils/followUpUtils";

// Jumlah maksimal baris data mahasiswa yang ditampilkan per halaman tabel
const PARTICIPANTS_PAGE_SIZE = 10;

// Registrasi modul Chart.js yang dibutuhkan untuk menggambar Scatter Plot
ChartJS.register(LinearScale, PointElement, Title, Tooltip, Legend);

// Pengaturan warna titik grafik untuk tiap kategori keparahan DASS-21
const SEVERITY_CONFIG = [
  {
    label: "Normal",
    bg: "rgba(16, 185, 129, 0.85)",
    border: "rgb(5, 150, 105)",
  },
  {
    label: "Ringan",
    bg: "rgba(14, 165, 233, 0.85)",
    border: "rgb(2, 132, 199)",
  },
  {
    label: "Sedang",
    bg: "rgba(245, 158, 11, 0.85)",
    border: "rgb(217, 119, 6)",
  },
  {
    label: "Berat",
    bg: "rgba(249, 115, 22, 0.85)",
    border: "rgb(234, 88, 12)",
  },
  {
    label: "Sangat Berat",
    bg: "rgba(225, 29, 72, 0.85)",
    border: "rgb(190, 18, 60)",
  },
];

// Daftar 3 subskala DASS-21 yang masing-masing ditampilkan dalam grafik Scatter Plot terpisah
const ASPECT_LIST = [
  {
    key: "Depresi",
    title: "Scatter Plot Kategori Depresi",
    subtitle: "Sebaran skor subskala Depresi (0–42) tiap sesi screening",
    maxY: 42,
  },
  {
    key: "Kecemasan",
    title: "Scatter Plot Kategori Kecemasan",
    subtitle: "Sebaran skor subskala Kecemasan (0–42) tiap sesi screening",
    maxY: 42,
  },
  {
    key: "Stres",
    title: "Scatter Plot Kategori Stres",
    subtitle: "Sebaran skor subskala Stres (0–42) tiap sesi screening",
    maxY: 42,
  },
];

/**
 * Membangun dataset Scatter Plot per kategori keparahan (Normal..Sangat Berat)
 * untuk aspek tertentu (Depresi / Kecemasan / Stres) atau Total Skor.
 */
function buildScatterBySeverity(points = [], aspectKey = "TOTAL") {
  return {
    datasets: SEVERITY_CONFIG.map((sev) => {
      const data = points
        .filter((pt) => {
          const cat =
            aspectKey === "TOTAL"
              ? pt.category
              : pt.subCategories?.[aspectKey] || pt.category;
          return String(cat || "").toLowerCase() === sev.label.toLowerCase();
        })
        .map((pt) => ({
          x: pt.sessionIndex,
          y:
            aspectKey === "TOTAL"
              ? pt.totalScore
              : Number(pt.subScores?.[aspectKey] ?? 0),
          faculty: pt.faculty,
          category:
            aspectKey === "TOTAL"
              ? pt.category
              : pt.subCategories?.[aspectKey] || pt.category,
          aspect: aspectKey === "TOTAL" ? "Total Skor DASS-21" : aspectKey,
        }));

      return {
        label: sev.label,
        data,
        backgroundColor: sev.bg,
        borderColor: sev.border,
        borderWidth: 1.5,
        pointRadius: 6,
        pointHoverRadius: 8,
      };
    }),
  };
}

// Membuat konfigurasi tampilan (sumbu X/Y, legenda, dan tooltip) untuk grafik Scatter Plot
function createScatterOptions(yLabel, maxY = 42) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          usePointStyle: true,
          pointStyle: "circle",
          padding: 14,
          color: "#334155",
          font: { size: 11, weight: "600" },
        },
      },
      tooltip: {
        backgroundColor: "#0f172a",
        titleColor: "#f8fafc",
        bodyColor: "#e2e8f0",
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          title: (items) => {
            const raw = items[0]?.raw;
            return raw ? `Sesi Screening #${raw.x}` : "";
          },
          label: (ctx) => {
            const raw = ctx.raw;
            return [
              `${raw.aspect}: ${raw.y}`,
              `Kategori: ${raw.category}`,
              `Fakultas: ${raw.faculty}`,
            ];
          },
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Urutan Sesi Screening",
          color: "#64748b",
          font: { size: 11, weight: "600" },
        },
        beginAtZero: true,
        grid: { color: "#f1f5f9" },
        ticks: { color: "#64748b", font: { size: 11 }, precision: 0 },
      },
      y: {
        title: {
          display: true,
          text: yLabel,
          color: "#64748b",
          font: { size: 11, weight: "600" },
        },
        min: 0,
        suggestedMax: maxY,
        grid: { color: "#f1f5f9" },
        ticks: { color: "#64748b", font: { size: 11 }, precision: 0 },
      },
    },
  };
}

const AnalitikAgregatPage = () => {
  // State data agregat hasil screening dari backend (distribusi kategori, fakultas, titik scatter, dan daftar pengisi)
  const [analytics, setAnalytics] = useState({
    categoryDistribution: [],
    facultyDistribution: [],
    scatterPoints: [],
    participants: [],
    totalParticipants: 0,
    totalScreenings: 0,
  });
  // State filter data (fakultas, rentang tanggal, status tindak lanjut), pencarian, paginasi, serta status loading & notifikasi
  const [selectedFaculty, setSelectedFaculty] = useState("ALL"); // Filter fakultas aktif
  const [startDate, setStartDate] = useState(""); // Filter tanggal mulai (YYYY-MM-DD)
  const [endDate, setEndDate] = useState(""); // Filter tanggal akhir (YYYY-MM-DD)
  const [followUpFilter, setFollowUpFilter] = useState("ALL");
  const [facultyOptions, setFacultyOptions] = useState([]);
  const [searchParticipant, setSearchParticipant] = useState(""); // Pencarian nama/NIM pengisi
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modal Detail Hasil & 21 Jawaban per Butir (`screening_answers`)
  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    data: null,
  });

  // Modal Tindak Lanjut Konseling
  const [followUpTarget, setFollowUpTarget] = useState(null);

  // ConfirmModal Hapus Hasil Screening
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Memperbarui status tindak lanjut di state lokal setelah disimpan dari FollowUpModal
  const handleFollowUpSaved = (updated) => {
    setAnalytics((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === updated.id
          ? {
              ...p,
              followUpStatus: updated.followUpStatus,
              followUpNote: updated.followUpNote,
              followedUpAt: updated.followedUpAt,
            }
          : p
      ),
    }));
    setSuccessMsg("Status tindak lanjut konseling berhasil diperbarui.");
  };

  // Mengambil detail lengkap beserta 21 butir jawaban screening dari API untuk ditampilkan di modal
  const handleOpenScreeningDetail = async (row) => {
    setDetailModal({ open: true, loading: true, data: null });
    try {
      const detail = await kemahasiswaanService.getScreeningDetail(row.id);
      setDetailModal({ open: true, loading: false, data: detail });
    } catch (error) {
      setDetailModal({ open: false, loading: false, data: null });
      setErrorMsg(
        error.response?.data?.message ||
          "Gagal memuat detail jawaban hasil screening."
      );
    }
  };

  // Menghapus satu data hasil screening lewat API lalu memuat ulang data analitik terbaru
  const handleConfirmDeleteScreening = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await kemahasiswaanService.deleteScreening(deleteTarget.id);
      setSuccessMsg(
        `Hasil screening milik "${deleteTarget.userName}" berhasil dihapus.`
      );
      setDeleteTarget(null);
      const updated = await kemahasiswaanService.getAggregateAnalytics({
        faculty: selectedFaculty,
        startDate,
        endDate,
      });
      if (updated) {
        setAnalytics({
          categoryDistribution: updated.categoryDistribution || [],
          facultyDistribution: updated.facultyDistribution || [],
          scatterPoints: updated.scatterPoints || [],
          participants: updated.participants || [],
          totalParticipants: updated.totalParticipants ?? 0,
          totalScreenings: updated.totalScreenings ?? 0,
        });
      }
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menghapus hasil screening."
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // Muat daftar fakultas aktif secara read-only untuk filter analitik
  useEffect(() => {
    let isMounted = true;
    kemahasiswaanService
      .getPublicFaculties()
      .then((rows) => {
        if (isMounted && Array.isArray(rows) && rows.length > 0) {
          setFacultyOptions(rows);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Muat ulang data analitik setiap kali filter fakultas atau rentang tanggal berubah
  useEffect(() => {
    const fetchAnalytics = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const data = await kemahasiswaanService.getAggregateAnalytics({
          faculty: selectedFaculty,
          startDate,
          endDate,
        });

        if (data) {
          setAnalytics({
            categoryDistribution: data.categoryDistribution || [],
            facultyDistribution: data.facultyDistribution || [],
            scatterPoints: data.scatterPoints || [],
            participants: data.participants || [],
            totalParticipants: data.totalParticipants ?? 0,
            totalScreenings: data.totalScreenings ?? 0,
          });
          setCurrentPage(1);
        }
      } catch (error) {
        console.error("Gagal memuat data analitik agregat:", error);
        setErrorMsg(
          error.response?.data?.message ||
            "Gagal memuat data analitik agregat. Silakan muat ulang halaman."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [selectedFaculty, startDate, endDate]);

  // Menyaring daftar mahasiswa pengisi screening berdasarkan pencarian & status tindak lanjut
  const filteredParticipants = useMemo(() => {
    const q = searchParticipant.trim().toLowerCase();
    return analytics.participants.filter((item) => {
      const matchFollowUp =
        followUpFilter === "ALL" ||
        (item.followUpStatus || "belum_dihubungi") === followUpFilter;
      const matchSearch =
        !q ||
        String(item.userName || "").toLowerCase().includes(q) ||
        String(item.nim || "").toLowerCase().includes(q) ||
        String(item.faculty || "").toLowerCase().includes(q) ||
        String(item.category || "").toLowerCase().includes(q);
      return matchFollowUp && matchSearch;
    });
  }, [analytics.participants, searchParticipant, followUpFilter]);

  // Perhitungan paginasi sisi klien untuk memotong daftar mahasiswa per halaman
  const totalParticipantPages = Math.max(
    1,
    Math.ceil(filteredParticipants.length / PARTICIPANTS_PAGE_SIZE)
  );
  const safeParticipantPage = Math.min(currentPage, totalParticipantPages);
  const paginatedParticipants = useMemo(() => {
    const start = (safeParticipantPage - 1) * PARTICIPANTS_PAGE_SIZE;
    return filteredParticipants.slice(start, start + PARTICIPANTS_PAGE_SIZE);
  }, [filteredParticipants, safeParticipantPage]);

  // Mengekspor daftar mahasiswa hasil filter saat ini ke file CSV untuk pelaporan
  const handleExportCsv = () => {
    const headers = [
      "No",
      "Nama Mahasiswa",
      "NIM",
      "Email",
      "WhatsApp",
      "Fakultas",
      "Skor Depresi",
      "Skor Kecemasan",
      "Skor Stres",
      "Total Skor",
      "Kategori",
      "Status Tindak Lanjut",
      "Catatan Tindak Lanjut",
      "Waktu Pengisian",
    ];
    const rows = filteredParticipants.map((row, idx) => [
      idx + 1,
      row.userName || "Mahasiswa",
      row.nim || "-",
      row.email || "-",
      row.whatsapp || "-",
      row.faculty || "-",
      row.subScores?.Depresi ?? 0,
      row.subScores?.Kecemasan ?? 0,
      row.subScores?.Stres ?? 0,
      row.totalScore ?? 0,
      row.category || "Normal",
      getFollowUpLabel(row.followUpStatus),
      row.followUpNote || "",
      formatIndonesianDate(row.createdAt, true),
    ]);
    const suffix = new Date().toISOString().slice(0, 10);
    downloadCsv(`laporan-screening-dass21-${suffix}.csv`, headers, rows);
  };

  // Scatter Plot 1: Sebaran Total Skor DASS-21 per Kategori Keparahan
  const overallScatterData = useMemo(
    () => buildScatterBySeverity(analytics.scatterPoints, "TOTAL"),
    [analytics.scatterPoints]
  );

  // Scatter Plot per Kategori Aspek DASS-21 (Depresi, Kecemasan, Stres)
  const aspectScatterData = useMemo(() => {
    return ASPECT_LIST.reduce((acc, item) => {
      acc[item.key] = buildScatterBySeverity(analytics.scatterPoints, item.key);
      return acc;
    }, {});
  }, [analytics.scatterPoints]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarKemahasiswaan />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header & Tombol Kembali ke Dashboard Unit Kemahasiswaan */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Unit Kemahasiswaan
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Grafik Analitik &amp; Pemantauan Screening
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Visualisasi <strong>Scatter Plot per Kategori</strong> secara
              agregat serta daftar pemantauan pengisi screening terbatas bagi
              Unit Kemahasiswaan / layanan konseling kampus (sesuai Informed
              Consent).
            </p>
          </div>

          <Link
            to="/kemahasiswaan/dashboard"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs transition self-start sm:self-auto"
          >
            <span>&larr;</span>
            <span>Dashboard Kemahasiswaan</span>
          </Link>
        </div>

        {/* Filter Fakultas, Rentang Tanggal & Ringkasan */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs mb-8 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-xs text-slate-500">Partisipan Unik</p>
                <p className="text-xl font-bold text-slate-800">
                  {loading ? "-" : analytics.totalParticipants} Mahasiswa
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200" />
              <div>
                <p className="text-xs text-slate-500">Total Screening</p>
                <p className="text-xl font-bold text-teal-600">
                  {loading ? "-" : analytics.totalScreenings} Sesi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || filteredParticipants.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 shadow-2xs transition cursor-pointer self-start md:self-auto"
            >
              <span>Ekspor Laporan CSV</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="facultyFilter"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                Fakultas:
              </label>
              <select
                id="facultyFilter"
                value={selectedFaculty}
                onChange={(e) => setSelectedFaculty(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="ALL">Semua Fakultas</option>
                {facultyOptions.map((fac) => (
                  <option key={fac.id || fac.code} value={fac.code}>
                    {fac.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="startDateFilter"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                Dari:
              </label>
              <input
                id="startDateFilter"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="endDateFilter"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                Sampai:
              </label>
              <input
                id="endDateFilter"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {(selectedFaculty !== "ALL" || startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFaculty("ALL");
                  setStartDate("");
                  setEndDate("");
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Notifikasi Berhasil dan Error */}
        {successMsg && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex justify-between items-center">
            <span>{successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg("")}
              className="font-bold px-2 cursor-pointer"
            >
              &times;
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Scatter Plot per Kategori Aspek DASS-21 (Depresi, Kecemasan, Stres) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {ASPECT_LIST.map((aspect) => (
            <div
              key={aspect.key}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs"
            >
              <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-700 mb-2">
                Kategori: {aspect.key}
              </span>
              <h2 className="text-base font-bold text-slate-800 mb-1">
                {aspect.title}
              </h2>
              <p className="text-xs text-slate-500 mb-5">{aspect.subtitle}</p>

              {loading ? (
                <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                  Memuat scatter plot...
                </div>
              ) : analytics.scatterPoints.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 px-4 text-center">
                  Belum ada data untuk filter fakultas ini.
                </div>
              ) : (
                <div className="h-64">
                  <Scatter
                    data={aspectScatterData[aspect.key]}
                    options={createScatterOptions(
                      `Skor ${aspect.key} (0–42)`,
                      aspect.maxY
                    )}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Scatter Plot Keseluruhan (Total Skor DASS-21 per Kategori Keparahan) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-8">
          <div className="mb-5">
            <h2 className="text-base font-bold text-slate-800 mb-1">
              Scatter Plot Total Skor DASS-21 per Kategori Tingkat Keparahan
            </h2>
            <p className="text-xs text-slate-500">
              Setiap titik merepresentasikan satu sesi screening mahasiswa.
              Klik legenda warna untuk menyaring kategori tertentu.
            </p>
          </div>

          {loading ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              Memuat scatter plot keseluruhan...
            </div>
          ) : analytics.scatterPoints.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Belum ada data agregat untuk filter ini.
            </div>
          ) : (
            <div className="h-72 sm:h-80">
              <Scatter
                data={overallScatterData}
                options={createScatterOptions("Total Skor DASS-21 (0–126)", 126)}
              />
            </div>
          )}
        </div>

        {/* Tabel Rekapitulasi Agregat per Kategori */}
        {!loading && analytics.categoryDistribution.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-8">
            <h2 className="text-base font-bold text-slate-800 mb-4">
              Rekapitulasi Statistik Kategori (Agregat)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3 px-4">Kategori Hasil</th>
                    <th className="py-3 px-4">Jumlah Sesi</th>
                    <th className="py-3 px-4">Persentase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {analytics.categoryDistribution.map((row, index) => {
                    const percentage =
                      analytics.totalScreenings > 0
                        ? ((row.count / analytics.totalScreenings) * 100).toFixed(1)
                        : "0.0";
                    return (
                      <tr key={index} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                              row.category
                            )}`}
                          >
                            {row.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-medium">
                          {row.count} sesi
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {percentage}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tabel Daftar Mahasiswa yang Telah Mengisi Screening */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Daftar Mahasiswa Pengisi Screening ({filteredParticipants.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan nama, NIM, fakultas, rincian skor DASS-21, dan waktu
                pengisian screening mahasiswa.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                value={followUpFilter}
                onChange={(e) => {
                  setFollowUpFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
              >
                <option value="ALL">Semua Tindak Lanjut</option>
                {FOLLOWUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={searchParticipant}
                onChange={(e) => {
                  setSearchParticipant(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama, NIM, fakultas, kategori..."
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Memuat daftar mahasiswa pengisi screening...
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              {analytics.participants.length === 0
                ? "Belum ada mahasiswa yang mengisi screening untuk filter ini."
                : "Tidak ada mahasiswa yang cocok dengan kata kunci pencarian."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3 px-4 w-12">No</th>
                    <th className="py-3 px-4">Nama Mahasiswa</th>
                    <th className="py-3 px-4">Fakultas</th>
                    <th className="py-3 px-4 text-center">Depresi</th>
                    <th className="py-3 px-4 text-center">Kecemasan</th>
                    <th className="py-3 px-4 text-center">Stres</th>
                    <th className="py-3 px-4 text-center">Total</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Tindak Lanjut</th>
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {paginatedParticipants.map((row, idx) => (
                    <tr
                      key={row.id || `${row.userId}-${idx}`}
                      className="hover:bg-slate-50/80"
                    >
                      <td className="py-3.5 px-4 text-slate-400 font-medium">
                        {(safeParticipantPage - 1) * PARTICIPANTS_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {(row.userName || "M").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800 leading-tight">
                              {row.userName || "Mahasiswa"}
                            </p>
                            <p className="text-xs text-slate-400">
                              NIM: {row.nim || "-"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {row.faculty || "Lainnya"}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {row.subScores?.Depresi ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {row.subScores?.Kecemasan ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {row.subScores?.Stres ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-teal-700">
                        {row.totalScore ?? 0}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                            row.category
                          )}`}
                        >
                          {row.category || "Normal"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() =>
                            setFollowUpTarget({
                              screeningId: row.id,
                              studentName: row.userName,
                              nim: row.nim,
                              category: row.category,
                              followUpStatus: row.followUpStatus,
                              followUpNote: row.followUpNote,
                            })
                          }
                          title={row.followUpNote || "Klik untuk memperbarui status tindak lanjut"}
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:opacity-80 ${getFollowUpBadgeClass(
                            row.followUpStatus
                          )}`}
                        >
                          {getFollowUpLabel(row.followUpStatus)}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatIndonesianDate(row.createdAt, true)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        {(() => {
                          const waUrl = buildWhatsAppUrl({
                            whatsapp: row.whatsapp,
                            name: row.userName,
                            nim: row.nim,
                            category: row.category,
                            totalScore: row.totalScore,
                          });
                          const mailUrl = buildEmailUrl({
                            email: row.email,
                            name: row.userName,
                            nim: row.nim,
                            category: row.category,
                            totalScore: row.totalScore,
                          });
                          return (
                            <>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                                >
                                  WA
                                </a>
                              )}
                              {mailUrl && (
                                <a
                                  href={mailUrl}
                                  className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100"
                                >
                                  Email
                                </a>
                              )}
                            </>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => handleOpenScreeningDetail(row)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar
                currentPage={safeParticipantPage}
                totalPages={totalParticipantPages}
                totalItems={filteredParticipants.length}
                pageSize={PARTICIPANTS_PAGE_SIZE}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
      </main>

      {/* MODAL DETAIL HASIL & 21 JAWABAN PER BUTIR */}
      {detailModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setDetailModal({ open: false, loading: false, data: null })}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl p-6 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-lg font-bold text-slate-800">
                Detail Hasil &amp; Jawaban Screening
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDetailModal({ open: false, loading: false, data: null })
                }
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            {detailModal.loading ? (
              <p className="py-10 text-center text-sm text-slate-400">
                Memuat detail jawaban dari database...
              </p>
            ) : detailModal.data ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs sm:text-sm">
                  <div>
                    <p className="text-slate-400 text-xs">Mahasiswa</p>
                    <p className="font-bold text-slate-800">
                      {detailModal.data.user?.name || "Mahasiswa"}
                    </p>
                    <p className="text-xs text-slate-500">
                      NIM: {detailModal.data.user?.nim || "-"} &bull;{" "}
                      {detailModal.data.faculty || "-"}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-slate-400 text-xs">Skor &amp; Kategori</p>
                    <p className="font-bold text-teal-700 text-base">
                      Total: {detailModal.data.totalScore} /{" "}
                      {detailModal.data.maxScore}
                    </p>
                    <span
                      className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                        detailModal.data.category
                      )}`}
                    >
                      {detailModal.data.category}
                    </span>
                  </div>
                </div>

                {detailModal.data.recommendation && (
                  <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-100 text-xs sm:text-sm text-slate-700">
                    <strong className="block mb-1 text-slate-800">
                      Rekomendasi Tindak Lanjut:
                    </strong>
                    {detailModal.data.recommendation}
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Rincian Jawaban per Butir (
                    {detailModal.data.answerDetails?.length || 0} butir)
                  </h3>
                  {Array.isArray(detailModal.data.answerDetails) &&
                  detailModal.data.answerDetails.length > 0 ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                            <th className="py-2 px-3 w-10">No</th>
                            <th className="py-2 px-3">Pernyataan</th>
                            <th className="py-2 px-3 w-24">Aspek</th>
                            <th className="py-2 px-3 w-16 text-center">Skor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailModal.data.answerDetails.map((ans, i) => (
                            <tr key={ans.id || i}>
                              <td className="py-2 px-3 text-slate-400">{i + 1}</td>
                              <td className="py-2 px-3 text-slate-700">
                                {ans.questionText || `Soal #${ans.questionId}`}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-600">
                                {ans.questionCategory}
                              </td>
                              <td className="py-2 px-3 text-center font-bold text-teal-700">
                                {ans.score}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Detail jawaban ter-normalisasi belum tersedia untuk sesi
                      lama ini.
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const u = detailModal.data?.user;
                  if (!u) return null;
                  const waUrl = buildWhatsAppUrl({
                    whatsapp: u.whatsapp,
                    name: u.name,
                    nim: u.nim,
                    category: detailModal.data?.category,
                    totalScore: detailModal.data?.totalScore,
                  });
                  const mailUrl = buildEmailUrl({
                    email: u.email,
                    name: u.name,
                    nim: u.nim,
                    category: detailModal.data?.category,
                    totalScore: detailModal.data?.totalScore,
                  });
                  return (
                    <>
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                        >
                          Hubungi via WhatsApp
                        </a>
                      ) : (
                        <span className="px-3 py-2 rounded-xl text-xs text-slate-400 bg-slate-100">
                          Nomor WA belum diisi
                        </span>
                      )}
                      {mailUrl && (
                        <a
                          href={mailUrl}
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200"
                        >
                          Kirim Email
                        </a>
                      )}
                    </>
                  );
                })()}
              </div>
              <button
                type="button"
                onClick={() =>
                  setDetailModal({ open: false, loading: false, data: null })
                }
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TINDAK LANJUT KONSELING */}
      <FollowUpModal
        isOpen={!!followUpTarget}
        target={followUpTarget}
        onSaved={handleFollowUpSaved}
        onClose={() => setFollowUpTarget(null)}
      />

      {/* MODAL KONFIRMASI HAPUS HASIL SCREENING */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Hapus Data Hasil Screening?"
        message={`Data screening milik "${deleteTarget?.userName || ""}" (skor ${deleteTarget?.totalScore ?? 0}) beserta seluruh detail jawabannya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Data"
        loading={isDeleting}
        onConfirm={handleConfirmDeleteScreening}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AnalitikAgregatPage;
