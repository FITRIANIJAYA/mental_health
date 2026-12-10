/**
 * ============================================================================
 * FILE: backend/utils/dass21Calculator.js
 * FUNGSI: Mesin kalkulasi skor standar DASS-21 (Lovibond & Lovibond, 1995)
 *         di sisi server (backend).
 *
 * Cara kerja singkat:
 * 1. Setiap jawaban mahasiswa (skor 0 - 3) dipetakan ke pertanyaan dan subskalanya
 *    (Depresi, Kecemasan, atau Stres).
 * 2. Skor mentah tiap subskala dijumlahkan, lalu dikalikan 2 agar setara
 *    dengan norma standar DASS-42.
 * 3. Skor yang sudah dikalikan 2 dicocokkan dengan tabel batas nilai (cutoff)
 *    untuk menentukan kategori: Normal, Ringan, Sedang, Berat, atau Sangat Berat.
 * 4. Kategori tertinggi dari ketiga subskala dijadikan ringkasan utama beserta
 *    rekomendasi tindak lanjutnya.
 *
 * Catatan: Hasil screening bersifat identifikasi awal mandiri, bukan diagnosis klinis.
 * ============================================================================
 */

// Tabel batas nilai (cutoff) resmi DASS-21 (setelah skor mentah dikali 2)
// `max` adalah batas atas nilai untuk masing-masing kategori; `rank` untuk membandingkan tingkat keparahan
const DASS21_CUTOFFS = {
  depresi: [
    { max: 9, label: "Normal", level: "normal", rank: 0 },
    { max: 13, label: "Ringan", level: "mild", rank: 1 },
    { max: 20, label: "Sedang", level: "moderate", rank: 2 },
    { max: 27, label: "Berat", level: "severe", rank: 3 },
    { max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
  kecemasan: [
    { max: 7, label: "Normal", level: "normal", rank: 0 },
    { max: 9, label: "Ringan", level: "mild", rank: 1 },
    { max: 14, label: "Sedang", level: "moderate", rank: 2 },
    { max: 19, label: "Berat", level: "severe", rank: 3 },
    { max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
  stres: [
    { max: 14, label: "Normal", level: "normal", rank: 0 },
    { max: 18, label: "Ringan", level: "mild", rank: 1 },
    { max: 25, label: "Sedang", level: "moderate", rank: 2 },
    { max: 33, label: "Berat", level: "severe", rank: 3 },
    { max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
  ],
};

// Batas nilai cadangan jika ada pertanyaan dengan kategori di luar 3 subskala utama (misalnya "Umum")
const DEFAULT_THRESHOLDS = [
  { max: 28, label: "Normal", level: "normal", rank: 0 },
  { max: 40, label: "Ringan", level: "mild", rank: 1 },
  { max: 60, label: "Sedang", level: "moderate", rank: 2 },
  { max: 80, label: "Berat", level: "severe", rank: 3 },
  { max: Infinity, label: "Sangat Berat", level: "extremely_severe", rank: 4 },
];

/**
 * Menentukan kategori (Normal s.d. Sangat Berat) untuk satu subskala berdasarkan skor akhirnya.
 * @param {string} aspect - Nama subskala (misal: "Depresi", "Kecemasan", "Stres")
 * @param {number} scaledScore - Skor subskala yang sudah dikali 2
 */
function interpretSubscale(aspect = "", scaledScore = 0) {
  const key = String(aspect).toLowerCase();
  // Pilih tabel batas nilai yang paling sesuai dengan nama subskala
  const thresholds =
    DASS21_CUTOFFS[key] ||
    (key.includes("depres")
      ? DASS21_CUTOFFS.depresi
      : key.includes("cemas") || key.includes("anx")
      ? DASS21_CUTOFFS.kecemasan
      : key.includes("stres")
      ? DASS21_CUTOFFS.stres
      : DEFAULT_THRESHOLDS);

  // Cari rentang pertama di mana skor <= batas atas (`max`)
  return (
    thresholds.find((item) => scaledScore <= item.max) ||
    thresholds[thresholds.length - 1]
  );
}

/**
 * Mengembalikan teks rekomendasi tindak lanjut dalam Bahasa Indonesia
 * berdasarkan level keparahan tertinggi yang terdeteksi.
 */
function getRecommendationByLevel(level = "normal") {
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

/**
 * Fungsi utama penghitung hasil DASS-21.
 * @param {Array} questions - Daftar objek pertanyaan aktif dari database
 * @param {Array} answers - Daftar jawaban mahasiswa [{ questionId, score }]
 * @returns {Object} Ringkasan lengkap skor mentah, skor x2, kategori, dan rekomendasi
 */
function calculateDass21(questions = [], answers = []) {
  // Ubah array jawaban menjadi peta { "idPertanyaan": skor } agar pencarian cepat
  const answerMap = {};
  answers.forEach((item) => {
    if (item && item.questionId !== undefined) {
      answerMap[String(item.questionId)] = Number(item.score) || 0;
    }
  });

  let rawTotal = 0; // Total skor mentah keseluruhan
  const rawSubScores = {}; // Total skor mentah per subskala
  const subCounts = {}; // Jumlah soal per subskala

  // Hitung skor mentah (dikali bobot jika ada) untuk setiap pertanyaan
  questions.forEach((q) => {
    const qId = String(q.id);
    const rawScore = answerMap[qId] ?? 0;
    const weight = Number(q.weight) > 0 ? Number(q.weight) : 1;
    const weightedScore = rawScore * weight;

    rawTotal += weightedScore;

    const aspectKey = q.category ? String(q.category).trim() : "Umum";
    rawSubScores[aspectKey] = (rawSubScores[aspectKey] || 0) + weightedScore;
    subCounts[aspectKey] = (subCounts[aspectKey] || 0) + 1;
  });

  const subScores = {}; // Skor akhir tiap subskala (skala DASS-42)
  const subCategories = {}; // Label kategori tiap subskala
  let highestMatch = null; // Menyimpan kategori dengan tingkat keparahan paling tinggi

  // Konversi skor mentah tiap subskala ke skala DASS-42 (x2) dan tentukan kategorinya
  Object.entries(rawSubScores).forEach(([aspect, sum]) => {
    const count = subCounts[aspect] || 1;
    const isDassAspect = ["depresi", "kecemasan", "stres"].includes(
      aspect.toLowerCase()
    );
    // Jika admin mengubah jumlah soal di suatu subskala (tidak tepat 7),
    // lakukan normalisasi proporsional agar tetap setara dengan standar 7 soal x 2
    const scaled =
      isDassAspect && count !== 7
        ? Math.round((sum / count) * 7 * 2)
        : Math.round(sum * 2);

    subScores[aspect] = scaled;

    const match = interpretSubscale(aspect, scaled);
    subCategories[aspect] = match.label;

    // Perbarui kategori tertinggi jika subskala ini lebih parah
    if (!highestMatch || match.rank > highestMatch.rank) {
      highestMatch = match;
    }
  });

  // Hitung total skor keseluruhan (x2) dan skor maksimal teoritis (jumlah soal x 3 x 2)
  const totalScore = Math.round(rawTotal * 2);
  const maxScore = questions.length * 3 * 2;
  const fallbackMatch =
    DEFAULT_THRESHOLDS.find((item) => totalScore <= item.max) ||
    DEFAULT_THRESHOLDS[DEFAULT_THRESHOLDS.length - 1];
  const finalMatch = highestMatch || fallbackMatch;

  return {
    rawTotalScore: Math.round(rawTotal),
    totalScore,
    maxScore,
    rawSubScores,
    subScores,
    subCategories,
    category: finalMatch.label,
    level: finalMatch.level,
    recommendation: getRecommendationByLevel(finalMatch.level),
  };
}

module.exports = {
  DASS21_CUTOFFS,
  interpretSubscale,
  getRecommendationByLevel,
  calculateDass21,
};
