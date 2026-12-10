/**
 * ============================================================================
 * FILE: frontend/src/context/AuthContext.jsx
 * FUNGSI: Penyimpan state global autentikasi (React Context).
 *
 * Dengan Context ini, seluruh komponen dan halaman di aplikasi dapat dengan
 * mudah mengetahui siapa pengguna yang sedang login (`user`), status login
 * (`isAuthenticated`), serta memanggil fungsi `login()`, `register()`, dan
 * `logout()` melalui custom hook `useAuth()`.
 * ============================================================================
 */

import { createContext, useContext, useState, useEffect } from "react";
import authService from "../services/authService";

// Membuat wadah Context untuk data autentikasi
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // Data profil pengguna aktif (null jika belum login)
  const [token, setToken] = useState(authService.getToken()); // Token JWT dari localStorage
  const [loading, setLoading] = useState(true); // Penanda proses pengecekan sesi awal

  // Saat aplikasi pertama kali dibuka / di-refresh, pulihkan sesi login dari localStorage
  useEffect(() => {
    const initAuth = () => {
      try {
        const storedToken = authService.getToken();
        const storedUser = authService.getStoredUser();

        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(storedUser);
        }
      } catch (error) {
        console.error("Gagal memulihkan sesi autentikasi:", error);
        authService.logout();
      } finally {
        setLoading(false); // Selesai memeriksa sesi awal
      }
    };

    initAuth();
  }, []);

  // Fungsi Login: kirim kredensial ke authService, lalu simpan token & user ke state global
  const login = async (credentials) => {
    try {
      const payload = await authService.login(credentials);
      setToken(payload.token);
      setUser(payload.user);

      return { success: true, user: payload.user };
    } catch (error) {
      // Ambil pesan error paling jelas dari respons server atau objek Error
      const message =
        error.response?.data?.message ||
        error.message ||
        "Login gagal. Periksa kembali email/NIM dan kata sandi Anda.";
      return { success: false, message };
    }
  };

  // Fungsi Registrasi: mendaftarkan akun mahasiswa baru (jika berhasil, diarahkan ke Login)
  const register = async (formData) => {
    try {
      const payload = await authService.register(formData);
      return {
        success: true,
        message: payload?.message || "Registrasi berhasil! Silakan masuk ke akun Anda.",
      };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Registrasi gagal. Pastikan data yang diisi sudah benar.";
      return { success: false, message };
    }
  };

  // Fungsi Logout: hapus token & user dari localStorage serta kosongkan state global
  const logout = () => {
    authService.logout();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user, // Bernilai true jika objek user tersedia
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook `useAuth()` agar komponen cukup memanggil `const { user, logout } = useAuth();`
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return context;
};

export default AuthContext;
