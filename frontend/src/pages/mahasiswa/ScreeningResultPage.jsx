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

import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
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
import { useAuth } from "../../context/AuthContext";
import screeningService from "../../services/screeningService";
import {
  DASS21_NORM_TABLE,
  formatIndonesianDate,
  getCategoryBadgeClass,
  interpretSubscale,
} from "../../utils/calculateScore";
import { downloadScreeningReportHtml } from "../../utils/exportCsv";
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
  // Ambil profil user login, state navigasi, dan parameter `:id` dari URL
  const { user } = useAuth();
  const location = useLocation();
  const { id: paramResultId } = useParams();
  const stateResult = location.state?.result || null;
  // Cek apakah data dari `location.state` sesuai dengan `:id` pada URL
  const stateMatchesParam = Boolean(
    stateResult &&
      (!paramResultId ||
        String(stateResult._id || stateResult.id) === String(paramResultId))
  );

  // Referensi instance Chart.js Spider Chart untuk diekspor saat pengguna mengunduh hasil
  const chartRef = useRef(null);

  // State utama: detail hasil screening, tabel norma DASS-21, dan status loading
  const [result, setResult] = useState(stateMatchesParam ? stateResult : null);
  const [normTable, setNormTable] = useState(DASS21_NORM_TABLE);
  const [loading, setLoading] = useState(!stateMatchesParam);

  // Muat tabel norma acuan DASS-21 terbaru dari tabel `dass_cutoffs` MySQL via API
  useEffect(() => {
    let isMounted = true;
    screeningService
      .getConfig()
      .then((cfg) => {
        if (isMounted && Array.isArray(cfg?.normTable) && cfg.normTable.length > 0) {
          setNormTable(cfg.normTable);
        }
      })
      .catch(() => {
        // Gunakan norma bawaan jika offline
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Muat hasil berdasarkan parameter `:id` di URL agar tetap akurat saat refresh,
  // atau fallback ke hasil terbaru jika dibuka langsung tanpa ID
  useEffect(() => {
    let isMounted = true;

    const loadResult = async () => {
      if (stateMatchesParam && stateResult) {
        setResult(stateResult);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // Jika ada ID di URL, ambil detail hasil spesifik dari server
        if (paramResultId) {
          const detail = await screeningService.getResultById(paramResultId);
          if (isMounted && detail) {
            setResult(detail);
            return;
          }
        }

        // Fallback: ambil riwayat lalu tampilkan sesi yang paling baru
        const history = await screeningService.getHistory();
        if (isMounted && Array.isArray(history) && history.length > 0) {
          const sorted = [...history].sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
          );
          setResult(sorted[0]);
        }
      } catch (error) {
        console.error("Gagal memuat hasil screening:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadResult();
    return () => {
      isMounted = false;
    };
  }, [paramResultId, stateMatchesParam, stateResult]);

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

  // Menghitung batas maksimum skala Spider Chart (kelipatan 7 agar skala proporsional)
  const spiderMaxScale = useMemo(() => {
    let highest = 42;
    RADAR_LABELS.forEach((aspect) => {
      const val = Number(result?.subScores?.[aspect] ?? 0);
      if (val > highest) highest = val;
    });
    const perAspect = Math.round((Number(result?.maxScore) || 126) / 3);
    if (perAspect > highest) highest = perAspect;
    return Math.ceil(highest / 7) * 7;
  }, [result]);

  // Konfigurasi tampilan & tooltip Spider Chart Chart.js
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
              const level =
                result?.subCategories?.[aspect] ||
                interpretSubscale(aspect, ctx.raw).label;
              return `${aspect}: ${ctx.raw} (${level})`;
            },
          },
        },
      },
      scales: {
        r: {
          min: 0,
          max: spiderMaxScale,
          ticks: {
            stepSize: Math.max(7, Math.round(spiderMaxScale / 6)),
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
    [spiderMaxScale, result]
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

  // Handler untuk mengunduh laporan hasil screening DASS-21 secara langsung ke perangkat pengguna
  const handleDownloadResult = () => {
    if (!result) return;
    const chartImageDataUrl =
      typeof chartRef.current?.toBase64Image === "function"
        ? chartRef.current.toBase64Image()
        : "";
    const subscaleDetails = Object.entries(result.subScores || {}).map(
      ([aspect, score]) => ({
        aspect,
        score,
        rawScore: result.rawSubScores?.[aspect],
        category:
          result.subCategories?.[aspect] ||
          interpretSubscale(aspect, score).label,
      })
    );
    const idTag = String(user?.nim || user?.name || "mahasiswa")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const dateTag = new Date(result.createdAt || Date.now())
      .toISOString()
      .slice(0, 10);

    downloadScreeningReportHtml({
      filename: `hasil-screening-dass21-${idTag}-${dateTag}.html`,
      user,
      result,
      formattedDate: result.createdAt
        ? formatIndonesianDate(result.createdAt, true)
        : "Baru saja",
      normTable,
      subscaleDetails,
      chartImageDataUrl,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
        {/* Render bersyarat: loading -> belum ada data -> tampilan detail hasil screening */}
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
            className={`print-container bg-white rounded-2xl border ${theme.cardBorder} p-6 sm:p-10 shadow-xs`}
          >
            {/* Header Hasil */}
            <div className="text-center border-b border-slate-100 pb-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 no-print">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                  Hasil Kalkulasi DASS-21
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadResult}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-2xs transition cursor-pointer"
                  >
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
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                      />
                    </svg>
                    <span>Unduh Hasil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer"
                  >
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
                        d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                      />
                    </svg>
                    <span>Cetak / Simpan PDF</span>
                  </button>
                </div>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
                Ringkasan Hasil Screening DASS-21
              </h1>
              {user && (
                <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1.5">
                  {user.name}
                  {user.nim ? ` • NIM: ${user.nim}` : ""}
                  {user.faculty ? ` • Fakultas ${user.faculty}` : ""}
                </p>
              )}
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
                    <Radar ref={chartRef} data={spiderData} options={spiderOptions} />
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

            {/* Kontak Layanan Konseling & Bantuan Darurat */}
            <div
              className={`rounded-xl p-5 mb-6 border ${
                ["severe", "extremely_severe"].includes(result.level) ||
                String(result.category || "")
                  .toLowerCase()
                  .includes("berat")
                  ? "bg-rose-50/80 border-rose-200"
                  : "bg-sky-50/60 border-sky-200/80"
              }`}
            >
              <h2 className="text-sm font-bold text-slate-800 mb-2">
                Akses Layanan Konseling &amp; Bantuan Profesional
              </h2>
              <ul className="text-xs sm:text-sm text-slate-700 space-y-1.5 list-disc list-inside leading-relaxed">
                <li>
                  <strong>Layanan Konseling Kampus Unhas:</strong> Hubungi
                  Dosen Penasihat Akademik (PA) atau Subdirektorat/Unit
                  Layanan Konseling Kemahasiswaan Universitas Hasanuddin.
                </li>
                <li>
                  <strong>Layanan Kesehatan Jiwa Kemenkes RI (Healing119):</strong>{" "}
                  Hubungi <strong>119 ext. 8</strong> (layanan konseling
                  psikologis gratis) atau akses{" "}
                  <a
                    href="https://healing119.id"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-teal-700 underline hover:text-teal-800"
                  >
                    healing119.id
                  </a>
                  .
                </li>
                <li>
                  <strong>Kondisi Darurat / Krisis:</strong> Segera hubungi
                  layanan darurat <strong>112</strong> / <strong>119</strong>{" "}
                  atau kunjungi IGD RS Pendidikan Unhas / fasilitas kesehatan
                  terdekat.
                </li>
              </ul>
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
                    {normTable.map((row) => (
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

            {/* Tombol Navigasi (disembunyikan saat mencetak PDF) */}
            <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <Link
                to="/mahasiswa/dashboard"
                className="w-full sm:w-auto text-center px-5 py-3 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                Kembali ke Dashboard
              </Link>

              <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-2.5">
                <Link
                  to="/mahasiswa/screening"
                  className="w-full sm:w-auto text-center px-5 py-3 rounded-xl text-sm font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition"
                >
                  Screening Ulang
                </Link>
                <Link
                  to="/mahasiswa/riwayat"
                  className="w-full sm:w-auto text-center px-5 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition"
                >
                  Riwayat &amp; Spider Chart
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ScreeningResultPage;
