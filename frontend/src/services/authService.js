/**
 * ============================================================================
 * FILE: frontend/src/services/authService.js
 * FUNGSI: Layanan (service) penghubung fitur autentikasi antara frontend dan backend.
 *
 * Menangani:
 * - Login, Registrasi, ambil profil aktif (`getCurrentUser`), Ubah Kata Sandi,
 *   dan Logout (mencabut sesi di server sebelum menghapus sesi lokal).
 * - Fallback lokal hanya dimuat secara dinamis di mode development (`DEV`) agar
 *   data demo tidak pernah ikut ter-bundle ke build produksi.
 * ============================================================================
 */

import api from "./api";

const TOKEN_KEY = "token";
const USER_KEY = "user";

const authService = {
  /**
   * Mengirim kredensial untuk validasi login ke backend.
   */
  async login(credentials) {
    const response = await api.post("/auth/login", credentials);
    const payload = response.data?.data || response.data;

    if (payload?.token) {
      localStorage.setItem(TOKEN_KEY, payload.token);
    }
    if (payload?.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    }

    return payload;
  },

  /**
   * Mendaftarkan akun mahasiswa baru (termasuk persetujuan Informed Consent).
   */
  async register(formData) {
    const response = await api.post("/auth/register", formData);
    return response.data?.data || response.data;
  },

  /**
   * Memverifikasi sesi aktif & mengambil profil terbaru dari server (`/api/auth/me`).
   */
  async getCurrentUser() {
    const response = await api.get("/auth/me");
    const userData =
      response.data?.data?.user || response.data?.user || response.data;

    if (userData) {
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
    }

    return userData;
  },

  /**
   * Mengubah kata sandi pengguna aktif dan memperbarui token sesi baru dari server.
   */
  async changePassword({ currentPassword, newPassword }) {
    const response = await api.put("/auth/change-password", {
      currentPassword,
      newPassword,
    });
    const payload = response.data?.data || response.data;

    if (payload?.token) {
      localStorage.setItem(TOKEN_KEY, payload.token);
    }
    if (payload?.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    }

    return {
      message: response.data?.message || "Kata sandi berhasil diperbarui.",
      ...payload,
    };
  },

  async updateProfile({ name, faculty, whatsapp }) {
    const response = await api.put("/auth/profile", {
      name,
      faculty,
      whatsapp,
    });
    const payload = response.data?.data || response.data;
    if (payload?.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    }
    return {
      message: response.data?.message || "Profil berhasil diperbarui.",
      user: payload?.user,
    };
  },

  async getPublicFaculties() {
    const response = await api.get("/public/faculties");
    return response.data?.data || [];
  },

  /**
   * Membatalkan sesi di server (`POST /api/auth/logout`) lalu menghapus data lokal.
   */
  async logout() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      try {
        await api.post("/auth/logout");
      } catch {
        // Tetap lanjutkan penghapusan sesi lokal meskipun server offline/token sudah hangus
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  clearLocalSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};

export default authService;
