/**
 * ============================================================================
 * FILE: frontend/src/services/screeningService.js
 * FUNGSI: Layanan (service) penghubung fitur screening mahasiswa ke API backend.
 * ============================================================================
 */

import api from "./api";

const screeningService = {
  // Mengambil konfigurasi aktif DASS-21 (pilihan skor, ambang batas, & rekomendasi)
  async getConfig() {
    const response = await api.get("/screening/config");
    return response.data?.data || null;
  },

  // Mengambil daftar pertanyaan screening DASS-21 yang aktif dari backend
  async getQuestions() {
    const response = await api.get("/screening/questions");
    return response.data?.data || response.data || [];
  },

  // Mengirim kumpulan jawaban mahasiswa untuk dihitung skor & disimpan ke database
  async submitScreening(answers) {
    const response = await api.post("/screening/submit", { answers });
    return response.data?.data || response.data;
  },

  // Mengambil seluruh riwayat screening milik mahasiswa aktif (diurutkan dari terbaru)
  async getHistory() {
    const response = await api.get("/screening/history");
    const data = response.data?.data || response.data || [];
    return Array.isArray(data)
      ? [...data].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [];
  },

  // Mengambil detail satu hasil screening berdasarkan ID riwayat
  async getResultById(resultId) {
    const response = await api.get(`/screening/history/${resultId}`);
    return response.data?.data || response.data;
  },

  // Menghapus satu data riwayat screening milik mahasiswa berdasarkan ID
  async deleteResultById(resultId) {
    const response = await api.delete(`/screening/history/${resultId}`);
    return response.data?.data || response.data;
  },
};

export default screeningService;
