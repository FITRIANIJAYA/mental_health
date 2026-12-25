/**
 * ============================================================================
 * FILE: backend/utils/dass21Calculator.js
 * FUNGSI: Mesin kalkulasi skor DASS-21 yang dinamis membaca aturan penilaian
 *         (`dass_cutoffs`), skala pilihan skor (`screening_options`), dan teks
 *         rekomendasi (`recommendations`) langsung dari database MySQL.
 *
 * Jika Admin mengubah rentang skor, pengali, kategori, pilihan skor, atau
 * teks rekomendasi melalui Panel Admin, seluruh perhitungan baru langsung
 * mengikuti konfigurasi terbaru dari database.
 * ============================================================================
 */

const ScreeningOption = require("../models/ScreeningOption");
const DassCutoff = require("../models/DassCutoff");
const Recommendation = require("../models/Recommendation");
const {
  DEFAULT_DASS_CUTOFFS,
  DEFAULT_RECOMMENDATIONS,
} = require("../seed");

/**
 * Mengambil seluruh konfigurasi aktif DASS-21 langsung dari database MySQL
 * secara paralel menggunakan `Promise.all` (pilihan skor, tabel cutoff, dan rekomendasi).
 * Jika tabel cutoff/rekomendasi kosong, otomatis jatuh ke data default dari `seed.js`.
 *
 * @returns {Promise<{ options: Array, cutoffs: Array, recommendations: Array, maxOptionScore: number }>}
 */
async function loadDassConfigFromDb() {
  // Query 3 tabel konfigurasi secara bersamaan agar waktu respons lebih cepat
  const [options, cutoffs, recommendations] = await Promise.all([
    ScreeningOption.findAll({
      where: { isActive: true },
      order: [
        ["order", "ASC"],
        ["score", "ASC"],
      ],
    }),
    DassCutoff.findAll({
      order: [
        ["aspect", "ASC"],
        ["rank", "ASC"],
        ["minScore", "ASC"],
      ],
    }),
    Recommendation.findAll({
      order: [["id", "ASC"]],
    }),
  ]);

  // Konversi instance Sequelize menjadi objek JavaScript biasa (plain JSON)
  const plainOptions = options.map((o) => o.toJSON());
  const plainCutoffs = cutoffs.map((c) => c.toJSON());
  const plainRecommendations = recommendations.map((r) => r.toJSON());

  // Cari nilai skor tertinggi pada opsi jawaban (standar DASS-21 adalah 3)
  const maxOptionScore =
    plainOptions.length > 0
      ? Math.max(...plainOptions.map((o) => Number(o.score) || 0))
      : 3;

  return {
    options: plainOptions,
    cutoffs: plainCutoffs.length > 0 ? plainCutoffs : DEFAULT_DASS_CUTOFFS,
    recommendations:
      plainRecommendations.length > 0
        ? plainRecommendations
        : DEFAULT_RECOMMENDATIONS,
    maxOptionScore: maxOptionScore > 0 ? maxOptionScore : 3,
  };
}

/**
 * Mencocokkan skor akhir satu subskala (setelah dikali multiplier) dengan
 * tabel aturan `dass_cutoffs` untuk menentukan label & tingkat keparahan.
 *
 * @param {string} [aspect=""] - Nama aspek/subskala (mis. "Depresi", "Kecemasan", "Stres")
 * @param {number} [scaledScore=0] - Skor subskala yang sudah diskalakan (mis. skor mentah x 2)
 * @param {Array|null} [cutoffsList=null] - Daftar aturan cutoff dari DB (fallback ke default)
 * @returns {{ label: string, level: string, rank: number, multiplier: number }}
 */
