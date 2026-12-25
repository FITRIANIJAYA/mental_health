/**
 * ============================================================================
 * FILE: backend/utils/auditLogger.js
 * FUNGSI: Utilitas terpusat untuk mencatat aktivitas keamanan dan perubahan
 *         data oleh pengguna/admin ke tabel `audit_logs`.
 * ============================================================================
 */

const AuditLog = require("../models/AuditLog");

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
 * Menyimpan satu entri log audit ke MySQL secara aman (tidak menggagalkan request utama).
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
    const ua = req?.headers?.["user-agent"]
      ? String(req.headers["user-agent"]).slice(0, 255)
      : null;

    await AuditLog.create({
      userId: userId ?? req?.user?.id ?? null,
      action: String(action).slice(0, 80),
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
    console.warn("AuditLog warning:", error.message);
  }
}

module.exports = {
  recordAuditLog,
};
