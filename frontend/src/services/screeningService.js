/**
 * ============================================================================
 * FILE: frontend/src/services/screeningService.js
 * FUNGSI: Layanan (service) penghubung fitur screening mahasiswa ke API backend.
 * ============================================================================
 */

import api from "./api";

const screeningService = {
  async getConfig() {
    const response = await api.get("/screening/config");
    return response.data?.data || null;
  },

  async getQuestions() {
    const response = await api.get("/screening/questions");
    return response.data?.data || response.data || [];
  },

  async submitScreening(answers) {
    const response = await api.post("/screening/submit", { answers });
    return response.data?.data || response.data;
  },

  async getHistory() {
    const response = await api.get("/screening/history");
    const data = response.data?.data || response.data || [];
    return Array.isArray(data)
      ? [...data].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [];
  },

  async getResultById(resultId) {
    const response = await api.get(`/screening/history/${resultId}`);
    return response.data?.data || response.data;
  },

  async deleteResultById(resultId) {
    const response = await api.delete(`/screening/history/${resultId}`);
    return response.data?.data || response.data;
  },
};

export default screeningService;
