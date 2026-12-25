/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/KelolaFakultasPage.jsx
 * FUNGSI: Halaman CRUD penuh khusus Admin Sistem (`admin`) untuk mengelola
 *         Master Data Fakultas (`faculties`), dilengkapi Modal Tambah/Edit,
 *         toggle status aktif, dan `ConfirmModal` hapus.
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import adminService from "../../services/adminService";
import SidebarAdmin from "../../components/SidebarAdmin";
import ConfirmModal from "../../components/ConfirmModal";

const KelolaFakultasPage = () => {
  // State daftar fakultas, pencarian, status loading, dan pesan notifikasi
  const [faculties, setFaculties] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // State modal tambah/edit fakultas beserta isi form dan status penyimpanan
  const [formModal, setFormModal] = useState({ open: false, id: null });
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    isActive: true,
  });
  const [isSaving, setIsSaving] = useState(false);

  // State modal konfirmasi hapus fakultas
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Memuat ulang daftar fakultas dari server setelah operasi tambah/edit
  const reloadFaculties = async () => {
    try {
      const rows = await adminService.getFaculties();
      setFaculties(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal memuat ulang daftar fakultas."
      );
    }
  };

  // Mengambil master data fakultas dari API saat halaman pertama kali dimuat
  useEffect(() => {
    let isMounted = true;
    adminService
      .getFaculties()
      .then((rows) => {
        if (isMounted) setFaculties(Array.isArray(rows) ? rows : []);
      })
      .catch((error) => {
        console.error("Gagal memuat fakultas:", error);
        if (isMounted) {
          setErrorMsg(
            error.response?.data?.message ||
              "Gagal memuat master data fakultas dari server."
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

  // Menyaring daftar fakultas berdasarkan kata kunci kode atau nama fakultas
  const filteredFaculties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return faculties;
    return faculties.filter(
      (f) =>
        String(f.code || "").toLowerCase().includes(q) ||
        String(f.name || "").toLowerCase().includes(q)
    );
  }, [faculties, searchQuery]);

  // Membuka modal dalam mode Tambah Fakultas baru dengan form kosong
  const openAddModal = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setFormData({ code: "", name: "", isActive: true });
    setFormModal({ open: true, id: null });
  };

  // Membuka modal dalam mode Edit dengan mengisi form dari data fakultas terpilih
  const openEditModal = (fac) => {
    setErrorMsg("");
    setSuccessMsg("");
    setFormData({
      code: fac.code || "",
      name: fac.name || "",
      isActive: fac.isActive !== false,
    });
    setFormModal({ open: true, id: fac.id });
  };

  // Mengubah status Aktif/Nonaktif fakultas secara cepat langsung dari tabel
  const handleToggleActive = async (fac) => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const nextActive = !fac.isActive;
      await adminService.updateFaculty(fac.id, { isActive: nextActive });
      setFaculties((prev) =>
        prev.map((item) =>
          item.id === fac.id ? { ...item, isActive: nextActive } : item
        )
      );
      setSuccessMsg(
        `Status "${fac.name}" diubah menjadi ${nextActive ? "Aktif" : "Nonaktif"}.`
      );
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal mengubah status fakultas."
      );
    }
  };

  // Menyimpan data fakultas baru (create) atau perubahan (update) ke API backend
  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setIsSaving(true);
    try {
      const payload = {
        code: formData.code.trim(),
        name: formData.name.trim(),
        isActive: formData.isActive,
      };
      if (formModal.id) {
        await adminService.updateFaculty(formModal.id, payload);
        setSuccessMsg("Master data fakultas berhasil diperbarui.");
      } else {
        await adminService.createFaculty(payload);
        setSuccessMsg("Fakultas baru berhasil ditambahkan.");
      }
      setFormModal({ open: false, id: null });
      await reloadFaculties();
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menyimpan data fakultas."
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Menghapus fakultas terpilih melalui API setelah dikonfirmasi di ConfirmModal
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await adminService.deleteFaculty(deleteTarget.id);
      setFaculties((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setSuccessMsg(`Fakultas "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menghapus data fakultas."
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarAdmin />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Halaman & Tombol Aksi Tambah Fakultas */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-sky-600 mb-1">
              Administrator Sistem
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Master Data Fakultas
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Kelola daftar fakultas aktif untuk form registrasi mahasiswa dan
              filter analitik Unit Kemahasiswaan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/dashboard"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200"
            >
              &larr; Dashboard Admin
            </Link>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs cursor-pointer"
            >
              + Tambah Fakultas
            </button>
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

        {/* Tabel Master Data Fakultas & Kotak Pencarian */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-800">
              Daftar Fakultas ({filteredFaculties.length} / {faculties.length})
            </h2>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode atau nama fakultas..."
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Memuat master data fakultas...
            </div>
          ) : filteredFaculties.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Tidak ada fakultas yang cocok.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3.5 px-5 w-16">No</th>
                    <th className="py-3.5 px-5">Kode Fakultas</th>
                    <th className="py-3.5 px-5">Nama Tampilan</th>
                    <th className="py-3.5 px-5 text-center">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFaculties.map((fac, idx) => (
                    <tr key={fac.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 text-slate-400">{idx + 1}</td>
                      <td className="py-3.5 px-5 font-semibold text-slate-800">
                        {fac.code}
                      </td>
                      <td className="py-3.5 px-5 text-slate-700">{fac.name}</td>
                      <td className="py-3.5 px-5 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(fac)}
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold cursor-pointer ${
                            fac.isActive
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          }`}
                        >
                          {fac.isActive ? "Aktif" : "Nonaktif"}
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(fac)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(fac)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* MODAL TAMBAH / EDIT FAKULTAS */}
      {formModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setFormModal({ open: false, id: null })}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-lg font-bold text-slate-800">
                {formModal.id ? "Edit Fakultas" : "Tambah Fakultas Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setFormModal({ open: false, id: null })}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode Fakultas
                </label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, code: e.target.value }))
                  }
                  placeholder="Contoh: MIPA"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Tampilan Fakultas
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Contoh: FMIPA"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="w-4 h-4 text-teal-600 rounded"
                />
                <span>Aktifkan pada form registrasi mahasiswa</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormModal({ open: false, id: null })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : "Simpan Fakultas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS FAKULTAS */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Hapus Master Fakultas?"
        message={`Fakultas "${deleteTarget?.name || ""}" (${deleteTarget?.code || ""}) akan dihapus dari master data.`}
        confirmLabel="Ya, Hapus Fakultas"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default KelolaFakultasPage;
