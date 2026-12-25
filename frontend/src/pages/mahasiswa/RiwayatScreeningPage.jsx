/**
 * ============================================================================
 * FILE: frontend/src/pages/mahasiswa/RiwayatScreeningPage.jsx
 * FUNGSI: Halaman Riwayat & Visualisasi Grafik Skor (Spider Chart) Mahasiswa.
 *
 * Fitur utama:
 * 1. 4 Kartu statistik ringkas: total sesi, skor terakhir, rata-rata skor,
 *    dan perubahan skor dibanding sesi sebelumnya.
 * 2. Spider Chart (Radar Chart) interaktif dengan 3 mode perbandingan:
 *    - `latest_vs_avg`  : Sesi terbaru dibanding rata-rata seluruh sesi.
 *    - `latest_vs_prev` : Sesi terbaru dibanding sesi tepat sebelumnya.
 *    - `all_recent`     : Membandingkan hingga 3 sesi terakhir sekaligus.
 * 3. Tabel riwayat seluruh sesi screening beserta tombol "Lihat Detail".
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";
import { Radar } from "react-chartjs-2";
import screeningService from "../../services/screeningService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
  interpretSubscale,
} from "../../utils/calculateScore";
import { downloadCsv } from "../../utils/exportCsv";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ConfirmModal from "../../components/ConfirmModal";

// Registrasi modul Chart.js yang dipakai oleh grafik Radar (Spider Chart)
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

// Label 3 sumbu aspek DASS-21 pada grafik Spider Chart
const RADAR_LABELS = ["Depresi", "Kecemasan", "Stres"];

const RiwayatScreeningPage = () => {
  // State data riwayat, mode perbandingan grafik, status loading/error, dan modal konfirmasi hapus
  const [history, setHistory] = useState([]); // Daftar riwayat diurutkan kronologis (lama -> baru)
  const [compareMode, setCompareMode] = useState("latest_vs_avg"); // Mode perbandingan grafik
  const [loading, setLoading] = useState(true); // Status pemuatan data riwayat
  const [errorMsg, setErrorMsg] = useState(""); // Pesan error jika gagal memuat/menghapus data
  const [deleteTarget, setDeleteTarget] = useState(null); // Item riwayat yang dipilih untuk dihapus
  const [isDeleting, setIsDeleting] = useState(false); // Status loading saat proses hapus berjalan

  // Menghapus satu riwayat screening terpilih melalui API lalu memperbarui daftar di state lokal
  const handleConfirmDeleteHistory = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id || deleteTarget.id;
    setIsDeleting(true);
    setErrorMsg("");
    try {
      // Panggil API penghapusan hasil screening berdasarkan ID
      await screeningService.deleteResultById(targetId);
      setHistory((prev) =>
        prev.filter((item) => (item._id || item.id) !== targetId)
      );
      setDeleteTarget(null);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menghapus riwayat screening."
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // Mengambil seluruh riwayat screening milik mahasiswa yang sedang login saat halaman dibuka
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        // Panggil API riwayat screening mahasiswa
        const rawData = await screeningService.getHistory();

        if (Array.isArray(rawData)) {
          // Urutkan dari yang terlama ke terbaru agar mudah menghitung perbandingan sesi
          const sorted = [...rawData].sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
          );
          setHistory(sorted);
        }
      } catch (error) {
        console.error("Gagal memuat riwayat screening:", error);
        setErrorMsg(
          "Gagal memuat grafik skor screening. Silakan coba beberapa saat lagi."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  // Menyiapkan dataset Spider Chart sesuai mode perbandingan yang dipilih pengguna
  const spiderChartData = useMemo(() => {
    if (history.length === 0) {
      return { labels: RADAR_LABELS, datasets: [] };
    }

    // Helper untuk mengambil nilai skor 3 subskala [Depresi, Kecemasan, Stres]
    const extractScores = (item) => [
      Number(item?.subScores?.Depresi ?? 0),
      Number(item?.subScores?.Kecemasan ?? 0),
      Number(item?.subScores?.Stres ?? 0),
    ];

    const latest = history[history.length - 1];
    const latestDate = latest?.createdAt
      ? formatIndonesianDate(latest.createdAt)
      : "Terbaru";

    // Mode 1: Bandingkan hingga 3 sesi terakhir sekaligus
    if (compareMode === "all_recent") {
      const recent = history.slice(-3).reverse();
      const palette = [
        { border: "rgb(13, 148, 136)", bg: "rgba(13, 148, 136, 0.22)" },
        { border: "rgb(14, 165, 233)", bg: "rgba(14, 165, 233, 0.14)" },
        { border: "rgb(245, 158, 11)", bg: "rgba(245, 158, 11, 0.10)" },
      ];

      return {
        labels: RADAR_LABELS,
        datasets: recent.map((item, idx) => ({
          label: item.createdAt
            ? `Sesi ${formatIndonesianDate(item.createdAt)}`
            : `Sesi #${history.length - idx}`,
          data: extractScores(item),
          borderColor: palette[idx % palette.length].border,
          backgroundColor: palette[idx % palette.length].bg,
          pointBackgroundColor: palette[idx % palette.length].border,
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          pointRadius: 4,
          borderWidth: idx === 0 ? 2.5 : 1.75,
        })),
      };
    }

    // Mode 2 & 3: Dataset utama selalu sesi terbaru, lalu ditambah pembanding (sebelumnya atau rata-rata)
    const datasets = [
      {
        label: `Sesi Terbaru (${latestDate})`,
        data: extractScores(latest),
        borderColor: "rgb(13, 148, 136)",
        backgroundColor: "rgba(13, 148, 136, 0.25)",
        pointBackgroundColor: "rgb(13, 148, 136)",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
        pointRadius: 5,
        borderWidth: 2.5,
      },
    ];

    if (compareMode === "latest_vs_prev" && history.length >= 2) {
      const prev = history[history.length - 2];
      const prevDate = prev?.createdAt
        ? formatIndonesianDate(prev.createdAt)
        : "Sebelumnya";
      datasets.push({
        label: `Sesi Sebelumnya (${prevDate})`,
        data: extractScores(prev),
        borderColor: "rgb(245, 158, 11)",
        backgroundColor: "rgba(245, 158, 11, 0.14)",
        pointBackgroundColor: "rgb(245, 158, 11)",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
        pointRadius: 4,
        borderWidth: 2,
        borderDash: [5, 5],
      });
    } else if (history.length >= 2) {
      const avgScores = RADAR_LABELS.map((aspect) => {
        const sum = history.reduce(
          (acc, item) => acc + Number(item?.subScores?.[aspect] ?? 0),
          0
        );
        return Number((sum / history.length).toFixed(1));
      });
      datasets.push({
        label: `Rata-Rata (${history.length} Sesi)`,
        data: avgScores,
        borderColor: "rgb(14, 165, 233)",
        backgroundColor: "rgba(14, 165, 233, 0.14)",
        pointBackgroundColor: "rgb(14, 165, 233)",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
        pointRadius: 4,
        borderWidth: 2,
        borderDash: [5, 5],
      });
    }

    return {
      labels: RADAR_LABELS,
      datasets,
    };
  }, [history, compareMode]);

  // Menghitung batas skala maksimum grafik radar (dibulatkan ke kelipatan 7 agar rapi)
  const radarMaxScale = useMemo(() => {
    let highest = 42;
    history.forEach((item) => {
      RADAR_LABELS.forEach((aspect) => {
        const val = Number(item?.subScores?.[aspect] ?? 0);
        if (val > highest) highest = val;
      });
      const perAspectMax = Math.round((Number(item?.maxScore) || 126) / 3);
      if (perAspectMax > highest) highest = perAspectMax;
    });
    return Math.ceil(highest / 7) * 7;
  }, [history]);

  // Opsi tampilan Chart.js untuk Spider Chart (legend, tooltip tingkat keparahan, dan skala sumbu)
  const spiderChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            padding: 16,
            color: "#334155",
            font: { size: 12, weight: "600" },
          },
        },
        tooltip: {
          backgroundColor: "#0f172a",
          titleColor: "#f8fafc",
          bodyColor: "#e2e8f0",
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const aspect = RADAR_LABELS[ctx.dataIndex];
              const score = ctx.raw;
              const latestItem = history[history.length - 1];
              const dbCat =
                ctx.datasetIndex === 0
                  ? latestItem?.subCategories?.[aspect]
                  : null;
              const level = dbCat || interpretSubscale(aspect, score).label;
              return `${ctx.dataset.label}: ${score} (${level})`;
            },
          },
        },
      },
      scales: {
        r: {
          min: 0,
          max: radarMaxScale,
          ticks: {
            stepSize: Math.max(7, Math.round(radarMaxScale / 6)),
            color: "#64748b",
            backdropColor: "transparent",
            font: { size: 10 },
          },
          grid: { color: "#e2e8f0" },
          angleLines: { color: "#cbd5e1" },
          pointLabels: {
            color: "#0f172a",
            font: { size: 13, weight: "700" },
          },
        },
      },
    }),
    [radarMaxScale, history]
  );

  // Statistik ringkas riwayat screening mahasiswa
  const stats = useMemo(() => {
    if (history.length === 0) {
      return {
        count: 0,
        latestScore: "-",
        averageScore: "-",
        trendLabel: "Belum Ada Data",
        trendStyle: "text-slate-400",
        latestItem: null,
      };
    }

    const total = history.reduce((acc, item) => acc + (item.totalScore ?? 0), 0);
    const latest = history[history.length - 1];
    let trendLabel = "Sesi Pertama";
    let trendStyle = "text-sky-600";

    if (history.length >= 2) {
      const prev = history[history.length - 2];
      const diff = (latest.totalScore ?? 0) - (prev.totalScore ?? 0);
      if (diff < 0) {
        trendLabel = `Menurun (${diff} poin)`;
        trendStyle = "text-emerald-600";
      } else if (diff > 0) {
        trendLabel = `Meningkat (+${diff} poin)`;
        trendStyle = "text-amber-600";
      } else {
        trendLabel = "Stabil (0 poin)";
        trendStyle = "text-teal-600";
      }
    }

    return {
      count: history.length,
      latestScore: latest.totalScore ?? 0,
      averageScore: (total / history.length).toFixed(1),
      trendLabel,
      trendStyle,
      latestItem: latest,
    };
  }, [history]);

  // Membalik urutan riwayat (terbaru di atas) khusus untuk ditampilkan di tabel riwayat
  const reversedHistory = useMemo(() => [...history].reverse(), [history]);

  // Handler ekspor seluruh riwayat screening pribadi mahasiswa ke file CSV
  const handleExportHistoryCsv = () => {
    if (history.length === 0) return;
    const headers = [
      "No",
      "Tanggal Screening",
      "Depresi",
      "Kecemasan",
      "Stres",
      "Total Skor",
      "Kategori",
    ];
    const rows = reversedHistory.map((item, idx) => [
      idx + 1,
      formatIndonesianDate(item.createdAt, true),
      item.subScores?.Depresi ?? 0,
      item.subScores?.Kecemasan ?? 0,
      item.subScores?.Stres ?? 0,
      item.totalScore ?? 0,
      item.category || "Normal",
    ]);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadCsv(`riwayat-screening-dass21-${dateTag}.csv`, headers, rows);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        {/* Header & Tombol Kembali ke Dashboard Mahasiswa */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-sky-600 mb-1">
              Riwayat &amp; Grafik Skor Screening
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Grafik Skor Screening (Spider Chart)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Visualisasi profil skor per kategori DASS-21 (Depresi, Kecemasan,
              Stres) serta riwayat hasil screening Anda.
            </p>
          </div>

          <Link
            to="/mahasiswa/dashboard"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs transition self-start sm:self-auto"
          >
            <span>&larr;</span>
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>

        {/* Kartu Ringkasan Skor */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Total Sesi Screening
            </p>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? "-" : stats.count}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Total Skor Terakhir
            </p>
            <p className="text-2xl font-bold text-teal-600">
              {loading ? "-" : stats.latestScore}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Rata-Rata Total Skor
            </p>
            <p className="text-2xl font-bold text-sky-600">
              {loading ? "-" : stats.averageScore}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Perubahan vs Sesi Sebelumnya
            </p>
            <p className={`text-lg font-bold ${stats.trendStyle}`}>
              {loading ? "-" : stats.trendLabel}
            </p>
          </div>
        </div>

        {/* Bagian Spider Chart per Kategori */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Spider Chart Skor per Kategori (DASS-21)
              </h2>
              <p className="text-xs text-slate-500">
                Area grafik yang lebih kecil mendekati pusat (0) menunjukkan
                tingkat keluhan yang lebih rendah pada Depresi, Kecemasan, dan
                Stres.
              </p>
            </div>

            {/* Tombol pilih mode perbandingan grafik (muncul jika sudah >= 2 sesi) & tombol tes baru */}
            <div className="flex flex-wrap items-center gap-2">
              {history.length >= 2 && (
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCompareMode("latest_vs_avg")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      compareMode === "latest_vs_avg"
                        ? "bg-white text-teal-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-800"
                    }`}
                  >
                    Terbaru vs Rata-Rata
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode("latest_vs_prev")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      compareMode === "latest_vs_prev"
                        ? "bg-white text-teal-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-800"
                    }`}
                  >
                    Terbaru vs Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode("all_recent")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      compareMode === "all_recent"
                        ? "bg-white text-teal-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-800"
                    }`}
                  >
                    3 Sesi Terakhir
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleExportHistoryCsv}
                disabled={history.length === 0}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-200 transition cursor-pointer"
              >
                Unduh Riwayat (CSV)
              </button>

              <Link
                to="/mahasiswa/screening"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition"
              >
                + Ambil Test Baru
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="h-80 flex items-center justify-center text-sm text-slate-400">
              Memuat spider chart skor screening...
            </div>
          ) : errorMsg ? (
            <div className="h-80 flex items-center justify-center p-4 text-center text-sm text-rose-600 bg-rose-50 rounded-xl border border-rose-200">
              {errorMsg}
            </div>
          ) : history.length === 0 ? (
            <div className="h-80 flex flex-col items-center justify-center text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6">
              <p className="text-sm font-medium text-slate-600 mb-2">
                Belum ada data skor untuk ditampilkan pada Spider Chart.
              </p>
              <p className="text-xs text-slate-400 mb-4">
                Selesaikan minimal satu kali test screening agar grafik skor
                muncul.
              </p>
              <Link
                to="/mahasiswa/screening"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 transition"
              >
                Mulai Test Screening
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
              <div className="lg:col-span-2 h-80 sm:h-96 w-full">
                <Radar data={spiderChartData} options={spiderChartOptions} />
              </div>

              {/* Ringkasan Subskala Sesi Terbaru */}
              {stats.latestItem?.subScores && (
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Skor Kategori Terbaru
                  </p>
                  {RADAR_LABELS.map((aspect) => {
                    const score = stats.latestItem.subScores?.[aspect] ?? 0;
                    const cat =
                      stats.latestItem.subCategories?.[aspect] ||
                      interpretSubscale(aspect, score).label;
                    return (
                      <div
                        key={aspect}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            {aspect}
                          </p>
                          <p className="text-2xl font-extrabold text-slate-800">
                            {score}
                            <span className="text-xs font-normal text-slate-400">
                              {" "}
                              / {Math.round((Number(stats.latestItem.maxScore) || 126) / 3)}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(
                            cat
                          )}`}
                        >
                          {cat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabel Riwayat Screening */}
        {!loading && reversedHistory.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-800 mb-4">
              Riwayat Hasil Screening
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Depresi</th>
                    <th className="py-3 px-4">Kecemasan</th>
                    <th className="py-3 px-4">Stres</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {reversedHistory.map((item, idx) => (
                    <tr
                      key={item._id || item.id || idx}
                      className="hover:bg-slate-50/80"
                    >
                      <td className="py-3.5 px-4">
                        {item.createdAt
                          ? formatIndonesianDate(item.createdAt)
                          : `Sesi ${reversedHistory.length - idx}`}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {item.subScores?.Depresi ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {item.subScores?.Kecemasan ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {item.subScores?.Stres ?? "-"}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                            item.category
                          )}`}
                        >
                          {item.category || "Tercatat"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <Link
                          to={
                            item?._id || item?.id
                              ? `/mahasiswa/hasil/${item._id || item.id}`
                              : "/mahasiswa/hasil"
                          }
                          state={{ result: item }}
                          className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100"
                        >
                          Detail
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <Footer />

      {/* Modal konfirmasi sebelum menghapus riwayat screening secara permanen */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Hapus Riwayat Screening?"
        message={`Riwayat screening tanggal ${
          deleteTarget?.createdAt
            ? formatIndonesianDate(deleteTarget.createdAt)
            : "-"
        } akan dihapus permanen dari akun Anda.`}
        confirmLabel="Ya, Hapus Riwayat"
        loading={isDeleting}
        onConfirm={handleConfirmDeleteHistory}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default RiwayatScreeningPage;
