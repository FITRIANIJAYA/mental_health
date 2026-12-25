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
const { sequelize, resolveDbConfig, buildSslOptions } = require("../config/db");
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

// Susun data simulasi 21 butir soal DASS-21 lengkap dengan ID berurutan (1 s.d. 21) dan bobot 1
const SAMPLE_QUESTIONS = DASS21_SEED_QUESTIONS.map((q, idx) => ({
  id: idx + 1,
  ...q,
  weight: 1,
}));

// Pengujian 1: Kebijakan kekuatan kata sandi (kosong, spasi, <8 karakter, tanpa angka/huruf, >72 karakter, valid)
test("validatePasswordStrength menolak sandi lemah dan menerima sandi kuat", () => {
  assert.equal(validatePasswordStrength("").valid, false);
  assert.equal(validatePasswordStrength("        ").valid, false);
  assert.equal(validatePasswordStrength("abc1234").valid, false);
  assert.equal(validatePasswordStrength("abcdefgh").valid, false);
  assert.equal(validatePasswordStrength("12345678").valid, false);
  assert.equal(validatePasswordStrength("a".repeat(73) + "1").valid, false);
  assert.equal(validatePasswordStrength("Unhas2026").valid, true);
});

// Pengujian 2: Normalisasi & validasi nomor WhatsApp (format lokal, +62, opsional, karakter ilegal, terlalu pendek)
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

// Pengujian 3: Skor minimum DASS-21 (semua 21 butir dijawab 0 -> seluruh subskala 0, kategori Normal)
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

// Pengujian 4: Skor maksimum DASS-21 (semua 21 butir dijawab 3 -> raw 63, x2 = 126, tiap subskala 42, Sangat Berat)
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

// Pengujian 5: Prinsip worst-case severity (jika hanya 1 subskala Sangat Berat, status akhir ikut Sangat Berat)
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

// Pengujian 6: Batas skor (cutoff) resmi Lovibond & Lovibond (1995) serta struktur 5 baris tabel norma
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

// Pengujian 7: Middleware RBAC menggunakan objek mock req/res/next untuk memastikan isolasi antar peran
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

// Menguji parsing DATABASE_URL dan konfigurasi SSL untuk MySQL Cloud (TiDB Cloud, Aiven, lokal)
test("resolveDbConfig dan buildSslOptions mendukung MySQL Cloud (TiDB, Aiven) serta lokal", () => {
  const tidbCfg = resolveDbConfig({
    DATABASE_URL:
      "mysql://user123:pass%40word@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/mental_health",
  });
  assert.equal(tidbCfg.host, "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
  assert.equal(tidbCfg.port, 4000);
  assert.equal(tidbCfg.database, "mental_health");
  assert.equal(tidbCfg.password, "pass@word");
  assert.equal(buildSslOptions(tidbCfg, {}).rejectUnauthorized, true);

  const aivenCfg = resolveDbConfig({
    DATABASE_URL:
      "mysql://avnadmin:secret@mysql-demo.aivencloud.com:21432/defaultdb?ssl-mode=REQUIRED",
  });
  assert.equal(aivenCfg.database, "defaultdb");
  assert.equal(aivenCfg.sslMode, "REQUIRED");
  assert.equal(buildSslOptions(aivenCfg, {}).rejectUnauthorized, false);

  const localCfg = resolveDbConfig({ DB_HOST: "localhost", DB_NAME: "mental_health_unhas" });
  assert.equal(buildSslOptions(localCfg, {}), undefined);
});

// Tutup pool koneksi Sequelize setelah seluruh tes selesai agar proses Node.js keluar dengan bersih
after(async () => {
  await sequelize.close();
});
