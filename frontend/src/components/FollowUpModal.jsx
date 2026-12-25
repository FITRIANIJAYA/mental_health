/**
 * ============================================================================
 * FILE: frontend/src/components/FollowUpModal.jsx
 * FUNGSI: Modal khusus Unit Kemahasiswaan untuk mencatat status tindak lanjut
 *         konseling (`belum_dihubungi`, `sudah_dihubungi`, `dalam_pendampingan`,
 *         `selesai`) beserta catatan singkat petugas.
 * ============================================================================
 */

import { useState } from "react";
import kemahasiswaanService from "../services/kemahasiswaanService";
import { FOLLOWUP_OPTIONS } from "../utils/followUpUtils";

// Props: `isOpen` (tampil/tidak), `target` (data screening yang dipilih), `onSaved` (callback setelah tersimpan), `onClose`
const FollowUpModal = ({ isOpen, target, onSaved, onClose }) => {
  // State draft status & catatan tindak lanjut (null = pakai data awal dari `target`)
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen || !target) return null;

  // Nilai aktif form: gunakan perubahan lokal jika ada, atau nilai tersimpan sebelumnya
  const currentStatus =
    status !== null ? status : target.followUpStatus || "belum_dihubungi";
  const currentNote = note !== null ? note : target.followUpNote || "";

  // Reset state draft & error lalu tutup modal
  const handleClose = () => {
    setStatus(null);
    setNote(null);
    setErrorMsg("");
    onClose();
  };

  // Kirim pembaruan status & catatan tindak lanjut konseling ke API Unit Kemahasiswaan
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSaving(true);
    try {
      const updated = await kemahasiswaanService.updateScreeningFollowUp(
        target.screeningId,
        {
          followUpStatus: currentStatus,
          followUpNote: currentNote.trim(),
        }
      );
      setStatus(null);
      setNote(null);
      if (onSaved) onSaved(updated);
      onClose();
    } catch (error) {
      setErrorMsg(
        error.response?.data?.message ||
          "Gagal menyimpan status tindak lanjut konseling."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-slate-100 mb-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600">
              Pencatatan Tindak Lanjut Konseling
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              {target.studentName || "Mahasiswa"}
            </h2>
            <p className="text-xs text-slate-500">
              NIM: {target.nim || "-"}
              {target.category ? ` • Kategori: ${target.category}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 text-2xl font-bold leading-none cursor-pointer"
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Status Tindak Lanjut
            </label>
            <select
              value={currentStatus}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {FOLLOWUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Petugas Unit Kemahasiswaan (Opsional)
            </label>
            <textarea
              rows={4}
              maxLength={1000}
              value={currentNote}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Sudah dihubungi via WA pada 25 Des, dijadwalkan sesi konseling tatap muka hari Senin."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <p className="text-[11px] text-slate-400 mt-1 text-right">
              {currentNote.length} / 1000 karakter
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 cursor-pointer"
            >
              {isSaving ? "Menyimpan..." : "Simpan Status"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FollowUpModal;
