/**
 * ============================================================================
 * FILE: backend/utils/auditLogger.js
 * FUNGSI: Utilitas terpusat untuk mencatat aktivitas keamanan dan perubahan
 *         data oleh pengguna/admin ke tabel `audit_logs`.
 * ============================================================================
 */

const AuditLog = require("../models/AuditLog");

/**
 * Mengekstrak alamat IP asli klien dari objek request HTTP.
 * Memprioritaskan header `x-forwarded-for` (IP pertama) agar tetap akurat saat
 * aplikasi berjalan di balik reverse proxy seperti Vercel/Nginx, dengan fallback
 * ke `req.ip` atau `req.socket.remoteAddress`.
 *
 * @param {import("express").Request|null} req - Objek request HTTP
 * @returns {string|null} Alamat IP klien (maksimal 64 karakter) atau null
 */
function extractClientIp(req) {
  if (!req) return null;
  const forwarded = req.headers?.["x-forwarded-for"];
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === "string"
    ? forwarded.split(",")[0]
    : req.ip || req.socket?.remoteAddress || "";
  return String(raw).trim().slice(0, 64) || null;
}

/**
 * Menyimpan satu entri log audit ke tabel `audit_logs` secara aman (fail-safe).
 * Jika penulisan log gagal (mis. gangguan sementara), error hanya dicatat sebagai
 * warning di console agar tidak menggagalkan proses/request utama pengguna.
 *
 * @param {object} params - Parameter entri audit
 * @param {import("express").Request|null} [params.req=null] - Request HTTP untuk mengambil IP, User-Agent, dan user aktif
 * @param {number|null} [params.userId=null] - ID pengguna pelaku aksi (fallback ke `req.user.id`)
 * @param {string} params.action - Nama kode aksi (mis. "LOGIN_SUCCESS", "UNAUTHORIZED_ROUTE_ACCESS")
 * @param {string|null} [params.entityType=null] - Jenis entitas yang terdampak (mis. "User", "Question", "Route")
 * @param {string|number|null} [params.entityId=null] - ID/identitas entitas yang terdampak
 * @param {object|null} [params.details=null] - Detail tambahan dalam format JSON
 */
async function recordAuditLog({
  req = null,
  userId = null,
  action,
  entityType = null,
  entityId = null,
  details = null,
}) {
  try {
    if (!action) return;
    // Ambil informasi browser/perangkat klien dan potong maksimal 255 karakter sesuai skema kolom
    const ua = req?.headers?.["user-agent"]
      ? String(req.headers["user-agent"]).slice(0, 255)
      : null;

    await AuditLog.create({
      userId: userId ?? req?.user?.id ?? null,
      action: String(action).slice(0, 80), // Batasi panjang sesuai tipe VARCHAR(80)
      entityType: entityType ? String(entityType).slice(0, 60) : null,
      entityId:
        entityId !== null && entityId !== undefined
          ? String(entityId).slice(0, 60)
          : null,
      ipAddress: extractClientIp(req),
      userAgent: ua,
      details: details && typeof details === "object" ? details : null,
    });
  } catch (error) {
    // Jangan lempar ulang error agar kegagalan logging tidak memutus layanan utama
    console.warn("AuditLog warning:", error.message);
  }
}

module.exports = {
  recordAuditLog,
};
