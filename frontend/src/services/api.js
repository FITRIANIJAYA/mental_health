/**
 * ============================================================================
 * FILE: frontend/src/services/api.js
 * FUNGSI: Konfigurasi instance Axios untuk seluruh komunikasi HTTP ke backend.
 *
 * Fitur utama di file ini:
 * 1. Mengatur `baseURL` API backend secara terpusat (default http://localhost:5000/api).
 * 2. Request Interceptor: otomatis menyisipkan token JWT (`Authorization: Bearer ...`)
 *    ke setiap request jika pengguna sudah login.
 * 3. Response Interceptor: jika server membalas status 401 (sesi habis / tidak valid),
 *    otomatis menghapus data sesi dan mengarahkan pengguna kembali ke `/login`.
 * ============================================================================
 */

import axios from "axios";

// Mengambil URL dasar backend dari file .env di folder frontend
// Contoh isi frontend/.env: VITE_API_BASE_URL=http://localhost:5000/api
const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

// Membuat instance Axios bersama yang dipakai oleh semua file service
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000, // Batas waktu tunggu request 15 detik agar tidak menggantung selamanya
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Otomatis melampirkan Bearer Token JWT jika pengguna sudah login
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Menangani respons error secara terpusat
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const currentPath = window.location.pathname;

    // Jika token tidak valid atau kadaluarsa (401), bersihkan sesi & arahkan ke /login
    // Kecuali jika memang sedang berada di halaman /login atau /register
    if (
      status === 401 &&
      currentPath !== "/login" &&
      currentPath !== "/register"
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default api;