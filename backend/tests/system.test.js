/**
 * ============================================================================
 * FILE: backend/tests/system.test.js
 * FUNGSI: Pengujian otomatis (automated unit & RBAC tests) memakai built-in
 *         `node:test` + `node:assert/strict` (tanpa dependensi tambahan).
 *
 * Menjalankan tes: `npm test` di folder `backend/`
 * ============================================================================
 */

const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const { sequelize } = require("../config/db");
const {
  validatePasswordStrength,
  normalizeWhatsapp,
} = require("../config/auth");
const {
  calculateDass21,
  interpretSubscale,
  buildNormTable,
} = require("../utils/dass21Calculator");
const {
  DASS21_SEED_QUESTIONS,
  DEFAULT_DASS_CUTOFFS,
  DEFAULT_RECOMMENDATIONS,
} = require("../seed");
const roleMiddleware = require("../middleware/roleMiddleware");

const SAMPLE_QUESTIONS = DASS21_SEED_QUESTIONS.map((q, idx) => ({
  id: idx + 1,
  ...q,
  weight: 1,
}));

test("validatePasswordStrength menolak sandi lemah dan menerima sandi kuat", () => {
  assert.equal(validatePasswordStrength("").valid, false);
  assert.equal(validatePasswordStrength("        ").valid, false);
  assert.equal(validatePasswordStrength("abc1234").valid, false);
  assert.equal(validatePasswordStrength("abcdefgh").valid, false);
  assert.equal(validatePasswordStrength("12345678").valid, false);
  assert.equal(validatePasswordStrength("a".repeat(73) + "1").valid, false);
  assert.equal(validatePasswordStrength("Unhas2026").valid, true);
});

test("normalizeWhatsapp menerima format lokal & internasional dan menolak input rusak", () => {
  assert.deepEqual(normalizeWhatsapp("0812-3456-7890", { required: true }), {
    valid: true,
    value: "081234567890",
  });
  assert.deepEqual(normalizeWhatsapp("+62 812 3456 7890", { required: true }), {
    valid: true,
    value: "6281234567890",
  });
  assert.equal(normalizeWhatsapp("", { required: true }).valid, false);
  assert.equal(normalizeWhatsapp("", { required: false }).valid, true);
  assert.equal(normalizeWhatsapp("0812abc", { required: true }).valid, false);
  assert.equal(normalizeWhatsapp("12345", { required: true }).valid, false);
});

test("calculateDass21 menghitung skor Normal (semua jawaban 0)", () => {
  const answers = SAMPLE_QUESTIONS.map((q) => ({ questionId: q.id, score: 0 }));
  const res = calculateDass21(SAMPLE_QUESTIONS, answers, {
    cutoffs: DEFAULT_DASS_CUTOFFS,
    recommendations: DEFAULT_RECOMMENDATIONS,
    maxOptionScore: 3,
  });

  assert.equal(res.rawTotalScore, 0);
  assert.equal(res.totalScore, 0);
  assert.equal(res.maxScore, 126);
  assert.equal(res.category, "Normal");
  assert.equal(res.level, "normal");
  assert.deepEqual(res.subScores, { Stres: 0, Kecemasan: 0, Depresi: 0 });
});

test("calculateDass21 menghitung skor Sangat Berat (semua jawaban 3 -> 42 per subskala, total 126)", () => {
  const answers = SAMPLE_QUESTIONS.map((q) => ({ questionId: q.id, score: 3 }));
  const res = calculateDass21(SAMPLE_QUESTIONS, answers, {
    cutoffs: DEFAULT_DASS_CUTOFFS,
    recommendations: DEFAULT_RECOMMENDATIONS,
    maxOptionScore: 3,
  });

  assert.equal(res.rawTotalScore, 63);
  assert.equal(res.totalScore, 126);
  assert.equal(res.maxScore, 126);
  assert.equal(res.category, "Sangat Berat");
  assert.equal(res.level, "extremely_severe");
  assert.deepEqual(res.subScores, { Stres: 42, Kecemasan: 42, Depresi: 42 });
});

test("calculateDass21 memilih tingkat keparahan tertinggi antar subskala", () => {
  // Hanya Depresi dijawab 2 semua (raw 14 -> x2 = 28 -> Sangat Berat), lainnya 0 (Normal)
  const answers = SAMPLE_QUESTIONS.map((q) => ({
    questionId: q.id,
    score: q.category === "Depresi" ? 2 : 0,
  }));
  const res = calculateDass21(SAMPLE_QUESTIONS, answers, {
    cutoffs: DEFAULT_DASS_CUTOFFS,
    recommendations: DEFAULT_RECOMMENDATIONS,
    maxOptionScore: 3,
  });

  assert.equal(res.subScores.Depresi, 28);
  assert.equal(res.subScores.Kecemasan, 0);
  assert.equal(res.subScores.Stres, 0);
  assert.equal(res.subCategories.Depresi, "Sangat Berat");
  assert.equal(res.subCategories.Kecemasan, "Normal");
  assert.equal(res.category, "Sangat Berat");
  assert.equal(res.level, "extremely_severe");
  assert.equal(res.totalScore, 28);
});

test("interpretSubscale dan buildNormTable mengikuti aturan cutoff resmi DASS-21", () => {
  assert.equal(interpretSubscale("Depresi", 9, DEFAULT_DASS_CUTOFFS).label, "Normal");
  assert.equal(interpretSubscale("Depresi", 10, DEFAULT_DASS_CUTOFFS).label, "Ringan");
  assert.equal(interpretSubscale("Kecemasan", 15, DEFAULT_DASS_CUTOFFS).label, "Berat");
  assert.equal(interpretSubscale("Stres", 34, DEFAULT_DASS_CUTOFFS).label, "Sangat Berat");

  const table = buildNormTable(DEFAULT_DASS_CUTOFFS);
  assert.equal(table.length, 5);
  assert.equal(table[0].severity, "Normal");
  assert.equal(table[4].severity, "Sangat Berat");
});

test("roleMiddleware menyamarkan akses tidak berwenang sebagai HTTP 404 dan mengizinkan peran sah", () => {
  const adminOnly = roleMiddleware(["admin"]);

  // 1. Mahasiswa mencoba akses rute admin -> 404
  let statusCode = 200;
  let body = null;
  let nextCalled = false;
  adminOnly(
    {
      user: { id: 2, role: "mahasiswa" },
      method: "GET",
      originalUrl: "/api/admin/users",
      headers: {},
    },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    },
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 404);
  assert.equal(body.success, false);

  // 2. Unit Kemahasiswaan mencoba akses rute admin -> 404
  statusCode = 200;
  nextCalled = false;
  adminOnly(
    {
      user: { id: 3, role: "unit_kemahasiswaan" },
      method: "GET",
      originalUrl: "/api/admin/users",
      headers: {},
    },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    },
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 404);

  // 3. Admin sah -> lolos next()
  nextCalled = false;
  adminOnly(
    {
      user: { id: 1, role: "admin" },
      method: "GET",
      originalUrl: "/api/admin/users",
      headers: {},
    },
    {
      status() {
        return this;
      },
      json() {
        return this;
      },
    },
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, true);
});

after(async () => {
  await sequelize.close();
});
