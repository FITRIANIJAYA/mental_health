/**
 * ============================================================================
 * FILE: frontend/src/utils/exportCsv.js
 * FUNGSI: Utilitas ekspor laporan tabel ke file CSV ramah Microsoft Excel
 *         (dilengkapi UTF-8 BOM & proteksi CSV Formula Injection).
 * ============================================================================
 */

// Membersihkan dan membungkus satu sel CSV agar aman dari koma, tanda kutip, dan Formula Injection
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  // Cegah CSV Formula Injection di Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Membentuk file CSV dari header & baris data, lalu memicu unduhan otomatis di browser
export function downloadCsv(filename, headers = [], rows = []) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  // UTF-8 BOM agar Excel langsung membaca huruf/simbol Indonesia dengan benar
  const csvContent = "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
