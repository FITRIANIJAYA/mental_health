/**
 * ============================================================================
 * FILE: frontend/src/App.jsx
 * FUNGSI: Pusat pengaturan routing seluruh halaman untuk 3 peran terpisah:
 *         - Publik (Guest, Login, Register)
 *         - Mahasiswa (`/mahasiswa/*`)
 *         - Unit Kemahasiswaan (`/kemahasiswaan/*` — DASS-21 & Pemantauan Screening)
 *         - Admin Sistem (`/admin/*` — Pengguna, Master Fakultas, Audit Logs)
 *
 * Menggunakan `React.lazy` + `Suspense` (code-splitting per halaman) dan
 * `ErrorBoundary` global agar muat awal ringan dan bebas layar putih.
 * ============================================================================
 */

import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";
import NotFoundPage from "./pages/NotFoundPage";

// Halaman Publik / Guest (lazy-loaded per rute)
const GuestPage = lazy(() => import("./pages/guest/GuestPage"));
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));

// Halaman Khusus Mahasiswa
const DashboardMahasiswa = lazy(() =>
  import("./pages/mahasiswa/DashboardMahasiswa")
);
const TestScreeningPage = lazy(() =>
  import("./pages/mahasiswa/TestScreeningPage")
);
const ScreeningResultPage = lazy(() =>
  import("./pages/mahasiswa/ScreeningResultPage")
);
const RiwayatScreeningPage = lazy(() =>
  import("./pages/mahasiswa/RiwayatScreeningPage")
);

// Halaman Khusus Unit Kemahasiswaan (Pengelola DASS-21 & Pemantau Screening)
const DashboardKemahasiswaan = lazy(() =>
  import("./pages/kemahasiswaan/DashboardKemahasiswaan")
);
const PantauMahasiswaPage = lazy(() =>
  import("./pages/kemahasiswaan/PantauMahasiswaPage")
);
const AnalitikAgregatPage = lazy(() =>
  import("./pages/admin/AnalitikAgregatPage")
);
const KelolaPertanyaanPage = lazy(() =>
  import("./pages/admin/KelolaPertanyaanPage")
);
const PengaturanDassPage = lazy(() =>
  import("./pages/admin/PengaturanDassPage")
);

// Halaman Khusus Admin Sistem (Akun, Master Fakultas, Log Keamanan)
const DashboardAdmin = lazy(() => import("./pages/admin/DashboardAdmin"));
const KelolaPenggunaPage = lazy(() =>
  import("./pages/admin/KelolaPenggunaPage")
);
const KelolaFakultasPage = lazy(() =>
  import("./pages/admin/KelolaFakultasPage")
);
const AuditLogsPage = lazy(() => import("./pages/admin/AuditLogsPage"));

// Komponen indikator loading sementara saat halaman lazy-loaded sedang diunduh
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-slate-500 font-medium">Memuat halaman...</p>
    </div>
  </div>
);

// Komponen akar aplikasi yang membungkus ErrorBoundary, AuthProvider, dan seluruh rute
function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* RUTE PUBLIK */}
              <Route path="/" element={<GuestPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* RUTE TERLINDUNGI: MAHASISWA */}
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
                path="/mahasiswa/hasil/:id"
                element={
                  <ProtectedRoute allowedRoles={["mahasiswa"]}>
                    <ScreeningResultPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mahasiswa/result"
                element={
                  <ProtectedRoute allowedRoles={["mahasiswa"]}>
                    <Navigate to="/mahasiswa/hasil" replace />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mahasiswa/riwayat"
                element={
                  <ProtectedRoute allowedRoles={["mahasiswa"]}>
                    <RiwayatScreeningPage />
                  </ProtectedRoute>
                }
              />

              {/* RUTE TERLINDUNGI: UNIT KEMAHASISWAAN */}
              <Route
                path="/kemahasiswaan/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["unit_kemahasiswaan"]}>
                    <DashboardKemahasiswaan />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kemahasiswaan/mahasiswa"
                element={
                  <ProtectedRoute allowedRoles={["unit_kemahasiswaan"]}>
                    <PantauMahasiswaPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kemahasiswaan/analitik"
                element={
                  <ProtectedRoute allowedRoles={["unit_kemahasiswaan"]}>
                    <AnalitikAgregatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kemahasiswaan/pertanyaan"
                element={
                  <ProtectedRoute allowedRoles={["unit_kemahasiswaan"]}>
                    <KelolaPertanyaanPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kemahasiswaan/pengaturan-dass"
                element={
                  <ProtectedRoute allowedRoles={["unit_kemahasiswaan"]}>
                    <PengaturanDassPage />
                  </ProtectedRoute>
                }
              />

              {/* RUTE TERLINDUNGI: ADMIN SISTEM */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <DashboardAdmin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/pengguna"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <KelolaPenggunaPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/fakultas"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <KelolaFakultasPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/log-aktivitas"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />

              {/* FALLBACK 404 UNTUK SELURUH URL TIDAK DIKENAL */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
