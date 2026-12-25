/**
 * ============================================================================
 * FILE: frontend/src/pages/kemahasiswaan/PantauMahasiswaPage.jsx
 * FUNGSI: Halaman Pemantauan Data & Riwayat Mahasiswa khusus peran
 *         `unit_kemahasiswaan` (bersifat READ-ONLY untuk akun mahasiswa —
 *         CRUD akun tetap khusus Admin Sistem).
 *
 * Aturan Privasi & Hak Akses:
 * - HANYA menampilkan mahasiswa yang SUDAH pernah mengisi tes screening DASS-21.
 * - Akun mahasiswa yang belum pernah tes TIDAK ditampilkan di Unit Kemahasiswaan.
 * - Tindak lanjut pendampingan dilakukan langsung melalui WhatsApp (`wa.me`)
 *   atau Email (`mailto:`) mahasiswa yang terdaftar saat registrasi.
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
import kemahasiswaanService from "../../services/kemahasiswaanService";
import {
  formatIndonesianDate,
  getCategoryBadgeClass,
} from "../../utils/calculateScore";
import { buildWhatsAppUrl, buildEmailUrl } from "../../utils/contactLinks";
import { downloadCsv } from "../../utils/exportCsv";
import {
  FOLLOWUP_OPTIONS,
  getFollowUpLabel,
  getFollowUpBadgeClass,
} from "../../utils/followUpUtils";
import SidebarKemahasiswaan from "../../components/SidebarKemahasiswaan";
import FollowUpModal from "../../components/FollowUpModal";
import PaginationBar from "../../components/PaginationBar";

// Jumlah maksimal baris data mahasiswa yang ditampilkan per halaman tabel
const STUDENTS_PAGE_SIZE = 10;

// Registrasi modul Chart.js yang dibutuhkan untuk menggambar Spider/Radar Chart
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

// Label 3 sumbu aspek DASS-21 pada Radar Chart dan daftar kode level risiko tinggi
const RADAR_LABELS = ["Depresi", "Kecemasan", "Stres"];
const HIGH_RISK_LEVELS = new Set(["moderate", "severe", "extremely_severe"]);

const PantauMahasiswaPage = () => {
  // State daftar mahasiswa sudah tes, statistik ringkasan, opsi fakultas, filter, paginasi, & notifikasi
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState({
    totalTestedStudents: 0,
    totalScreenings: 0,
    highRiskStudentsCount: 0,
    normalMildStudentsCount: 0,
  });
  const [faculties, setFaculties] = useState([]);
  const [facultyFilter, setFacultyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | HIGH_RISK | NORMAL_MILD
  const [followUpFilter, setFollowUpFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modal Status Tindak Lanjut Konseling
  const [followUpTarget, setFollowUpTarget] = useState(null);

  // Modal Pantau & Riwayat Mahasiswa
  const [monitorModal, setMonitorModal] = useState({
    open: false,
    loading: false,
    student: null,
    screenings: [],
  });

  // Modal Drill-Down 21 Jawaban dari salah satu sesi di riwayat mahasiswa
  const [answersModal, setAnswersModal] = useState({
    open: false,
    loading: false,
    data: null,
  });

  // Memuat data pemantauan mahasiswa dan daftar fakultas secara paralel saat halaman dibuka
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      kemahasiswaanService.getStudentsMonitoring(),
      kemahasiswaanService.getPublicFaculties(),
    ])
      .then(([monData, facRows]) => {
        if (!isMounted) return;
        setStudents(Array.isArray(monData?.students) ? monData.students : []);
        if (monData?.summary) setSummary(monData.summary);
        if (Array.isArray(facRows)) setFaculties(facRows);
      })
      .catch((err) => {
        console.error("Gagal memuat pemantauan mahasiswa:", err);
        if (isMounted) {
          setErrorMsg(
            err.response?.data?.message ||
              "Gagal memuat data pemantauan mahasiswa."
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Menyaring daftar mahasiswa berdasarkan fakultas, status risiko, tindak lanjut, dan kata kunci pencarian
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      const matchFaculty =
        facultyFilter === "ALL" ||
        String(st.faculty || "").toLowerCase() === facultyFilter.toLowerCase();

      const isHighRisk = HIGH_RISK_LEVELS.has(st.latestScreening?.level);
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "HIGH_RISK" && isHighRisk) ||
        (statusFilter === "NORMAL_MILD" && !isHighRisk);

      const currentFollowUp =
        st.latestScreening?.followUpStatus || "belum_dihubungi";
      const matchFollowUp =
        followUpFilter === "ALL" || currentFollowUp === followUpFilter;

      const matchSearch =
        !q ||
        String(st.name || "").toLowerCase().includes(q) ||
        String(st.nim || "").toLowerCase().includes(q) ||
        String(st.email || "").toLowerCase().includes(q) ||
        String(st.whatsapp || "").toLowerCase().includes(q) ||
        String(st.faculty || "").toLowerCase().includes(q) ||
        String(st.latestScreening?.category || "").toLowerCase().includes(q);

      return matchFaculty && matchStatus && matchFollowUp && matchSearch;
    });
  }, [students, facultyFilter, statusFilter, followUpFilter, searchQuery]);

  // Perhitungan paginasi sisi klien untuk memotong daftar mahasiswa per halaman
  const totalStudentPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / STUDENTS_PAGE_SIZE)
  );
  const safeStudentPage = Math.min(currentPage, totalStudentPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * STUDENTS_PAGE_SIZE;
    return filteredStudents.slice(start, start + STUDENTS_PAGE_SIZE);
  }, [filteredStudents, safeStudentPage]);

  // Menyinkronkan status tindak lanjut terbaru ke tabel utama maupun modal riwayat setelah disimpan
  const handleFollowUpSaved = (updated) => {
    setStudents((prev) =>
      prev.map((st) =>
        st.latestScreening?.id === updated.id
          ? {
              ...st,
              latestScreening: {
                ...st.latestScreening,
                followUpStatus: updated.followUpStatus,
                followUpNote: updated.followUpNote,
                followedUpAt: updated.followedUpAt,
              },
            }
          : st
      )
    );
    setMonitorModal((prev) => ({
      ...prev,
      screenings: prev.screenings.map((sr) =>
        sr.id === updated.id
          ? {
              ...sr,
              followUpStatus: updated.followUpStatus,
              followUpNote: updated.followUpNote,
              followedUpAt: updated.followedUpAt,
            }
          : sr
      ),
    }));
    setSuccessMsg("Status tindak lanjut mahasiswa berhasil diperbarui.");
  };

  // Mengekspor daftar pemantauan mahasiswa hasil filter saat ini ke file CSV
  const handleExportCsv = () => {
    const headers = [
      "No",
      "Nama Mahasiswa",
      "NIM",
      "Email",
      "WhatsApp",
      "Fakultas",
      "Jumlah Sesi",
      "Skor Depresi Terakhir",
      "Skor Kecemasan Terakhir",
      "Skor Stres Terakhir",
      "Total Skor Terakhir",
      "Kategori Terakhir",
      "Tren Skor",
      "Status Tindak Lanjut",
      "Catatan Tindak Lanjut",
      "Waktu Tes Terakhir",
    ];
    const rows = filteredStudents.map((st, idx) => [
      idx + 1,
      st.name || "-",
      st.nim || "-",
      st.email || "-",
      st.whatsapp || "-",
      st.faculty || "-",
      st.totalScreenings ?? 0,
      st.latestScreening?.subScores?.Depresi ?? 0,
      st.latestScreening?.subScores?.Kecemasan ?? 0,
      st.latestScreening?.subScores?.Stres ?? 0,
      st.latestScreening?.totalScore ?? 0,
      st.latestScreening?.category || "Normal",
      st.scoreDelta === null ? "-" : st.scoreDelta,
      getFollowUpLabel(st.latestScreening?.followUpStatus),
      st.latestScreening?.followUpNote || "",
      st.latestScreening?.createdAt
        ? formatIndonesianDate(st.latestScreening.createdAt, true)
        : "-",
    ]);
    const suffix = new Date().toISOString().slice(0, 10);
    downloadCsv(`data-pemantauan-mahasiswa-${suffix}.csv`, headers, rows);
  };

  // Membuka modal riwayat perkembangan dan memuat seluruh sesi screening mahasiswa terpilih dari API
  const handleOpenMonitoring = async (st) => {
    setMonitorModal({
      open: true,
      loading: true,
      student: st,
      screenings: [],
    });
    try {
      const detail = await kemahasiswaanService.getStudentMonitoringDetail(st.id);
      setMonitorModal({
        open: true,
        loading: false,
        student: detail.student || st,
        screenings: Array.isArray(detail.screenings) ? detail.screenings : [],
      });
    } catch (err) {
      setMonitorModal({
        open: false,
        loading: false,
        student: null,
        screenings: [],
      });
      setErrorMsg(
        err.response?.data?.message || "Gagal memuat riwayat mahasiswa."
      );
    }
  };

  // Membuka modal rincian 21 jawaban per butir untuk satu sesi screening tertentu dari API
  const handleOpenAnswers = async (screeningId) => {
    setAnswersModal({ open: true, loading: true, data: null });
    try {
      const detail = await kemahasiswaanService.getScreeningDetail(screeningId);
      setAnswersModal({ open: true, loading: false, data: detail });
    } catch (err) {
      setAnswersModal({ open: false, loading: false, data: null });
      setErrorMsg(
        err.response?.data?.message || "Gagal memuat rincian 21 jawaban."
      );
    }
  };

  // Data Spider Chart di dalam Modal Pantau & Riwayat Mahasiswa
  const radarData = useMemo(() => {
    const list = monitorModal.screenings || [];
    if (list.length === 0) return { labels: RADAR_LABELS, datasets: [] };

    const extract = (item) => [
      Number(item?.subScores?.Depresi ?? 0),
      Number(item?.subScores?.Kecemasan ?? 0),
      Number(item?.subScores?.Stres ?? 0),
    ];

    const latest = list[0];
    const datasets = [
      {
        label: `Terbaru (${formatIndonesianDate(latest.createdAt)})`,
        data: extract(latest),
        borderColor: "rgb(13, 148, 136)",
        backgroundColor: "rgba(13, 148, 136, 0.25)",
        pointBackgroundColor: "rgb(13, 148, 136)",
        borderWidth: 2.5,
      },
    ];

    if (list.length >= 2) {
      const prev = list[1];
      datasets.push({
        label: `Sebelumnya (${formatIndonesianDate(prev.createdAt)})`,
        data: extract(prev),
        borderColor: "rgb(245, 158, 11)",
        backgroundColor: "rgba(245, 158, 11, 0.14)",
        pointBackgroundColor: "rgb(245, 158, 11)",
        borderWidth: 2,
        borderDash: [5, 5],
      });
    }

    return { labels: RADAR_LABELS, datasets };
  }, [monitorModal.screenings]);

  // Menghitung batas atas skala sumbu Radar Chart secara dinamis (kelipatan 7, minimal 42)
  const radarMaxScale = useMemo(() => {
    let highest = 42;
    (monitorModal.screenings || []).forEach((sr) => {
      RADAR_LABELS.forEach((aspect) => {
        const val = Number(sr?.subScores?.[aspect] ?? 0);
        if (val > highest) highest = val;
      });
      const perAspect = Math.round((Number(sr?.maxScore) || 126) / 3);
      if (perAspect > highest) highest = perAspect;
    });
    return Math.ceil(highest / 7) * 7;
  }, [monitorModal.screenings]);

  // Konfigurasi tampilan (skala, grid, label, legenda) untuk Spider/Radar Chart
  const radarOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: { font: { size: 11, weight: "600" }, color: "#334155" },
        },
      },
      scales: {
        r: {
          min: 0,
          max: radarMaxScale,
          ticks: {
            stepSize: Math.max(7, Math.round(radarMaxScale / 6)),
            backdropColor: "transparent",
            font: { size: 10 },
          },
          grid: { color: "#e2e8f0" },
          pointLabels: {
            color: "#0f172a",
            font: { size: 12, weight: "700" },
          },
        },
      },
    }),
    [radarMaxScale]
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarKemahasiswaan />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Halaman, Tombol Ekspor CSV & Kembali ke Dashboard */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Unit Kemahasiswaan &amp; Konseling
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Data &amp; Pemantauan Mahasiswa
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Menampilkan khusus mahasiswa yang <strong>sudah pernah mengisi tes DASS-21</strong>{" "}
              (akun yang belum tes tidak ditampilkan). Pantau riwayat skor lalu hubungi
              langsung via <strong>WhatsApp</strong> atau <strong>Email</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || filteredStudents.length === 0}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 shadow-2xs cursor-pointer"
            >
              Ekspor CSV
            </button>
            <Link
              to="/kemahasiswaan/dashboard"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200"
            >
              &larr; Dashboard Kemahasiswaan
            </Link>
          </div>
        </div>

        {/* 4 Kartu Ringkasan Pemantauan (Khusus Mahasiswa Sudah Tes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Mahasiswa Sudah Screening
            </p>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? "-" : summary.totalTestedStudents}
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
              Perlu Perhatian (Sedang–Sangat Berat)
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {loading ? "-" : summary.highRiskStudentsCount}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Normal / Ringan
            </p>
            <p className="text-2xl font-bold text-emerald-600">
              {loading ? "-" : summary.normalMildStudentsCount}
            </p>
          </div>
        </div>

        {/* Notifikasi Berhasil dan Error */}
        {successMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex justify-between items-center">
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
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Filter & Tabel Pemantauan Mahasiswa */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-800">
              Mahasiswa Sudah Screening ({filteredStudents.length} / {students.length})
            </h2>

            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama, NIM, email, WA, kategori..."
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={facultyFilter}
                onChange={(e) => {
                  setFacultyFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Semua Fakultas</option>
                {faculties.map((f) => (
                  <option key={f.id || f.code} value={f.code}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Semua Hasil</option>
                <option value="HIGH_RISK">Perlu Perhatian (Sedang–Sangat Berat)</option>
                <option value="NORMAL_MILD">Normal / Ringan</option>
              </select>
              <select
                value={followUpFilter}
                onChange={(e) => {
                  setFollowUpFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Semua Tindak Lanjut</option>
                {FOLLOWUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Memuat daftar mahasiswa...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              {students.length === 0
                ? "Belum ada mahasiswa yang menyelesaikan tes screening."
                : "Tidak ada mahasiswa yang cocok dengan filter ini."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3.5 px-4">Mahasiswa &amp; Kontak</th>
                    <th className="py-3.5 px-4">Fakultas</th>
                    <th className="py-3.5 px-4 text-center">Sesi</th>
                    <th className="py-3.5 px-4 text-center">Skor Terakhir</th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Tindak Lanjut</th>
                    <th className="py-3.5 px-4 text-center">Tren</th>
                    <th className="py-3.5 px-4 text-right">Pemantauan &amp; Hubungi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedStudents.map((st) => {
                    const waUrl = buildWhatsAppUrl({
                      whatsapp: st.whatsapp,
                      name: st.name,
                      nim: st.nim,
                      category: st.latestScreening?.category,
                      totalScore: st.latestScreening?.totalScore,
                    });
                    const mailUrl = buildEmailUrl({
                      email: st.email,
                      name: st.name,
                      nim: st.nim,
                      category: st.latestScreening?.category,
                      totalScore: st.latestScreening?.totalScore,
                    });

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs shrink-0">
                              {(st.name || "M").charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800 leading-tight">
                                {st.name}
                              </p>
                              <p className="text-xs text-slate-400">
                                {st.nim || "-"} &bull; {st.email}
                              </p>
                              {st.whatsapp && (
                                <p className="text-[11px] font-mono text-emerald-700">
                                  WA: {st.whatsapp}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {st.faculty || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                          {st.totalScreenings} sesi
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-teal-700">
                          {st.latestScreening?.totalScore ?? "-"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                              st.latestScreening?.category
                            )}`}
                          >
                            {st.latestScreening?.category || "Normal"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setFollowUpTarget({
                                screeningId: st.latestScreening?.id,
                                studentName: st.name,
                                nim: st.nim,
                                category: st.latestScreening?.category,
                                followUpStatus: st.latestScreening?.followUpStatus,
                                followUpNote: st.latestScreening?.followUpNote,
                              })
                            }
                            title={
                              st.latestScreening?.followUpNote ||
                              "Klik untuk mencatat tindak lanjut konseling"
                            }
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer hover:opacity-80 ${getFollowUpBadgeClass(
                              st.latestScreening?.followUpStatus
                            )}`}
                          >
                            {getFollowUpLabel(st.latestScreening?.followUpStatus)}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center text-xs font-semibold">
                          {st.scoreDelta === null ? (
                            <span className="text-slate-400">-</span>
                          ) : st.scoreDelta > 0 ? (
                            <span className="text-rose-600">
                              +{st.scoreDelta} (Naik)
                            </span>
                          ) : st.scoreDelta < 0 ? (
                            <span className="text-emerald-600">
                              {st.scoreDelta} (Turun)
                            </span>
                          ) : (
                            <span className="text-slate-500">0 (Stabil)</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenMonitoring(st)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 cursor-pointer"
                          >
                            Riwayat
                          </button>
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                            >
                              WhatsApp
                            </a>
                          ) : (
                            <span
                              title="Mahasiswa belum mengisi nomor WhatsApp"
                              className="inline-block px-2.5 py-1.5 rounded-lg text-xs text-slate-400 bg-slate-100"
                            >
                              WA -
                            </span>
                          )}
                          {mailUrl && (
                            <a
                              href={mailUrl}
                              className="inline-block px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200"
                            >
                              Email
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <PaginationBar
                currentPage={safeStudentPage}
                totalPages={totalStudentPages}
                totalItems={filteredStudents.length}
                pageSize={STUDENTS_PAGE_SIZE}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
      </main>

      {/* MODAL PANTAU & RIWAYAT PERKEMBANGAN MAHASISWA */}
      {monitorModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() =>
            setMonitorModal({
              open: false,
              loading: false,
              student: null,
              screenings: [],
            })
          }
        >
          <div
            className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 mb-5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600">
                  Pemantauan &amp; Riwayat Mahasiswa (Read-Only)
                </span>
                <h2 className="text-xl font-bold text-slate-800">
                  {monitorModal.student?.name || "Mahasiswa"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  NIM: {monitorModal.student?.nim || "-"} &bull; Fakultas{" "}
                  {monitorModal.student?.faculty || "-"} &bull;{" "}
                  {monitorModal.student?.email || "-"}
                  {monitorModal.student?.whatsapp
                    ? ` • WA: ${monitorModal.student.whatsapp}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setMonitorModal({
                    open: false,
                    loading: false,
                    student: null,
                    screenings: [],
                  })
                }
                className="text-slate-400 hover:text-slate-600 text-2xl font-bold leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {monitorModal.loading ? (
              <p className="py-12 text-center text-sm text-slate-400">
                Memuat profil dan riwayat screening mahasiswa...
              </p>
            ) : (
              <div className="space-y-6">
                {/* Info Kontak & Persetujuan */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">WhatsApp Aktif</span>
                    <strong className="font-mono text-emerald-700">
                      {monitorModal.student?.whatsapp || "Belum diisi"}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Informed Consent</span>
                    <strong className="text-emerald-700">
                      {monitorModal.student?.consentAcceptedAt
                        ? `Disetujui (${formatIndonesianDate(
                            monitorModal.student.consentAcceptedAt
                          )})`
                        : "Tercatat"}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Total Sesi Screening</span>
                    <strong className="text-teal-700">
                      {monitorModal.screenings.length} sesi
                    </strong>
                  </div>
                </div>

                {/* Spider Chart Perkembangan */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Spider Chart Profil DASS-21 (Terbaru vs Sebelumnya)
                  </h3>
                  <div className="h-60 max-w-md mx-auto">
                    <Radar data={radarData} options={radarOptions} />
                  </div>
                </div>

                {/* Tabel Seluruh Riwayat Sesi Mahasiswa */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Seluruh Riwayat Sesi Screening ({monitorModal.screenings.length})
                  </h3>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3 text-center">Depresi</th>
                          <th className="py-2.5 px-3 text-center">Kecemasan</th>
                          <th className="py-2.5 px-3 text-center">Stres</th>
                          <th className="py-2.5 px-3 text-center">Total</th>
                          <th className="py-2.5 px-3">Kategori</th>
                          <th className="py-2.5 px-3">Tindak Lanjut</th>
                          <th className="py-2.5 px-3 text-right">Rincian</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monitorModal.screenings.map((sr) => (
                          <tr key={sr.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                              {formatIndonesianDate(sr.createdAt, true)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              {sr.subScores?.Depresi ?? "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              {sr.subScores?.Kecemasan ?? "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              {sr.subScores?.Stres ?? "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-teal-700">
                              {sr.totalScore}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getCategoryBadgeClass(
                                  sr.category
                                )}`}
                              >
                                {sr.category}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setFollowUpTarget({
                                    screeningId: sr.id,
                                    studentName: monitorModal.student?.name,
                                    nim: monitorModal.student?.nim,
                                    category: sr.category,
                                    followUpStatus: sr.followUpStatus,
                                    followUpNote: sr.followUpNote,
                                  })
                                }
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer hover:opacity-80 ${getFollowUpBadgeClass(
                                  sr.followUpStatus
                                )}`}
                              >
                                {getFollowUpLabel(sr.followUpStatus)}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleOpenAnswers(sr.id)}
                                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                              >
                                21 Jawaban
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const st = monitorModal.student;
                  const latest = monitorModal.screenings[0];
                  if (!st) return null;
                  const waUrl = buildWhatsAppUrl({
                    whatsapp: st.whatsapp,
                    name: st.name,
                    nim: st.nim,
                    category: latest?.category,
                    totalScore: latest?.totalScore,
                  });
                  const mailUrl = buildEmailUrl({
                    email: st.email,
                    name: st.name,
                    nim: st.nim,
                    category: latest?.category,
                    totalScore: latest?.totalScore,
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
                  setMonitorModal({
                    open: false,
                    loading: false,
                    student: null,
                    screenings: [],
                  })
                }
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DRILL-DOWN 21 JAWABAN PER SESI */}
      {answersModal.open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() =>
            setAnswersModal({ open: false, loading: false, data: null })
          }
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-slate-800">
                Rincian 21 Jawaban Sesi Screening
              </h3>
              <button
                type="button"
                onClick={() =>
                  setAnswersModal({ open: false, loading: false, data: null })
                }
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            {answersModal.loading ? (
              <p className="py-10 text-center text-sm text-slate-400">
                Memuat rincian jawaban...
              </p>
            ) : answersModal.data ? (
              <div className="space-y-3">
                {answersModal.data.recommendation && (
                  <p className="text-xs text-slate-700 p-3 rounded-xl bg-teal-50/60 border border-teal-100">
                    <strong>Rekomendasi:</strong>{" "}
                    {answersModal.data.recommendation}
                  </p>
                )}
                {Array.isArray(answersModal.data.answerDetails) &&
                answersModal.data.answerDetails.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                          <th className="py-2 px-3 w-10">No</th>
                          <th className="py-2 px-3">Pernyataan</th>
                          <th className="py-2 px-3 w-24">Aspek</th>
                          <th className="py-2 px-3 w-14 text-center">Skor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {answersModal.data.answerDetails.map((ans, i) => (
                          <tr key={ans.id || i}>
                            <td className="py-2 px-3 text-slate-400">{i + 1}</td>
                            <td className="py-2 px-3 text-slate-700">
                              {ans.questionText || `Soal #${ans.questionId}`}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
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
                    Rincian 21 jawaban belum tersimpan untuk sesi lama ini.
                  </p>
                )}
              </div>
            ) : null}

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setAnswersModal({ open: false, loading: false, data: null })
                }
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL STATUS TINDAK LANJUT KONSELING */}
      <FollowUpModal
        isOpen={!!followUpTarget}
        target={followUpTarget}
        onSaved={handleFollowUpSaved}
        onClose={() => setFollowUpTarget(null)}
      />
    </div>
  );
};

export default PantauMahasiswaPage;
