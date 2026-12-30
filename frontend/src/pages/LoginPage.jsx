import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Lock,
  User,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { showSuccessAlert, showErrorAlert } from "../utils/alerts";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      const msg = "Silakan masukkan nama/email dan password Anda.";
      setError(msg);
      showErrorAlert("Input Kurang Lengkap", msg);
      return;
    }

    setLoading(true);
    try {
      const res = await login(username.trim(), password);
      setLoading(false);

      await showSuccessAlert(
        "Login Berhasil!",
        `Selamat datang kembali, ${res.data?.user?.username || username}!`
      );

      if (res.data?.user?.role === "admin") {
        navigate("/admin");
      } else if (res.data?.hasCompletedQuestionnaire && res.data?.profile) {
        navigate("/dashboard");
      } else {
        navigate("/questionnaire");
      }
    } catch (err) {
      setLoading(false);
      const errorMsg = err.message || "Gagal masuk ke akun Anda.";
      setError(errorMsg);
      showErrorAlert("Login Gagal", errorMsg);
    }
  };

  const handleQuickDemo = () => {
    setUsername("budi@prediabeat.id");
    setPassword("PrediaBeat2026!");
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="flex flex-col md:flex-row w-full max-w-5xl bg-white border border-[#DCE3EC] rounded-2xl shadow-[0_12px_40px_rgba(16,42,67,0.08)] min-h-[600px] overflow-hidden">
        {/* ========================================================= */}
        {/* PANEL KIRI: Clinical Navy Brand Panel (Desktop)           */}
        {/* ========================================================= */}
        <div className="hidden md:flex flex-col justify-between w-5/12 bg-gradient-to-br from-[#071324] via-[#102A43] to-[#0C4A6E] text-white relative p-9 lg:p-10 overflow-hidden">
          {/* Dekorasi ring halus */}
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

          {/* Sapaan & Poin Nilai */}
          <div className="relative z-10 my-auto py-8 space-y-6">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
                Selamat Datang Kembali
              </h2>
              <p className="text-slate-300 text-sm mt-2.5 leading-relaxed">
                Lanjutkan pemantauan gula darah, rencana makan 3J harian, dan konsultasi nutrisi Anda.
              </p>
            </div>

            <div className="space-y-3 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Meal plan 3J &amp; kontrol kalori terukur</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Guardrail alergi &amp; komorbid otomatis</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>Konsultasi Sahabat Predi 24/7</span>
              </div>
            </div>
          </div>

          {/* Footer Panel Kiri */}
          <div className="relative z-10 pt-5 border-t border-white/15 flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>Data terenkripsi &amp; terjaga</span>
            </div>
            <Link
              to="/register"
              className="font-bold text-[#38BDF8] hover:text-white transition-colors"
            >
              Daftar Akun →
            </Link>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PANEL KANAN: Formulir Login                               */}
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

          {/* Segmented Switcher (Sign In / Sign Up) */}
          <div className="grid grid-cols-2 p-1 bg-[#F0F4F8] border border-[#DCE3EC] rounded-lg mb-7 text-center text-xs font-bold">
            <div className="py-2 bg-white text-[#102A43] rounded-md shadow-2xs font-extrabold">
              Sign In
            </div>
            <Link
              to="/register"
              className="py-2 text-slate-500 hover:text-[#102A43] transition-colors"
            >
              Sign Up
            </Link>
          </div>

          {/* Form Header */}
          <div className="text-left mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43] tracking-tight">
              Masuk ke Akun Anda
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Masukkan nama atau email yang terdaftar untuk melanjutkan.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-xs sm:text-sm font-medium">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Nama / Email
              </label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: Budi Santoso atau budi@prediabeat.id"
                  className="w-full pl-10 pr-4 py-3 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    alert("Fitur reset password: Gunakan akun demo atau masukkan password Anda.");
                  }}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] hover:underline"
                >
                  Lupa Password?
                </a>
              </div>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password Anda"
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

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]/20 accent-[#0284C7] cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-600">
                  Ingat saya di perangkat ini
                </span>
              </label>

              <button
                type="button"
                onClick={handleQuickDemo}
                className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD]/70 px-3 py-1 rounded-md border border-[#BAE6FD] transition-colors cursor-pointer"
                title="Isi otomatis untuk pengujian cepat"
              >
                Isi Akun Demo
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
                  <span>Memverifikasi Kredensial...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#DCE3EC] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-500">
              Belum punya akun?{" "}
              <Link
                to="/register"
                className="text-[#0284C7] font-extrabold hover:text-[#0369A1] hover:underline"
              >
                Daftar Sekarang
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
