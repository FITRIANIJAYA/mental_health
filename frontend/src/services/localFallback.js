/**
 * ============================================================================
 * FILE: frontend/src/services/localFallback.js
 * FUNGSI: Simulasi backend lokal menggunakan `localStorage` browser.
 *
 * File ini berfungsi sebagai cadangan (fallback) otomatis apabila server
 * backend Express/MySQL belum dijalankan. Di dalamnya terdapat:
 * - 21 pertanyaan standar DASS-21 bawaan.
 * - Akun demo mahasiswa & admin bawaan.
 * - Data riwayat dan data agregat anonim awal agar grafik langsung terlihat.
 * - Implementasi lokal untuk login, register, CRUD soal, submit screening,
 *   dan analitik agregat admin.
 * ============================================================================
 */

import { calculateScreeningScore, interpretSubscale } from "../utils/calculateScore";

// Kunci penyimpanan data di localStorage browser
const STORAGE_KEYS = {
  USERS: "mentalcare_users_v4",
  QUESTIONS: "mentalcare_questions_v4",
  RESULTS: "mentalcare_results_v4",
};

// 21 Butir Standar DASS-21 Bahasa Indonesia:
// - Stres (S): No. 1, 6, 8, 11, 12, 14, 18
// - Kecemasan (A): No. 2, 4, 7, 9, 15, 19, 20
// - Depresi (D): No. 3, 5, 10, 13, 16, 17, 21
export const DEFAULT_DASS21_QUESTIONS = [
  { id: "q1", order: 1, category: "Stres", text: "Saya merasa sulit untuk beristirahat dan menenangkan diri.", isActive: true },
  { id: "q2", order: 2, category: "Kecemasan", text: "Saya menyadari rongga/bibir mulut saya terasa kering.", isActive: true },
  { id: "q3", order: 3, category: "Depresi", text: "Saya sama sekali tidak dapat merasakan perasaan positif apa pun.", isActive: true },
  { id: "q4", order: 4, category: "Kecemasan", text: "Saya mengalami kesulitan bernapas (misalnya napas terlalu cepat atau sesak meskipun tidak melakukan aktivitas fisik).", isActive: true },
  { id: "q5", order: 5, category: "Depresi", text: "Saya merasa sulit untuk meningkatkan inisiatif dalam melakukan sesuatu.", isActive: true },
  { id: "q6", order: 6, category: "Stres", text: "Saya cenderung menunjukkan reaksi berlebihan terhadap suatu situasi.", isActive: true },
  { id: "q7", order: 7, category: "Kecemasan", text: "Saya merasakan gemetar (misalnya pada tangan).", isActive: true },
  { id: "q8", order: 8, category: "Stres", text: "Saya merasa telah menghabiskan banyak energi untuk merasa cemas atau tegang.", isActive: true },
  { id: "q9", order: 9, category: "Kecemasan", text: "Saya merasa khawatir dengan situasi di mana saya mungkin menjadi panik dan mempermalukan diri sendiri.", isActive: true },
  { id: "q10", order: 10, category: "Depresi", text: "Saya merasa tidak ada lagi hal yang dapat saya harapkan di masa depan.", isActive: true },
  { id: "q11", order: 11, category: "Stres", text: "Saya merasa diri saya menjadi mudah gelisah.", isActive: true },
  { id: "q12", order: 12, category: "Stres", text: "Saya merasa sulit untuk bersantai.", isActive: true },
  { id: "q13", order: 13, category: "Depresi", text: "Saya merasa sedih, murung, dan tertekan.", isActive: true },
  { id: "q14", order: 14, category: "Stres", text: "Saya sulit untuk bersabar atau tidak dapat memaklumi hal-hal yang menghambat pekerjaan saya.", isActive: true },
  { id: "q15", order: 15, category: "Kecemasan", text: "Saya merasa diri saya hampir menjadi panik.", isActive: true },
  { id: "q16", order: 16, category: "Depresi", text: "Saya merasa tidak mampu antusias terhadap hal apa pun.", isActive: true },
  { id: "q17", order: 17, category: "Depresi", text: "Saya merasa diri saya tidak berharga sebagai seorang manusia.", isActive: true },
  { id: "q18", order: 18, category: "Stres", text: "Saya merasa bahwa diri saya mudah tersinggung atau agak sensitif.", isActive: true },
  { id: "q19", order: 19, category: "Kecemasan", text: "Saya menyadari kerja jantung saya meskipun tidak melakukan aktivitas fisik (misalnya detak jantung meningkat atau berdebar-debar).", isActive: true },
  { id: "q20", order: 20, category: "Kecemasan", text: "Saya merasa takut tanpa alasan yang jelas.", isActive: true },
  { id: "q21", order: 21, category: "Depresi", text: "Saya merasa bahwa hidup ini tidak berarti.", isActive: true },
];

