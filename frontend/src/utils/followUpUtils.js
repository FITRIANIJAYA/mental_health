/**
 * ============================================================================
 * FILE: frontend/src/utils/followUpUtils.js
 * FUNGSI: Label, warna badge, dan opsi status tindak lanjut konseling
 *         Unit Kemahasiswaan (setelah menghubungi mahasiswa via WA/Email).
 * ============================================================================
 */

// Daftar pilihan status tindak lanjut konseling yang tersedia untuk dropdown
export const FOLLOWUP_OPTIONS = [
  { value: "belum_dihubungi", label: "Belum Dihubungi" },
  { value: "sudah_dihubungi", label: "Sudah Dihubungi (WA/Email)" },
  { value: "dalam_pendampingan", label: "Dalam Pendampingan" },
  { value: "selesai", label: "Selesai Ditindaklanjuti" },
];

// Mengubah kode status tindak lanjut menjadi label teks berbahasa Indonesia
export function getFollowUpLabel(status) {
  const found = FOLLOWUP_OPTIONS.find((opt) => opt.value === status);
  return found ? found.label : "Belum Dihubungi";
}

// Mengembalikan class Tailwind untuk warna badge sesuai status tindak lanjut
export function getFollowUpBadgeClass(status) {
  switch (status) {
    case "sudah_dihubungi":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "dalam_pendampingan":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "selesai":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}
