/**
 * ============================================================================
 * FILE: frontend/src/services/adminService.js
 * FUNGSI: Layanan API khusus peran `admin` (`/api/admin`):
 *         - Ringkasan tata kelola sistem (`system-summary`)
 *         - CRUD Akun Pengguna (`users`: mahasiswa, unit_kemahasiswaan, admin)
 *         - CRUD Master Fakultas (`faculties`)
 *         - Pemantauan Log Aktivitas & Keamanan (`audit_logs`)
 * ============================================================================
 */

import api from "./api";

const adminService = {
  // --- Ringkasan Tata Kelola Sistem ---
  // Mengambil statistik ringkasan sistem untuk Dashboard Admin (jumlah akun, fakultas, aktivitas)
  async getSystemSummary() {
    const response = await api.get("/admin/system-summary");
    return response.data?.data || response.data;
  },

  // --- CRUD Akun Pengguna (`users`) ---
  // Mengambil daftar seluruh akun pengguna terdaftar
  async getUsers() {
    const response = await api.get("/admin/users");
    return response.data?.data || [];
  },
  // Membuat akun pengguna baru (mahasiswa, unit_kemahasiswaan, atau admin)
  async createUser(payload) {
    const response = await api.post("/admin/users", payload);
    return response.data?.data || response.data;
  },
  // Memperbarui data akun pengguna berdasarkan ID
  async updateUser(id, payload) {
    const response = await api.put(`/admin/users/${id}`, payload);
    return response.data?.data || response.data;
  },
  // Menghapus akun pengguna berdasarkan ID
  async deleteUser(id) {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data?.data || response.data;
  },

  // --- CRUD Master Fakultas (`faculties`) ---
  // Mengambil daftar seluruh fakultas yang tersimpan di master data
  async getFaculties() {
    const response = await api.get("/admin/faculties");
    return response.data?.data || [];
  },
  // Menambahkan data fakultas baru
  async createFaculty(payload) {
    const response = await api.post("/admin/faculties", payload);
    return response.data?.data || response.data;
  },
  // Memperbarui nama, kode, atau status aktif fakultas berdasarkan ID
  async updateFaculty(id, payload) {
    const response = await api.put(`/admin/faculties/${id}`, payload);
    return response.data?.data || response.data;
  },
  // Menghapus data fakultas berdasarkan ID
  async deleteFaculty(id) {
    const response = await api.delete(`/admin/faculties/${id}`);
    return response.data?.data || response.data;
  },

  // --- Log Aktivitas & Keamanan (`audit_logs`) ---
  // Mengambil daftar log aktivitas sistem dengan parameter filter opsional
  async getAuditLogs(params = {}) {
    const response = await api.get("/admin/audit-logs", { params });
    return response.data?.data || [];
  },
  // Mengambil log aktivitas beserta metadata paginasi (halaman, total data, total halaman)
  async getAuditLogsPaginated(params = {}) {
    const response = await api.get("/admin/audit-logs", { params });
    return {
      logs: response.data?.data || [],
      pagination: response.data?.pagination || {
        page: 1,
        limit: params.limit || 50,
        total: (response.data?.data || []).length,
        totalPages: 1,
      },
    };
  },
};

export default adminService;