function interpretSubscale(aspect = "", scaledScore = 0, cutoffsList = null) {
  const source =
    Array.isArray(cutoffsList) && cutoffsList.length > 0
      ? cutoffsList
      : DEFAULT_DASS_CUTOFFS;

  const key = String(aspect).trim().toLowerCase();

  // 1. Cari kecocokan persis nama aspek (case-insensitive)
  let matchedRows = source.filter(
    (c) => String(c.aspect || "").trim().toLowerCase() === key
  );

  // 2. Jika tidak persis, lakukan pencocokan kata kunci (mis. "anxiety" -> "Kecemasan")
  if (matchedRows.length === 0) {
    if (key.includes("depres")) {
      matchedRows = source.filter((c) => c.aspect === "Depresi");
    } else if (key.includes("cemas") || key.includes("anx")) {
      matchedRows = source.filter((c) => c.aspect === "Kecemasan");
    } else if (key.includes("stres")) {
      matchedRows = source.filter((c) => c.aspect === "Stres");
    } else {
      matchedRows = source.filter((c) => c.aspect === "Umum");
    }
  }

  // 3. Fallback terakhir ke aturan "Umum" bawaan bila tidak ada baris yang cocok
  if (matchedRows.length === 0) {
    matchedRows = DEFAULT_DASS_CUTOFFS.filter((c) => c.aspect === "Umum");
  }

  // Urutkan rentang dari batas skor terendah ke tertinggi
  const sorted = [...matchedRows].sort(
    (a, b) => Number(a.minScore) - Number(b.minScore)
  );

  // Cari rentang di mana `minScore <= scaledScore <= maxScore` (maxScore null berarti tak hingga)
  const exact = sorted.find((row) => {
    const min = Number(row.minScore) || 0;
    const max =
      row.maxScore === null || row.maxScore === undefined
        ? Infinity
        : Number(row.maxScore);
    return scaledScore >= min && scaledScore <= max;
  });

  if (exact) {
    return {
      label: exact.label,
      level: exact.level,
      rank: Number(exact.rank) || 0,
      multiplier: Number(exact.multiplier) > 0 ? Number(exact.multiplier) : 2,
    };
  }

  // Fallback jika ada celah rentang yang diedit manual oleh Admin/Unit Kemahasiswaan
  const fallback =
    scaledScore < (Number(sorted[0]?.minScore) || 0)
      ? sorted[0]
      : sorted[sorted.length - 1];

  return {
    label: fallback?.label || "Normal",
    level: fallback?.level || "normal",
    rank: Number(fallback?.rank) || 0,
    multiplier:
      Number(fallback?.multiplier) > 0 ? Number(fallback.multiplier) : 2,
  };
}

/**
 * Mengambil teks rekomendasi tindak lanjut dari tabel `recommendations` berdasarkan level keparahan.
 * Jika level `extremely_severe` tidak ditemukan, jatuh ke `severe`, lalu ke `normal`.
 *
 * @param {string} [level="normal"] - Kode tingkat keparahan (normal, mild, moderate, severe, extremely_severe)
 * @param {Array|null} [recommendationsList=null] - Daftar rekomendasi dari DB
 * @returns {string} Pesan rekomendasi tindak lanjut
 */
function getRecommendationByLevel(level = "normal", recommendationsList = null) {
  const source =
    Array.isArray(recommendationsList) && recommendationsList.length > 0
      ? recommendationsList
      : DEFAULT_RECOMMENDATIONS;

  const normalizedLevel = String(level || "normal").trim().toLowerCase();
  const found =
    source.find((r) => String(r.level).toLowerCase() === normalizedLevel) ||
    (normalizedLevel === "extremely_severe"
      ? source.find((r) => r.level === "severe")
      : null) ||
    source.find((r) => r.level === "normal") ||
    DEFAULT_RECOMMENDATIONS[0];

  return found.message;
}

/**
 * Mengambil nilai multiplier (pengali skor, standar DASS-21 = 2) untuk satu subskala
 * dari tabel `dass_cutoffs`.
 *
 * @param {string} [aspect=""] - Nama subskala
 * @param {Array|null} [cutoffsList=null] - Daftar aturan cutoff
 * @returns {number} Nilai pengali positif (default 2)
 */
function getAspectMultiplier(aspect = "", cutoffsList = null) {
  const source =
    Array.isArray(cutoffsList) && cutoffsList.length > 0
      ? cutoffsList
      : DEFAULT_DASS_CUTOFFS;
  const key = String(aspect).trim().toLowerCase();
  const row = source.find(
    (c) => String(c.aspect || "").trim().toLowerCase() === key
  );
  const mult = Number(row?.multiplier);
  return Number.isFinite(mult) && mult > 0 ? mult : 2;
}

/**
 * Fungsi utama penghitung hasil screening DASS-21 berbasis konfigurasi database.
 * Langkah perhitungan:
 * 1. Memetakan jawaban mahasiswa berdasarkan `questionId`.
 * 2. Menjumlahkan skor mentah berbobot per subskala (Depresi, Kecemasan, Stres).
 * 3. Menskalakan skor tiap subskala (normalisasi proporsional x2 untuk standar DASS-21).
 * 4. Menginterpretasikan kategori tiap subskala berdasarkan tabel `dass_cutoffs`.
 * 5. Menentukan kategori & level akhir berdasarkan tingkat keparahan tertinggi (worst-case).
 *
 * @param {Array} [questions=[]] - Daftar soal aktif beserta kategori dan bobotnya
 * @param {Array} [answers=[]] - Daftar jawaban mahasiswa (`{ questionId, score }`)
 * @param {object} [config={}] - Konfigurasi DASS-21 dari `loadDassConfigFromDb()`
 * @returns {object} Ringkasan skor mentah, skor skala, kategori per subskala, kategori akhir, dan rekomendasi
 */
