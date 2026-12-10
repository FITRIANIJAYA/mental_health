/**
 * ============================================================================
 * FILE: frontend/src/pages/mahasiswa/TestScreeningPage.jsx
 * FUNGSI: Halaman pengerjaan kuesioner screening DASS-21 oleh Mahasiswa.
 *
 * Memiliki 3 tahapan tampilan (diatur oleh state `step`):
 * 1. "intro"       : Petunjuk pengisian & aturan perhitungan skor DASS-21.
 * 2. "quiz"        : Pengisian pertanyaan satu per satu dengan progress bar,
 *                    tombol Sebelumnya/Berikutnya, dan peta nomor soal cepat.
 * 3. "calculating" : Layar transisi saat jawaban dikirim ke server untuk
 *                    dihitung, lalu otomatis berpindah ke halaman Hasil (`/mahasiswa/hasil`).
 * ============================================================================
 */

import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import screeningService from "../../services/screeningService";
import { DASS21_OPTIONS } from "../../utils/calculateScore";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

const TestScreeningPage = () => {
  const navigate = useNavigate();

  // State tahapan alur: 'intro' -> 'quiz' -> 'calculating' -> pindah ke '/mahasiswa/hasil'
  const [step, setStep] = useState("intro");
  const [questions, setQuestions] = useState([]); // Daftar pertanyaan aktif dari server
  const [answers, setAnswers] = useState({}); // Peta jawaban { [idPertanyaan]: skor (0..3) }
  const [currentIndex, setCurrentIndex] = useState(0); // Indeks soal yang sedang dibuka
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Ambil daftar pertanyaan aktif dari backend saat halaman pertama kali dimuat
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const data = await screeningService.getQuestions();
        setQuestions(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Gagal memuat pertanyaan screening:", error);
        setErrorMsg(
          "Gagal memuat daftar pertanyaan kuesioner. Silakan muat ulang halaman."
        );
      } finally {
        setLoadingQuestions(false);
      }
    };

    fetchQuestions();
  }, []);

  // Variabel turunan untuk menampilkan soal saat ini dan persentase progres
  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  // Menyimpan skor (0-3) yang dipilih mahasiswa untuk pertanyaan tertentu
  const handleSelectOption = (questionId, value) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: value,
    }));
    if (errorMsg) setErrorMsg("");
  };

  // Mengirim seluruh jawaban ke server untuk dikalkulasi, lalu pindah ke halaman hasil
  const handleSubmitKuesioner = async () => {
    if (answeredCount < totalQuestions) {
      setErrorMsg(
        `Harap lengkapi seluruh pertanyaan (${answeredCount}/${totalQuestions} terjawab).`
      );
      return;
    }

    setErrorMsg("");
    setStep("calculating");

    try {
      const formattedAnswers = questions.map((q) => ({
        questionId: q._id || q.id,
        score: answers[q._id || q.id],
      }));

      const resultData = await screeningService.submitScreening(formattedAnswers);

      // Jeda singkat agar tahap "Kalkulasi Skor" terlihat jelas sesuai Flowchart
      setTimeout(() => {
        navigate("/mahasiswa/hasil", {
          state: { result: resultData },
          replace: true,
        });
      }, 900);
    } catch (error) {
      console.error("Gagal mengirim jawaban screening:", error);
      setStep("quiz");
      setErrorMsg(
        error.response?.data?.message ||
          "Terjadi kesalahan saat menghitung skor. Silakan coba kirim ulang."
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
        {/* Tombol kembali ke Dashboard Mahasiswa */}
        <div className="mb-6">
          <Link
            to="/mahasiswa/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-600 transition"
          >
            <span>&larr;</span>
            <span>Kembali ke Dashboard Mahasiswa</span>
          </Link>
        </div>

        {/* ============================================================ */}
        {/* TAHAP 1: MENU TEST SCREENING (Panduan Sebelum Mulai)         */}
        {/* ============================================================ */}
        {step === "intro" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-10 shadow-xs">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 mb-4">
              Menu Test Screening &bull; Instrumen DASS-21
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-3">
              Kuesioner Screening Kesehatan Mental
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
              Kuesioner ini mengacu pada{" "}
              <strong>Depression Anxiety Stress Scale 21 (DASS-21)</strong>{" "}
              (Lovibond &amp; Lovibond, 1995) untuk mengukur indikasi tingkat
              stres, kecemasan, dan depresi berdasarkan pengalaman Anda selama{" "}
              <strong>satu minggu (7 hari) terakhir</strong>. Tidak ada jawaban
              benar atau salah.
            </p>

            {/* Panduan Pengisian */}
            <div className="bg-slate-50 rounded-xl border border-slate-200/70 p-5 mb-6 space-y-3">
              <h2 className="text-sm font-bold text-slate-800">
                Petunjuk Pengisian &amp; Kalkulasi Skor DASS-21:
              </h2>
              <ul className="text-sm text-slate-600 space-y-2 list-disc list-inside">
                <li>
                  Total pertanyaan aktif:{" "}
                  <strong>
                    {loadingQuestions ? "Memuat..." : `${totalQuestions} butir`}
                  </strong>{" "}
                  (7 butir Depresi, 7 butir Kecemasan, dan 7 butir Stres).
                </li>
                <li>
                  Pilih skala <strong>0 sampai 3</strong> sesuai frekuensi yang
                  Anda alami dalam 7 hari terakhir.
                </li>
                <li>
                  Sesuai protokol DASS-21, jumlah skor mentah tiap subskala akan{" "}
                  <strong>dikalikan 2</strong> secara otomatis oleh sistem untuk
                  menentukan kategori (Normal, Ringan, Sedang, Berat, Sangat
                  Berat).
                </li>
                <li>
                  Hasil screening bersifat rahasia dan merupakan deteksi awal,
                  bukan pengganti diagnosis klinis profesional.
                </li>
              </ul>
            </div>

            {errorMsg && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setStep("quiz")}
                disabled={loadingQuestions || totalQuestions === 0}
                className="px-8 py-3.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 shadow-xs transition cursor-pointer"
              >
                {loadingQuestions
                  ? "Menyiapkan Kuesioner..."
                  : totalQuestions === 0
                  ? "Pertanyaan Belum Tersedia"
                  : "Mulai Isi Kuesioner"}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAHAP 2: ISI KUESIONER                                       */}
        {/* ============================================================ */}
        {step === "quiz" && currentQuestion && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
            {/* Bar Progres Pengisian */}
            <div className="mb-6">
              <div className="flex justify-between items-center text-xs font-semibold text-slate-500 mb-2">
                <span>
                  Pertanyaan {currentIndex + 1} dari {totalQuestions}
                </span>
                <span>
                  {answeredCount}/{totalQuestions} Terjawab ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Teks Pertanyaan */}
            <div className="mb-6">
              {currentQuestion.category && (
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md mb-2">
                  Aspek: {currentQuestion.category}
                </span>
              )}
              <h2 className="text-lg sm:text-xl font-bold text-slate-800 leading-snug">
                {currentIndex + 1}.{" "}
                {currentQuestion.text || currentQuestion.questionText}
              </h2>
            </div>

            {/* Pilihan Jawaban */}
            <div className="space-y-3 mb-7">
              {(currentQuestion.options || DASS21_OPTIONS).map((opt) => {
                const qId = currentQuestion._id || currentQuestion.id;
                const isSelected = answers[qId] === opt.value;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectOption(qId, opt.value)}
                    className={`w-full text-left p-4 rounded-xl border transition flex items-center gap-3.5 cursor-pointer ${
                      isSelected
                        ? "border-teal-600 bg-teal-50/70 text-teal-900 font-semibold shadow-2xs"
                        : "border-slate-200 hover:border-teal-300 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "border-teal-600 bg-teal-600"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-white" />
                      )}
                    </span>
                    <span className="text-sm sm:text-base">
                      <span className="text-xs font-bold text-slate-400 mr-2">
                        [{opt.value}]
                      </span>
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
                {errorMsg}
              </div>
            )}

            {/* Navigasi Nomor Soal (Sebelumnya / Berikutnya / Kirim) */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentIndex === 0}
                className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 transition cursor-pointer"
              >
                &larr; Sebelumnya
              </button>

              {currentIndex < totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((prev) =>
                      Math.min(totalQuestions - 1, prev + 1)
                    )
                  }
                  disabled={
                    answers[currentQuestion._id || currentQuestion.id] ===
                    undefined
                  }
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 transition cursor-pointer"
                >
                  Berikutnya &rarr;
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitKuesioner}
                  disabled={answeredCount < totalQuestions}
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 shadow-xs transition cursor-pointer"
                >
                  Selesai &amp; Kalkulasi Skor
                </button>
              )}
            </div>

            {/* Peta Nomor Pertanyaan Cepat (UX Design Thinking agar mudah review) */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-400 mb-2.5">
                Navigasi Cepat Pertanyaan:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const qId = q._id || q.id;
                  const isAnswered = answers[qId] !== undefined;
                  const isCurrent = idx === currentIndex;
                  return (
                    <button
                      key={qId || idx}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        isCurrent
                          ? "bg-teal-600 text-white ring-2 ring-teal-200"
                          : isAnswered
                          ? "bg-teal-50 text-teal-700 border border-teal-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAHAP 3: KALKULASI SKOR (Transisi Otomatis ke Lihat Hasil)   */}
        {/* ============================================================ */}
        {step === "calculating" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
            <div className="w-12 h-12 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-5" />
            <h2 className="text-xl font-bold text-slate-800 mb-2">
              Sedang Mengkalkulasi Skor...
            </h2>
            <p className="text-sm text-slate-500">
              Sistem sedang menghitung total skor serta rincian aspek Depresi,
              Kecemasan, dan Stres Anda.
            </p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default TestScreeningPage;
