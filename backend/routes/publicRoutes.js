/**
 * ============================================================================
 * FILE: backend/routes/publicRoutes.js
 * FUNGSI: Endpoint publik (hanya baca / read-only) untuk memuat daftar fakultas
 *         aktif dan info norma acuan DASS-21 dari database MySQL.
 * ============================================================================
 */

const express = require("express");
const Faculty = require("../models/Faculty");
const { loadDassConfigFromDb, buildNormTable } = require("../utils/dass21Calculator");

const router = express.Router();

// GET /api/public/faculties — daftar fakultas aktif untuk form registrasi & filter
router.get("/faculties", async (req, res) => {
  try {
    const faculties = await Faculty.findAll({
      where: { isActive: true },
      order: [["id", "ASC"]],
      attributes: ["id", "code", "name"],
    });
    return res.status(200).json({
      success: true,
      data: faculties,
    });
  } catch (error) {
    console.error("Error getPublicFaculties:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat daftar fakultas.",
    });
  }
});

// GET /api/public/dass-info — info pilihan skor & tabel norma DASS-21 (read-only)
router.get("/dass-info", async (req, res) => {
  try {
    const config = await loadDassConfigFromDb();
    return res.status(200).json({
      success: true,
      data: {
        options: config.options.map((o) => ({
          id: o.id,
          value: o.score,
          score: o.score,
          label: o.label,
          order: o.order,
        })),
        normTable: buildNormTable(config.cutoffs),
      },
    });
  } catch (error) {
    console.error("Error getPublicDassInfo:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal memuat informasi instrumen DASS-21.",
    });
  }
});

module.exports = router;
