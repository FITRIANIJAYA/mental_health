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
  async getSystemSummary() {
    const response = await api.get("/admin/system-summary");
    return response.data?.data || response.data;
  },

  // --- CRUD Akun Pengguna (`users`) ---
  async getUsers() {
    const response = await api.get("/admin/users");
    return response.data?.data || [];
  },
  async createUser(payload) {
    const response = await api.post("/admin/users", payload);
    return response.data?.data || response.data;
  },
  async updateUser(id, payload) {
    const response = await api.put(`/admin/users/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteUser(id) {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data?.data || response.data;
  },

  // --- CRUD Master Fakultas (`faculties`) ---
  async getFaculties() {
    const response = await api.get("/admin/faculties");
    return response.data?.data || [];
  },
  async createFaculty(payload) {
    const response = await api.post("/admin/faculties", payload);
    return response.data?.data || response.data;
  },
  async updateFaculty(id, payload) {
    const response = await api.put(`/admin/faculties/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteFaculty(id) {
    const response = await api.delete(`/admin/faculties/${id}`);
    return response.data?.data || response.data;
  },

  // --- Log Aktivitas & Keamanan (`audit_logs`) ---
  async getAuditLogs(params = {}) {
    const response = await api.get("/admin/audit-logs", { params });
    return response.data?.data || [];
  },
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
