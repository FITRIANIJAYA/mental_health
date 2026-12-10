/**
 * ============================================================================
 * FILE: frontend/src/services/authService.js
 * FUNGSI: Layanan (service) penghubung fitur autentikasi antara frontend dan backend.
 *
 * Menangani:
 * - Login, Registrasi, ambil profil aktif (`getCurrentUser`), dan Logout.
 * - Penyimpanan & pembacaan `token` dan data `user` di `localStorage` browser.
 * - Fallback otomatis ke `localFallback` bila server backend sedang tidak aktif,
 *   sehingga demo aplikasi tetap bisa berjalan lancar.
 * ============================================================================
 */

import api from "./api";
import { isNetworkFallbackError, localFallback } from "./localFallback";

// Nama kunci penyimpanan di localStorage browser
const TOKEN_KEY = "token";
const USER_KEY = "user";

const authService = {
  /**
   * Mengirim kredensial untuk validasi login ke backend (dengan fallback lokal bila backend offline).
   * @param {{ identifier: string, password: string }} credentials
   * @returns {Promise<{ token: string, user: object }>}
   */
  async login(credentials) {
    try {
      const response = await api.post("/auth/login", credentials);
      const payload = response.data?.data || response.data;

      if (payload?.token) {
        localStorage.setItem(TOKEN_KEY, payload.token);
      }
      if (payload?.user) {
        localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
      }

      return payload;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        const payload = localFallback.login(credentials);
        localStorage.setItem(TOKEN_KEY, payload.token);
        localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
        return payload;
      }
      throw error;
    }
  },

  /**
   * Mendaftarkan akun mahasiswa baru (sesuai alur Registrasi pada flowchart).
   * Berhasil -> ke Login | Tidak -> tetap di Registrasi.
   */
  async register(formData) {
    try {
      const response = await api.post("/auth/register", formData);
      return response.data?.data || response.data;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return localFallback.register(formData);
      }
      throw error;
    }
  },

  /**
   * Mengambil profil pengguna aktif berdasarkan token JWT.
   */
  async getCurrentUser() {
    try {
      const response = await api.get("/auth/me");
      const userData =
        response.data?.data?.user || response.data?.user || response.data;

      if (userData) {
        localStorage.setItem(USER_KEY, JSON.stringify(userData));
      }

      return userData;
    } catch (error) {
      if (isNetworkFallbackError(error)) {
        return this.getStoredUser();
      }
      throw error;
    }
  },

  /**
   * Menghapus sesi lokal saat logout (sesuai alur Logout -> kembali ke Halaman Guest).
   */
  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  // Mengambil token JWT tersimpan dari localStorage
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  // Mengambil dan mem-parse objek data pengguna dari localStorage secara aman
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
