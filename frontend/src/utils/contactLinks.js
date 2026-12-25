/**
 * ============================================================================
 * FILE: frontend/src/utils/contactLinks.js
 * FUNGSI: Helper ringan untuk membangun tautan kontak langsung ke WhatsApp
 *         (`https://wa.me/...`) dan Email (`mailto:...`) bagi Unit Kemahasiswaan
 *         tanpa memerlukan sistem chat internal yang memberatkan server.
 * ============================================================================
 */

export function formatWhatsappForWaMe(rawWhatsapp) {
  const digits = String(rawWhatsapp || "").replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export function buildFollowUpMessage({ name, nim, category, totalScore } = {}) {
  const identity = `${name || "Mahasiswa"}${nim && nim !== "-" ? ` (NIM: ${nim})` : ""}`;
  const scoreDetail = category
    ? ` (Kategori: ${category}${
        totalScore !== undefined && totalScore !== null
          ? `, Total Skor: ${totalScore}`
          : ""
      })`
    : "";

  return (
    `Halo ${identity}, kami dari Unit Kemahasiswaan & Layanan Konseling Universitas Hasanuddin. ` +
    `Kami telah menerima hasil screening kesehatan mental DASS-21 Anda${scoreDetail}. ` +
    `Apabila Anda bersedia berdiskusi atau membutuhkan pendampingan konseling, silakan membalas pesan ini. ` +
    `Kerahasiaan data dan percakapan Anda kami jaga sepenuhnya.`
  );
}

export function buildWhatsAppUrl({ whatsapp, name, nim, category, totalScore } = {}) {
  const normalized = formatWhatsappForWaMe(whatsapp);
  if (!normalized) return null;
  const text = buildFollowUpMessage({ name, nim, category, totalScore });
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildEmailUrl({ email, name, nim, category, totalScore } = {}) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || cleanEmail === "-" || !cleanEmail.includes("@")) {
    return null;
  }
  const subject = "Tindak Lanjut Layanan Konseling — Unit Kemahasiswaan Unhas";
  const body = buildFollowUpMessage({ name, nim, category, totalScore });
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
