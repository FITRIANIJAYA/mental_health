/**
 * ============================================================================
 * FILE: frontend/src/components/PaginationBar.jsx
 * FUNGSI: Komponen kontrol paginasi yang ringan & dapat digunakan ulang di
 *         tabel data (Audit Logs, Kelola Pengguna, Analitik, Pemantauan).
 * ============================================================================
 */

// Props: `currentPage`, `totalPages`, `totalItems`, `pageSize`, dan callback `onPageChange(page)`
const PaginationBar = ({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 15,
  onPageChange,
}) => {
  // Sembunyikan bilah paginasi jika data kosong atau hanya terdiri dari 1 halaman
  if (totalItems === 0 || totalPages <= 1) {
    return null;
  }

  // Hitung nomor urut item awal dan akhir yang sedang ditampilkan pada halaman aktif
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
      <span>
        Menampilkan <strong>{startItem}</strong>–<strong>{endItem}</strong> dari{" "}
        <strong>{totalItems}</strong> data (Halaman{" "}
        <strong>{currentPage}</strong> / {totalPages})
      </span>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="px-3 py-1.5 rounded-lg font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          &larr; Sebelumnya
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="px-3 py-1.5 rounded-lg font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Berikutnya &rarr;
        </button>
      </div>
    </div>
  );
};

export default PaginationBar;
