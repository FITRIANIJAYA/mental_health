/**
 * ============================================================================
 * FILE: frontend/src/components/EditProfileModal.jsx
 * FUNGSI: Modal untuk mengubah profil pribadi (Nama Lengkap, Nomor WhatsApp,
 *         dan Fakultas/Unit) oleh Mahasiswa, Unit Kemahasiswaan, maupun Admin.
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import authService from "../services/authService";

// Props: `isOpen` (status tampil modal), `onClose` (callback saat modal ditutup)
const EditProfileModal = ({ isOpen, onClose }) => {
  const { user, updateProfile } = useAuth();
  // State draft perubahan profil (null berarti masih memakai nilai bawaan dari `user`)
  const [name, setName] = useState(null);
  const [email, setEmail] = useState(null);
  const [whatsapp, setWhatsapp] = useState(null);
  const [faculty, setFaculty] = useState(null);
  // Daftar fakultas aktif untuk dropdown pilihan khusus peran mahasiswa
  const [faculties, setFaculties] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Ambil daftar fakultas dari endpoint publik saat modal dibuka oleh mahasiswa
  useEffect(() => {
    if (!isOpen) return undefined;
    let isMounted = true;

    if (user?.role === "mahasiswa") {
      authService
        .getPublicFaculties()
        .then((rows) => {
          if (isMounted && Array.isArray(rows)) {
            setFaculties(rows);
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [isOpen, user?.role]);

  if (!isOpen) return null;

  // Nilai aktif input: gunakan draft pengguna jika sudah diubah, atau fallback ke data `user`
  const currentName = name !== null ? name : user?.name || "";
  const currentEmail = email !== null ? email : user?.email || "";
  const currentWhatsapp = whatsapp !== null ? whatsapp : user?.whatsapp || "";
  const currentFaculty = faculty !== null ? faculty : user?.faculty || "";

  // Reset state draft & pesan umpan balik saat modal ditutup
  const handleClose = () => {
    setName(null);
    setEmail(null);
    setWhatsapp(null);
    setFaculty(null);
    setErrorMsg("");
    setSuccessMsg("");
    onClose();
  };

  // Validasi panjang nama, format email, nomor WhatsApp, & fakultas lalu kirim pembaruan profil ke API
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const finalName = currentName.trim();
    const finalEmail = currentEmail.trim().toLowerCase();
    const finalWhatsapp = currentWhatsapp.trim();
    const finalFaculty = currentFaculty.trim();

    if (finalName.length < 2 || finalName.length > 120) {
      setErrorMsg("Nama lengkap harus terdiri dari 2 hingga 120 karakter.");
      return;
    }

    if (!finalEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalEmail)) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }

    if (user?.role === "mahasiswa" && !finalWhatsapp) {
      setErrorMsg("Nomor WhatsApp aktif wajib diisi.");
      return;
    }

    if (finalWhatsapp) {
      const cleanWa = finalWhatsapp.replace(/[\s\-().]/g, "").replace(/^\+/, "");
      if (!/^[0-9]{9,15}$/.test(cleanWa)) {
        setErrorMsg(
          "Format nomor WhatsApp tidak valid (gunakan 9–15 digit angka, contoh: 081234567890)."
        );
        return;
      }
    }

    if (user?.role === "mahasiswa" && !finalFaculty) {
      setErrorMsg("Fakultas wajib dipilih.");
      return;
    }

    setIsSubmitting(true);
    const result = await updateProfile({
      name: finalName,
      email: finalEmail,
      whatsapp: finalWhatsapp,
      faculty: finalFaculty,
    });
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMsg(result.message);
      setTimeout(() => {
        handleClose();
      }, 1000);
    } else {
      setErrorMsg(result.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-800">Edit Profil Saya</h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>

        {user?.nim && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-500">
            <p>
              <strong>NIM:</strong> {user.nim}
            </p>
          </div>
        )}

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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={currentName}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Email
            </label>
            <input
              type="email"
              required
              value={currentEmail}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nomor WhatsApp {user?.role === "mahasiswa" ? "(Wajib)" : "(Opsional)"}
            </label>
            <input
              type="tel"
              required={user?.role === "mahasiswa"}
              value={currentWhatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {user?.role === "mahasiswa" ? "Fakultas" : "Unit / Instansi"}
            </label>
            {user?.role === "mahasiswa" && faculties.length > 0 ? (
              <select
                value={currentFaculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Pilih Fakultas</option>
                {faculties.map((f) => (
                  <option key={f.id || f.code} value={f.code}>
                    {f.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={currentFaculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !!successMsg}
              className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 cursor-pointer"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Profil"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;
