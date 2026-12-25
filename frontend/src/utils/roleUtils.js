/**
 * ============================================================================
 * FILE: frontend/src/utils/roleUtils.js
 * FUNGSI: Helper terpusat untuk pengalihan rute dan label nama 3 peran:
 *         `mahasiswa`, `unit_kemahasiswaan`, dan `admin`.
 * ============================================================================
 */

export function getDashboardPathByRole(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "unit_kemahasiswaan") return "/kemahasiswaan/dashboard";
  return "/mahasiswa/dashboard";
}

export function getRoleLabel(role) {
  if (role === "admin") return "Admin Sistem";
  if (role === "unit_kemahasiswaan") return "Unit Kemahasiswaan";
  return "Mahasiswa";
}
