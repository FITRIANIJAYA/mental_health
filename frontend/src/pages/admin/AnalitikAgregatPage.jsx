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
import adminService from "../../services/adminService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import SidebarAdmin from "../../components/SidebarAdmin";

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

const ASPECT_LIST = [
  {
    key: "Depresi",
    title: "Scatter Plot Kategori Depresi",
    subtitle: "Sebaran skor subskala Depresi (0–42) tiap sesi anonim",
    maxY: 42,
  },
  {
    key: "Kecemasan",
    title: "Scatter Plot Kategori Kecemasan",
    subtitle: "Sebaran skor subskala Kecemasan (0–42) tiap sesi anonim",
    maxY: 42,
  },
  {
    key: "Stres",
    title: "Scatter Plot Kategori Stres",
    subtitle: "Sebaran skor subskala Stres (0–42) tiap sesi anonim",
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
            return raw ? `Sesi Anonim #${raw.x}` : "";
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
          text: "Urutan Sesi Screening (Anonim)",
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
  const [analytics, setAnalytics] = useState({
    categoryDistribution: [],
    facultyDistribution: [],
    scatterPoints: [],
    participants: [],
    totalParticipants: 0,
    totalScreenings: 0,
  });
  const [selectedFaculty, setSelectedFaculty] = useState("ALL"); // Filter fakultas aktif
  const [searchParticipant, setSearchParticipant] = useState(""); // Pencarian nama/NIM pengisi
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Muat ulang data analitik setiap kali admin mengganti pilihan filter fakultas
  useEffect(() => {
    const fetchAnalytics = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const data = await adminService.getAggregateAnalytics({
          faculty: selectedFaculty,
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
        }
      } catch (error) {
        console.error("Gagal memuat data analitik agregat:", error);
        setErrorMsg(
          "Gagal memuat data analitik agregat. Silakan muat ulang halaman."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [selectedFaculty]);

  // Menyaring daftar mahasiswa pengisi screening berdasarkan kata kunci pencarian (nama/NIM/fakultas)
  const filteredParticipants = useMemo(() => {
    const q = searchParticipant.trim().toLowerCase();
    if (!q) return analytics.participants;
    return analytics.participants.filter((item) => {
      return (
        String(item.userName || "").toLowerCase().includes(q) ||
        String(item.nim || "").toLowerCase().includes(q) ||
        String(item.faculty || "").toLowerCase().includes(q) ||
        String(item.category || "").toLowerCase().includes(q)
      );
    });
  }, [analytics.participants, searchParticipant]);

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
      <SidebarAdmin />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header & Tombol Kembali ke Dashboard Admin (Sesuai Flowchart) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Menu Pengelola
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Grafik Analitik Agregat Mental Health
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Visualisasi <strong>Scatter Plot per Kategori</strong> kesehatan
              mental mahasiswa secara anonim dan teragregasi.
            </p>
          </div>

          <Link
            to="/admin/dashboard"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs transition self-start sm:self-auto"
          >
            <span>&larr;</span>
            <span>Kembali ke Dashboard Admin</span>
          </Link>
        </div>

        {/* Filter Fakultas & Ringkasan */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="facultyFilter"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              Filter Fakultas:
            </label>
            <select
              id="facultyFilter"
              value={selectedFaculty}
              onChange={(e) => setSelectedFaculty(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">Semua Fakultas</option>
              <option value="MIPA">FMIPA</option>
              <option value="Teknik">Fakultas Teknik</option>
              <option value="Kedokteran">Fakultas Kedokteran</option>
              <option value="Ekonomi dan Bisnis">
                Fakultas Ekonomi &amp; Bisnis
              </option>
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
              Setiap titik merepresentasikan satu sesi screening mahasiswa secara
              anonim. Klik legenda warna untuk menyaring kategori tertentu.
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

            <div className="w-full sm:w-72">
              <input
                type="text"
                value={searchParticipant}
                onChange={(e) => setSearchParticipant(e.target.value)}
                placeholder="Cari nama, NIM, fakultas, kategori..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                    <th className="py-3 px-4">Waktu Pengisian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {filteredParticipants.map((row, idx) => (
                    <tr
                      key={row.id || `${row.userId}-${idx}`}
                      className="hover:bg-slate-50/80"
                    >
                      <td className="py-3.5 px-4 text-slate-400 font-medium">
                        {idx + 1}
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
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatIndonesianDate(row.createdAt, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AnalitikAgregatPage;
