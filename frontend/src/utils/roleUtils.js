/**
 * ============================================================================
 * FILE: frontend/src/utils/roleUtils.js
 * FUNGSI: Helper terpusat untuk pengalihan rute dan label nama 3 peran:
 *         `mahasiswa`, `unit_kemahasiswaan`, dan `admin`.
 * ============================================================================
 */

// Mengembalikan URL halaman dashboard utama sesuai peran pengguna
export function getDashboardPathByRole(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "unit_kemahasiswaan") return "/kemahasiswaan/dashboard";
  return "/mahasiswa/dashboard";
}

// Mengubah kode peran dari database menjadi label nama peran untuk tampilan UI
export function getRoleLabel(role) {
  if (role === "admin") return "Admin Sistem";
  if (role === "unit_kemahasiswaan") return "Unit Kemahasiswaan";
  return "Mahasiswa";
}
