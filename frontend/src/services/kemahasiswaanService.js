/**
 * ============================================================================
 * FILE: frontend/src/services/kemahasiswaanService.js
 * FUNGSI: Layanan API khusus peran `unit_kemahasiswaan` (`/api/kemahasiswaan`):
 *         - Ringkasan & analitik pemantauan screening mahasiswa
 *         - Detail 21 jawaban & hapus data screening
 *         - CRUD penuh Bank Soal DASS-21 (`questions`)
 *         - CRUD penuh Skala Pilihan Skor (`screening_options`)
 *         - CRUD penuh Penilaian & Kategori (`dass_cutoffs`)
 *         - CRUD penuh Rekomendasi (`recommendations`)
 * ============================================================================
 */

import api from "./api";

const kemahasiswaanService = {
  // --- Ringkasan & Analitik Pemantauan Screening ---
  // Mengambil statistik ringkasan screening untuk Dashboard Unit Kemahasiswaan
  async getSummary() {
    const response = await api.get("/kemahasiswaan/summary");
    return response.data?.data || response.data;
  },

  // Mengambil data analitik agregat screening dengan filter fakultas dan rentang tanggal
  async getAggregateAnalytics(params = {}) {
    const queryParams = {};
    if (params.faculty && params.faculty !== "ALL") {
      queryParams.faculty = params.faculty;
    }
    if (params.startDate) {
      queryParams.startDate = params.startDate;
    }
    if (params.endDate) {
      queryParams.endDate = params.endDate;
    }
    const response = await api.get("/kemahasiswaan/analytics", {
      params: queryParams,
    });
    return response.data?.data || response.data;
  },

  // Mengambil detail lengkap satu sesi screening beserta rincian 21 jawaban
  async getScreeningDetail(id) {
    const response = await api.get(`/kemahasiswaan/screenings/${id}`);
    return response.data?.data || null;
  },

  // Memperbarui status tindak lanjut konseling dan catatan petugas pada satu hasil screening
  async updateScreeningFollowUp(id, payload) {
    const response = await api.put(
      `/kemahasiswaan/screenings/${id}/follow-up`,
      payload
    );
    return response.data?.data || response.data;
  },

  // Menghapus satu data hasil screening mahasiswa berdasarkan ID
  async deleteScreening(id) {
    const response = await api.delete(`/kemahasiswaan/screenings/${id}`);
    return response.data?.data || response.data;
  },

  // --- Pemantauan Daftar & Riwayat Mahasiswa yang Sudah Tes (Read-Only) ---
  // Mengambil daftar mahasiswa yang sudah pernah melakukan screening beserta ringkasan risikonya
  async getStudentsMonitoring() {
    const response = await api.get("/kemahasiswaan/students");
    return (
      response.data?.data || {
        students: [],
        summary: {
          totalTestedStudents: 0,
          totalScreenings: 0,
          highRiskStudentsCount: 0,
          normalMildStudentsCount: 0,
        },
      }
    );
  },

  // Mengambil profil dan seluruh riwayat screening milik satu mahasiswa tertentu
  async getStudentMonitoringDetail(studentId) {
    const response = await api.get(
      `/kemahasiswaan/students/${studentId}/monitoring`
    );
    return response.data?.data || { student: null, screenings: [] };
  },

  // --- CRUD Bank Soal (`questions`) ---
  // Mengambil, menambah, mengubah, dan menghapus butir pertanyaan DASS-21
  async getQuestions() {
    const response = await api.get("/kemahasiswaan/questions");
    return response.data?.data || [];
  },
  async createQuestion(payload) {
    const response = await api.post("/kemahasiswaan/questions", payload);
    return response.data?.data || response.data;
  },
  async updateQuestion(id, payload) {
    const response = await api.put(`/kemahasiswaan/questions/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteQuestion(id) {
    const response = await api.delete(`/kemahasiswaan/questions/${id}`);
    return response.data?.data || response.data;
  },

  // --- CRUD Skala Pilihan Skor (`screening_options`) ---
  // Mengambil, menambah, mengubah, dan menghapus opsi skala jawaban (0 s.d. 3)
  async getOptions() {
    const response = await api.get("/kemahasiswaan/options");
    return response.data?.data || [];
  },
  async createOption(payload) {
    const response = await api.post("/kemahasiswaan/options", payload);
    return response.data?.data || response.data;
  },
  async updateOption(id, payload) {
    const response = await api.put(`/kemahasiswaan/options/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteOption(id) {
    const response = await api.delete(`/kemahasiswaan/options/${id}`);
    return response.data?.data || response.data;
  },

  // --- CRUD Aturan Penilaian & Kategori (`dass_cutoffs`) ---
  // Mengambil, menambah, mengubah, dan menghapus rentang ambang batas keparahan DASS-21
  async getCutoffs() {
    const response = await api.get("/kemahasiswaan/cutoffs");
    return response.data?.data || [];
  },
  async createCutoff(payload) {
    const response = await api.post("/kemahasiswaan/cutoffs", payload);
    return response.data?.data || response.data;
  },
  async updateCutoff(id, payload) {
    const response = await api.put(`/kemahasiswaan/cutoffs/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteCutoff(id) {
    const response = await api.delete(`/kemahasiswaan/cutoffs/${id}`);
    return response.data?.data || response.data;
  },

  // --- CRUD Teks Rekomendasi (`recommendations`) ---
  // Mengambil, menambah, mengubah, dan menghapus pesan rekomendasi berdasarkan tingkat keparahan
  async getRecommendations() {
    const response = await api.get("/kemahasiswaan/recommendations");
    return response.data?.data || [];
  },
  async createRecommendation(payload) {
    const response = await api.post("/kemahasiswaan/recommendations", payload);
    return response.data?.data || response.data;
  },
  async updateRecommendation(id, payload) {
    const response = await api.put(`/kemahasiswaan/recommendations/${id}`, payload);
    return response.data?.data || response.data;
  },
  async deleteRecommendation(id) {
    const response = await api.delete(`/kemahasiswaan/recommendations/${id}`);
    return response.data?.data || response.data;
  },

  // Read-only daftar fakultas aktif untuk filter analitik
  async getPublicFaculties() {
    const response = await api.get("/public/faculties");
    return response.data?.data || [];
  },
};

export default kemahasiswaanService;
