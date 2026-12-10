/**
 * ============================================================================
 * FILE: backend/api/index.js
 * FUNGSI: Entry point Vercel Serverless Function untuk backend Express.js.
 *
 * Vercel secara otomatis mengeksekusi file di dalam folder `api/` sebagai
 * Serverless Function dan meneruskan seluruh request HTTP ke aplikasi Express.
 * ============================================================================
 */

const app = require("../server");

module.exports = app;
