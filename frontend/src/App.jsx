/**
 * ============================================================================
 * FILE: frontend/src/App.jsx
 * FUNGSI: Pusat pengaturan navigasi / routing seluruh halaman aplikasi.
 *
 * File ini membungkus aplikasi dengan:
 * 1. `<AuthProvider>` -> agar status login pengguna bisa diakses di semua halaman.
 * 2. `<BrowserRouter>` & `<Routes>` -> memetakan setiap alamat URL ke halaman
 *    yang sesuai, dibagi menjadi 3 kelompok:
 *    - Rute Publik (Guest, Login, Register)
 *    - Rute Terlindungi khusus Mahasiswa (Dashboard, Tes, Hasil, Riwayat)
 *    - Rute Terlindungi khusus Admin (Dashboard, Analitik Agregat, Kelola Soal)
 * ============================================================================
 */

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

// Halaman Publik / Guest (dapat diakses tanpa login)
import GuestPage from "./pages/guest/GuestPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";

// Halaman Khusus Mahasiswa (wajib login sebagai mahasiswa)
import DashboardMahasiswa from "./pages/mahasiswa/DashboardMahasiswa";
import TestScreeningPage from "./pages/mahasiswa/TestScreeningPage";
import ScreeningResultPage from "./pages/mahasiswa/ScreeningResultPage";
import RiwayatScreeningPage from "./pages/mahasiswa/RiwayatScreeningPage";

// Halaman Khusus Admin (wajib login sebagai admin)
import DashboardAdmin from "./pages/admin/DashboardAdmin";
import AnalitikAgregatPage from "./pages/admin/AnalitikAgregatPage";
import KelolaPertanyaanPage from "./pages/admin/KelolaPertanyaanPage";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* ========================================================== */}
          {/* RUTE PUBLIK / GUEST                                        */}
          {/* ========================================================== */}
          <Route path="/" element={<GuestPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* ========================================================== */}
          {/* RUTE TERLINDUNGI: KHUSUS MAHASISWA                         */}
          {/* ========================================================== */}
          <Route
            path="/mahasiswa/dashboard"
            element={
              <ProtectedRoute allowedRoles={["mahasiswa"]}>
                <DashboardMahasiswa />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/screening"
            element={
              <ProtectedRoute allowedRoles={["mahasiswa"]}>
                <TestScreeningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/hasil"
            element={
              <ProtectedRoute allowedRoles={["mahasiswa"]}>
                <ScreeningResultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/result"
            element={<Navigate to="/mahasiswa/hasil" replace />}
          />
          <Route
            path="/mahasiswa/riwayat"
            element={
              <ProtectedRoute allowedRoles={["mahasiswa"]}>
                <RiwayatScreeningPage />
              </ProtectedRoute>
            }
          />

          {/* ========================================================== */}
          {/* RUTE TERLINDUNGI: KHUSUS ADMIN                             */}
          {/* ========================================================== */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <DashboardAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analitik"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AnalitikAgregatPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/pertanyaan"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <KelolaPertanyaanPage />
              </ProtectedRoute>
            }
          />

          {/* ========================================================== */}
          {/* FALLBACK JIKA URL TIDAK DITEMUKAN                          */}
          {/* ========================================================== */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
