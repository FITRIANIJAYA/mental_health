/**
 * ============================================================================
 * FILE: frontend/src/components/ChangePasswordModal.jsx
 * FUNGSI: Modal aman untuk mengubah kata sandi (dapat dipakai Mahasiswa & Admin).
 *
 * Menerapkan aturan kata sandi kuat (minimal 8 karakter, kombinasi huruf &
 * angka) dan otomatis memperbarui token sesi setelah berhasil.
 * ============================================================================
 */

import { useState } from "react";
import { useAuth } from "../context/AuthContext";

// Props: `isOpen` (status tampil modal), `onClose` (callback saat modal ditutup)
const ChangePasswordModal = ({ isOpen, onClose }) => {
  const { changePassword } = useAuth();
  // State input form kata sandi (saat ini, baru, dan konfirmasi)
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  // State toggle visibilitas teks kata sandi, pesan umpan balik, dan status submit
  const [showPasswords, setShowPasswords] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // Reset seluruh input dan pesan saat modal ditutup
  const handleClose = () => {
    setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setErrorMsg("");
    setSuccessMsg("");
    setShowPasswords(false);
    onClose();
  };

  // Memperbarui nilai input form dan menghapus pesan error saat pengguna mengetik ulang
  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errorMsg) setErrorMsg("");
  };

  // Validasi kekuatan kata sandi di sisi klien lalu kirim permintaan ubah kata sandi ke API
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const { currentPassword, newPassword, confirmPassword } = formData;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg("Semua kolom kata sandi wajib diisi.");
      return;
    }

    if (
      newPassword.trim().length === 0 ||
      newPassword.length < 8 ||
      newPassword.length > 72
    ) {
      setErrorMsg("Kata sandi baru harus terdiri dari 8 hingga 72 karakter.");
      return;
    }

    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setErrorMsg(
        "Kata sandi baru harus mengandung kombinasi minimal satu huruf dan satu angka."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    if (currentPassword === newPassword) {
      setErrorMsg("Kata sandi baru tidak boleh sama dengan kata sandi saat ini.");
      return;
    }

    setIsSubmitting(true);
    const result = await changePassword({ currentPassword, newPassword });
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMsg(result.message);
      setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setTimeout(() => {
        handleClose();
      }, 1400);
    } else {
      setErrorMsg(result.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-7">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="change-password-title"
            className="text-lg font-bold text-slate-800"
          >
            Ubah Kata Sandi
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="text-xs text-slate-500 mb-5">
          Gunakan minimal 8 karakter dengan kombinasi huruf dan angka. Setelah
          berhasil, sesi login di perangkat lain otomatis berakhir.
        </p>

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm">
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="currentPassword"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Kata Sandi Saat Ini
            </label>
            <input
              id="currentPassword"
              name="currentPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={formData.currentPassword}
              onChange={handleChange}
              placeholder="Masukkan kata sandi saat ini"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="newPassword"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Kata Sandi Baru
            </label>
            <input
              id="newPassword"
              name="newPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              value={formData.newPassword}
              onChange={handleChange}
              placeholder="Minimal 8 karakter (huruf & angka)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="confirmNewPassword"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="confirmNewPassword"
              name="confirmPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Ulangi kata sandi baru"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center">
            <input
              id="showChangePasswords"
              type="checkbox"
              checked={showPasswords}
              onChange={() => setShowPasswords((prev) => !prev)}
              className="w-4 h-4 text-teal-600 border-slate-300 rounded focus:ring-teal-500"
            />
            <label
              htmlFor="showChangePasswords"
              className="ml-2 text-xs text-slate-600 select-none cursor-pointer"
            >
              Tampilkan kata sandi
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !!successMsg}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 transition cursor-pointer"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Kata Sandi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
