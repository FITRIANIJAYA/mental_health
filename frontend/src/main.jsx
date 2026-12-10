/**
 * ============================================================================
 * FILE: frontend/src/main.jsx
 * FUNGSI: Titik masuk utama (entry point) aplikasi React.
 *
 * File ini mengambil elemen `<div id="root">` dari `index.html`, lalu
 * merender komponen utama `<App />` di dalam `<StrictMode>` agar React
 * membantu mendeteksi potensi bug selama proses pengembangan.
 * ============================================================================
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css"; // Memuat gaya global & konfigurasi Tailwind CSS
import App from "./App.jsx"; // Komponen akar yang mengatur seluruh routing halaman

// Pasang (mount) aplikasi React ke elemen DOM dengan id="root"
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);