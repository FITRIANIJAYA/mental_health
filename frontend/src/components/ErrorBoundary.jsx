/**
 * ============================================================================
 * FILE: frontend/src/components/ErrorBoundary.jsx
 * FUNGSI: Pelindung global React agar error tak terduga tidak menyebabkan
 *         layar putih kosong (blank screen), melainkan tampilan pemulihan.
 * ============================================================================
 */

import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    // State penanda apakah ada komponen anak yang mengalami error saat render
    this.state = { hasError: false };
  }

  // Lifecycle React: memperbarui state agar render berikutnya menampilkan UI pemulihan
  static getDerivedStateFromError() {
    return { hasError: true };
  }

  // Lifecycle React: mencatat detail error ke konsol untuk keperluan debugging
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  // Handler tombol pemulihan untuk memuat ulang halaman browser
  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6 py-12">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 font-bold text-xl">
              !
            </div>
            <h1 className="text-xl font-bold text-slate-800 mb-2">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              Maaf, terjadi kesalahan tak terduga saat memuat halaman ini.
              Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
