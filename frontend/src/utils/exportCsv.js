/**
 * ============================================================================
 * FILE: frontend/src/utils/exportCsv.js
 * FUNGSI: Utilitas ekspor laporan tabel ke file CSV ramah Microsoft Excel
 *         (dilengkapi UTF-8 BOM & proteksi CSV Formula Injection) serta
 *         unduhan laporan lengkap hasil screening DASS-21 dalam format HTML.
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

// Mengamankan karakter khusus HTML saat menyusun dokumen laporan unduhan
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Memicu unduhan Blob secara aman di berbagai browser tanpa mencabut URL terlalu cepat
function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Membentuk file CSV dari header & baris data, lalu memicu unduhan otomatis di browser
export function downloadCsv(filename, headers = [], rows = []) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  // UTF-8 BOM agar Excel langsung membaca huruf/simbol Indonesia dengan benar
  const csvContent = "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const safeName = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  triggerBlobDownload(blob, safeName);
}

// Membentuk file laporan hasil screening DASS-21 (HTML mandiri siap buka & cetak PDF) lalu mengunduhnya
export function downloadScreeningReportHtml({
  filename,
  user,
  result,
  formattedDate,
  normTable = [],
  subscaleDetails = [],
  chartImageDataUrl = "",
}) {
  const safeName = filename.endsWith(".html") ? filename : `${filename}.html`;

  const subscaleCardsHtml = subscaleDetails
    .map(
      (item) => `
      <div style="flex:1; min-width:160px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; text-align:center;">
        <div style="font-size:12px; font-weight:700; text-transform:uppercase; color:#64748b; margin-bottom:4px;">${escapeHtml(item.aspect)}</div>
        <div style="font-size:28px; font-weight:800; color:#0f172a; margin-bottom:4px;">${escapeHtml(item.score)}</div>
        ${
          item.rawScore !== undefined
            ? `<div style="font-size:11px; color:#94a3b8; margin-bottom:8px;">Skor mentah ${escapeHtml(item.rawScore)} &times; 2</div>`
            : ""
        }
        <span style="display:inline-block; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:700; background:#f1f5f9; color:#334155; border:1px solid #cbd5e1;">
          ${escapeHtml(item.category)}
        </span>
      </div>`
    )
    .join("");

  const normRowsHtml = normTable
    .map(
      (row) => `
      <tr>
        <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0; font-weight:600;">${escapeHtml(row.severity)}</td>
        <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(row.depresi)}</td>
        <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(row.kecemasan)}</td>
        <td style="padding:8px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(row.stres)}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hasil Screening DASS-21 - MentalCare</title>
</head>
<body style="margin:0; padding:24px; background:#f8fafc; font-family:'Segoe UI', Arial, sans-serif; color:#1e293b;">
  <div style="max-width:760px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:32px;">
    <div style="text-align:center; border-bottom:1px solid #e2e8f0; padding-bottom:20px; margin-bottom:24px;">
      <div style="display:inline-block; padding:4px 12px; border-radius:999px; background:#effcf9; color:#0d6a63; font-size:12px; font-weight:700; margin-bottom:8px;">
        MentalCare &bull; Hasil Kalkulasi DASS-21
      </div>
      <h1 style="margin:0 0 8px; font-size:24px; color:#0f172a;">Ringkasan Hasil Screening DASS-21</h1>
      <p style="margin:0; font-size:14px; color:#475569;">
        <strong>${escapeHtml(user?.name || "Mahasiswa")}</strong>
        ${user?.nim ? ` &bull; NIM: ${escapeHtml(user.nim)}` : ""}
        ${user?.email ? ` &bull; ${escapeHtml(user.email)}` : ""}
        ${user?.faculty ? ` &bull; Fakultas ${escapeHtml(user.faculty)}` : ""}
      </p>
      <p style="margin:6px 0 0; font-size:12px; color:#64748b;">
        Waktu Pengisian: ${escapeHtml(formattedDate || "-")}
      </p>
    </div>

    ${
      chartImageDataUrl
        ? `<div style="text-align:center; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-bottom:20px;">
            <img src="${chartImageDataUrl}" alt="Spider Chart DASS-21" style="max-width:340px; width:100%; height:auto;" />
          </div>`
        : ""
    }

    <div style="display:flex; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
      ${subscaleCardsHtml}
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-bottom:20px;">
      <div>
        <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:#64748b;">Total Skor Gabungan DASS-21</div>
        <div style="font-size:26px; font-weight:800; color:#0c857a;">
          ${escapeHtml(result?.totalScore ?? 0)}${result?.maxScore ? ` <span style="font-size:14px; color:#94a3b8; font-weight:500;">/ ${escapeHtml(result.maxScore)}</span>` : ""}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:#64748b;">Indikasi Tertinggi</div>
        <div style="font-size:16px; font-weight:800; color:#0f172a;">${escapeHtml(result?.category || "Normal")}</div>
      </div>
    </div>

    ${
      result?.recommendation
        ? `<div style="background:#effcf9; border:1px solid #a9ebde; border-radius:12px; padding:16px; margin-bottom:20px;">
            <div style="font-size:13px; font-weight:700; color:#0d6a63; margin-bottom:6px;">Interpretasi &amp; Saran Tindak Lanjut</div>
            <p style="margin:0; font-size:13px; line-height:1.6; color:#1e293b;">${escapeHtml(result.recommendation)}</p>
          </div>`
        : ""
    }

    <div style="border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom:20px;">
      <div style="background:#f8fafc; padding:10px 14px; font-size:12px; font-weight:700; text-transform:uppercase; color:#475569; border-bottom:1px solid #e2e8f0;">
        Tabel Acuan Klasifikasi Skor DASS-21 (Lovibond &amp; Lovibond, 1995)
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12px; text-align:left;">
        <thead>
          <tr style="background:#ffffff; border-bottom:1px solid #e2e8f0; color:#64748b;">
            <th style="padding:8px 12px;">Tingkat Keparahan</th>
            <th style="padding:8px 12px;">Depresi</th>
            <th style="padding:8px 12px;">Kecemasan</th>
            <th style="padding:8px 12px;">Stres</th>
          </tr>
        </thead>
        <tbody>${normRowsHtml}</tbody>
      </table>
    </div>

    <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:14px; font-size:12px; color:#78350f; line-height:1.6;">
      <strong>Catatan Penting:</strong> Hasil DASS-21 ini merupakan alat bantu deteksi dini mandiri,
      <strong>bukan merupakan diagnosis klinis atau medis</strong>. Untuk pemeriksaan lebih lanjut,
      silakan berkonsultasi dengan konselor Unit Kemahasiswaan kampus, Dosen PA, atau tenaga profesional kesehatan mental.
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  triggerBlobDownload(blob, safeName);
}