const DEFAULT_USERS = [
  {
    id: "u-mhs-1",
    nim: "2023010001",
    name: "Andi Pratama",
    email: "mahasiswa@kampus.ac.id",
    faculty: "MIPA",
    password: "mahasiswa123",
    role: "mahasiswa",
  },
  {
    id: "u-adm-1",
    name: "Administrator Layanan Konseling",
    email: "admin@mentalcare.id",
    faculty: "Unit Kemahasiswaan",
    password: "admin123",
    role: "admin",
  },
];

const daysAgo = (days) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

// Helper membuat seed hasil lengkap dengan subskala DASS-21 (skor x2)
function makeSeedResult({ id, userId, faculty, dep, anx, str, days, recommendation }) {
  const depMatch = interpretSubscale("Depresi", dep);
  const anxMatch = interpretSubscale("Kecemasan", anx);
  const strMatch = interpretSubscale("Stres", str);
  const highest = [depMatch, anxMatch, strMatch].sort((a, b) => b.rank - a.rank)[0];

  return {
    id,
    userId,
    faculty,
    rawTotalScore: Math.round((dep + anx + str) / 2),
    totalScore: dep + anx + str,
    maxScore: 126,
    rawSubScores: {
      Depresi: Math.round(dep / 2),
      Kecemasan: Math.round(anx / 2),
      Stres: Math.round(str / 2),
    },
    subScores: { Depresi: dep, Kecemasan: anx, Stres: str },
    subCategories: {
      Depresi: depMatch.label,
      Kecemasan: anxMatch.label,
      Stres: strMatch.label,
    },
    category: highest.label,
    level: highest.level,
    recommendation,
    createdAt: daysAgo(days),
  };
}

const DEFAULT_RESULTS = [
  // Riwayat awal mahasiswa (3 sesi untuk Spider Chart)
  makeSeedResult({
    id: "res-1",
    userId: "u-mhs-1",
    faculty: "MIPA",
    dep: 16,
    anx: 14,
    str: 26,
    days: 28,
    recommendation:
      "Terdeteksi tingkat gejala yang tinggi pada aspek Stres. Disarankan menghubungi layanan konseling kampus atau Dosen PA.",
  }),
  makeSeedResult({
    id: "res-2",
    userId: "u-mhs-1",
    faculty: "MIPA",
    dep: 12,
    anx: 10,
    str: 18,
    days: 14,
    recommendation:
      "Terdeteksi indikasi gejala sedang pada aspek Kecemasan. Kelola beban tugas secara bertahap dan jaga kualitas tidur.",
  }),
  makeSeedResult({
    id: "res-3",
    userId: "u-mhs-1",
    faculty: "MIPA",
    dep: 8,
    anx: 6,
    str: 12,
    days: 3,
    recommendation:
      "Seluruh aspek DASS-21 Anda berada pada rentang Normal. Pertahankan pola istirahat yang baik dan manajemen stres yang sehat.",
  }),
  // Data agregat anonim dari berbagai fakultas (untuk Scatter Plot Admin)
  makeSeedResult({ id: "agg-1", userId: "anon-1", faculty: "Teknik", dep: 6, anx: 4, str: 10, days: 24 }),
  makeSeedResult({ id: "agg-2", userId: "anon-2", faculty: "Teknik", dep: 14, anx: 12, str: 20, days: 22 }),
  makeSeedResult({ id: "agg-3", userId: "anon-3", faculty: "Teknik", dep: 10, anx: 8, str: 16, days: 19 }),
  makeSeedResult({ id: "agg-4", userId: "anon-4", faculty: "Kedokteran", dep: 22, anx: 16, str: 28, days: 18 }),
  makeSeedResult({ id: "agg-5", userId: "anon-5", faculty: "Kedokteran", dep: 16, anx: 14, str: 22, days: 16 }),
  makeSeedResult({ id: "agg-6", userId: "anon-6", faculty: "Ekonomi dan Bisnis", dep: 4, anx: 6, str: 8, days: 15 }),
  makeSeedResult({ id: "agg-7", userId: "anon-7", faculty: "Ekonomi dan Bisnis", dep: 12, anx: 8, str: 14, days: 13 }),
  makeSeedResult({ id: "agg-8", userId: "anon-8", faculty: "Hukum", dep: 8, anx: 6, str: 12, days: 12 }),
  makeSeedResult({ id: "agg-9", userId: "anon-9", faculty: "ISIP", dep: 14, anx: 12, str: 18, days: 10 }),
  makeSeedResult({ id: "agg-10", userId: "anon-10", faculty: "Kesehatan Masyarakat", dep: 6, anx: 6, str: 10, days: 9 }),
  makeSeedResult({ id: "agg-11", userId: "anon-11", faculty: "Farmasi", dep: 30, anx: 22, str: 36, days: 7 }),
  makeSeedResult({ id: "agg-12", userId: "anon-12", faculty: "MIPA", dep: 10, anx: 8, str: 16, days: 6 }),
  makeSeedResult({ id: "agg-13", userId: "anon-13", faculty: "Teknik", dep: 24, anx: 18, str: 30, days: 5 }),
  makeSeedResult({ id: "agg-14", userId: "anon-14", faculty: "Kedokteran", dep: 28, anx: 20, str: 34, days: 4 }),
  makeSeedResult({ id: "agg-15", userId: "anon-15", faculty: "Keperawatan", dep: 8, anx: 10, str: 14, days: 2 }),
];

