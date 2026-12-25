/**
 * ============================================================================
 * FILE: frontend/src/utils/calculateScore.js
 * FUNGSI: Kumpulan fungsi bantu (utility) untuk instrumen DASS-21 di sisi frontend.
 *
 * Mencakup:
 * - Daftar pilihan jawaban standar DASS-21 (skala 0 sampai 3).
 * - Tabel ambang batas (cutoff) resmi DASS-21 untuk Depresi, Kecemasan, dan Stres.
 * - Fungsi kalkulasi skor DASS-21 (dipakai saat mode offline/fallback).
 * - Fungsi penentu warna badge kategori Tailwind (`getCategoryBadgeClass`).
 * - Fungsi pemformat tanggal ke bahasa Indonesia (`formatIndonesianDate`).
 *
 * Rumus resmi DASS-21:
 *   Skor Akhir Subskala = (Jumlah skor mentah 7 butir subskala) x 2
 *   (dikalikan 2 untuk menyetarakan dengan norma DASS-42)
 *
 * Catatan: Hasil screening merupakan identifikasi awal mandiri, bukan diagnosis klinis.
 * ============================================================================
 */

// 4 pilihan jawaban standar DASS-21 (nilai 0 = tidak pernah, nilai 3 = sering sekali)
export const DASS21_OPTIONS = [
  {
    value: 0,
    label: "Tidak sesuai dengan saya sama sekali, atau tidak pernah",
  },
  {
    value: 1,
    label: "Sesuai dengan saya sampai tingkat tertentu, atau kadang-kadang",
  },
  {
    value: 2,
    label:
      "Sesuai dengan saya sampai batas yang dapat dipertimbangkan, atau lumayan sering",
  },
  {
    value: 3,
    label: "Sangat sesuai dengan saya, atau sering sekali",
  },
];

