import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { showToast } from "../utils/alerts";
import {
  ArrowRight,
  ShieldCheck,
  Activity,
  Apple,
  Clock,
  Scale,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Mail,
  MapPin,
  HelpCircle,
} from "lucide-react";

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  // Typewriter Effect (dipertahankan sesuai permintaan)
  const dynamicWords = [
    "Sahabat Predi AI",
    "Panduan Nutrisi 3J",
    "Pola Hidup Sehat",
    "PrediaBeat",
  ];
  const [wordIndex, setWordIndex] = useState(0);
  const [currentWord, setCurrentWord] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  // Highlight animasi slot 3J di Hero
  const [activeSlot, setActiveSlot] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const slotTimer = setInterval(() => {
      setActiveSlot((prev) => (prev + 1) % 3);
    }, 2800);
    return () => clearInterval(slotTimer);
  }, []);

  useEffect(() => {
    const targetWord = dynamicWords[wordIndex];
    const typingSpeed = isDeleting ? 40 : 80;

    const timeout = setTimeout(() => {
      if (!isDeleting) {
        setCurrentWord(targetWord.substring(0, currentWord.length + 1));
        if (currentWord === targetWord) {
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        setCurrentWord(targetWord.substring(0, currentWord.length - 1));
        if (currentWord === "") {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % dynamicWords.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timeout);
  }, [currentWord, isDeleting, wordIndex]);

  const faqs = [
    {
      q: "Apa itu prediabetes dan apakah berbahaya?",
      a: "Prediabetes adalah kondisi saat kadar gula darah lebih tinggi dari normal, namun belum mencapai tingkat diabetes tipe 2. Kondisi ini adalah sinyal peringatan awal dari tubuh, dan merupakan kesempatan terbaik untuk mencegah diabetes permanen melalui perbaikan pola makan.",
    },
    {
      q: "Berapa angka gula darah yang tergolong prediabetes?",
      a: "Berdasarkan standar medis resmi: Gula Darah Puasa (GDP) antara 100 – 125 mg/dL (normal di bawah 100), atau nilai rata-rata 3 bulan HbA1c antara 5.7% – 6.4% (normal di bawah 5.7%). Jika di atas rentang ini, sudah masuk kategori diabetes.",
    },
    {
      q: "Apakah prediabetes memiliki tanda atau gejala fisik?",
      a: "Sebagian besar orang dengan prediabetes tidak merasakan gejala fisik apa pun. Itulah sebabnya banyak orang tidak sadar hingga melakukan tes lab atau skrining kesehatan berkala.",
    },
    {
      q: "Apakah prediabetes bisa dicegah agar tidak menjadi diabetes?",
      a: "Bisa! Berbagai riset medis membuktikan bahwa menjaga pola makan seimbang (rendah gula & karbohidrat olahan) serta rutin beraktivitas fisik mampu menurunkan risiko berkembang menjadi diabetes hingga 58%.",
    },
    {
      q: "Bagaimana cara PrediaBeat membantu saya setiap hari?",
      a: "PrediaBeat menghitung kebutuhan kalori harian Anda, menyusun jadwal dan jenis menu ramah gula darah menggunakan metode 3J, serta menyediakan asisten cerdas Sahabat Predi AI untuk konsultasi makanan kapan saja.",
    },
  ];

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <div className="bg-[#F6F8FB] text-slate-900 relative min-h-screen flex flex-col justify-between selection:bg-[#0284C7] selection:text-white">
      {/* ========================================================= */}
      {/* 1. NAVBAR RESPONSIF (Transparan di Hero -> Putih saat Scroll) */}
      {/* ========================================================= */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#DCE3EC] shadow-xs"
            : "bg-transparent border-b border-white/10"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center space-x-3 cursor-pointer group">
              <div className="w-11 h-11 md:w-12 md:h-12 flex items-center justify-center">
                <img
                  src="/WajahMaskot2.png"
                  alt="Maskot PrediaBeat"
                  className="w-full h-full object-contain"
                />
              </div>
              <span
                className={`text-xl md:text-2xl font-extrabold tracking-tight transition-colors ${
                  scrolled ? "text-[#102A43]" : "text-white"
                }`}
              >
                Prediabeat
              </span>
            </Link>

            <div
              className={`hidden md:flex items-center space-x-7 text-sm font-semibold transition-colors ${
                scrolled ? "text-slate-600" : "text-slate-200"
              }`}
            >
              <a
                href="#home"
                className={`transition-colors ${scrolled ? "hover:text-[#0284C7]" : "hover:text-white"}`}
              >
                Beranda
              </a>
              <a
                href="#cara-kerja"
                className={`transition-colors ${scrolled ? "hover:text-[#0284C7]" : "hover:text-white"}`}
              >
                Cara Kerja
              </a>
              <a
                href="#fitur"
                className={`transition-colors ${scrolled ? "hover:text-[#0284C7]" : "hover:text-white"}`}
              >
                Metode 3J
              </a>
              <a
                href="#faq"
                className={`transition-colors ${scrolled ? "hover:text-[#0284C7]" : "hover:text-white"}`}
              >
                Tanya Jawab (FAQ)
              </a>
              <a
                href="#aplikasi"
                className={`transition-colors ${scrolled ? "hover:text-[#0284C7]" : "hover:text-white"}`}
              >
                Aplikasi
              </a>
            </div>

            <div className="hidden sm:flex items-center space-x-3">
              <Link
                to="/login"
                className={`px-5 py-2.5 rounded-lg font-bold transition-colors text-sm border ${
                  scrolled
                    ? "text-[#102A43] bg-white hover:bg-[#F0F4F8] border-[#DCE3EC]"
                    : "text-white bg-white/10 hover:bg-white/20 border-white/25"
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`px-5 py-2.5 rounded-lg font-bold transition-colors text-sm shadow-xs ${
                  scrolled
                    ? "bg-[#102A43] hover:bg-[#0B1F33] text-white"
                    : "bg-[#0284C7] hover:bg-[#0369A1] text-white"
                }`}
              >
                Sign Up
              </Link>
            </div>

            <div className="flex md:hidden items-center">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  scrolled
                    ? "text-[#102A43] hover:bg-[#F0F4F8]"
                    : "text-white hover:bg-white/10"
                }`}
                aria-label="Toggle Menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#DCE3EC] px-4 pt-3 pb-6 space-y-2 shadow-lg">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43]"
            >
              Beranda
            </a>
            <a
              href="#cara-kerja"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43]"
            >
              Cara Kerja
            </a>
            <a
              href="#fitur"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43]"
            >
              Metode 3J
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43]"
            >
              Tanya Jawab (FAQ)
            </a>
            <a
              href="#aplikasi"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43]"
            >
              Aplikasi Smartphone
            </a>
            <div className="pt-3 border-t border-[#DCE3EC] flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-lg font-bold text-[#102A43] bg-[#F0F4F8] border border-[#DCE3EC] text-sm"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-lg font-bold text-white bg-[#102A43] text-sm"
              >
                Sign Up
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* ========================================================= */}
      {/* 2. HERO SECTION (100vh Deep Clinical Blue + Animasi)      */}
      {/* ========================================================= */}
      <section
        id="home"
        className="relative w-full min-h-screen flex items-center pt-24 pb-12 lg:py-0 overflow-hidden bg-gradient-to-br from-[#081627] via-[#102A43] to-[#0C4A6E] text-white"
      >
        {/* Subtle Architectural Grid Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px] pointer-events-none"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Kolom Teks Kiri */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold text-white tracking-tight leading-[1.15]">
                <span className="block">Cegah Diabetes Bersama</span>
                <span className="block text-[#38BDF8] min-h-[44px] sm:min-h-[60px] lg:min-h-[68px] flex items-center mt-1">
                  <span>{currentWord}</span>
                  <span className="inline-block w-[3px] h-[28px] sm:h-[42px] lg:h-[48px] bg-[#38BDF8] ml-2 animate-pulse"></span>
                </span>
              </h1>

              <p className="text-slate-200 text-base sm:text-lg max-w-xl leading-relaxed">
                Kendalikan gula darah Anda sejak dini melalui panduan nutrisi metode 3J (Jadwal, Jumlah, Jenis) dan pendampingan cerdas berbasis data pangan Indonesia.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2.5 bg-[#0284C7] hover:bg-[#0EA5E9] text-white px-7 py-3.5 rounded-lg font-bold text-sm sm:text-base transition-colors shadow-lg shadow-sky-950/30 group"
                >
                  <span>Mulai Skrining Gratis</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <a
                  href="#cara-kerja"
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 text-white px-6 py-3.5 rounded-lg font-bold text-sm border border-white/20 transition-colors"
                >
                  <span>Pelajari Alur Kerja</span>
                  <ChevronRight className="w-4 h-4 text-[#38BDF8]" />
                </a>
              </div>

              <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-4 sm:gap-6 max-w-lg tabular-nums">
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-white">2.200+</p>
                  <p className="text-xs font-semibold text-slate-300 mt-0.5">Basis Data Pangan</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#38BDF8]">3J</p>
                  <p className="text-xs font-semibold text-slate-300 mt-0.5">Pedoman Nutrisi</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-white">58%</p>
                  <p className="text-xs font-semibold text-slate-300 mt-0.5">Turunkan Risiko (DPP)</p>
                </div>
              </div>
            </div>

            {/* Kolom Kanan: Maskot Mengambang Halus + Kartu 3J Interaktif */}
            <div className="lg:col-span-6">
              <div className="relative bg-[#0B1F33]/80 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Maskot dengan animasi melayang halus */}
                  <div className="w-44 sm:w-48 shrink-0 flex flex-col items-center relative">
                    <div className="absolute inset-4 rounded-full bg-[#0284C7]/25 blur-2xl pointer-events-none" />
                    <img
                      src="/Maskot.png"
                      alt="Maskot Sahabat Predi"
                      className="w-full h-auto object-contain relative z-10 animate-float-slow drop-shadow-[0_18px_30px_rgba(2,132,199,0.35)]"
                    />
                  </div>

                  {/* Preview Animasi Siklus Rencana 3J */}
                  <div className="flex-1 w-full bg-[#081627]/90 border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          Simulasi Jadwal 3J
                        </p>
                        <p className="text-sm font-extrabold text-white">
                          Target Harian Terukur
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-[#7DD3FC] bg-[#0284C7]/20 border border-[#38BDF8]/30 px-2.5 py-1 rounded-md tabular-nums">
                        1.850 kkal
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      {[
                        {
                          time: "07:00 • Sarapan",
                          dish: "Oatmeal Telur Rebus & Sayur",
                          tag: "GI Rendah",
                        },
                        {
                          time: "12:30 • Makan Siang",
                          dish: "Pepes Ikan Kembung & Nasi Merah",
                          tag: "520 kkal",
                        },
                        {
                          time: "18:30 • Makan Malam",
                          dish: "Sup Tahu Jamur & Tumis Bayam",
                          tag: "Bebas Alergen",
                        },
                      ].map((slot, idx) => {
                        const isCurrent = activeSlot === idx;
                        return (
                          <div
                            key={slot.time}
                            className={`flex items-center justify-between py-2 px-3 rounded-lg border transition-all duration-500 ${
                              isCurrent
                                ? "bg-[#0284C7]/20 border-[#38BDF8]/60 translate-x-1"
                                : "bg-white/5 border-white/10 opacity-75"
                            }`}
                          >
                            <div>
                              <p className="font-bold text-white flex items-center gap-1.5">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                                    isCurrent ? "bg-[#38BDF8]" : "bg-slate-500"
                                  }`}
                                />
                                <span>{slot.time}</span>
                              </p>
                              <p className="text-slate-300 mt-0.5">{slot.dish}</p>
                            </div>
                            <span className="font-bold text-[#7DD3FC] bg-[#0284C7]/25 border border-[#38BDF8]/30 px-2 py-0.5 rounded tabular-nums shrink-0">
                              {slot.tag}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-1 flex items-center justify-between text-[11px] font-semibold text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Terverifikasi Guardrail Alergi &amp; Komorbid
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 3. SECTION TIMELINE 3 LANGKAH                             */}
      {/* ========================================================= */}
      <section
        id="cara-kerja"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 w-full"
      >
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0284C7] mb-2">
            Alur Klinis Terstruktur
          </p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#102A43] tracking-tight">
            3 Langkah Menuju Gula Darah Stabil
          </h2>
          <p className="text-slate-600 text-sm md:text-base mt-3 leading-relaxed">
            Tidak perlu bingung mengatur pola makan. Prediabeat memandu Anda langkah demi langkah dengan pendekatan personalisasi klinis.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#DCE3EC] rounded-xl p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-lg bg-[#102A43] text-white flex items-center justify-center font-extrabold text-base tabular-nums">
                  01
                </div>
                <span className="text-xs font-bold uppercase text-[#0369A1] bg-[#E0F2FE] px-2.5 py-1 rounded-md">
                  Skrining Medis
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Isi Kuesioner &amp; Parameter Tubuh
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Lengkapi data profil demografi, indeks massa tubuh (BMI), berat badan ideal (BBI), riwayat komorbid, dan hasil tes lab terkini seperti GDP dan HbA1c.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-[#102A43]">
              <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />
              <span>Skor Risiko Klinis Dihitung Seketika</span>
            </div>
          </div>

          <div className="bg-white border border-[#DCE3EC] rounded-xl p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-lg bg-[#0284C7] text-white flex items-center justify-center font-extrabold text-base tabular-nums">
                  02
                </div>
                <span className="text-xs font-bold uppercase text-[#0369A1] bg-[#E0F2FE] px-2.5 py-1 rounded-md">
                  Rencana 3J
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Dapatkan Meal Plan Otomatis
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Sistem langsung menyusun menu harian yang memperhitungkan Jadwal (jam makan teratur), Jumlah (target kalori &amp; makro), dan Jenis (rendah GI).
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-[#102A43]">
              <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />
              <span>Variasi Menu Bisa Diacak Kapan Saja</span>
            </div>
          </div>

          <div className="bg-white border border-[#DCE3EC] rounded-xl p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-lg bg-[#102A43] text-white flex items-center justify-center font-extrabold text-base tabular-nums">
                  03
                </div>
                <span className="text-xs font-bold uppercase text-[#0369A1] bg-[#E0F2FE] px-2.5 py-1 rounded-md">
                  AI &amp; Tracker
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Konsultasi AI &amp; Pantau Progres
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Tanyakan keamanan makanan kepada Sahabat Predi AI dan catat log asupan harian Anda untuk memperoleh evaluasi skor kepatuhan (Health Score) mingguan.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-[#102A43]">
              <CheckCircle2 className="w-4 h-4 text-[#0284C7]" />
              <span>Health Score Mingguan Terpantau</span>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. METODE 3J (JADWAL, JUMLAH, JENIS)                      */}
      {/* ========================================================= */}
      <section
        id="fitur"
        className="w-full py-16 md:py-20 bg-white border-y border-[#DCE3EC]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0284C7] mb-2">
              Metode Klinis 3J
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#102A43] tracking-tight">
              Filosofi 3J: Fondasi Pengendalian Glukosa
            </h2>
            <p className="text-slate-600 text-sm md:text-base mt-3 leading-relaxed">
              Metode nutrisi yang direkomendasikan Perkumpulan Endokrinologi Indonesia (PERKENI) untuk mencegah lonjakan glukosa darah pasca makan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl p-7">
              <div className="w-12 h-12 rounded-lg bg-white border border-[#DCE3EC] text-[#102A43] flex items-center justify-center mb-5">
                <Clock className="w-6 h-6 text-[#0284C7]" />
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Jadwal Makan Teratur
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Membagi waktu makan menjadi 3 waktu makan utama dan 2 selingan dengan jeda 3–4 jam untuk menjaga ritme pelepasan insulin alami tubuh tetap stabil.
              </p>
            </div>

            <div className="bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl p-7">
              <div className="w-12 h-12 rounded-lg bg-white border border-[#DCE3EC] text-[#102A43] flex items-center justify-center mb-5">
                <Scale className="w-6 h-6 text-[#0284C7]" />
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Jumlah Kalori Terukur
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Dihitung menggunakan rumus Mifflin-St Jeor dan TDEE sesuai tingkat aktivitas fisik harian Anda, mencegah defisit ekstrem atau surplus berlebih.
              </p>
            </div>

            <div className="bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl p-7">
              <div className="w-12 h-12 rounded-lg bg-white border border-[#DCE3EC] text-[#102A43] flex items-center justify-center mb-5">
                <Apple className="w-6 h-6 text-[#0284C7]" />
              </div>
              <h3 className="text-lg font-extrabold text-[#102A43] mb-2.5">
                Jenis Rendah Indeks Glikemik
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Memprioritaskan karbohidrat kompleks, serat larut tinggi, dan lemak sehat tak jenuh yang terbukti tidak memicu lonjakan glukosa mendadak.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. SECTION FAQ                                            */}
      {/* ========================================================= */}
      <section
        id="faq"
        className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 w-full"
      >
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#0284C7] mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Bantuan &amp; Edukasi</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#102A43] tracking-tight">
            Pertanyaan yang Sering Diajukan
          </h2>
          <p className="text-slate-600 text-sm md:text-base mt-3 leading-relaxed">
            Jawaban praktis dan mudah dipahami seputar prediabetes serta bagaimana PrediaBeat membantu Anda.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className={`border rounded-xl transition-colors overflow-hidden ${
                  isOpen
                    ? "bg-white border-[#0284C7]"
                    : "bg-white border-[#DCE3EC] hover:border-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(index)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left gap-4 cursor-pointer focus:outline-none"
                  aria-expanded={isOpen}
                >
                  <h3 className="text-base sm:text-lg font-bold text-[#102A43]">
                    {faq.q}
                  </h3>
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform duration-200 ${
                      isOpen
                        ? "rotate-180 bg-[#102A43] text-white"
                        : "bg-[#F0F4F8] text-slate-600"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-2 text-slate-600 text-sm sm:text-base leading-relaxed border-t border-slate-100">
                    <p>{faq.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. SHOWCASE APLIKASI                                      */}
      {/* ========================================================= */}
      <section
        id="aplikasi"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 w-full"
      >
        <div className="bg-white border border-[#DCE3EC] rounded-2xl p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-14">
          <div className="w-full lg:w-5/12 flex justify-center">
            <img
              src="/Hp.jpg"
              alt="Aplikasi Prediabetes Mockup"
              className="w-64 sm:w-72 md:w-80 rounded-2xl border border-[#DCE3EC] shadow-md object-contain"
            />
          </div>

          <div className="w-full lg:w-7/12 space-y-5 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#E0F2FE] text-[#0369A1] text-xs font-bold uppercase tracking-wider border border-[#BAE6FD]">
              <Activity className="w-3.5 h-3.5" />
              Akses Kapan Saja &amp; Di Mana Saja
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#102A43] tracking-tight leading-tight">
              Pantau Gula Darah di{" "}
              <span className="text-[#0284C7]">Setiap Langkah Keseharian Anda</span>
            </h2>

            <p className="text-slate-600 leading-relaxed text-sm sm:text-base max-w-xl">
              PrediaBeat dirancang agar Anda bisa memonitor jadwal makan, memilih menu rendah indeks glikemik di restoran, hingga mencatat aktivitas olahraga ringan secara teratur tanpa stres.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      "Aplikasi mobile Android saat ini masih dalam tahap pengembangan (Coming Soon). Anda dapat langsung mengakses fitur lengkap melalui Versi Web!",
                      "info"
                    )
                  }
                  className="w-full sm:w-auto inline-flex items-center bg-[#102A43] hover:bg-[#0B1F33] text-white px-5 py-3 rounded-lg font-bold transition-colors cursor-pointer border border-[#102A43]"
                >
                  <svg className="w-6 h-6 mr-3" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 22.3407V1.6593C4 1.13459 4.58245 0.82079 5.02008 1.10996L20.8929 11.606C21.2828 11.8636 21.2828 12.4338 20.8929 12.6914L5.02008 23.1874C4.58245 23.4766 4 23.1628 4 22.6381V22.3407Z"
                      fill="#38BDF8"
                    />
                  </svg>
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">
                        Download di
                      </span>
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-amber-300 bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 rounded-sm">
                        Coming Soon
                      </span>
                    </div>
                    <div className="text-sm font-extrabold leading-tight mt-0.5 text-white">
                      Google Play Store
                    </div>
                  </div>
                </button>
              </div>

              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 text-white bg-[#0284C7] hover:bg-[#0369A1] px-6 py-3.5 rounded-lg font-bold text-sm transition-colors"
              >
                <span>Akses Versi Web Langsung</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 7. CTA BANNER PRA-FOOTER (DEEP CLINICAL NAVY)             */}
      {/* ========================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="rounded-2xl bg-[#102A43] px-8 pt-8 pb-8 sm:px-12 sm:pt-12 sm:pb-0 lg:px-14 lg:pt-14 text-white border border-[#1E3A5F]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 pb-4 sm:pb-12 text-left space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#1E3A5F] rounded-md text-xs font-bold text-[#7DD3FC]">
                <Clock className="w-3.5 h-3.5" />
                <span>Hanya Memakan Waktu 2 Menit</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Mulai Perjalanan Sehat Anda Sekarang
              </h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
                Skrining prediabetes hanya memakan waktu 2 menit. Dapatkan meal plan harian yang disesuaikan untuk tubuh Anda sekarang juga.
              </p>

              <div className="pt-2">
                <Link
                  to="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-base px-7 py-3.5 rounded-lg transition-colors"
                >
                  <span>Daftar Gratis &amp; Mulai Skrining</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col items-center justify-end">
              <div className="mb-2 bg-white text-[#102A43] px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 border border-[#DCE3EC]">
                <span>Yuk mulai sekarang, gratis kok!</span>
              </div>
              <div className="w-full flex justify-center">
                <img
                  src="/Maskot.png"
                  alt="Maskot Predi Utuh"
                  className="w-48 sm:w-56 lg:w-64 h-auto max-h-[280px] object-contain object-bottom"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 8. FOOTER                                                 */}
      {/* ========================================================= */}
      <footer id="contact" className="bg-[#0B192C] text-slate-300 mt-12 pt-14 pb-10 border-t border-[#1E3A5F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-10 border-b border-slate-800">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-11 h-11 bg-white/10 rounded-xl p-1.5 flex items-center justify-center border border-white/15">
                  <img
                    src="/WajahMaskot2.png"
                    alt="Prediabeat"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-2xl font-extrabold text-white tracking-tight">
                  Prediabeat
                </span>
              </div>

              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                Platform digital health berbasis kecerdasan buatan untuk deteksi dini, edukasi nutrisi klinis 3J, dan pendampingan pencegahan Diabetes Melitus Tipe 2 di Indonesia.
              </p>

              <div className="pt-1 flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 bg-[#0284C7]/15 border border-[#0284C7]/40 text-[#7DD3FC] text-xs font-bold px-3 py-1 rounded-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Standar PERKENI &amp; Kemenkes
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                Fitur Utama
              </h4>
              <ul className="space-y-2 text-sm text-slate-400 font-medium">
                <li>
                  <Link to="/register" className="hover:text-[#38BDF8] transition-colors">
                    Skrining GDP &amp; HbA1c
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#38BDF8] transition-colors">
                    Meal Plan 3J Harian
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#38BDF8] transition-colors">
                    Database Bahan Rendah GI
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#38BDF8] transition-colors">
                    Konsultasi Sahabat Predi AI
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#38BDF8] transition-colors">
                    Progress &amp; Health Score
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                Edukasi Nutrisi
              </h4>
              <ul className="space-y-2 text-sm text-slate-400 font-medium">
                <li>
                  <a href="#faq" className="hover:text-[#38BDF8] transition-colors">
                    Apa Itu Prediabetes?
                  </a>
                </li>
                <li>
                  <a href="#fitur" className="hover:text-[#38BDF8] transition-colors">
                    Metode 3J (PERKENI)
                  </a>
                </li>
                <li>
                  <a href="#cara-kerja" className="hover:text-[#38BDF8] transition-colors">
                    Alur Skrining Klinis
                  </a>
                </li>
                <li>
                  <a href="#aplikasi" className="hover:text-[#38BDF8] transition-colors">
                    Unduh Aplikasi Android
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#38BDF8] transition-colors">
                    Masuk ke Akun Anda
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                Kontak &amp; Riset
              </h4>
              <div className="space-y-2.5 text-sm text-slate-400 font-medium">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#38BDF8] flex-shrink-0 mt-0.5" />
                  <span>Jl. Sangkuriang, Dago, Kecamatan Coblong, Kota Bandung, Jawa Barat 40135</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#38BDF8] flex-shrink-0" />
                  <a href="mailto:support@prediabeat.com" className="hover:text-[#38BDF8] transition-colors">
                    support@prediabeat.com
                  </a>
                </p>
                <div className="pt-2">
                  <span className="text-xs text-slate-500 font-semibold block">
                    Bantuan Pengguna:
                  </span>
                  <span className="text-xs text-[#38BDF8] font-bold">
                    Senin – Jumat (08.00 – 17.00 WIB)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-medium">
            <p>
              &copy; {new Date().getFullYear()} <strong className="text-slate-300">PrediaBeat</strong>. Seluruh Hak Cipta Dilindungi Undang-Undang.
            </p>
            <p className="text-slate-400 text-center md:text-right max-w-xl text-[11px] leading-relaxed">
              *Disclaimer Medis: PrediaBeat adalah alat bantu skrining dan manajemen pola makan digital. Untuk diagnosis medis pasti dan terapi farmakologis, selalu konsultasikan dengan dokter spesialis Anda.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
