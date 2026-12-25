/**
 * ============================================================================
 * FILE: frontend/src/context/AuthContext.jsx
 * FUNGSI: Penyimpan state global autentikasi (React Context).
 *
 * Saat aplikasi dimuat, sesi lokal diverifikasi langsung ke server melalui
 * `GET /api/auth/me` agar token kedaluwarsa atau yang sudah dicabut otomatis
 * dibersihkan. Mendukung login, register, changePassword, dan server-side logout.
 * ============================================================================
 */

import { createContext, useContext, useState, useEffect } from "react";
import authService from "../services/authService";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(authService.getToken());
  const [loading, setLoading] = useState(true);

  // Verifikasi sesi ke server setiap kali aplikasi dibuka atau di-refresh
  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      const storedToken = authService.getToken();
      if (!storedToken) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const verifiedUser = await authService.getCurrentUser();
        if (isMounted && verifiedUser) {
          setToken(storedToken);
          setUser(verifiedUser);
        } else if (isMounted) {
          authService.clearLocalSession();
          setToken(null);
          setUser(null);
        }
      } catch (error) {
        console.warn("Sesi tidak valid atau telah berakhir:", error?.message);
        authService.clearLocalSession();
        if (isMounted) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (credentials) => {
    try {
      const payload = await authService.login(credentials);
      setToken(payload.token);
      setUser(payload.user);
      return { success: true, user: payload.user };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Login gagal. Periksa kembali email/NIM dan kata sandi Anda.";
      return { success: false, message };
    }
  };

  const register = async (formData) => {
    try {
      const payload = await authService.register(formData);
      return {
        success: true,
        message:
          payload?.message || "Registrasi berhasil! Silakan masuk ke akun Anda.",
      };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Registrasi gagal. Pastikan data yang diisi sudah benar.";
      return { success: false, message };
    }
  };

  const changePassword = async (passwordPayload) => {
    try {
      const payload = await authService.changePassword(passwordPayload);
      if (payload?.token) {
        setToken(payload.token);
      }
      if (payload?.user) {
        setUser(payload.user);
      }
      return {
        success: true,
        message: payload?.message || "Kata sandi berhasil diperbarui.",
      };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Gagal mengubah kata sandi. Periksa kata sandi saat ini.";
      return { success: false, message };
    }
  };

  const updateProfile = async (profilePayload) => {
    try {
      const payload = await authService.updateProfile(profilePayload);
      if (payload?.user) {
        setUser(payload.user);
      }
      return {
        success: true,
        message: payload?.message || "Profil berhasil diperbarui.",
      };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Gagal memperbarui profil.";
      return { success: false, message };
    }
  };

  const logout = async () => {
    await authService.logout();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        changePassword,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return context;
};

export default AuthContext;
