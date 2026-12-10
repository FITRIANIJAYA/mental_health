/**
 * ============================================================================
 * FILE: frontend/src/components/BrandLogo.jsx
 * FUNGSI: Komponen ikon logo resmi MentalCare dalam format SVG vektor.
 *
 * Menerima prop `size` ("sm" | "md" | "lg") dan `className` opsional.
 * Menggunakan hook `useId()` dari React agar ID gradasi SVG selalu unik
 * meskipun komponen logo dirender berkali-kali di halaman yang sama
 * (misalnya di Navbar dan Footer sekaligus).
 * ============================================================================
 */

import { useId } from "react";

// Pemetaan ukuran logo ke class lebar & tinggi Tailwind CSS
const SIZE_MAP = {
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-14 h-14",
};

const BrandLogo = ({ size = "md", className = "" }) => {
  // Membuat ID unik untuk definisi linearGradient SVG agar tidak bentrok
  const uid = useId();
  const gradId = `mcLogoGrad-${uid}`;
  const glowId = `mcInnerGlow-${uid}`;
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <div
      className={`${sizeClass} shrink-0 inline-flex items-center justify-center rounded-xl shadow-sm ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="4"
            y1="4"
            x2="44"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0f766e" />
            <stop offset="55%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient
            id={glowId}
            x1="12"
            y1="8"
            x2="36"
            y2="40"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Background Emblem */}
        <rect width="48" height="48" rx="13" fill={`url(#${gradId})`} />
        <rect
          x="1.5"
          y="1.5"
          width="45"
          height="45"
          rx="11.5"
          stroke={`url(#${glowId})`}
          strokeWidth="1.5"
        />

        {/* Minimalist Care Heart Outline */}
        <path
          d="M24 37.2C23.55 37.2 23.12 37.04 22.78 36.74C16.24 31.02 11.5 26.55 11.5 20.6C11.5 16.05 15.02 12.6 19.35 12.6C21.52 12.6 23.18 13.52 24 14.78C24.82 13.52 26.48 12.6 28.65 12.6C32.98 12.6 36.5 16.05 36.5 20.6C36.5 26.55 31.76 31.02 25.22 36.74C24.88 37.04 24.45 37.2 24 37.2Z"
          fill="#ffffff"
          fillOpacity="0.16"
          stroke="#ffffff"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Calm Wellness Pulse Line */}
        <path
          d="M15.8 23.2H19.4L21.6 19.2L25.2 27.2L27.8 21.8L29.4 23.2H32.2"
          stroke="#ffffff"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export default BrandLogo;