function calculateDass21(questions = [], answers = [], config = {}) {
  const cutoffsList = config.cutoffs || DEFAULT_DASS_CUTOFFS;
  const recommendationsList = config.recommendations || DEFAULT_RECOMMENDATIONS;
  const maxOptionScore =
    Number(config.maxOptionScore) > 0 ? Number(config.maxOptionScore) : 3;

  // Buat kamus (map) `questionId -> score` agar pencarian skor jawaban berlangsung O(1)
  const answerMap = {};
  answers.forEach((item) => {
    if (item && item.questionId !== undefined) {
      answerMap[String(item.questionId)] = Number(item.score) || 0;
    }
  });

  let rawTotal = 0;
  const rawSubScores = {};
  const subMaxRaw = {};

  // Akumulasi skor mentah dan skor mentah maksimal per aspek/subskala
  questions.forEach((q) => {
    const qId = String(q.id);
    const rawScore = answerMap[qId] ?? 0;
    const weight = Number(q.weight) > 0 ? Number(q.weight) : 1;
    const weightedScore = rawScore * weight;

    rawTotal += weightedScore;

    const aspectKey = q.category ? String(q.category).trim() : "Umum";
    rawSubScores[aspectKey] = (rawSubScores[aspectKey] || 0) + weightedScore;
    subMaxRaw[aspectKey] =
      (subMaxRaw[aspectKey] || 0) + maxOptionScore * weight;
  });

  const subScores = {};
  const subCategories = {};
  let highestMatch = null;
  let totalScore = 0;
  let maxScore = 0;

  // Hitung skor akhir (scaled) dan kategori keparahan untuk setiap subskala
  Object.entries(rawSubScores).forEach(([aspect, sum]) => {
    const multiplier = getAspectMultiplier(aspect, cutoffsList);
    const maxRawForAspect = subMaxRaw[aspect] || 7 * maxOptionScore;
    const isDassAspect = ["depresi", "kecemasan", "stres"].includes(
      aspect.toLowerCase()
    );

    // Untuk 3 subskala standar DASS-21: normalisasi proporsional ke skala (7 soal x maxOptionScore x multiplier)
    // Jika 7 soal berbobot 1, skala 0-3, multiplier 2 -> max = 42, persis sama dengan sum * 2
    const targetSubMax = Math.round(7 * maxOptionScore * multiplier);
    const scaled = isDassAspect
      ? Math.round((sum / maxRawForAspect) * targetSubMax)
      : Math.round(sum * multiplier);

    subScores[aspect] = scaled;
    totalScore += scaled;
    maxScore += isDassAspect
      ? targetSubMax
      : Math.round(maxRawForAspect * multiplier);

    const match = interpretSubscale(aspect, scaled, cutoffsList);
    subCategories[aspect] = match.label;

    // Pilih tingkat keparahan tertinggi (rank terbesar) sebagai status keseluruhan mahasiswa
    if (!highestMatch || match.rank > highestMatch.rank) {
      highestMatch = match;
    }
  });

  // Jika tidak ada subskala yang terhitung, gunakan interpretasi kategori Umum
  const fallbackMatch = interpretSubscale("Umum", totalScore, cutoffsList);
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
    recommendation: getRecommendationByLevel(
      finalMatch.level,
      recommendationsList
    ),
  };
}

/**
 * Membangun tabel referensi norma (Depresi, Kecemasan, Stres) dari `dass_cutoffs`
 * untuk ditampilkan secara dinamis pada halaman informasi & hasil screening mahasiswa.
 *
 * @param {Array|null} [cutoffsList=null] - Daftar aturan cutoff dari database
 * @returns {Array<{ rank: number, severity: string, level: string, depresi: string, kecemasan: string, stres: string }>}
 */
function buildNormTable(cutoffsList = null) {
  const source =
    Array.isArray(cutoffsList) && cutoffsList.length > 0
      ? cutoffsList
      : DEFAULT_DASS_CUTOFFS;

  // 5 peringkat keparahan standar DASS-21: 0 (Normal) s.d. 4 (Sangat Berat)
  const ranks = [0, 1, 2, 3, 4];
  // Helper pemformat teks rentang skor (mis. "0 – 9" atau "≥ 28")
  const formatRange = (row) => {
    if (!row) return "-";
    if (row.maxScore === null || row.maxScore === undefined) {
      return `≥ ${row.minScore}`;
    }
    return `${row.minScore} – ${row.maxScore}`;
  };

  return ranks
    .map((r) => {
      const dep = source.find((c) => c.aspect === "Depresi" && Number(c.rank) === r);
      const anx = source.find((c) => c.aspect === "Kecemasan" && Number(c.rank) === r);
      const str = source.find((c) => c.aspect === "Stres" && Number(c.rank) === r);
      const label = dep?.label || anx?.label || str?.label;
      if (!label) return null;
      return {
        rank: r,
        severity: label,
        level: dep?.level || anx?.level || str?.level || "normal",
        depresi: formatRange(dep),
        kecemasan: formatRange(anx),
        stres: formatRange(str),
      };
    })
    .filter(Boolean);
}

module.exports = {
  loadDassConfigFromDb,
  interpretSubscale,
  getRecommendationByLevel,
  calculateDass21,
  buildNormTable,
};
