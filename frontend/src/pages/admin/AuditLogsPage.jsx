/**
 * ============================================================================
 * FILE: frontend/src/pages/admin/AuditLogsPage.jsx
 * FUNGSI: Halaman pemantauan Log Aktivitas & Keamanan (`audit_logs`) khusus
 *         Admin dengan filter lengkap seluruh jenis aksi dan paginasi server.
 * ============================================================================
 */

import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import adminService from "../../services/adminService";
import { formatIndonesianDate } from "../../utils/calculateScore";
import SidebarAdmin from "../../components/SidebarAdmin";
import PaginationBar from "../../components/PaginationBar";

// Jumlah baris log aktivitas yang diambil per halaman dari server
const PAGE_SIZE = 25;

// Daftar kode aksi audit yang tersedia pada dropdown filter
const ACTION_FILTERS = [
  "ALL",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "UNAUTHORIZED_ROUTE_ACCESS",
  "REGISTER",
  "LOGOUT",
  "UPDATE_PROFILE",
  "CHANGE_PASSWORD",
  "SCREENING_SUBMIT",
  "SCREENING_DELETE_OWN",
  "ADMIN_CREATE_USER",
  "ADMIN_UPDATE_USER",
  "ADMIN_DELETE_USER",
  "ADMIN_CREATE_FACULTY",
  "ADMIN_UPDATE_FACULTY",
  "ADMIN_DELETE_FACULTY",
  "KEMAHASISWAAN_UPDATE_FOLLOWUP",
  "KEMAHASISWAAN_DELETE_SCREENING",
  "KEMAHASISWAAN_CREATE_QUESTION",
  "KEMAHASISWAAN_UPDATE_QUESTION",
  "KEMAHASISWAAN_DELETE_QUESTION",
  "KEMAHASISWAAN_CREATE_OPTION",
  "KEMAHASISWAAN_UPDATE_OPTION",
  "KEMAHASISWAAN_DELETE_OPTION",
  "KEMAHASISWAAN_CREATE_CUTOFF",
  "KEMAHASISWAAN_UPDATE_CUTOFF",
  "KEMAHASISWAAN_DELETE_CUTOFF",
  "KEMAHASISWAAN_CREATE_RECOMMENDATION",
  "KEMAHASISWAAN_UPDATE_RECOMMENDATION",
  "KEMAHASISWAAN_DELETE_RECOMMENDATION",
];

