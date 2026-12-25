/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/PengaturanDassPage.jsx
 * FUNGSI: Halaman khusus Unit Kemahasiswaan (`unit_kemahasiswaan`) dengan
 *         CRUD penuh + Modal untuk seluruh konfigurasi instrumen DASS-21:
 *         1. Aturan Penilaian, Pengali & Kategori (`dass_cutoffs`)
 *         2. Teks Rekomendasi per Tingkat Keparahan (`recommendations`)
 *         3. Skala Pilihan Jawaban & Skor (`screening_options`)
 *         *(Master Fakultas dipisahkan ke halaman khusus Admin Sistem)*
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import kemahasiswaanService from "../../services/kemahasiswaanService";
import { getCategoryBadgeClass } from "../../utils/calculateScore";
import SidebarKemahasiswaan from "../../components/SidebarKemahasiswaan";
import ConfirmModal from "../../components/ConfirmModal";

// Pilihan aspek subskala dan kode tingkat keparahan standar DASS-21
const ASPECT_OPTIONS = ["Depresi", "Kecemasan", "Stres", "Umum"];
const LEVEL_OPTIONS = [
  { value: "normal", label: "normal (Normal)" },
  { value: "mild", label: "mild (Ringan)" },
  { value: "moderate", label: "moderate (Sedang)" },
  { value: "severe", label: "severe (Berat)" },
  { value: "extremely_severe", label: "extremely_severe (Sangat Berat)" },
];

