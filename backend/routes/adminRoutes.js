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

router.use(authMiddleware, roleMiddleware(["admin"]));

// 1. Ringkasan Tata Kelola Sistem (tanpa data klinis screening)
router.get("/system-summary", adminController.getSystemSummary);

// 2. CRUD Akun Pengguna (`users`: mahasiswa, unit_kemahasiswaan, admin)
router.get("/users", adminController.getUsers);
router.post("/users", adminController.createUser);
router.put("/users/:id", adminController.updateUser);
router.delete("/users/:id", adminController.deleteUser);

// 3. CRUD Master Data Fakultas (`faculties`)
router.get("/faculties", adminController.getFaculties);
router.post("/faculties", adminController.createFaculty);
router.put("/faculties/:id", adminController.updateFaculty);
router.delete("/faculties/:id", adminController.deleteFaculty);

// 4. Log Aktivitas & Keamanan (`audit_logs`)
router.get("/audit-logs", adminController.getAuditLogs);

module.exports = router;