// Menentukan warna badge Tailwind berdasarkan jenis aksi log (gagal/hapus, admin, kemahasiswaan, sandi, atau umum)
function getActionBadgeClass(action = "") {
  if (
    action.includes("FAILED") ||
    action.includes("DELETE") ||
    action.includes("UNAUTHORIZED")
  ) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (action.startsWith("ADMIN_")) {
    return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
  if (action.startsWith("KEMAHASISWAAN_")) {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (action.includes("PASSWORD")) {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

const AuditLogsPage = () => {
  // State daftar log aktivitas, metadata paginasi server, filter aksi, modal detail, serta loading & error
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [actionFilter, setActionFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Fungsi untuk memuat ulang data audit logs secara manual (dipakai tombol "Muat Ulang Log")
  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await adminService.getAuditLogsPaginated({
        page,
        limit: PAGE_SIZE,
        action: actionFilter,
      });
      setLogs(Array.isArray(res.logs) ? res.logs : []);
      setPagination(res.pagination);
    } catch (error) {
      console.error("Gagal memuat audit logs:", error);
      setErrorMsg(
        error.response?.data?.message || "Gagal memuat log aktivitas keamanan."
      );
    } finally {
      setLoading(false);
    }
  }, [actionFilter, page]);

  // Mengambil data audit logs dari API setiap kali filter aksi atau nomor halaman berubah
  useEffect(() => {
    let isMounted = true;
    adminService
      .getAuditLogsPaginated({ page, limit: PAGE_SIZE, action: actionFilter })
      .then((res) => {
        if (isMounted) {
          setLogs(Array.isArray(res.logs) ? res.logs : []);
          setPagination(res.pagination);
          setErrorMsg("");
        }
      })
      .catch((error) => {
        console.error("Gagal memuat audit logs:", error);
        if (isMounted) {
          setErrorMsg(
            error.response?.data?.message ||
              "Gagal memuat log aktivitas keamanan."
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [actionFilter, page]);

  // Mengubah filter jenis aksi dan mengembalikan paginasi ke halaman pertama
  const handleActionFilterChange = (nextAction) => {
    setActionFilter(nextAction);
    setPage(1);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <SidebarAdmin />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
        {/* Header Halaman & Tombol Kembali ke Dashboard Admin */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-600 mb-1">
              Keamanan &amp; Akuntabilitas
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Log Aktivitas Sistem (Audit Logs)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Riwayat aktivitas login, perubahan sandi, pengelolaan akun/fakultas,
              tindak lanjut konseling, dan perubahan konfigurasi DASS-21.
            </p>
          </div>
          <Link
            to="/admin/dashboard"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 self-start sm:self-auto"
          >
            &larr; Dashboard Admin
          </Link>
        </div>

        {/* Bar Filter Jenis Aksi & Tombol Muat Ulang */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="actionFilter"
              className="text-xs font-semibold text-slate-600"
            >
              Filter Aksi:
            </label>
            <select
              id="actionFilter"
              value={actionFilter}
              onChange={(e) => handleActionFilterChange(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              {ACTION_FILTERS.map((act) => (
                <option key={act} value={act}>
                  {act === "ALL" ? "Semua Aktivitas" : act}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 cursor-pointer self-start sm:self-auto"
          >
            Muat Ulang Log
          </button>
        </div>

        {/* Notifikasi Pesan Error */}
        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Tabel Daftar Log Aktivitas & Navigasi Paginasi */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Memuat log aktivitas...
            </p>
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Belum ada catatan log untuk filter ini.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto p-6 pb-2">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-3">Waktu</th>
                      <th className="py-3 px-3">Aksi</th>
                      <th className="py-3 px-3">Pengguna</th>
                      <th className="py-3 px-3">Entitas</th>
                      <th className="py-3 px-3">IP</th>
                      <th className="py-3 px-3">Detail</th>
                      <th className="py-3 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500">
                          {formatIndonesianDate(row.createdAt, true)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getActionBadgeClass(
                              row.action
                            )}`}
                          >
                            {row.action}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {row.user ? (
                            <div>
                              <p className="font-semibold text-slate-800 leading-tight">
                                {row.user.name}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {row.user.email} ({row.user.role})
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">
                              Anonim / Tidak dikenal
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {row.entityType
                            ? `${row.entityType}${row.entityId ? ` #${row.entityId}` : ""}`
                            : "-"}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-500">
                          {row.ipAddress || "-"}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 max-w-xs truncate">
                          {row.details ? JSON.stringify(row.details) : "-"}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLog(row)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                          >
                            Lihat
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                pageSize={pagination.limit}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </main>

      {/* MODAL DETAIL LOG AKTIVITAS */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-800">
                Detail Log Aktivitas #{selectedLog.id}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>
            <dl className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Waktu</dt>
                <dd className="text-slate-800 font-medium">
                  {formatIndonesianDate(selectedLog.createdAt, true)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Aksi</dt>
                <dd>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getActionBadgeClass(
                      selectedLog.action
                    )}`}
                  >
                    {selectedLog.action}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Pengguna</dt>
                <dd className="text-slate-800 text-right">
                  {selectedLog.user
                    ? `${selectedLog.user.name} (${selectedLog.user.email})`
                    : "Anonim / Tidak dikenal"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Entitas</dt>
                <dd className="text-slate-800">
                  {selectedLog.entityType
                    ? `${selectedLog.entityType}${selectedLog.entityId ? ` #${selectedLog.entityId}` : ""}`
                    : "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Alamat IP</dt>
                <dd className="font-mono text-slate-800">
                  {selectedLog.ipAddress || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 mb-1">User-Agent</dt>
                <dd className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 break-all">
                  {selectedLog.userAgent || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 mb-1">Metadata Detail (JSON)</dt>
                <pre className="p-3 rounded-lg bg-slate-900 text-emerald-300 text-xs overflow-x-auto">
                  {selectedLog.details
                    ? JSON.stringify(selectedLog.details, null, 2)
                    : "{}"}
                </pre>
              </div>
            </dl>
            <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogsPage;
