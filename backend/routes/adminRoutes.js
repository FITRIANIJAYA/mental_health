/**
 * ============================================================================
 * FILE: backend/routes/adminRoutes.js
 * FUNGSI: Daftar endpoint khusus Administrator Sistem (`/api/admin`).
 *
 * Hak akses strictly `roleMiddleware(["admin"])`:
 * - Ringkasan tata kelola sistem (akun, fakultas, aktivitas keamanan).
 * - CRUD Akun Pengguna (`users`: Mahasiswa, Unit Kemahasiswaan, Admin).
 * - CRUD Master Data Fakultas (`faculties`).
 * - Pemantauan Log Aktivitas & Keamanan (`audit_logs`).
 * - TIDAK mengelola instrumen psikologis DASS-21 maupun jawaban screening pribadi.
 * ============================================================================
 */

const express = require("express");
const adminController = require("../controllers/adminController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Terapkan autentikasi JWT & otorisasi khusus peran "admin" pada seluruh rute di bawah ini
router.use(authMiddleware, roleMiddleware(["admin"]));

// 1. Ringkasan Tata Kelola Sistem (statistik akun, fakultas, audit log — tanpa data klinis screening)
router.get("/system-summary", adminController.getSystemSummary);

// 2. CRUD Akun Pengguna (`users`: mahasiswa, unit_kemahasiswaan, admin)
router.get("/users", adminController.getUsers); // Daftar & pencarian akun pengguna
router.post("/users", adminController.createUser); // Tambah akun pengguna baru
router.put("/users/:id", adminController.updateUser); // Ubah data/peran/password akun
router.delete("/users/:id", adminController.deleteUser); // Hapus akun pengguna

// 3. CRUD Master Data Fakultas (`faculties`)
router.get("/faculties", adminController.getFaculties); // Daftar seluruh fakultas
router.post("/faculties", adminController.createFaculty); // Tambah fakultas baru
router.put("/faculties/:id", adminController.updateFaculty); // Ubah nama/kode/status fakultas
router.delete("/faculties/:id", adminController.deleteFaculty); // Hapus fakultas

// 4. Log Aktivitas & Keamanan (`audit_logs`) — hanya baca (read-only)
router.get("/audit-logs", adminController.getAuditLogs);

module.exports = router;
