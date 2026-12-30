import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const isRegister = location.pathname === "/register";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Login state
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Register state
  const [regName, setRegName] = useState("");
  const [regUsia, setRegUsia] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPass, setRegPass] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);

  useEffect(() => {
    setError("");
  }, [isRegister]);

  const switchMode = (target) => {
    if ((target === "register" && isRegister) || (target === "login" && !isRegister)) return;
    setError("");
    navigate(target === "register" ? "/register" : "/login");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!loginUser.trim() || !loginPass) {
      const msg = "Silakan masukkan nama/email dan password Anda.";
      setError(msg);
      showErrorAlert("Input Kurang Lengkap", msg);
      return;
    }

    setLoading(true);
    try {
      const res = await login(loginUser.trim(), loginPass);
      setLoading(false);
      await showSuccessAlert(
        "Login Berhasil!",
        `Selamat datang kembali, ${res.data?.user?.username || loginUser}!`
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

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isValidName(regName)) {
      const msg = "Nama minimal 3 huruf dan tidak boleh mengandung angka atau simbol aneh.";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (!isValidWhatsAppNumber(regPhone, false)) {
      const msg = "Format nomor WhatsApp tidak valid. Gunakan angka 08xxxxxxxxxx atau +628xxxxxxxxxx (tanpa huruf).";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    const usiaNum = parseInt(regUsia, 10);
    if (!Number.isFinite(usiaNum) || usiaNum < 10 || usiaNum > 120) {
      const msg = "Mohon isi usia yang valid (10 – 120 tahun).";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (!regEmail.trim() || !regEmail.includes("@")) {
      const msg = "Format alamat email tidak valid.";
      setError(msg);
      showErrorAlert("Validasi Gagal", msg);
      return;
    }
    if (regPass.length < 8) {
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
      await register(regName.trim(), regEmail.trim(), regPass, regPhone.trim(), usiaNum);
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
    setError("");
    if (isRegister) {
      const randomId = Math.floor(100 + Math.random() * 900);
      setRegName("Pengguna Demo");
      setRegUsia("22");
      setRegEmail(`pengguna${randomId}@example.com`);
      setRegPass("PrediaBeat2026!");
      setAgreeTerms(true);
    } else {
      setLoginUser("budi@prediabeat.id");
      setLoginPass("PrediaBeat2026!");
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-3 sm:p-5 font-sans">
      <div className="flex flex-col md:flex-row w-full max-w-5xl bg-white border border-[#DCE3EC] rounded-2xl shadow-[0_12px_40px_rgba(16,42,67,0.08)] md:h-[620px] overflow-hidden">
        {/* ========================================================= */}
        {/* PANEL KIRI: Clinical Navy Brand Panel (Tetap Stabil)      */}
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

          {/* Sapaan dinamis dengan transisi halus */}
          <div className="relative z-10 my-auto py-8 space-y-6">
            <div className="transition-all duration-300">
              <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
                {isRegister ? "Mulai Langkah Sehat Anda" : "Selamat Datang Kembali"}
              </h2>
              <p className="text-slate-300 text-sm mt-2.5 leading-relaxed">
                {isRegister
                  ? "Buat akun baru untuk mendapatkan skrining risiko klinis, target kalori & BBI, serta rencana makan 3J otomatis."
                  : "Lanjutkan pemantauan gula darah, rencana makan 3J harian, dan konsultasi nutrisi Anda."}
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
            <button
              type="button"
              onClick={() => switchMode(isRegister ? "login" : "register")}
              className="font-bold text-[#38BDF8] hover:text-white transition-colors cursor-pointer"
            >
              {isRegister ? "← Masuk Akun" : "Daftar Akun →"}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PANEL KANAN: Form dengan Sliding Switcher & Smooth Fade   */}
        {/* ========================================================= */}
        <div className="w-full md:w-7/12 p-6 sm:p-8 lg:px-10 lg:py-8 flex flex-col justify-between bg-white">
          <div>
            {/* Header Mobile */}
            <div className="md:hidden mb-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2.5">
                  <img
                    src="/WajahMaskot2.png"
                    alt="Maskot PrediaBeat"
                    className="w-8 h-8 object-contain"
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

            {/* Sliding Pill Segmented Switcher */}
            <div className="relative grid grid-cols-2 p-1 bg-[#F0F4F8] border border-[#DCE3EC] rounded-lg mb-5 text-center text-xs font-bold">
              {/* Animated Sliding Background Pill */}
              <div
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] bg-white rounded-md shadow-xs transition-transform duration-300 ease-out ${
                  isRegister ? "translate-x-full" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`relative z-10 py-2 rounded-md transition-colors duration-200 cursor-pointer ${
                  !isRegister ? "text-[#102A43] font-extrabold" : "text-slate-500 hover:text-[#102A43]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`relative z-10 py-2 rounded-md transition-colors duration-200 cursor-pointer ${
                  isRegister ? "text-[#102A43] font-extrabold" : "text-slate-500 hover:text-[#102A43]"
                }`}
              >
                Sign Up
              </button>
            </div>

            {/* Form Header */}
            <div className="text-left mb-4">
              <h1 className="text-2xl font-extrabold text-[#102A43] tracking-tight">
                {isRegister ? "Buat Akun Baru" : "Masuk ke Akun Anda"}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                {isRegister
                  ? "Lengkapi data singkat di bawah ini untuk memulai skrining awal."
                  : "Masukkan nama atau email yang terdaftar untuk melanjutkan."}
              </p>
            </div>

            {error && (
              <div className="mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            )}
          </div>

          {/* Smooth CSS Grid Overlap (Zero Height Jump, Zero Scroll) */}
          <div className="grid items-center overflow-hidden my-auto">
            {/* SLIDE 1: LOGIN FORM */}
            <div
              className={`col-start-1 row-start-1 transition-all duration-300 ease-out ${
                isRegister
                  ? "opacity-0 -translate-x-4 pointer-events-none"
                  : "opacity-100 translate-x-0 pointer-events-auto"
              }`}
              aria-hidden={isRegister}
            >
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Nama / Email
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      required={!isRegister}
                      tabIndex={isRegister ? -1 : 0}
                      value={loginUser}
                      onChange={(e) => setLoginUser(e.target.value)}
                      placeholder="Contoh: Budi Santoso atau budi@prediabeat.id"
                      className="w-full pl-10 pr-4 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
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
                      tabIndex={isRegister ? -1 : 0}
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
                      type={showLoginPass ? "text" : "password"}
                      required={!isRegister}
                      tabIndex={isRegister ? -1 : 0}
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="w-full pl-10 pr-10 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                    />
                    <button
                      type="button"
                      tabIndex={isRegister ? -1 : 0}
                      onClick={() => setShowLoginPass(!showLoginPass)}
                      className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      aria-label={showLoginPass ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      tabIndex={isRegister ? -1 : 0}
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
                    tabIndex={isRegister ? -1 : 0}
                    onClick={handleQuickDemo}
                    className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD]/70 px-3 py-1 rounded-md border border-[#BAE6FD] transition-colors cursor-pointer"
                  >
                    Isi Akun Demo
                  </button>
                </div>

                <button
                  type="submit"
                  tabIndex={isRegister ? -1 : 0}
                  disabled={loading}
                  className="w-full mt-2 bg-[#102A43] hover:bg-[#0B1F33] text-white font-bold py-3 px-6 rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-70 text-sm flex items-center justify-center gap-2 group"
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
            </div>

            {/* SLIDE 2: REGISTER FORM */}
            <div
              className={`col-start-1 row-start-1 transition-all duration-300 ease-out ${
                !isRegister
                  ? "opacity-0 translate-x-4 pointer-events-none"
                  : "opacity-100 translate-x-0 pointer-events-auto"
              }`}
              aria-hidden={!isRegister}
            >
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Nama Lengkap
                    </label>
                    <div className="relative flex items-center">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        type="text"
                        required={isRegister}
                        tabIndex={!isRegister ? -1 : 0}
                        value={regName}
                        onChange={(e) => setRegName(sanitizeNameInput(e.target.value))}
                        placeholder="Nama lengkap (min. 3 huruf)"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Umur (Tahun)
                    </label>
                    <input
                      type="number"
                      required={isRegister}
                      tabIndex={!isRegister ? -1 : 0}
                      min={10}
                      max={120}
                      value={regUsia}
                      onChange={(e) => setRegUsia(e.target.value)}
                      placeholder="Misal: 24"
                      className="w-full px-3.5 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Alamat Email Aktif
                    </label>
                    <div className="relative flex items-center">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        type="email"
                        required={isRegister}
                        tabIndex={!isRegister ? -1 : 0}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                      <span>WhatsApp</span>
                      <span className="text-[10px] text-slate-400 font-semibold lowercase">
                        (opsional)
                      </span>
                    </label>
                    <div className="relative flex items-center">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        type="tel"
                        inputMode="tel"
                        tabIndex={!isRegister ? -1 : 0}
                        value={regPhone}
                        onChange={(e) => setRegPhone(sanitizePhoneInput(e.target.value))}
                        placeholder="08xxxxxxxxxx"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type={showRegPass ? "text" : "password"}
                      required={isRegister}
                      tabIndex={!isRegister ? -1 : 0}
                      value={regPass}
                      onChange={(e) => setRegPass(e.target.value)}
                      placeholder="Minimal 8 karakter..."
                      className="w-full pl-10 pr-10 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-lg text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-all"
                    />
                    <button
                      type="button"
                      tabIndex={!isRegister ? -1 : 0}
                      onClick={() => setShowRegPass(!showRegPass)}
                      className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      aria-label={showRegPass ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      tabIndex={!isRegister ? -1 : 0}
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]/20 accent-[#0284C7] cursor-pointer"
                    />
                    <span className="text-xs font-medium text-slate-600">
                      Saya setuju dengan{" "}
                      <a
                        href="#"
                        tabIndex={!isRegister ? -1 : 0}
                        onClick={(e) => e.preventDefault()}
                        className="text-[#0284C7] font-bold hover:underline"
                      >
                        Ketentuan &amp; Privasi
                      </a>
                    </span>
                  </label>

                  <button
                    type="button"
                    tabIndex={!isRegister ? -1 : 0}
                    onClick={handleQuickDemo}
                    className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD]/70 px-3 py-1 rounded-md border border-[#BAE6FD] transition-colors cursor-pointer"
                  >
                    Isi Data Contoh
                  </button>
                </div>

                <button
                  type="submit"
                  tabIndex={!isRegister ? -1 : 0}
                  disabled={loading}
                  className="w-full mt-1 bg-[#102A43] hover:bg-[#0B1F33] text-white font-bold py-3 px-6 rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-70 text-sm flex items-center justify-center gap-2 group"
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
            </div>
          </div>

          {/* Footer Card */}
          <div className="mt-4 pt-4 border-t border-[#DCE3EC] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-500">
              {isRegister ? "Sudah punya akun? " : "Belum punya akun? "}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? "login" : "register")}
                className="text-[#0284C7] font-extrabold hover:text-[#0369A1] hover:underline cursor-pointer"
              >
                {isRegister ? "Masuk di sini" : "Daftar Sekarang"}
              </button>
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