// Helper membaca data dari localStorage; jika belum ada, otomatis diisi dengan data awal (`seed`)
function readStore(key, seed) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(seed));
      return JSON.parse(JSON.stringify(seed));
    }
    return JSON.parse(raw);
  } catch {
    return JSON.parse(JSON.stringify(seed));
  }
}

// Helper menyimpan data (dalam format JSON string) ke localStorage
function writeStore(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Abaikan jika kuota penyimpanan penuh
  }
}

// Mengecek apakah error berasal dari jaringan/server offline (tidak ada `error.response` dari server)
export function isNetworkFallbackError(error) {
  return !error?.response;
}

export const localFallback = {
  // ======================== AUTH ========================
  login({ identifier, password }) {
    const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const idClean = String(identifier || "").trim().toLowerCase();
    const matched = users.find(
      (u) =>
        (u.email?.toLowerCase() === idClean || u.nim?.toLowerCase() === idClean) &&
        u.password === password
    );

    if (!matched) {
      const err = new Error(
        "Email/NIM atau kata sandi tidak sesuai. Periksa kembali kredensial Anda."
      );
      err.isValidation = true;
      throw err;
    }

    const safeUser = { ...matched };
    delete safeUser.password;
    return {
      token: `local-session-token-${matched.id}`,
      user: safeUser,
    };
  },

  register(formData) {
    const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const emailLower = String(formData.email || "").trim().toLowerCase();
    const nimLower = String(formData.nim || "").trim().toLowerCase();

    const exists = users.find(
      (u) =>
        u.email?.toLowerCase() === emailLower ||
        (nimLower && u.nim?.toLowerCase() === nimLower)
    );
    if (exists) {
      const err = new Error(
        "NIM atau email tersebut sudah terdaftar. Silakan gunakan data lain atau langsung masuk."
      );
      err.isValidation = true;
      throw err;
    }

    const newUser = {
      id: `u-mhs-${Date.now()}`,
      nim: formData.nim.trim(),
      name: formData.name.trim(),
      email: formData.email.trim(),
      faculty: formData.faculty.trim(),
      password: formData.password,
      role: "mahasiswa",
    };

    users.push(newUser);
    writeStore(STORAGE_KEYS.USERS, users);

    return {
      message: "Registrasi berhasil! Silakan masuk menggunakan akun baru Anda.",
      isLocalMode: true,
    };
  },

  // ======================== QUESTIONS ========================
  getAllQuestions() {
    const questions = readStore(STORAGE_KEYS.QUESTIONS, DEFAULT_DASS21_QUESTIONS);
    return [...questions].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },

  getActiveQuestions() {
    return this.getAllQuestions().filter((q) => q.isActive !== false);
  },

  createQuestion(payload) {
    const questions = readStore(STORAGE_KEYS.QUESTIONS, DEFAULT_DASS21_QUESTIONS);
    const newQ = {
      id: `q-${Date.now()}`,
      text: payload.text,
      category: payload.category || "Stres",
      order: Number(payload.order) || questions.length + 1,
      isActive: payload.isActive !== undefined ? payload.isActive : true,
    };
    questions.push(newQ);
    writeStore(STORAGE_KEYS.QUESTIONS, questions);
    return newQ;
  },

  updateQuestion(id, payload) {
    const questions = readStore(STORAGE_KEYS.QUESTIONS, DEFAULT_DASS21_QUESTIONS);
    const updated = questions.map((q) =>
      String(q._id || q.id) === String(id)
        ? {
            ...q,
            text: payload.text ?? q.text,
            category: payload.category ?? q.category,
            order: payload.order !== undefined ? Number(payload.order) : q.order,
            isActive:
              payload.isActive !== undefined ? payload.isActive : q.isActive,
          }
        : q
    );
    writeStore(STORAGE_KEYS.QUESTIONS, updated);
    return updated.find((q) => String(q._id || q.id) === String(id));
  },

  deleteQuestion(id) {
    const questions = readStore(STORAGE_KEYS.QUESTIONS, DEFAULT_DASS21_QUESTIONS);
    const filtered = questions.filter((q) => String(q._id || q.id) !== String(id));
    writeStore(STORAGE_KEYS.QUESTIONS, filtered);
    return { deleted: true, id };
  },

  // ======================== SCREENING ========================
  submitScreening(answers, currentUser) {
    const activeQuestions = this.getActiveQuestions();
    const calculated = calculateScreeningScore(activeQuestions, answers);

    const newResult = {
      id: `res-${Date.now()}`,
      userId: currentUser?.id || "u-mhs-1",
      faculty: currentUser?.faculty || "MIPA",
      ...calculated,
      answersCount: answers.length,
      createdAt: new Date().toISOString(),
    };

    const allResults = readStore(STORAGE_KEYS.RESULTS, DEFAULT_RESULTS);
    allResults.unshift(newResult);
    writeStore(STORAGE_KEYS.RESULTS, allResults);

    return newResult;
  },

  getUserHistory(currentUser) {
    const allResults = readStore(STORAGE_KEYS.RESULTS, DEFAULT_RESULTS);
    const uid = currentUser?.id;
    return allResults
      .filter((r) => (uid ? r.userId === uid : r.userId === "u-mhs-1"))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  getResultById(resultId) {
    const allResults = readStore(STORAGE_KEYS.RESULTS, DEFAULT_RESULTS);
    return allResults.find((r) => String(r._id || r.id) === String(resultId)) || null;
  },

  // ======================== ADMIN ANALYTICS ========================
  // Daftar nama contoh untuk data seed anon-1..anon-15 pada mode fallback lokal
  _resolveUserInfo(userId, users = []) {
    const found = users.find((u) => u.id === userId);
    if (found) {
      return {
        userName: found.name || "Mahasiswa",
        nim: found.nim || "-",
        email: found.email || "-",
      };
    }
    const seedNames = {
      "anon-1": { userName: "Budi Santoso", nim: "D121221001" },
      "anon-2": { userName: "Rizky Ramadhan", nim: "D121221014" },
      "anon-3": { userName: "Nadia Putri", nim: "D121231008" },
      "anon-4": { userName: "Siti Rahmawati", nim: "C011221022" },
      "anon-5": { userName: "Muhammad Fajri", nim: "C011231019" },
      "anon-6": { userName: "Dewi Lestari", nim: "A021221005" },
      "anon-7": { userName: "Arief Hidayat", nim: "A021231011" },
      "anon-8": { userName: "Putri Maharani", nim: "B011221033" },
      "anon-9": { userName: "Ahmad Fauzan", nim: "E011221007" },
      "anon-10": { userName: "Nurul Hikmah", nim: "K011221041" },
      "anon-11": { userName: "Farah Diba", nim: "N011221018" },
      "anon-12": { userName: "Hendra Wijaya", nim: "H071221029" },
      "anon-13": { userName: "Taufik Ismail", nim: "D121211044" },
      "anon-14": { userName: "Ayu Lestari", nim: "C011211052" },
      "anon-15": { userName: "Rina Oktaviani", nim: "R011221016" },
    };
    const fallback = seedNames[userId];
    return {
      userName: fallback?.userName || "Mahasiswa",
      nim: fallback?.nim || "-",
      email: "-",
    };
  },

  getAdminSummary() {
    const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const results = readStore(STORAGE_KEYS.RESULTS, DEFAULT_RESULTS);
    const activeQuestions = this.getActiveQuestions();

    const uniqueParticipantIds = new Set([
      ...users.filter((u) => u.role === "mahasiswa").map((u) => u.id),
      ...results.map((r) => r.userId),
    ]);

    const highRiskCount = results.filter((r) => {
      const cat = String(r.category || "").toLowerCase();
      return cat.includes("berat") || cat.includes("tinggi") || cat.includes("sedang");
    }).length;

    const recentParticipants = [...results]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map((r) => {
        const info = this._resolveUserInfo(r.userId, users);
        return {
          id: r.id,
          userName: info.userName,
          nim: info.nim,
          email: info.email,
          faculty: r.faculty || "Lainnya",
          totalScore: Number(r.totalScore) || 0,
          category: r.category || "Normal",
          createdAt: r.createdAt,
        };
      });

    return {
      totalStudents: uniqueParticipantIds.size,
      totalScreenings: results.length,
      totalQuestions: activeQuestions.length,
      highRiskCount,
      recentParticipants,
    };
  },

  getAggregateAnalytics({ faculty } = {}) {
    const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const allResults = readStore(STORAGE_KEYS.RESULTS, DEFAULT_RESULTS);
    const filtered =
      faculty && faculty !== "ALL"
        ? allResults.filter(
            (r) => String(r.faculty || "").toLowerCase() === faculty.toLowerCase()
          )
        : allResults;

    const categoryOrder = ["Normal", "Ringan", "Sedang", "Berat", "Sangat Berat"];
    const categoryMap = {};
    filtered.forEach((r) => {
      const cat = r.category || "Normal";
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    });

    const categoryDistribution = categoryOrder
      .filter((cat) => categoryMap[cat] > 0)
      .map((cat) => ({ category: cat, count: categoryMap[cat] }));

    Object.entries(categoryMap).forEach(([cat, count]) => {
      if (!categoryOrder.includes(cat)) {
        categoryDistribution.push({ category: cat, count });
      }
    });

    const facultyMap = {};
    filtered.forEach((r) => {
      const fac = r.faculty || "Lainnya";
      if (!facultyMap[fac]) {
        facultyMap[fac] = { faculty: fac, count: 0, scoreSum: 0 };
      }
      facultyMap[fac].count += 1;
      facultyMap[fac].scoreSum += Number(r.totalScore) || 0;
    });

    const facultyDistribution = Object.values(facultyMap)
      .map((item) => ({
        faculty: item.faculty,
        count: item.count,
        avgScore: item.count > 0 ? item.scoreSum / item.count : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Titik data anonim (tanpa nama/NIM) untuk Scatter Plot per Kategori
    const chronological = [...filtered].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );
    const scatterPoints = chronological.map((r, index) => ({
      sessionIndex: index + 1,
      faculty: r.faculty || "Lainnya",
      totalScore: Number(r.totalScore) || 0,
      category: r.category || "Normal",
      subScores: r.subScores || {
        Depresi: 0,
        Kecemasan: 0,
        Stres: 0,
      },
      subCategories: r.subCategories || {
        Depresi: interpretSubscale("Depresi", r.subScores?.Depresi ?? 0).label,
        Kecemasan: interpretSubscale("Kecemasan", r.subScores?.Kecemasan ?? 0).label,
        Stres: interpretSubscale("Stres", r.subScores?.Stres ?? 0).label,
      },
      createdAt: r.createdAt,
    }));

    const participants = [...filtered]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => {
        const info = this._resolveUserInfo(r.userId, users);
        const subScores = r.subScores || { Depresi: 0, Kecemasan: 0, Stres: 0 };
        const subCategories = r.subCategories || {
          Depresi: interpretSubscale("Depresi", subScores.Depresi ?? 0).label,
          Kecemasan: interpretSubscale("Kecemasan", subScores.Kecemasan ?? 0).label,
          Stres: interpretSubscale("Stres", subScores.Stres ?? 0).label,
        };
        return {
          id: r.id,
          userId: r.userId,
          userName: info.userName,
          nim: info.nim,
          email: info.email,
          faculty: r.faculty || "Lainnya",
          totalScore: Number(r.totalScore) || 0,
          category: r.category || "Normal",
          subScores,
          subCategories,
          createdAt: r.createdAt,
        };
      });

    const uniqueParticipants = new Set(filtered.map((r) => r.userId)).size;

    return {
      categoryDistribution,
      facultyDistribution,
      scatterPoints,
      participants,
      totalParticipants: uniqueParticipants,
      totalScreenings: filtered.length,
    };
  },
};
