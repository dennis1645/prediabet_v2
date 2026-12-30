import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Footer from "./Footer";
import Swal from "sweetalert2";
import { showToast } from "../utils/alerts";
import {
  Home,
  Utensils,
  CalendarClock,
  Sprout,
  TrendingUp,
  MessageSquareHeart,
  UserCheck,
  ClipboardCheck,
  Settings,
  LogOut,
  Shield,
  Menu,
  X,
  Calendar,
  Clock,
  ArrowRight,
} from "lucide-react";

const PAGE_TITLES = {
  "/dashboard": { title: "Dashboard Kesehatan", subtitle: "Ringkasan klinis, target kalori, dan progres harian" },
  "/meal-plan": { title: "Rencana Makan 3J", subtitle: "Jadwal makan harian personal sesuai target kalori" },
  "/menu": { title: "Daftar Makanan", subtitle: "Basis data pangan & indeks glikemik PrediaBeat" },
  "/diet": { title: "Program Diet", subtitle: "Pilihan pola makan klinis terstruktur" },
  "/progress": { title: "Jurnal Harian", subtitle: "Catatan asupan makan dan aktivitas fisik harian" },
  "/chatbot": { title: "Sahabat Predi AI", subtitle: "Konsultasi nutrisi & keamanan pangan personal" },
  "/profile": { title: "Kartu Profil Klinis", subtitle: "Identitas pasien, ringkasan fisik, alergi, dan komorbiditas" },
  "/settings": { title: "Pengaturan Akun", subtitle: "Keamanan kata sandi, frekuensi makan 3J, dan pengingat WhatsApp" },
  "/questionnaire": { title: "Skrining & Lab", subtitle: "Kuesioner klinis, GDP, HbA1c, dan parameter medis" },
  "/admin": { title: "Dashboard Admin", subtitle: "Manajemen pengguna dan pemantauan sistem" },
};

function SidebarClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const timeLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  return (
    <div className="px-4 pt-4 pb-2 shrink-0">
      <div className="rounded-xl bg-[#102A43] border border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#7DD3FC]">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{dateLabel}</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-extrabold text-white mt-1 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span>{timeLabel} WIB</span>
        </div>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, profile, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const currentPath = location.pathname;
  const isChatbotPage = currentPath.startsWith("/chatbot");

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar_url]);

  const displayName = (user?.username || "User")
    .replace(/[_.-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const pageMeta =
    Object.entries(PAGE_TITLES).find(([path]) => currentPath.startsWith(path))?.[1] || {
      title: "PrediaBeat",
      subtitle: "Pendamping Nutrisi Prediabetes",
    };

  const handleLogout = async () => {
    setSidebarOpen(false);
    const result = await Swal.fire({
      title: "Keluar dari PrediaBeat?",
      text: "Sesi Anda akan ditutup dengan aman. Anda bisa masuk kembali kapan saja.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#102A43",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "Ya, Keluar",
      cancelButtonText: "Batal",
      customClass: {
        popup: "rounded-2xl",
        confirmButton: "rounded-lg font-bold px-5 py-2.5",
        cancelButton: "rounded-lg font-bold px-5 py-2.5",
      },
    });
    if (result.isConfirmed) {
      logout();
      showToast("Berhasil keluar dari akun.", "success");
      navigate("/login");
    }
  };

  const navItems = !profile
    ? [
        { to: "/chatbot", label: "Sahabat Predi AI", icon: MessageSquareHeart, match: (p) => p.startsWith("/chatbot") },
        { to: "/questionnaire", label: "Skrining & Lab", icon: ClipboardCheck, match: (p) => p.startsWith("/questionnaire") },
      ]
    : [
        { to: "/dashboard", label: "Dashboard", icon: Home, match: (p) => p === "/dashboard" },
        { to: "/meal-plan", label: "Rencana Makan", icon: CalendarClock, match: (p) => p.startsWith("/meal-plan") },
        { to: "/menu", label: "Daftar Makanan", icon: Utensils, match: (p) => p.startsWith("/menu") },
        { to: "/diet", label: "Program Diet", icon: Sprout, match: (p) => p.startsWith("/diet") },
        { to: "/progress", label: "Jurnal Harian", icon: TrendingUp, match: (p) => p.startsWith("/progress") },
        { to: "/chatbot", label: "Sahabat Predi AI", icon: MessageSquareHeart, match: (p) => p.startsWith("/chatbot") },
        { to: "/questionnaire", label: "Skrining & Lab", icon: ClipboardCheck, match: (p) => p.startsWith("/questionnaire") },
        { to: "/profile", label: "Profil", icon: UserCheck, match: (p) => p.startsWith("/profile") },
        { to: "/settings", label: "Pengaturan", icon: Settings, match: (p) => p.startsWith("/settings") },
      ];

  const renderAvatar = (sizeCls = "w-9 h-9") => (
    <div
      className={`${sizeCls} rounded-lg bg-[#0284C7] flex items-center justify-center text-white font-extrabold uppercase overflow-hidden shrink-0`}
    >
      {user?.avatar_url && !avatarFailed ? (
        <img
          src={user.avatar_url}
          alt={displayName}
          onError={() => setAvatarFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{displayName[0] || "U"}</span>
      )}
    </div>
  );

  const sidebarBodyContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-200 select-none">
      {/* Brand Header */}
      <div className="px-5 h-16 md:h-20 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          to={user ? (profile ? "/dashboard" : "/chatbot") : "/"}
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 group"
        >
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 p-1 flex items-center justify-center">
            <img src="/WajahMaskot2.png" alt="Prediabeat" className="w-full h-full object-contain" />
          </div>
          <div>
            <span className="font-extrabold text-lg text-white tracking-tight block leading-none">
              Prediabeat
            </span>
            <span className="text-[10px] font-semibold text-[#7DD3FC] uppercase tracking-wider mt-1 block">
              Clinical Portal
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Tutup Menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Hari, Tanggal & Jam WIB di Atas Sidebar */}
      <SidebarClock />

      {/* Menu Navigasi */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Menu Utama
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(currentPath);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                active
                  ? "bg-[#0284C7] text-white shadow-xs"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-slate-400"}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {user?.role === "admin" && (
          <Link
            to="/admin"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
              currentPath.startsWith("/admin")
                ? "bg-amber-600 text-white"
                : "text-amber-300 hover:bg-amber-500/15"
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Dashboard Admin</span>
          </Link>
        )}
      </div>

      {/* Satu-satunya Profil Pengguna + Keluar di Bawah Sidebar */}
      {user && (
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          <Link
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            {renderAvatar("w-9 h-9")}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white truncate">{displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email || "Lihat & Edit Profil"}</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 hover:text-white hover:bg-rose-500/20 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-[#1E3A5F] z-40">
        {sidebarBodyContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarBodyContent}
          </aside>
        </div>
      )}

      {/* Right Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Bar (Bersih tanpa duplikasi Profil) */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#DCE3EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#102A43] hover:bg-[#F0F4F8] border border-[#DCE3EC] cursor-pointer"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A43] truncate">
                {pageMeta.title}
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isChatbotPage ? (
              <Link
                to="/chatbot"
                className="inline-flex items-center gap-1.5 bg-[#102A43] hover:bg-[#0B1F33] text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors"
              >
                <MessageSquareHeart className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Tanya Sahabat Predi</span>
                <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
              </Link>
            ) : (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 bg-[#F6F8FB] hover:bg-[#E0F2FE] text-[#102A43] border border-[#DCE3EC] text-xs font-bold px-3.5 py-2 rounded-lg transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Ke Dashboard</span>
              </Link>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0">{children}</main>

        {/* Footer (disembunyikan di /chatbot agar workspace chat full-height & compact) */}
        {!isChatbotPage && <Footer />}
      </div>
    </div>
  );
}