const PengaturanDassPage = () => {
  // State tab aktif, status loading, dan pesan notifikasi sukses/error
  const [activeTab, setActiveTab] = useState("cutoffs");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // State 3 data konfigurasi DASS-21 dari database (cutoffs, rekomendasi, pilihan skor) & filter aspek
  const [cutoffs, setCutoffs] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [options, setOptions] = useState([]);
  const [aspectFilter, setAspectFilter] = useState("ALL");

  // State modal dan form CRUD untuk aturan penilaian (cutoffs)
  const [cutoffModal, setCutoffModal] = useState({ open: false, id: null });
  const [cutoffForm, setCutoffForm] = useState({
    aspect: "Depresi",
    minScore: 0,
    maxScore: "",
    label: "Normal",
    level: "normal",
    rank: 0,
    multiplier: 2,
  });

  // State modal dan form CRUD untuk teks rekomendasi tindak lanjut
  const [recModal, setRecModal] = useState({ open: false, id: null });
  const [recForm, setRecForm] = useState({
    level: "normal",
    title: "",
    message: "",
    actionNote: "",
  });

  // State modal dan form CRUD untuk skala pilihan jawaban (Likert 0-3)
  const [optionModal, setOptionModal] = useState({ open: false, id: null });
  const [optionForm, setOptionForm] = useState({
    score: 0,
    label: "",
    order: 1,
    isActive: true,
  });

  // State modal konfirmasi hapus generik (dipakai bersama untuk cutoff, rekomendasi, dan pilihan skor)
  const [confirmState, setConfirmState] = useState({
    open: false,
    type: null,
    id: null,
    title: "",
    message: "",
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Memuat ulang ketiga konfigurasi DASS-21 secara paralel setelah operasi simpan/edit
  const reloadAllConfig = async () => {
    try {
      const [c, r, o] = await Promise.all([
        kemahasiswaanService.getCutoffs(),
        kemahasiswaanService.getRecommendations(),
        kemahasiswaanService.getOptions(),
      ]);
      setCutoffs(Array.isArray(c) ? c : []);
      setRecommendations(Array.isArray(r) ? r : []);
      setOptions(Array.isArray(o) ? o : []);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message ||
          "Gagal memuat ulang konfigurasi DASS-21."
      );
    }
  };

  // Mengambil data cutoffs, rekomendasi, dan pilihan skor dari API saat halaman pertama kali dibuka
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      kemahasiswaanService.getCutoffs(),
      kemahasiswaanService.getRecommendations(),
      kemahasiswaanService.getOptions(),
    ])
      .then(([c, r, o]) => {
        if (!isMounted) return;
        setCutoffs(Array.isArray(c) ? c : []);
        setRecommendations(Array.isArray(r) ? r : []);
        setOptions(Array.isArray(o) ? o : []);
      })
      .catch((error) => {
        console.error("Gagal memuat pengaturan DASS-21:", error);
        if (isMounted) {
          setErrorMsg(
            error.response?.data?.message ||
              "Gagal memuat data pengaturan DASS-21 dari server."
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

  // Menyaring tabel aturan penilaian berdasarkan tab filter aspek yang dipilih
  const filteredCutoffs = useMemo(() => {
    if (aspectFilter === "ALL") return cutoffs;
    return cutoffs.filter((item) => item.aspect === aspectFilter);
  }, [cutoffs, aspectFilter]);

  // Menghapus pesan notifikasi sukses dan error sebelum aksi baru dijalankan
  const clearFeedback = () => {
    setErrorMsg("");
    setSuccessMsg("");
  };

  // Membuka ConfirmModal dengan jenis data (cutoff/recommendation/option) dan pesan konfirmasi
  const requestDelete = ({ type, id, title, message }) => {
    clearFeedback();
    setConfirmState({ open: true, type, id, title, message });
  };

  // Mengeksekusi penghapusan data ke API sesuai tipe entitas yang dikonfirmasi
  const handleConfirmDelete = async () => {
    if (!confirmState.open || !confirmState.id) return;
    setIsDeleting(true);
    clearFeedback();
    try {
      const { type, id } = confirmState;
      if (type === "cutoff") {
        await kemahasiswaanService.deleteCutoff(id);
        setCutoffs((prev) => prev.filter((item) => item.id !== id));
        setSuccessMsg("Aturan penilaian berhasil dihapus.");
      } else if (type === "recommendation") {
        await kemahasiswaanService.deleteRecommendation(id);
        setRecommendations((prev) => prev.filter((item) => item.id !== id));
        setSuccessMsg("Data rekomendasi berhasil dihapus.");
      } else if (type === "option") {
        await kemahasiswaanService.deleteOption(id);
        setOptions((prev) => prev.filter((item) => item.id !== id));
        setSuccessMsg("Pilihan skor berhasil dihapus.");
      }
      setConfirmState({ open: false, type: null, id: null, title: "", message: "" });
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Gagal menghapus data.");
      setConfirmState({ open: false, type: null, id: null, title: "", message: "" });
    } finally {
      setIsDeleting(false);
    }
  };

  // ==================== CUTOFFS CRUD ====================
  // Membuka modal tambah aturan penilaian baru
  const openAddCutoff = () => {
    clearFeedback();
    setCutoffModal({ open: true, id: null });
    setCutoffForm({
      aspect: aspectFilter !== "ALL" ? aspectFilter : "Depresi",
      minScore: 0,
      maxScore: "",
      label: "",
      level: "normal",
      rank: 0,
      multiplier: 2,
    });
  };

  // Membuka modal edit aturan penilaian dengan data baris terpilih
  const openEditCutoff = (row) => {
    clearFeedback();
    setCutoffModal({ open: true, id: row.id });
    setCutoffForm({
      aspect: row.aspect,
      minScore: row.minScore,
      maxScore:
        row.maxScore === null || row.maxScore === undefined ? "" : row.maxScore,
      label: row.label,
      level: row.level,
      rank: row.rank,
      multiplier: row.multiplier,
    });
  };

  // Menyimpan aturan penilaian baru atau hasil perubahan ke API backend
  const handleSaveCutoff = async (e) => {
    e.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      const payload = {
        aspect: cutoffForm.aspect,
        minScore: Number(cutoffForm.minScore),
        maxScore: cutoffForm.maxScore === "" ? null : Number(cutoffForm.maxScore),
        label: cutoffForm.label.trim(),
        level: cutoffForm.level,
        rank: Number(cutoffForm.rank),
        multiplier: Number(cutoffForm.multiplier),
      };

      if (cutoffModal.id) {
        await kemahasiswaanService.updateCutoff(cutoffModal.id, payload);
        setSuccessMsg("Aturan penilaian & kategori DASS-21 berhasil diperbarui.");
      } else {
        await kemahasiswaanService.createCutoff(payload);
        setSuccessMsg("Aturan penilaian baru berhasil ditambahkan.");
      }
      setCutoffModal({ open: false, id: null });
      await reloadAllConfig();
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Gagal menyimpan aturan penilaian.");
    } finally {
      setIsSaving(false);
    }
  };

  // ==================== RECOMMENDATIONS CRUD ====================
  // Membuka modal tambah rekomendasi (otomatis memilih kode level yang belum digunakan)
  const openAddRec = () => {
    clearFeedback();
    const existingLevels = new Set(recommendations.map((r) => r.level));
    const availableLevel =
      LEVEL_OPTIONS.find((l) => !existingLevels.has(l.value))?.value || "normal";
    setRecForm({
      level: availableLevel,
      title: "",
      message: "",
      actionNote: "",
    });
    setRecModal({ open: true, id: null });
  };

  // Membuka modal edit teks rekomendasi yang sudah ada
  const openEditRec = (rec) => {
    clearFeedback();
    setRecForm({
      level: rec.level,
      title: rec.title || "",
      message: rec.message || "",
      actionNote: rec.actionNote || "",
    });
    setRecModal({ open: true, id: rec.id });
  };

  // Menyimpan teks rekomendasi baru atau pembaruan ke API backend
  const handleSaveRec = async (e) => {
    e.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      const payload = {
        level: recForm.level,
        title: recForm.title.trim(),
        message: recForm.message.trim(),
        actionNote: recForm.actionNote.trim(),
      };
      if (recModal.id) {
        await kemahasiswaanService.updateRecommendation(recModal.id, payload);
        setSuccessMsg("Teks rekomendasi tindak lanjut berhasil diperbarui.");
      } else {
        await kemahasiswaanService.createRecommendation(payload);
        setSuccessMsg("Rekomendasi tindak lanjut baru berhasil ditambahkan.");
      }
      setRecModal({ open: false, id: null });
      await reloadAllConfig();
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Gagal menyimpan rekomendasi.");
    } finally {
      setIsSaving(false);
    }
  };

  // ==================== OPTIONS CRUD ====================
  // Membuka modal tambah pilihan skala skor baru
  const openAddOption = () => {
    clearFeedback();
    setOptionModal({ open: true, id: null });
    setOptionForm({
      score: options.length,
      label: "",
      order: options.length + 1,
      isActive: true,
    });
  };

  // Membuka modal edit pilihan skala skor terpilih
  const openEditOption = (opt) => {
    clearFeedback();
    setOptionModal({ open: true, id: opt.id });
    setOptionForm({
      score: opt.score,
      label: opt.label,
      order: opt.order,
      isActive: opt.isActive,
    });
  };

  // Mengubah status Aktif/Nonaktif pilihan jawaban langsung dari tabel
  const handleToggleOptionActive = async (opt) => {
    clearFeedback();
    try {
      const nextActive = !opt.isActive;
      await kemahasiswaanService.updateOption(opt.id, { isActive: nextActive });
      setOptions((prev) =>
        prev.map((item) =>
          item.id === opt.id ? { ...item, isActive: nextActive } : item
        )
      );
      setSuccessMsg(
        `Status pilihan skor [${opt.score}] diubah menjadi ${nextActive ? "Aktif" : "Nonaktif"}.`
      );
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Gagal mengubah status pilihan skor.");
    }
  };

  // Menyimpan pilihan skor baru atau pembaruan ke API backend
  const handleSaveOption = async (e) => {
    e.preventDefault();
    clearFeedback();
    setIsSaving(true);
    try {
      const payload = {
        score: Number(optionForm.score),
        label: optionForm.label.trim(),
        order: Number(optionForm.order),
        isActive: optionForm.isActive,
      };
      if (optionModal.id) {
        await kemahasiswaanService.updateOption(optionModal.id, payload);
        setSuccessMsg("Pilihan jawaban & skor berhasil diperbarui.");
      } else {
        await kemahasiswaanService.createOption(payload);
        setSuccessMsg("Pilihan jawaban & skor baru berhasil ditambahkan.");
      }
      setOptionModal({ open: false, id: null });
      await reloadAllConfig();
    } catch (error) {
      setErrorMsg(error.response?.data?.message || "Gagal menyimpan pilihan skor.");
    } finally {
      setIsSaving(false);
    }
  };

  // Daftar konfigurasi 3 tab utama pada halaman pengaturan DASS-21
  const tabs = [
    { key: "cutoffs", label: `Penilaian & Kategori (${cutoffs.length})` },
    { key: "recommendations", label: `Rekomendasi (${recommendations.length})` },
    { key: "options", label: `Skala Pilihan Skor (${options.length})` },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarKemahasiswaan />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Halaman & Tombol Kembali */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Konfigurasi Khusus Unit Kemahasiswaan
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Pengaturan Instrumen DASS-21
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Kelola aturan skor, kategori keparahan, pengali, teks rekomendasi,
              dan pilihan skala Likert langsung dari database MySQL.
            </p>
          </div>
          <Link
            to="/kemahasiswaan/dashboard"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 self-start sm:self-auto"
          >
            &larr; Dashboard Kemahasiswaan
          </Link>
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
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex justify-between items-center">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg("")}
              className="font-bold px-2 cursor-pointer"
            >
              &times;
            </button>
          </div>
        )}

        {/* Navigasi Tab Konfigurasi DASS-21 */}
        <div className="flex flex-wrap gap-2 mb-6 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                clearFeedback();
              }}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === tab.key
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-400">
            Memuat konfigurasi DASS-21 dari MySQL...
          </div>
        ) : (
          <>
            {/* TAB 1: PENILAIAN & KATEGORI */}
            {activeTab === "cutoffs" && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">
                      Filter Aspek:
                    </span>
                    {["ALL", ...ASPECT_OPTIONS].map((asp) => (
                      <button
                        key={asp}
                        type="button"
                        onClick={() => setAspectFilter(asp)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          aspectFilter === asp
                            ? "bg-teal-50 text-teal-700 border border-teal-200"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {asp === "ALL" ? "Semua Aspek" : asp}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={openAddCutoff}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer self-start sm:self-auto"
                  >
                    + Tambah Aturan Kategori
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                        <th className="py-3 px-3">Aspek</th>
                        <th className="py-3 px-3">Rentang Skor</th>
                        <th className="py-3 px-3 text-center">Pengali</th>
                        <th className="py-3 px-3">Kategori</th>
                        <th className="py-3 px-3">Kode Level</th>
                        <th className="py-3 px-3 text-center">Rank</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCutoffs.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            {row.aspect}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-700">
                            {row.maxScore === null || row.maxScore === undefined
                              ? `>= ${row.minScore}`
                              : `${row.minScore} – ${row.maxScore}`}
                          </td>
                          <td className="py-3 px-3 text-center text-xs font-semibold text-slate-600">
                            &times;{row.multiplier}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getCategoryBadgeClass(
                                row.label
                              )}`}
                            >
                              {row.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs font-mono text-slate-500">
                            {row.level}
                          </td>
                          <td className="py-3 px-3 text-center text-xs font-bold text-slate-600">
                            {row.rank}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => openEditCutoff(row)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestDelete({
                                  type: "cutoff",
                                  id: row.id,
                                  title: "Hapus Aturan Penilaian?",
                                  message: `Aturan kategori "${row.label}" untuk aspek ${row.aspect} akan dihapus dari database.`,
                                })
                              }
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

            {/* TAB 2: REKOMENDASI */}
            {activeTab === "recommendations" && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">
                      Teks Rekomendasi Tindak Lanjut per Tingkat Keparahan
                    </h2>
                    <p className="text-xs text-slate-500">
                      Kelola judul, isi rekomendasi, dan catatan pendampingan
                      yang tampil di hasil screening mahasiswa.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddRec}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer self-start sm:self-auto"
                  >
                    + Tambah Rekomendasi
                  </button>
                </div>

                <div className="space-y-4">
                  {recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-slate-200/80 p-5 bg-slate-50/40"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-slate-200/70 text-slate-700">
                            {rec.level}
                          </span>
                          <h3 className="text-base font-bold text-slate-800">
                            {rec.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditRec(rec)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              requestDelete({
                                type: "recommendation",
                                id: rec.id,
                                title: "Hapus Rekomendasi?",
                                message: `Rekomendasi "${rec.title}" (${rec.level}) akan dihapus dari database.`,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {rec.message}
                      </p>
                      {rec.actionNote && (
                        <p className="mt-2.5 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200/70">
                          <strong>Catatan Aksi:</strong> {rec.actionNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: SKALA PILIHAN SKOR */}
            {activeTab === "options" && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">
                      Pilihan Jawaban &amp; Nilai Skor Kuesioner
                    </h2>
                    <p className="text-xs text-slate-500">
                      Standar DASS-21 menggunakan skala Likert 0 sampai 3.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddOption}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer"
                  >
                    + Tambah Pilihan Skor
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                        <th className="py-3 px-3">Urutan</th>
                        <th className="py-3 px-3 text-center">Nilai Skor</th>
                        <th className="py-3 px-3">Label Pilihan</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {options.map((opt) => (
                        <tr key={opt.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 text-slate-500">{opt.order}</td>
                          <td className="py-3 px-3 text-center font-bold text-teal-700">
                            {opt.score}
                          </td>
                          <td className="py-3 px-3 text-slate-700">{opt.label}</td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleOptionActive(opt)}
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold cursor-pointer ${
                                opt.isActive
                                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                              }`}
                            >
                              {opt.isActive ? "Aktif" : "Nonaktif"}
                            </button>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => openEditOption(opt)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestDelete({
                                  type: "option",
                                  id: opt.id,
                                  title: "Hapus Pilihan Skor?",
                                  message: `Pilihan skor [${opt.score}] "${opt.label}" akan dihapus dari skala kuesioner.`,
                                })
                              }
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
          </>
        )}
      </main>

      {/* MODAL CUTOFF */}
      {cutoffModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          onClick={() => setCutoffModal({ open: false, id: null })}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-800 mb-4">
              {cutoffModal.id ? "Edit Aturan Penilaian" : "Tambah Aturan Penilaian"}
            </h3>
            <form onSubmit={handleSaveCutoff} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Aspek
                  </label>
                  <select
                    value={cutoffForm.aspect}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, aspect: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {ASPECT_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pengali Skor
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="10"
                    value={cutoffForm.multiplier}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, multiplier: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Skor Minimum
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={cutoffForm.minScore}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, minScore: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Skor Maks (kosong = &infin;)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Kosongkan untuk >="
                    value={cutoffForm.maxScore}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, maxScore: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Label Kategori
                </label>
                <input
                  type="text"
                  required
                  value={cutoffForm.label}
                  onChange={(e) =>
                    setCutoffForm((p) => ({ ...p, label: e.target.value }))
                  }
                  placeholder="Contoh: Sedang"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kode Level
                  </label>
                  <select
                    value={cutoffForm.level}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, level: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {LEVEL_OPTIONS.map((lv) => (
                      <option key={lv.value} value={lv.value}>
                        {lv.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Rank (0–4)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={cutoffForm.rank}
                    onChange={(e) =>
                      setCutoffForm((p) => ({ ...p, rank: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCutoffModal({ open: false, id: null })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REKOMENDASI */}
      {recModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          onClick={() => setRecModal({ open: false, id: null })}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-800 mb-4">
              {recModal.id
                ? "Edit Rekomendasi Tindak Lanjut"
                : "Tambah Rekomendasi Tindak Lanjut"}
            </h3>
            <form onSubmit={handleSaveRec} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tingkat Keparahan (Level)
                </label>
                <select
                  disabled={!!recModal.id}
                  value={recForm.level}
                  onChange={(e) =>
                    setRecForm((p) => ({ ...p, level: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                >
                  {LEVEL_OPTIONS.map((lv) => (
                    <option key={lv.value} value={lv.value}>
                      {lv.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Judul Rekomendasi
                </label>
                <input
                  type="text"
                  required
                  value={recForm.title}
                  onChange={(e) =>
                    setRecForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Contoh: Indikasi Gejala Sedang"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Isi Teks Rekomendasi Utama
                </label>
                <textarea
                  rows={4}
                  required
                  value={recForm.message}
                  onChange={(e) =>
                    setRecForm((p) => ({ ...p, message: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Catatan Aksi / Kontak Pendampingan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={recForm.actionNote}
                  onChange={(e) =>
                    setRecForm((p) => ({ ...p, actionNote: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setRecModal({ open: false, id: null })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : "Simpan Rekomendasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL OPTION */}
      {optionModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          onClick={() => setOptionModal({ open: false, id: null })}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-800 mb-4">
              {optionModal.id ? "Edit Pilihan Skor" : "Tambah Pilihan Skor"}
            </h3>
            <form onSubmit={handleSaveOption} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nilai Skor
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    required
                    value={optionForm.score}
                    onChange={(e) =>
                      setOptionForm((p) => ({ ...p, score: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={optionForm.order}
                    onChange={(e) =>
                      setOptionForm((p) => ({ ...p, order: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Label Jawaban
                </label>
                <input
                  type="text"
                  required
                  value={optionForm.label}
                  onChange={(e) =>
                    setOptionForm((p) => ({ ...p, label: e.target.value }))
                  }
                  placeholder="Contoh: Kadang-kadang"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={optionForm.isActive}
                  onChange={(e) =>
                    setOptionForm((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="w-4 h-4 text-teal-600 rounded"
                />
                <span>Aktifkan pilihan ini saat kuesioner</span>
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setOptionModal({ open: false, id: null })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS (CUTOFF / REKOMENDASI / PILIHAN SKOR) */}
      <ConfirmModal
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel="Ya, Hapus"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setConfirmState({ open: false, type: null, id: null, title: "", message: "" })
        }
      />
    </div>
  );
};

export default PengaturanDassPage;
