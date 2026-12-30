import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Lock,
  User,
  Mail,
  Phone,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { showSuccessAlert, showErrorAlert } from "../utils/alerts";
import {
  sanitizeNameInput,
  isValidName,
  sanitizePhoneInput,
  isValidWhatsAppNumber,
} from "../utils/validation";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [usia, setUsia] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isValidName(username)) {
      const msg = "Nama minimal 3 huruf dan tidak boleh mengandung angka atau simbol aneh.";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (!isValidWhatsAppNumber(phoneNumber, false)) {
      const msg = "Format nomor WhatsApp tidak valid. Gunakan angka 08xxxxxxxxxx atau +628xxxxxxxxxx (tanpa huruf).";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    const usiaNum = parseInt(usia, 10);
    if (!Number.isFinite(usiaNum) || usiaNum < 10 || usiaNum > 120) {
      const msg = "Mohon isi usia yang valid (10 – 120 tahun).";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      const msg = "Format alamat email tidak valid.";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (password.length < 8) {
      const msg = "Password minimal 8 karakter untuk keamanan data medis Anda.";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (!agreeTerms) {
      const msg = "Anda perlu menyetujui Ketentuan Layanan untuk melanjutkan.";
      setError(msg);
      showErrorAlert("Persetujuan Dibutuhkan", msg);
      return;
    }

    setLoading(true);
    try {
      await register(username.trim(), email.trim(), password, phoneNumber.trim(), usiaNum);
      setLoading(false);

      await showSuccessAlert(
        "Pendaftaran Berhasil!",
        usiaNum >= 30
          ? "Akun Anda telah dibuat. Mari mulai sesi wawancara rekam medis awal bersama Sahabat Predi."
          : "Akun kamu berhasil dibuat! Yuk mulai obrolan santai bareng Sahabat Predi untuk menyusun profil kesehatan kamu."
      );

      navigate("/chatbot");
    } catch (err) {
      setLoading(false);
      const errorMsg = err.message || "Gagal melakukan pendaftaran akun.";
      setError(errorMsg);
      showErrorAlert("Registrasi Gagal", errorMsg);
    }
  };

  const handleQuickDemo = () => {
    const randomId = Math.floor(100 + Math.random() * 900);
    setUsername("Pengguna Demo");
    setUsia("22");
    setEmail(`pengguna${randomId}@example.com`);
    setPassword("PrediaBeat2026!");
    setAgreeTerms(true);
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="flex flex-col md:flex-row w-full max-w-5xl bg-white border border-[#DCE3EC] rounded-2xl shadow-[0_12px_40px_rgba(16,42,67,0.08)] min-h-[640px] overflow-hidden">
        {/* ========================================================= */}
        {/* PANEL KIRI: Clinical Navy Brand Panel (Desktop)           */}
        {/* ========================================================= */}
        <div className="hidden md:flex flex-col justify-between w-5/12 bg-gradient-to-br from-[#071324] via-[#102A43] to-[#0C4A6E] text-white relative p-9 lg:p-10 overflow-hidden">
          <div className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full border border-white/10 pointer-events-none" />
          <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full border border-[#38BDF8]/15 pointer-events-none" />

          {/* Header Brand */}
          <div className="relative z-10 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 p-1.5 flex items-center justify-center">
                <img
                  src="/WajahMaskot2.png"
                  alt="Maskot PrediaBeat"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-white">
                PrediaBeat
              </span>
            </Link>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC] bg-[#0284C7]/20 border border-[#38BDF8]/30 px-2.5 py-1 rounded-md">
              v2.0
            </span>
          </div>

          {/* Sapaan & Alur */}
          <div className="relative z-10 my-auto py-8 space-y-6">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
                Mulai Langkah Sehat Anda
              </h2>
              <p className="text-slate-300 text-sm mt-2.5 leading-relaxed">
                Buat akun baru untuk mendapatkan skrining risiko klinis, target kalori &amp; BBI, serta rencana makan 3J otomatis.
              </p>
            </div>

            <div className="space-y-3 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Registrasi cepat kurang dari 1 menit</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Rekomendasi diet personalisasi klinis</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Pengingat progres &amp; jurnal harian</span>
              </div>
            </div>
          </div>

          {/* Footer Panel Kiri */}
          <div className="relative z-10 pt-5 border-t border-white/15 flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>Privasi medis terjaga</span>
            </div>
            <Link
              to="/login"
              className="font-bold text-[#38BDF8] hover:text-white transition-colors"
            >
              ← Masuk Akun
            </Link>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PANEL KANAN: Formulir Registrasi                          */}
        {/* ========================================================= */}
        <div className="w-full md:w-7/12 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
          {/* Header Mobile */}
          <div className="md:hidden mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2.5">
                <img
                  src="/WajahMaskot2.png"
                  alt="Maskot PrediaBeat"
                  className="w-9 h-9 object-contain"
                />
                <span className="font-extrabold text-lg tracking-tight text-[#102A43]">
                  PrediaBeat
                </span>
              </div>
              <Link
                to="/"
                className="text-xs font-bold text-slate-500 hover:text-[#102A43] flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </Link>
            </div>
          </div>

          {/* Segmented Switcher */}
          <div className="grid grid-cols-2 p-1 bg-[#F0F4F8] border border-[#DCE3EC] rounded-lg mb-6 text-center text-xs font-bold">
            <Link
              to="/login"
              className="py-2 text-slate-500 hover:text-[#102A43] transition-colors"
            >
              Sign In
            </Link>
            <div className="py-2 bg-white text-[#102A43] rounded-md shadow-2xs font-extrabold">
              Sign Up
            </div>
          </div>

          {/* Form Header */}
          <div className="text-left mb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43] tracking-tight">
              Buat Akun Baru
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Lengkapi data singkat di bawah ini untuk memulai skrining awal.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-xs sm:text-sm font-medium">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(sanitizeNameInput(e.target.value))}
                    placeholder="Nama lengkap (min. 3 huruf)"
                    className="w-full pl-10 pr-4 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Umur (Tahun)
                </label>
                <input
                  type="number"
                  required
                  min={10}
                  max={120}
                  value={usia}
                  onChange={(e) => setUsia(e.target.value)}
                  placeholder="Misal: 24"
                  className="w-full px-3.5 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Alamat Email Aktif
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>Nomor WhatsApp</span>
                <span className="text-[10px] text-slate-400 font-semibold lowercase">
                  (opsional / pengingat)
                </span>
              </label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(sanitizePhoneInput(e.target.value))}
                  placeholder="08xxxxxxxxxx (untuk pengingat WA harian)"
                  className="w-full pl-10 pr-4 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter..."
                  className="w-full pl-10 pr-10 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]/20 accent-[#0284C7] cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-600">
                  Saya setuju dengan{" "}
                  <a
                    href="#"
                    onClick={(e) => e.preventDefault()}
                    className="text-[#0284C7] font-bold hover:underline"
                  >
                    Ketentuan &amp; Privasi
                  </a>
                </span>
              </label>

              <button
                type="button"
                onClick={handleQuickDemo}
                className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD]/70 px-3 py-1 rounded-md border border-[#BAE6FD] transition-colors cursor-pointer"
                title="Isi otomatis untuk pengujian cepat"
              >
                Isi Data Contoh
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#102A43] hover:bg-[#0B1F33] text-white font-bold py-3.5 px-6 rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-70 text-sm flex items-center justify-center gap-2 group"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Mempersiapkan Akun...</span>
                </>
              ) : (
                <>
                  <span>Daftar &amp; Lanjut Skrining</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#DCE3EC] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-500">
              Sudah punya akun?{" "}
              <Link
                to="/login"
                className="text-[#0284C7] font-extrabold hover:text-[#0369A1] hover:underline"
              >
                Masuk di sini
              </Link>
            </div>

            <Link
              to="/"
              className="text-slate-500 hover:text-[#102A43] font-bold flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
