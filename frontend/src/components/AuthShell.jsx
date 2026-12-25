/**
 * ============================================================================
 * FILE: frontend/src/components/AuthShell.jsx
 * FUNGSI: Bingkai dua kolom untuk halaman Login & Registrasi:
 *         panel identitas di kiri (desktop) dan form di kanan.
 * ============================================================================
 */

// Daftar poin keunggulan layanan yang ditampilkan pada panel samping kiri (desktop)
const POINTS = [
  "Instrumen baku DASS-21: Depresi, Kecemasan, dan Stres",
  "Hasil skor otomatis beserta Spider Chart",
  "Data rahasia sesuai persetujuan privasi (Informed Consent)",
];

// Props: `title` (judul panel kiri), `subtitle` (deskripsi singkat), `children` (form login/register)
const AuthShell = ({ title, subtitle, children }) => (
  <div className="w-full max-w-5xl grid lg:grid-cols-[5fr_6fr] bg-white rounded-3xl border border-slate-200/70 shadow-xs overflow-hidden">
    <aside className="hero-banner hidden lg:flex flex-col justify-start p-10 pt-16">
      <p className="text-3xl font-bold leading-tight tracking-tight mb-4">{title}</p>
      <p className="text-sm leading-relaxed mb-8">{subtitle}</p>
      <ul className="space-y-4">
        {POINTS.map((point) => (
          <li key={point} className="flex items-start gap-3 text-sm text-white/90">
            <span className="w-6 h-6 shrink-0 rounded-full bg-white/15 flex items-center justify-center">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
            {point}
          </li>
        ))}
      </ul>
    </aside>
    <div className="p-6 sm:p-10 self-center">{children}</div>
  </div>
);

export default AuthShell;
