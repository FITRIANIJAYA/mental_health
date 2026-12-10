/**
 * ============================================================================
 * FILE: frontend/src/components/Footer.jsx
 * FUNGSI: Komponen bagian bawah halaman (footer) yang tampil di halaman Guest
 *         dan halaman Mahasiswa.
 *
 * Menampilkan identitas singkat MentalCare, tautan navigasi cepat, catatan
 * privasi & disclaimer bahwa screening bukan diagnosis klinis, serta hak cipta.
 * ============================================================================
 */

import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";

const Footer = () => {
  // Mengambil tahun berjalan otomatis untuk teks hak cipta
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Kolom 1: Identitas Sistem */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <BrandLogo size="sm" />
              <span className="text-base font-bold text-slate-800 tracking-tight">
                MentalCare
              </span>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              Platform screening kesehatan mental mahasiswa sebagai
              upaya deteksi dini yang aman, mudah diakses, dan menjaga kerahasiaan data.
            </p>
          </div>

          {/* Kolom 2: Navigasi Cepat */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider mb-3">
              Navigasi
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/" className="hover:text-teal-600 transition">
                  Halaman Utama
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-teal-600 transition">
                  Masuk Akun
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-teal-600 transition">
                  Registrasi Mahasiswa
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Catatan Privasi & Disclaimer */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider mb-3">
              Catatan Penting
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
              Hasil screening ini merupakan langkah deteksi dini mandiri,
              bukan pengganti diagnosis klinis profesional. Seluruh data jawaban dijaga
              kerahasiaannya.
            </p>
          </div>
        </div>

        {/* Garis Bawah & Hak Cipta */}
        <div className="border-t border-slate-100 mt-8 pt-6 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-400">
          <p>&copy; {currentYear} Sistem Screening Kesehatan Mental Mahasiswa.</p>
          <p>MentalCare &bull; Deteksi Dini Mandiri</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;