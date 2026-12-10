/**
 * ============================================================================
 * FILE: frontend/src/services/adminService.js
 * FUNGSI: Layanan (service) penghubung fitur panel Admin ke API backend.
 *
 * Menyediakan fungsi untuk:
 * 1. Mengambil ringkasan angka dashboard (`getSummary`).
 * 2. Mengambil data analitik agregat anonim + filter fakultas (`getAggregateAnalytics`).
 * 3. CRUD Bank Soal Kuesioner (`getQuestions`, `createQuestion`, `updateQuestion`, `deleteQuestion`).
 *
 * Seperti service lainnya, bila backend sedang mati/offline, fungsi otomatis
 * menggunakan `localFallback` di browser.
 * ============================================================================
 */

import api from "./api";
import { isNetworkFallbackError, localFallback } from "./localFallback";

const adminService = {
  /**
   * Mengambil ringkasan statistik agregat untuk Dashboard Admin.
   */
  async getSummary() {
    try {
      const response = await api.get("/admin/summary");
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.getAdminSummary();
      }
      throw error;
    }
  },

  /**
   * Mengambil data analitik agregat kesehatan mental mahasiswa (anonim & kelompok).
   */
  async getAggregateAnalytics(params = {}) {
    try {
      const queryParams =
        params.faculty && params.faculty !== "ALL"
          ? { faculty: params.faculty }
          : {};
      const response = await api.get("/admin/analytics", { params: queryParams });
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.getAggregateAnalytics(params);
      }
      throw error;
    }
  },

  /**
   * Mengambil seluruh daftar pertanyaan kuesioner untuk dikelola admin.
   */
  async getQuestions() {
    try {
      const response = await api.get("/admin/questions");
      return response.data?.data || response.data || [];
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.getAllQuestions();
      }
      throw error;
    }
  },

  /**
   * Menambahkan pertanyaan kuesioner baru.
   */
  async createQuestion(payload) {
    try {
      const response = await api.post("/admin/questions", payload);
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.createQuestion(payload);
      }
      throw error;
    }
  },

  /**
   * Memperbarui pertanyaan kuesioner yang sudah ada.
   */
  async updateQuestion(id, payload) {
    try {
      const response = await api.put(`/admin/questions/${id}`, payload);
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.updateQuestion(id, payload);
      }
      throw error;
    }
  },

  /**
   * Menghapus pertanyaan kuesioner berdasarkan ID.
   */
  async deleteQuestion(id) {
    try {
      const response = await api.delete(`/admin/questions/${id}`);
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.deleteQuestion(id);
      }
      throw error;
    }
  },
};

export default adminService;
