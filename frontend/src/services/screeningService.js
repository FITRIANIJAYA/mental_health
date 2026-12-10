/**
 * ============================================================================
 * FILE: frontend/src/services/screeningService.js
 * FUNGSI: Layanan (service) penghubung fitur screening mahasiswa ke API backend.
 *
 * Menyediakan fungsi untuk:
 * 1. Mengambil soal kuesioner aktif (`getQuestions`).
 * 2. Mengirim jawaban screening untuk dihitung skornya (`submitScreening`).
 * 3. Mengambil daftar riwayat screening pribadi (`getHistory`).
 * 4. Mengambil detail satu hasil screening berdasarkan ID (`getResultById`).
 *
 * Jika server backend tidak dapat dijangkau (offline), seluruh fungsi otomatis
 * beralih menggunakan data lokal (`localFallback`).
 * ============================================================================
 */

import api from "./api";
import authService from "./authService";
import { isNetworkFallbackError, localFallback } from "./localFallback";

const screeningService = {
  /**
   * Mengambil daftar pertanyaan kuesioner screening yang aktif.
   */
  async getQuestions() {
    try {
      const response = await api.get("/screening/questions");
      return response.data?.data || response.data || [];
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.getActiveQuestions();
      }
      throw error;
    }
  },

  /**
   * Mengirimkan jawaban kuesioner untuk proses Kalkulasi Skor otomatis & penyimpanan riwayat.
   */
  async submitScreening(answers) {
    try {
      const response = await api.post("/screening/submit", { answers });
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        const currentUser = authService.getStoredUser();
        return localFallback.submitScreening(answers, currentUser);
      }
      throw error;
    }
  },

  /**
   * Mengambil seluruh riwayat hasil screening milik mahasiswa yang sedang login.
   */
  async getHistory() {
    try {
      const response = await api.get("/screening/history");
      const data = response.data?.data || response.data || [];
      return Array.isArray(data)
        ? [...data].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        : [];
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        const currentUser = authService.getStoredUser();
        return localFallback.getUserHistory(currentUser);
      }
      throw error;
    }
  },

  /**
   * Mengambil detail satu hasil screening berdasarkan ID tertentu.
   */
  async getResultById(resultId) {
    try {
      const response = await api.get(`/screening/history/${resultId}`);
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.getResultById(resultId);
      }
      throw error;
    }
  },
};

export default screeningService;
