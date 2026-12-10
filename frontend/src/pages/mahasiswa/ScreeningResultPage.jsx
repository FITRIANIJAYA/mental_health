/**
 * ============================================================================
 * FILE: frontend/src/pages/mahasiswa/ScreeningResultPage.jsx
 * FUNGSI: Halaman tampilan detail hasil satu sesi screening DASS-21.
 *
 * Menampilkan:
 * 1. Spider Chart (Radar Chart) untuk 3 aspek utama: Depresi, Kecemasan, Stres.
 * 2. Kartu rincian skor mentah, skor x2, dan kategori masing-masing aspek.
 * 3. Total skor gabungan dan label indikasi tertinggi.
 * 4. Teks interpretasi & saran tindak lanjut serta tabel norma resmi DASS-21.
 *
 * Data hasil diambil dari `location.state.result` (saat baru selesai tes atau
 * klik "Lihat Detail" dari riwayat), atau otomatis memuat hasil terbaru dari
 * server jika halaman dibuka langsung/di-refresh.
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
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
  DASS21_NORM_TABLE,
  formatIndonesianDate,
  getCategoryBadgeClass,
  interpretSubscale,
} from "../../utils/calculateScore";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

// Mendaftarkan komponen Chart.js yang dibutuhkan untuk menggambar grafik Radar (Spider Chart)
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

// Tiga sumbu utama pada Spider Chart DASS-21
const RADAR_LABELS = ["Depresi", "Kecemasan", "Stres"];

const ScreeningResultPage = () => {
  const location = useLocation();
  // Ambil hasil dari state navigasi (jika ada); jika tidak ada, akan di-fetch dari riwayat
  const [result, setResult] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(!location.state?.result);

  // Jika `result` belum tersedia (misalnya halaman di-refresh), ambil hasil paling baru dari server
  useEffect(() => {
    if (!result) {
      const fetchLatestResult = async () => {
        try {
          const history = await screeningService.getHistory();
          if (Array.isArray(history) && history.length > 0) {
            const sorted = [...history].sort(
              (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
            );
            setResult(sorted[0]);
          }
        } catch (error) {
          console.error("Gagal memuat hasil screening:", error);
        } finally {
          setLoading(false);
        }
      };

      fetchLatestResult();
    }
  }, [result]);

  // Menyiapkan data grafik Spider Chart berdasarkan skor 3 subskala
  const spiderData = useMemo(() => {
    const scores = RADAR_LABELS.map((aspect) =>
      Number(result?.subScores?.[aspect] ?? 0)
    );
    return {
      labels: RADAR_LABELS,
      datasets: [
        {
          label: "Skor DASS-21 Anda",
          data: scores,
          borderColor: "rgb(13, 148, 136)",
          backgroundColor: "rgba(13, 148, 136, 0.25)",
          pointBackgroundColor: "rgb(13, 148, 136)",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          pointRadius: 5,
          borderWidth: 2.5,
        },
      ],
    };
  }, [result]);

  const spiderOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0f172a",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const aspect = RADAR_LABELS[ctx.dataIndex];
              const level = interpretSubscale(aspect, ctx.raw).label;
              return `${aspect}: ${ctx.raw} (${level})`;
            },
          },
        },
      },
      scales: {
        r: {
          min: 0,
          max: 42,
          ticks: {
            stepSize: 7,
            color: "#64748b",
            backdropColor: "transparent",
            font: { size: 10 },
          },
          grid: { color: "#e2e8f0" },
          angleLines: { color: "#cbd5e1" },
          pointLabels: {
            color: "#0f172a",
            font: { size: 12, weight: "700" },
          },
        },
      },
    }),
    []
  );

  // Menentukan tema warna kartu/badge dan teks saran cadangan berdasarkan kategori hasil
  const getResultTheme = (category = "") => {
    const lower = String(category).toLowerCase();

    if (lower.includes("sangat berat") || lower.includes("parah")) {
      return {
        badge: "bg-rose-100 text-rose-800 border-rose-200",
        cardBorder: "border-rose-200",
        scoreText: "text-rose-600",
        advice:
          "Hasil screening menunjukkan tingkat gejala yang sangat tinggi. Sangat disarankan untuk segera menghubungi Layanan Konseling Kampus, psikolog, atau tenaga profesional kesehatan mental agar mendapatkan pendampingan yang tepat.",
      };
    }

    if (lower.includes("berat") || lower.includes("tinggi")) {
      return {
        badge: "bg-orange-100 text-orange-800 border-orange-200",
        cardBorder: "border-orange-200",
        scoreText: "text-orange-600",
        advice:
          "Hasil screening menunjukkan tingkat gejala yang cukup tinggi. Sebaiknya segera berkonsultasi dengan konselor kampus, Dosen Penasihat Akademik, atau tenaga profesional kesehatan mental.",
      };
    }

    if (lower.includes("sedang")) {
      return {
        badge: "bg-amber-100 text-amber-800 border-amber-200",
        cardBorder: "border-amber-200",
        scoreText: "text-amber-600",
        advice:
          "Anda terindikasi mengalami tekanan pada tingkat sedang. Luangkan waktu untuk beristirahat, kelola beban kuliah secara bertahap, dan pertimbangkan berdiskusi dengan layanan konseling mahasiswa jika keluhan berlanjut.",
      };
    }

    if (lower.includes("ringan")) {
      return {
        badge: "bg-sky-100 text-sky-800 border-sky-200",
        cardBorder: "border-sky-200",
        scoreText: "text-sky-600",
        advice:
          "Terdeteksi indikasi gejala ringan. Perhatikan pola tidur, jaga keseimbangan waktu belajar dan istirahat, serta lakukan screening ulang bila diperlukan.",
      };
    }

    return {
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
      cardBorder: "border-emerald-200",
      scoreText: "text-teal-600",
      advice:
        "Seluruh aspek DASS-21 Anda berada dalam rentang Normal. Pertahankan pola istirahat yang teratur dan manajemen stres yang baik.",
    };
  };

  const theme = getResultTheme(result?.category);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
            <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-slate-500">
              Memuat hasil skor screening...
            </p>
          </div>
        ) : !result ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center shadow-xs">
            <h1 className="text-xl font-bold text-slate-800 mb-2">
              Belum Ada Hasil Screening
            </h1>
            <p className="text-sm text-slate-500 mb-6">
              Anda belum menyelesaikan kuesioner screening. Silakan mulai test
              terlebih dahulu untuk melihat hasil skor Anda.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                to="/mahasiswa/screening"
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition"
              >
                Mulai Test Screening
              </Link>
              <Link
                to="/mahasiswa/dashboard"
                className="px-6 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                Kembali ke Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div
            className={`bg-white rounded-2xl border ${theme.cardBorder} p-6 sm:p-10 shadow-xs`}
          >
            {/* Header Hasil */}
            <div className="text-center border-b border-slate-100 pb-6 mb-6">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 mb-3">
                Hasil Kalkulasi DASS-21 (Skor Mentah &times; 2)
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
                Ringkasan Hasil Screening Anda
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Waktu Pengisian:{" "}
                {result.createdAt
                  ? formatIndonesianDate(result.createdAt, true)
                  : "Baru saja"}
              </p>
            </div>

            {/* Rincian 3 Subskala Resmi DASS-21 + Spider Chart Profil */}
            {result.subScores && Object.keys(result.subScores).length > 0 && (
              <div className="mb-6">
                <h2 className="text-sm font-bold text-slate-800 mb-3">
                  Profil Spider Chart &amp; Skor per Kategori DASS-21:
                </h2>

                <div className="bg-slate-50 rounded-2xl border border-slate-200/70 p-4 mb-4">
                  <div className="h-64 w-full max-w-md mx-auto">
                    <Radar data={spiderData} options={spiderOptions} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {Object.entries(result.subScores).map(([aspect, score]) => {
                    const subCat =
                      result.subCategories?.[aspect] ||
                      interpretSubscale(aspect, score).label;
                    const rawSub = result.rawSubScores?.[aspect];
                    return (
                      <div
                        key={aspect}
                        className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center flex flex-col items-center"
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                          {aspect}
                        </p>
                        <p className="text-3xl font-extrabold text-slate-800 mb-1">
                          {score}
                        </p>
                        {rawSub !== undefined && (
                          <p className="text-[11px] text-slate-400 mb-2.5">
                            Skor mentah {rawSub} &times; 2
                          </p>
                        )}
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(
                            subCat
                          )}`}
                        >
                          {subCat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Total Skor Keseluruhan & Indikasi Tertinggi */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50 rounded-2xl p-5 border border-slate-100 mb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
                  Total Skor Gabungan DASS-21 (Skala Konversi DASS-42)
                </p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-3xl font-extrabold ${theme.scoreText}`}>
                    {result.totalScore ?? 0}
                  </span>
                  {result.maxScore ? (
                    <span className="text-sm font-medium text-slate-400">
                      / {result.maxScore}
                    </span>
                  ) : null}
                  {result.rawTotalScore !== undefined && (
                    <span className="text-xs text-slate-400">
                      (mentah: {result.rawTotalScore} &times; 2)
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`px-4 py-1.5 rounded-full text-sm font-bold border ${theme.badge}`}
              >
                Indikasi Tertinggi: {result.category || "Tercatat"}
              </span>
            </div>

            {/* Interpretasi & Saran Tindak Lanjut */}
            <div className="bg-teal-50/50 border border-teal-100 rounded-xl p-5 mb-6">
              <h2 className="text-sm font-bold text-slate-800 mb-1.5">
                Interpretasi &amp; Rekomendasi Awal:
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {result.recommendation || theme.advice}
              </p>
            </div>

            {/* Tabel Acuan Norma Resmi DASS-21 */}
            <div className="mb-6 rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200/80">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Tabel Acuan Klasifikasi Skor DASS-21 (Lovibond &amp; Lovibond, 1995)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-4">Tingkat Keparahan</th>
                      <th className="py-2.5 px-4">Depresi</th>
                      <th className="py-2.5 px-4">Kecemasan</th>
                      <th className="py-2.5 px-4">Stres</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                    {DASS21_NORM_TABLE.map((row) => (
                      <tr key={row.severity}>
                        <td className="py-2 px-4 font-semibold">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] border ${getCategoryBadgeClass(
                              row.severity
                            )}`}
                          >
                            {row.severity}
                          </span>
                        </td>
                        <td className="py-2 px-4">{row.depresi}</td>
                        <td className="py-2 px-4">{row.kecemasan}</td>
                        <td className="py-2 px-4">{row.stres}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Disclaimer Non-Diagnostik */}
            <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl p-4 mb-8">
              <p className="text-xs text-amber-900 leading-relaxed">
                <strong>Catatan Penting:</strong> Hasil DASS-21 ini merupakan
                alat bantu deteksi dini mandiri,{" "}
                <strong>bukan merupakan diagnosis klinis atau medis</strong>.
                Untuk pemeriksaan lebih lanjut, silakan berkonsultasi dengan
                konselor Unit Kemahasiswaan kampus, Dosen PA, atau tenaga
                profesional kesehatan mental.
              </p>
            </div>

            {/* Tombol Navigasi */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <Link
                to="/mahasiswa/dashboard"
                className="w-full sm:w-auto text-center px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition"
              >
                Kembali ke Dashboard Mahasiswa
              </Link>

              <Link
                to="/mahasiswa/riwayat"
                className="w-full sm:w-auto text-center px-6 py-3 rounded-xl text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition"
              >
                Lihat Riwayat &amp; Spider Chart
              </Link>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ScreeningResultPage;
