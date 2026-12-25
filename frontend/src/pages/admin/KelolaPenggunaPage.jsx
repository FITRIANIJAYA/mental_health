/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/KelolaPenggunaPage.jsx
 * FUNGSI: Halaman CRUD penuh untuk mengelola akun pengguna (`users`: Mahasiswa
 *         & Admin) khusus Admin, dilengkapi Modal Tambah/Edit, Modal Detail,
 *         dan ConfirmModal untuk hapus akun.
 * ============================================================================
 */

import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import adminService from "../../services/adminService";
import { formatIndonesianDate } from "../../utils/calculateScore";
import { getRoleLabel } from "../../utils/roleUtils";
import SidebarAdmin from "../../components/SidebarAdmin";
import ConfirmModal from "../../components/ConfirmModal";
import PaginationBar from "../../components/PaginationBar";

// Jumlah maksimal akun pengguna yang ditampilkan per halaman tabel
const USERS_PAGE_SIZE = 12;

// Nilai awal (default) untuk form tambah/edit akun pengguna
const EMPTY_FORM = {
  role: "mahasiswa",
  nim: "",
  name: "",
  email: "",
  whatsapp: "",
  faculty: "",
  password: "",
  newPassword: "",
};

const KelolaPenggunaPage = () => {
  // Mengambil data admin yang sedang login (untuk mencegah admin menghapus akunnya sendiri)
  const { user: currentUser } = useAuth();
  // State daftar akun, opsi fakultas, filter peran, pencarian, paginasi, loading & notifikasi
  const [users, setUsers] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Modal Tambah / Edit
  const [formModal, setFormModal] = useState({ open: false, id: null });
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Modal Detail Pengguna
  const [detailUser, setDetailUser] = useState(null);

  // Modal Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Memuat ulang daftar pengguna dari server setelah proses tambah/edit berhasil
  const reloadUsers = async () => {
    try {
      const rows = await adminService.getUsers();
      setUsers(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal memuat ulang daftar pengguna."
      );
    }
  };

  // Mengambil daftar pengguna dan daftar fakultas aktif secara paralel saat halaman dimuat
  useEffect(() => {
    let isMounted = true;
    Promise.all([adminService.getUsers(), adminService.getFaculties()])
      .then(([uRows, fRows]) => {
        if (!isMounted) return;
        setUsers(Array.isArray(uRows) ? uRows : []);
        setFaculties(
          Array.isArray(fRows) ? fRows.filter((f) => f.isActive !== false) : []
        );
      })
      .catch((error) => {
        console.error("Gagal memuat pengguna:", error);
        if (isMounted) {
          setErrorMsg(
            error.response?.data?.message ||
              "Gagal memuat daftar akun pengguna dari server."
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

  // Menyaring daftar pengguna berdasarkan filter peran dan kata kunci pencarian
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === "ALL" || u.role === roleFilter;
      const matchSearch =
        !q ||
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.email || "").toLowerCase().includes(q) ||
        String(u.whatsapp || "").toLowerCase().includes(q) ||
        String(u.nim || "").toLowerCase().includes(q) ||
        String(u.faculty || "").toLowerCase().includes(q);
      return matchRole && matchSearch;
    });
  }, [users, roleFilter, searchQuery]);

  // Perhitungan paginasi sisi klien untuk memotong daftar pengguna per halaman
  const totalUserPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / USERS_PAGE_SIZE)
  );
  const safeUserPage = Math.min(currentPage, totalUserPages);
  const paginatedUsers = useMemo(() => {
    const start = (safeUserPage - 1) * USERS_PAGE_SIZE;
    return filteredUsers.slice(start, start + USERS_PAGE_SIZE);
  }, [filteredUsers, safeUserPage]);

  // Membuka modal dalam mode Tambah Pengguna baru dengan form awal
  const openAddModal = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setShowPassword(false);
    setFormData({
      ...EMPTY_FORM,
      faculty: faculties[0]?.code || "",
    });
    setFormModal({ open: true, id: null });
  };

  // Membuka modal dalam mode Edit dengan mengisi form sesuai data pengguna terpilih
  const openEditModal = (u) => {
    setErrorMsg("");
    setSuccessMsg("");
    setShowPassword(false);
    setFormData({
      role: u.role || "mahasiswa",
      nim: u.nim || "",
      name: u.name || "",
      email: u.email || "",
      whatsapp: u.whatsapp || "",
      faculty: u.faculty || "",
      password: "",
      newPassword: "",
    });
    setFormModal({ open: true, id: u.id });
  };

  // Mengirim data pengguna baru (create) atau perubahan akun/reset sandi (update) ke API
  const handleSaveUser = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setIsSaving(true);

    try {
      if (formModal.id) {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          whatsapp: formData.whatsapp.trim(),
          role: formData.role,
          faculty: formData.faculty.trim(),
          ...(formData.role === "mahasiswa" ? { nim: formData.nim.trim() } : {}),
          ...(formData.newPassword ? { newPassword: formData.newPassword } : {}),
        };
        await adminService.updateUser(formModal.id, payload);
        setSuccessMsg("Data akun pengguna berhasil diperbarui.");
      } else {
        const payload = {
          role: formData.role,
          name: formData.name.trim(),
          email: formData.email.trim(),
          whatsapp: formData.whatsapp.trim(),
          faculty:
            formData.role === "admin"
              ? formData.faculty.trim() || "Administrator Sistem"
              : formData.role === "unit_kemahasiswaan"
              ? formData.faculty.trim() || "Unit Kemahasiswaan"
              : formData.faculty.trim(),
          password: formData.password,
          ...(formData.role === "mahasiswa" ? { nim: formData.nim.trim() } : {}),
        };
        await adminService.createUser(payload);
        setSuccessMsg(`Akun ${formData.role} baru berhasil ditambahkan.`);
      }

      setFormModal({ open: false, id: null });
      await reloadUsers();
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menyimpan data akun pengguna."
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Menghapus akun pengguna terpilih melalui API setelah konfirmasi di ConfirmModal
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await adminService.deleteUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setSuccessMsg(`Akun "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message || "Gagal menghapus akun pengguna."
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
        {/* Header Halaman & Tombol Tambah Pengguna */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Manajemen Akun
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Kelola Pengguna (Mahasiswa, Unit Kemahasiswaan &amp; Admin)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Tambah akun mahasiswa, petugas Unit Kemahasiswaan, atau admin baru;
              perbarui profil, reset kata sandi, atau hapus akun secara terpusat.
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
              + Tambah Pengguna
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

        {/* Tabel Daftar Akun Pengguna, Pencarian, Filter Peran & Paginasi */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-800">
              Daftar Akun ({filteredUsers.length} / {users.length})
            </h2>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama, email, NIM, fakultas..."
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Semua Peran</option>
                <option value="mahasiswa">Mahasiswa</option>
                <option value="unit_kemahasiswaan">Unit Kemahasiswaan</option>
                <option value="admin">Admin Sistem</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Memuat daftar pengguna...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              Tidak ada akun yang cocok dengan filter pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-3.5 px-4">Pengguna</th>
                    <th className="py-3.5 px-4">NIM</th>
                    <th className="py-3.5 px-4">WhatsApp</th>
                    <th className="py-3.5 px-4">Fakultas / Unit</th>
                    <th className="py-3.5 px-4 text-center">Peran</th>
                    <th className="py-3.5 px-4 text-center">Sesi Tes</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((u) => {
                    const isSelf = Number(u.id) === Number(currentUser?.id);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-800 leading-tight">
                            {u.name}{" "}
                            {isSelf && (
                              <span className="text-[11px] font-medium text-teal-600">
                                (Anda)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                          {u.nim || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                          {u.whatsapp || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {u.faculty || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              u.role === "admin"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : u.role === "unit_kemahasiswaan"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-teal-50 text-teal-700 border-teal-200"
                            }`}
                          >
                            {getRoleLabel(u.role)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                          {u.screeningsCount ?? 0}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailUser(u)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                          >
                            Edit
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar
            currentPage={safeUserPage}
            totalPages={totalUserPages}
            totalItems={filteredUsers.length}
            pageSize={USERS_PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </div>
      </main>

      {/* MODAL TAMBAH / EDIT PENGGUNA */}
      {formModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setFormModal({ open: false, id: null })}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-lg font-bold text-slate-800">
                {formModal.id ? "Edit Akun Pengguna" : "Tambah Pengguna Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setFormModal({ open: false, id: null })}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Peran (Role)
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, role: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="mahasiswa">Mahasiswa</option>
                    <option value="unit_kemahasiswaan">Unit Kemahasiswaan</option>
                    <option value="admin">Admin Sistem</option>
                  </select>
                </div>

                {formData.role === "mahasiswa" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      NIM
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.nim}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, nim: e.target.value }))
                      }
                      placeholder="Contoh: H071231001"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Unit Kerja
                    </label>
                    <input
                      type="text"
                      value={formData.faculty}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, faculty: e.target.value }))
                      }
                      placeholder="Unit Kemahasiswaan"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, email: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor WhatsApp{" "}
                    {formData.role === "mahasiswa" && !formModal.id
                      ? "(Wajib)"
                      : "(Opsional)"}
                  </label>
                  <input
                    type="tel"
                    required={formData.role === "mahasiswa" && !formModal.id}
                    value={formData.whatsapp}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, whatsapp: e.target.value }))
                    }
                    placeholder="081234567890"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {formData.role === "mahasiswa" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fakultas
                  </label>
                  <select
                    required
                    value={formData.faculty}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, faculty: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Pilih Fakultas</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.code}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {formModal.id
                    ? "Reset Kata Sandi (Opsional — kosongkan jika tidak diubah)"
                    : "Kata Sandi (Min. 8 karakter huruf & angka)"}
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  required={!formModal.id}
                  value={formModal.id ? formData.newPassword : formData.password}
                  onChange={(e) =>
                    setFormData((p) =>
                      formModal.id
                        ? { ...p, newPassword: e.target.value }
                        : { ...p, password: e.target.value }
                    )
                  }
                  placeholder="Min. 8 karakter kombinasi huruf & angka"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={() => setShowPassword((p) => !p)}
                  className="w-4 h-4 text-teal-600 rounded"
                />
                <span>Tampilkan kata sandi</span>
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
                  {isSaving ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PENGGUNA */}
      {detailUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setDetailUser(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-800">
                Detail Akun Pengguna
              </h2>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Nama</dt>
                <dd className="font-semibold text-slate-800 text-right">
                  {detailUser.name}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-slate-800 text-right">{detailUser.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">WhatsApp</dt>
                <dd className="font-mono text-slate-800 text-right">
                  {detailUser.whatsapp || "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">NIM</dt>
                <dd className="font-mono text-slate-800">
                  {detailUser.nim || "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Peran</dt>
                <dd className="font-semibold text-slate-800">
                  {getRoleLabel(detailUser.role)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Fakultas / Unit</dt>
                <dd className="text-slate-800 text-right">
                  {detailUser.faculty || "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Total Sesi Screening</dt>
                <dd className="font-bold text-teal-700">
                  {detailUser.screeningsCount ?? 0} sesi
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Informed Consent</dt>
                <dd className="text-xs text-slate-700 text-right">
                  {detailUser.consentAcceptedAt
                    ? formatIndonesianDate(detailUser.consentAcceptedAt, true)
                    : "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Terdaftar</dt>
                <dd className="text-xs text-slate-700 text-right">
                  {formatIndonesianDate(detailUser.createdAt, true)}
                </dd>
              </div>
            </dl>
            <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS PENGGUNA */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Hapus Akun Pengguna?"
        message={`Akun "${deleteTarget?.name || ""}" (${deleteTarget?.email || ""}) beserta seluruh riwayat screening miliknya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Akun"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default KelolaPenggunaPage;
