/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/KelolaPertanyaanPage.jsx
 * FUNGSI: Halaman Pengelolaan Bank Soal Kuesioner (CRUD) khusus Admin.
 *
 * Fitur utama:
 * 1. Menampilkan seluruh daftar pertanyaan kuesioner (aktif & nonaktif).
 * 2. Pencarian teks pertanyaan dan filter berdasarkan aspek (Stres/Kecemasan/Depresi/Umum).
 * 3. Tambah pertanyaan baru dan Edit pertanyaan melalui jendela Modal.
 * 4. Toggle cepat status Aktif / Nonaktif langsung dari tabel.
 * 5. Hapus pertanyaan dengan konfirmasi keamanan terlebih dahulu.
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import kemahasiswaanService from "../../services/kemahasiswaanService";
import SidebarKemahasiswaan from "../../components/SidebarKemahasiswaan";
import ConfirmModal from "../../components/ConfirmModal";

const KelolaPertanyaanPage = () => {
  // State daftar pertanyaan, filter aspek, pencarian teks, status loading, dan notifikasi
  const [questions, setQuestions] = useState([]); // Daftar seluruh pertanyaan dari backend
  const [filterCategory, setFilterCategory] = useState("ALL"); // Filter dropdown aspek
  const [searchQuery, setSearchQuery] = useState(""); // Kata kunci pencarian teks soal
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // State untuk mengatur jendela Modal Tambah / Edit Pertanyaan
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = mode Tambah, terisi ID = mode Edit
  const [formData, setFormData] = useState({
    text: "",
    category: "Stres",
    order: 1,
    weight: 1,
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // State modal konfirmasi hapus pertanyaan
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fungsi untuk memuat ulang daftar pertanyaan dari server (dipakai setelah simpan/ubah)
  const fetchQuestions = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await kemahasiswaanService.getQuestions();
      setQuestions(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Gagal memuat daftar pertanyaan:", error);
      setErrorMsg(
        "Gagal memuat daftar pertanyaan kuesioner. Silakan muat ulang halaman."
      );
    } finally {
      setLoading(false);
    }
  };

  // Mengambil seluruh daftar pertanyaan kuesioner dari API saat halaman pertama kali dibuka
  useEffect(() => {
    let isMounted = true;
    const loadInitialQuestions = async () => {
      try {
        const data = await kemahasiswaanService.getQuestions();
        if (isMounted) {
          setQuestions(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Gagal memuat daftar pertanyaan:", error);
        if (isMounted) {
          setErrorMsg(
            "Gagal memuat daftar pertanyaan kuesioner. Silakan muat ulang halaman."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadInitialQuestions();
    return () => {
      isMounted = false;
    };
  }, []);

  // Menyaring daftar pertanyaan secara real-time berdasarkan aspek & kata kunci pencarian
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchesCat =
        filterCategory === "ALL" ||
        String(q.category || "").toLowerCase() === filterCategory.toLowerCase();
      const textVal = String(q.text || q.questionText || "").toLowerCase();
      const matchesSearch =
        !searchQuery.trim() ||
        textVal.includes(searchQuery.trim().toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [questions, filterCategory, searchQuery]);

  // Membuka modal dalam mode Tambah Pertanyaan Baru
  const handleOpenAddModal = () => {
    setEditingId(null);
    setFormData({
      text: "",
      category: "Stres",
      order: questions.length + 1,
      weight: 1,
      isActive: true,
    });
    setIsModalOpen(true);
  };

  // Membuka modal dalam mode Edit dengan mengisi form dari data pertanyaan terpilih
  const handleOpenEditModal = (question) => {
    setEditingId(question._id || question.id);
    setFormData({
      text: question.text || question.questionText || "",
      category: question.category || "Stres",
      order: question.order ?? 1,
      weight: question.weight ?? 1,
      isActive: question.isActive !== undefined ? question.isActive : true,
    });
    setIsModalOpen(true);
  };

  // Menutup modal form dan mereset ID pertanyaan yang sedang diedit
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  // Menangani perubahan input form (teks, select, angka, dan checkbox aktif)
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Simpan Pertanyaan (Create / Update)
  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!formData.text.trim()) {
      setErrorMsg("Teks pertanyaan tidak boleh kosong.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const payload = {
        text: formData.text.trim(),
        category: formData.category,
        order: Number(formData.order) || 1,
        weight: Number(formData.weight) || 1,
        isActive: formData.isActive,
      };

      if (editingId) {
        await kemahasiswaanService.updateQuestion(editingId, payload);
        setSuccessMsg("Pertanyaan kuesioner berhasil diperbarui.");
      } else {
        await kemahasiswaanService.createQuestion(payload);
        setSuccessMsg("Pertanyaan kuesioner baru berhasil ditambahkan.");
      }

      handleCloseModal();
      fetchQuestions();
    } catch (error) {
      console.error("Gagal menyimpan pertanyaan:", error);
      setErrorMsg(
        error.response?.data?.message ||
          "Terjadi kesalahan saat menyimpan pertanyaan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle cepat status Aktif / Nonaktif
  const handleToggleActive = async (question) => {
    const qId = question._id || question.id;
    const nextActive = question.isActive === false;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await kemahasiswaanService.updateQuestion(qId, {
        text: question.text || question.questionText,
        category: question.category,
        order: question.order,
        isActive: nextActive,
      });
      setQuestions((prev) =>
        prev.map((item) =>
          (item._id || item.id) === qId ? { ...item, isActive: nextActive } : item
        )
      );
      setSuccessMsg(
        `Status pertanyaan diubah menjadi ${nextActive ? "Aktif" : "Nonaktif"}.`
      );
    } catch (error) {
      console.error("Gagal mengubah status pertanyaan:", error);
      setErrorMsg("Gagal memperbarui status pertanyaan.");
    }
  };

  // Hapus Pertanyaan melalui ConfirmModal
  const handleConfirmDeleteQuestion = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget._id || deleteTarget.id;

    setIsDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await kemahasiswaanService.deleteQuestion(id);
      setSuccessMsg("Pertanyaan berhasil dihapus.");
      setQuestions((prev) => prev.filter((q) => (q._id || q.id) !== id));
      setDeleteTarget(null);
    } catch (error) {
      console.error("Gagal menghapus pertanyaan:", error);
      setErrorMsg(
        error.response?.data?.message ||
          "Gagal menghapus pertanyaan. Silakan coba lagi."
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarKemahasiswaan />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Halaman & Tombol Aksi Tambah Pertanyaan */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-sky-600 mb-1">
              Unit Kemahasiswaan
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Kelola Pertanyaan Kuesioner
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Atur daftar pernyataan instrumen screening (DASS-21) yang akan
              diisi oleh mahasiswa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/kemahasiswaan/dashboard"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs transition"
            >
              <span>&larr;</span>
              <span>Dashboard Kemahasiswaan</span>
            </Link>

            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition cursor-pointer"
            >
              <span>+ Tambah Pertanyaan</span>
            </button>
          </div>
        </div>

        {/* Notifikasi Berhasil / Error */}
        {successMsg && (
          <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center justify-between">
            <span>{successMsg}</span>
            <button
              onClick={() => setSuccessMsg("")}
              className="text-emerald-700 font-bold px-2 cursor-pointer"
            >
              &times;
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center justify-between">
            <span>{errorMsg}</span>
            <button
              onClick={() => setErrorMsg("")}
              className="text-rose-700 font-bold px-2 cursor-pointer"
            >
              &times;
            </button>
          </div>
        )}

        {/* Tabel Daftar Pertanyaan */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-800">
              Daftar Butir Pertanyaan ({filteredQuestions.length} /{" "}
              {questions.length})
            </h2>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari teks pertanyaan..."
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="ALL">Semua Aspek</option>
                <option value="Stres">Stres</option>
                <option value="Kecemasan">Kecemasan</option>
                <option value="Depresi">Depresi</option>
                <option value="Umum">Umum</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Memuat daftar pertanyaan...
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-600 mb-2">
                {questions.length === 0
                  ? "Belum ada pertanyaan kuesioner yang tersimpan."
                  : "Tidak ada pertanyaan yang cocok dengan filter pencarian."}
              </p>
              {questions.length === 0 && (
                <button
                  onClick={handleOpenAddModal}
                  className="mt-3 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 transition cursor-pointer"
                >
                  + Tambah Pertanyaan Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3.5 px-5 w-16">No</th>
                    <th className="py-3.5 px-5">Teks Pertanyaan</th>
                    <th className="py-3.5 px-5 w-36">Aspek / Kategori</th>
                    <th className="py-3.5 px-5 w-28">Status</th>
                    <th className="py-3.5 px-5 w-40 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {filteredQuestions.map((q, index) => {
                    const qId = q._id || q.id;
                    const isActive = q.isActive !== false;
                    return (
                      <tr key={qId || index} className="hover:bg-slate-50/70">
                        <td className="py-4 px-5 font-semibold text-slate-500">
                          {q.order ?? index + 1}
                        </td>
                        <td className="py-4 px-5 text-slate-800 leading-relaxed">
                          {q.text || q.questionText}
                        </td>
                        <td className="py-4 px-5">
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-100">
                            {q.category || "Umum"}
                          </span>
                        </td>
                        <td className="py-4 px-5">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(q)}
                            title="Klik untuk ubah status aktif"
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer transition ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            {isActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            )}
                            {isActive ? "Aktif" : "Nonaktif"}
                          </button>
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                          <button
                            onClick={() => handleOpenEditModal(q)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 transition cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteTarget(q)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ============================================================ */}
      {/* MODAL TAMBAH / EDIT PERTANYAAN                               */}
      {/* ============================================================ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <h2 className="text-lg font-bold text-slate-800">
                {editingId ? "Edit Pertanyaan" : "Tambah Pertanyaan Baru"}
              </h2>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div>
                <label
                  htmlFor="text"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Pernyataan / Pertanyaan Kuesioner
                </label>
                <textarea
                  id="text"
                  name="text"
                  rows={3}
                  required
                  value={formData.text}
                  onChange={handleChange}
                  placeholder="Contoh: Saya merasa sulit untuk beristirahat atau bersantai..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="category"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Aspek / Sub-Skala
                  </label>
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="Stres">Stres</option>
                    <option value="Kecemasan">Kecemasan (Anxiety)</option>
                    <option value="Depresi">Depresi (Depression)</option>
                    <option value="Umum">Umum</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="order"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Nomor Urut
                  </label>
                  <input
                    id="order"
                    name="order"
                    type="number"
                    min={1}
                    value={formData.order}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="weight"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Bobot Skor
                  </label>
                  <input
                    id="weight"
                    name="weight"
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={10}
                    value={formData.weight}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="flex items-center pt-1">
                <input
                  id="isActive"
                  name="isActive"
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={handleChange}
                  className="w-4 h-4 text-teal-600 border-slate-300 rounded focus:ring-teal-500"
                />
                <label
                  htmlFor="isActive"
                  className="ml-2 text-sm text-slate-600 cursor-pointer"
                >
                  Tampilkan pertanyaan ini pada kuesioner mahasiswa (Aktif)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 transition cursor-pointer"
                >
                  {isSubmitting ? "Menyimpan..." : "Simpan Pertanyaan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS PERTANYAAN */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Hapus Pertanyaan Kuesioner?"
        message={`Pertanyaan "${deleteTarget?.text || ""}" akan dihapus dari daftar kuesioner aktif.`}
        confirmLabel="Ya, Hapus Pertanyaan"
        loading={isDeleting}
        onConfirm={handleConfirmDeleteQuestion}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default KelolaPertanyaanPage;