// Norma ambang batas resmi DASS-21 (setelah dikali 2) — Lovibond & Lovibond (1995)
export const DASS21_CUTOFFS = {
  depresi: [
    { min: 0, max: 9, label: "Normal", level: "normal", rank: 0 },
    { min: 10, max: 13, label: "Ringan", level: "mild", rank: 1 },
    { min: 14, max: 20, label: "Sedang", level: "moderate", rank: 2 },
    { min: 21, max: 27, label: "Berat", level: "severe", rank: 3 },
    { min: 28, max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
  kecemasan: [
    { min: 0, max: 7, label: "Normal", level: "normal", rank: 0 },
    { min: 8, max: 9, label: "Ringan", level: "mild", rank: 1 },
    { min: 10, max: 14, label: "Sedang", level: "moderate", rank: 2 },
    { min: 15, max: 19, label: "Berat", level: "severe", rank: 3 },
    { min: 20, max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
  stres: [
    { min: 0, max: 14, label: "Normal", level: "normal", rank: 0 },
    { min: 15, max: 18, label: "Ringan", level: "mild", rank: 1 },
    { min: 19, max: 25, label: "Sedang", level: "moderate", rank: 2 },
    { min: 26, max: 33, label: "Berat", level: "severe", rank: 3 },
    { min: 34, max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
};

// Tabel referensi ringkas untuk ditampilkan pada halaman hasil
export const DASS21_NORM_TABLE = [
  { severity: "Normal", depresi: "0 – 9", kecemasan: "0 – 7", stres: "0 – 14" },
  { severity: "Ringan", depresi: "10 – 13", kecemasan: "8 – 9", stres: "15 – 18" },
  { severity: "Sedang", depresi: "14 – 20", kecemasan: "10 – 14", stres: "19 – 25" },
  { severity: "Berat", depresi: "21 – 27", kecemasan: "15 – 19", stres: "26 – 33" },
  { severity: "Sangat Berat", depresi: "≥ 28", kecemasan: "≥ 20", stres: "≥ 34" },
];

// Ambang batas cadangan untuk interpretasi berbasis skor total keseluruhan
const DEFAULT_THRESHOLDS = [
  { max: 28, label: "Normal", level: "normal", rank: 0 },
  { max: 40, label: "Ringan", level: "mild", rank: 1 },
  { max: 60, label: "Sedang", level: "moderate", rank: 2 },
  { max: 80, label: "Berat", level: "severe", rank: 3 },
  { max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
];

// Menentukan kategori keparahan (Normal s.d. Sangat Berat) untuk satu subskala
export function interpretSubscale(aspect = "", scaledScore = 0) {
  const key = String(aspect).toLowerCase();
  const thresholds =
    DASS21_CUTOFFS[key] ||
    (key.includes("depres")
      ? DASS21_CUTOFFS.depresi
      : key.includes("cemas") || key.includes("anx")
      ? DASS21_CUTOFFS.kecemasan
      : key.includes("stres")
      ? DASS21_CUTOFFS.stres
      : DEFAULT_THRESHOLDS);

  return (
    thresholds.find((item) => scaledScore <= item.max) ||
    thresholds[thresholds.length - 1]
  );
}

// Menghasilkan teks rekomendasi tindak lanjut berdasarkan level keparahan tertinggi
export function getRecommendationByLevel(level = "normal") {
  if (level === "mild") {
    return "Terdeteksi indikasi gejala ringan pada salah satu atau lebih aspek DASS-21. Perhatikan kualitas tidur, kelola beban akademik secara bertahap, lakukan relaksasi, dan lakukan screening ulang bila diperlukan.";
  }
  if (level === "moderate") {
    return "Terdeteksi indikasi gejala pada tingkat sedang. Luangkan waktu untuk pemulihan diri, berbagi cerita dengan orang terpercaya, serta pertimbangkan berkonsultasi dengan Dosen Penasihat Akademik atau layanan konseling kampus.";
  }
  if (level === "severe" || level === "extremely_severe") {
    return "Terdeteksi tingkat gejala yang tinggi (Berat / Sangat Berat). Anda sangat disarankan untuk segera menghubungi Layanan Konseling Mahasiswa Kampus, psikolog, atau tenaga profesional kesehatan mental guna mendapatkan pendampingan lebih lanjut.";
  }
  return "Seluruh aspek DASS-21 Anda berada pada rentang Normal. Pertahankan pola istirahat yang baik, aktivitas positif, dan manajemen stres yang sehat.";
}

// Cadangan interpretasi berdasarkan skor total keseluruhan
export function interpretScore(totalScore = 0, thresholds = DEFAULT_THRESHOLDS) {
  const numericScore = Number(totalScore) || 0;
  const matched =
    thresholds.find((item) => numericScore <= item.max) ||
    thresholds[thresholds.length - 1];

  return {
    category: matched.label,
    level: matched.level,
    rank: matched.rank ?? 0,
    recommendation: getRecommendationByLevel(matched.level),
  };
}

/**
 * Menghitung skor DASS-21 resmi:
 * - rawSubScores: jumlah skor mentah per aspek (0–21 untuk 7 butir)
 * - subScores: skor akhir per aspek = rawSubScore x 2 (0–42; diskalakan proporsional bila jumlah butir diubah admin)
 * - subCategories: tingkat keparahan per aspek sesuai norma Lovibond & Lovibond (1995)
 * - rawTotalScore: jumlah seluruh skor mentah (0–63 untuk 21 butir)
 * - totalScore: skor total konversi DASS-42 = rawTotalScore x 2 (0–126)
 * - category: tingkat indikasi tertinggi dari ketiga subskala
 */
export function calculateScreeningScore(questions = [], answers = []) {
  // Normalisasi format jawaban (array atau objek) ke peta `{ questionId: score }`
  const answerMap = {};

  if (Array.isArray(answers)) {
    answers.forEach((item) => {
      if (item && item.questionId !== undefined) {
        answerMap[String(item.questionId)] = Number(item.score) || 0;
      }
    });
  } else if (answers && typeof answers === "object") {
    Object.entries(answers).forEach(([key, val]) => {
      answerMap[String(key)] = Number(val) || 0;
    });
  }

  // Akumulasi skor mentah (tertimbang) per aspek DASS-21
  let rawTotal = 0;
  const rawSubScores = {};
  const subMaxRaw = {};

  questions.forEach((q) => {
    const qId = String(q._id ?? q.id ?? "");
    const rawScore = answerMap[qId] ?? 0;
    const weight = Number(q.weight) > 0 ? Number(q.weight) : 1;
    const weightedScore = rawScore * weight;

    rawTotal += weightedScore;

    const aspectKey = q.category ? String(q.category).trim() : "Umum";
    rawSubScores[aspectKey] = (rawSubScores[aspectKey] || 0) + weightedScore;
    subMaxRaw[aspectKey] = (subMaxRaw[aspectKey] || 0) + 3 * weight;
  });

  // Konversi resmi DASS-21 (0–42 per subskala, konsisten dengan backend)
  const subScores = {};
  const subCategories = {};
  let highestMatch = null;
  let totalScore = 0;
  let maxScore = 0;

  Object.entries(rawSubScores).forEach(([aspect, sum]) => {
    const maxRawForAspect = subMaxRaw[aspect] || 21;
    const isDassAspect = ["depresi", "kecemasan", "stres"].includes(
      aspect.toLowerCase()
    );
    const scaled = isDassAspect
      ? Math.round((sum / maxRawForAspect) * 42)
      : Math.round(sum * 2);

    subScores[aspect] = scaled;
    totalScore += scaled;
    maxScore += isDassAspect ? 42 : Math.round(maxRawForAspect * 2);

    const match = interpretSubscale(aspect, scaled);
    subCategories[aspect] = match.label;

    if (!highestMatch || match.rank > highestMatch.rank) {
      highestMatch = match;
    }
  });

  // Tentukan kategori keseluruhan berdasarkan tingkat keparahan tertinggi dari semua subskala
  const overall = highestMatch
    ? {
        category: highestMatch.label,
        level: highestMatch.level,
        recommendation: getRecommendationByLevel(highestMatch.level),
      }
    : interpretScore(totalScore);

  return {
    rawTotalScore: Math.round(rawTotal),
    totalScore,
    maxScore,
    rawSubScores,
    subScores,
    subCategories,
    ...overall,
  };
}

/**
 * Mengembalikan class Tailwind untuk badge warna kategori secara konsisten.
 */
export function getCategoryBadgeClass(category = "") {
  const lower = String(category).toLowerCase();
  if (lower.includes("sangat berat") || lower.includes("parah")) {
    return "bg-rose-100 text-rose-800 border-rose-200";
  }
  if (lower.includes("berat") || lower.includes("tinggi")) {
    return "bg-orange-100 text-orange-800 border-orange-200";
  }
  if (lower.includes("sedang")) {
    return "bg-amber-100 text-amber-800 border-amber-200";
  }
  if (lower.includes("ringan")) {
    return "bg-sky-100 text-sky-800 border-sky-200";
  }
  return "bg-emerald-100 text-emerald-800 border-emerald-200";
}

/**
 * Memformat tanggal ISO/timestamp ke format bahasa Indonesia.
 */
export function formatIndonesianDate(dateInput, withTime = false) {
  if (!dateInput) return "-";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "-";

  const options = {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  };

  return date.toLocaleDateString("id-ID", options);
}
