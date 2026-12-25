/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/DashboardAdmin.jsx
 * FUNGSI: Halaman utama khusus Administrator Sistem (`admin`).
 *         Fokus pada tata kelola akun pengguna, master data fakultas, dan
 *         pemantauan keamanan (`audit_logs`) tanpa membuka data klinis pribadi.
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import adminService from "../../services/adminService";
import { formatIndonesianDate } from "../../utils/calculateScore";
import SidebarAdmin from "../../components/SidebarAdmin";

const DashboardAdmin = () => {
  // Mengambil data profil admin yang sedang login dari AuthContext
  const { user } = useAuth();
  // State ringkasan statistik sistem (jumlah pengguna per peran, fakultas, dan log keamanan)
  const [summary, setSummary] = useState({
    totalMahasiswa: 0,
    totalKemahasiswaan: 0,
    totalAdmins: 0,
    totalFaculties: 0,
    totalAuditLogs: 0,
    recentLogs: [],
  });
  const [loading, setLoading] = useState(true);

  // Memuat data ringkasan sistem dari API backend saat halaman pertama kali dibuka
  useEffect(() => {
    let isMounted = true;
    adminService
      .getSystemSummary()
      .then((data) => {
        if (!isMounted || !data) return;
        setSummary({
          totalMahasiswa: data.totalMahasiswa ?? 0,
          totalKemahasiswaan: data.totalKemahasiswaan ?? 0,
          totalAdmins: data.totalAdmins ?? 0,
          totalFaculties: data.totalFaculties ?? 0,
          totalAuditLogs: data.totalAuditLogs ?? 0,
          recentLogs: Array.isArray(data.recentLogs) ? data.recentLogs : [],
        });
      })
      .catch((error) => {
        console.error("Gagal memuat ringkasan sistem admin:", error);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarAdmin />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Banner Sambutan Administrator Sistem */}
        <div className="hero-banner rounded-3xl p-6 sm:p-9 mb-8">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">
            Dashboard Administrator Sistem
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
            Selamat Datang, {user?.name || "Administrator"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Panel tata kelola sistem untuk mengatur akun pengguna (Mahasiswa,
            Unit Kemahasiswaan, Admin), master data fakultas, dan audit keamanan
            aplikasi.
          </p>
        </div>

        {/* 4 Kartu Statistik Sistem */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Akun Mahasiswa
            </p>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? "-" : summary.totalMahasiswa}
            </p>
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Akun Unit Kemahasiswaan
            </p>
            <p className="text-2xl font-bold text-teal-600">
              {loading ? "-" : summary.totalKemahasiswaan}
            </p>
            {!loading && (
              <p className="text-[11px] text-slate-400 mt-1">
                + {summary.totalAdmins} akun Admin Sistem
              </p>
            )}
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Master Fakultas Aktif
            </p>
            <p className="text-2xl font-bold text-sky-600">
              {loading ? "-" : summary.totalFaculties}
            </p>
          </div>

          <div className="stat-card bg-white rounded-2xl border border-slate-200/70 p-5 pl-6 shadow-xs">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Total Log Keamanan
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {loading ? "-" : summary.totalAuditLogs}
            </p>
          </div>
        </div>

        {/* 3 Menu Utama Admin Sistem */}
        <h2 className="text-lg font-bold text-slate-800 mb-4">
          Menu Tata Kelola Sistem
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-teal-300 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Kelola Pengguna (3 Peran)
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Tambah akun Mahasiswa, Unit Kemahasiswaan, atau Admin baru;
                perbarui data profil, reset sandi, atau hapus akun.
              </p>
            </div>
            <Link
              to="/admin/pengguna"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition"
            >
              <span>Kelola Pengguna</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-sky-300 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Master Data Fakultas
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Kelola daftar fakultas Universitas Hasanuddin yang tampil pada
                form registrasi mahasiswa dan filter analitik.
              </p>
            </div>
            <Link
              to="/admin/fakultas"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition"
            >
              <span>Kelola Fakultas</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="card-hover bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-amber-300 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">
                Log Aktivitas &amp; Keamanan
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Pantau riwayat login berhasil/gagal, perubahan kata sandi, dan
                aktivitas konfigurasi sistem secara transparan.
              </p>
            </div>
            <Link
              to="/admin/log-aktivitas"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition"
            >
              <span>Lihat Audit Logs</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>

        {/* 5 Aktivitas Keamanan Terbaru */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Aktivitas Sistem Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                5 catatan terakhir dari tabel `audit_logs`.
              </p>
            </div>
            <Link
              to="/admin/log-aktivitas"
              className="text-xs font-semibold text-teal-600 hover:underline"
            >
              Lihat Semua Log &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 py-4">Memuat log terbaru...</p>
          ) : summary.recentLogs.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Belum ada catatan aktivitas sistem.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3">Aksi</th>
                    <th className="py-2.5 px-3">Pengguna</th>
                    <th className="py-2.5 px-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 whitespace-nowrap text-xs text-slate-500">
                        {formatIndonesianDate(log.createdAt, true)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-700">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {log.user ? `${log.user.name} (${log.user.role})` : "-"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                        {log.ipAddress || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Catatan Pemisahan Wewenang (Least Privilege) antara Admin dan Kemahasiswaan */}
        <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-5 flex items-start gap-3.5">
          <svg
            className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <p className="text-xs sm:text-sm text-indigo-950 leading-relaxed">
            <strong>Pemisahan Wewenang (Least Privilege):</strong> Admin Sistem
            mengelola akun, fakultas, dan keamanan sistem tanpa mengakses isi
            jawaban psikologis mahasiswa. Pengaturan instrumen DASS-21 dan
            pemantauan hasil screening merupakan wewenang khusus peran{" "}
            <strong>Unit Kemahasiswaan</strong>.
          </p>
        </div>
      </main>
    </div>
  );
};

export default DashboardAdmin;
