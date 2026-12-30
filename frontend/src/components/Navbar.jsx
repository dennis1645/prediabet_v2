import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Swal from "sweetalert2";
import { showToast } from "../utils/alerts";
import {
  Home,
  Utensils,
  Sprout,
  TrendingUp,
  UserCheck,
  LogOut,
  ChevronDown,
  Sparkles,
  Shield,
} from "lucide-react";

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const currentPath = location.pathname;

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setDropdownOpen(false);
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
        popup: "rounded-[1.75rem]",
        confirmButton: "rounded-xl font-bold px-5 py-2.5",
        cancelButton: "rounded-xl font-bold px-5 py-2.5",
      },
    });
    if (result.isConfirmed) {
      logout();
      showToast("Berhasil keluar dari akun.", "success");
      navigate("/login");
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#DCE3EC] transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-[auto_1fr_auto] items-center h-16 md:h-20 gap-3 md:gap-5">
          
          {/* Kiri: Logo & Nama Aplikasi */}
          <Link
            to={user ? (profile ? "/dashboard" : "/chatbot") : "/"}
            className="flex-shrink-0 flex items-center gap-3 cursor-pointer group hover:opacity-90 transition-opacity"
          >
            <div className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center bg-transparent">
              <img
                src="/WajahMaskot2.png"
                alt="Maskot Predi"
                className="w-full h-full object-contain bg-transparent"
              />
            </div>
            <span className="font-extrabold text-xl md:text-2xl text-[#102A43] tracking-tight hidden sm:inline">
              Prediabeat
            </span>
          </Link>

          {/* Tengah: Menu Utama */}
          {user ? (
            <nav className="hidden md:flex justify-center">
              {!profile ? (
                <Link
                  to="/chatbot"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#102A43] hover:bg-[#0B1F33] text-white rounded-lg text-xs lg:text-sm font-bold shadow-sm transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                  <span>Konsultasi Sahabat Predi</span>
                </Link>
              ) : (
                <div className="inline-flex items-center justify-center gap-1 sm:gap-1.5">
                  <Link
                    to="/dashboard"
                    className={`inline-flex items-center justify-center gap-2 px-3.5 lg:px-4 py-2 rounded-lg text-xs lg:text-sm font-bold transition-colors ${
                      currentPath === "/dashboard"
                        ? "bg-[#102A43] text-white"
                        : "text-slate-600 hover:bg-[#F0F4F8] hover:text-[#102A43]"
                    }`}
                  >
                    <Home className="w-4 h-4" />
                    Dashboard
                  </Link>

                  <Link
                    to="/menu"
                    className={`inline-flex items-center justify-center gap-2 px-3.5 lg:px-4 py-2 rounded-lg text-xs lg:text-sm font-bold transition-colors ${
                      currentPath.startsWith("/menu")
                        ? "bg-[#102A43] text-white"
                        : "text-slate-600 hover:bg-[#F0F4F8] hover:text-[#102A43]"
                    }`}
                  >
                    <Utensils className="w-4 h-4" />
                    Daftar Makanan
                  </Link>

                  <Link
                    to="/diet"
                    className={`inline-flex items-center justify-center gap-2 px-3.5 lg:px-4 py-2 rounded-lg text-xs lg:text-sm font-bold transition-colors ${
                      currentPath.startsWith("/diet")
                        ? "bg-[#102A43] text-white"
                        : "text-slate-600 hover:bg-[#F0F4F8] hover:text-[#102A43]"
                    }`}
                  >
                    <Sprout className="w-4 h-4" />
                    Program Diet
                  </Link>

                  <Link
                    to="/progress"
                    className={`inline-flex items-center justify-center gap-2 px-3.5 lg:px-4 py-2 rounded-lg text-xs lg:text-sm font-bold transition-colors ${
                      currentPath.startsWith("/progress")
                        ? "bg-[#102A43] text-white"
                        : "text-slate-600 hover:bg-[#F0F4F8] hover:text-[#102A43]"
                    }`}
                  >
                    <TrendingUp className="w-4 h-4" />
                    Jurnal Harian
                  </Link>

                  {user.role === "admin" && (
                    <Link
                      to="/admin"
                      className={`inline-flex items-center justify-center gap-2 px-3.5 lg:px-4 py-2 rounded-lg text-xs lg:text-sm font-bold transition-colors ${
                        currentPath.startsWith("/admin")
                          ? "bg-amber-600 text-white"
                          : "text-amber-700 bg-amber-50 hover:bg-amber-100"
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      Admin
                    </Link>
                  )}
                </div>
              )}
            </nav>
          ) : (
            <div></div>
          )}

          {/* Kanan: Info User + Dropdown Profil */}
          {user ? (
            <div className="relative flex items-center justify-end gap-3 md:gap-4" ref={dropdownRef}>
              <div className="hidden lg:flex flex-col items-end justify-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                  User
                </span>
                <span className="text-sm font-bold text-[#102A43] leading-none max-w-[140px] truncate">
                  {(user.username || "User").replace(/[_.-]+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase())}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="group flex items-center gap-2 rounded-xl bg-white border border-[#DCE3EC] p-1.5 pr-2 md:pr-3 hover:border-[#0284C7] transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-[#102A43] flex items-center justify-center text-white font-extrabold uppercase overflow-hidden">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.username}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        if (e.currentTarget.nextElementSibling) {
                          e.currentTarget.nextElementSibling.style.display = "inline";
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                  <span style={{ display: user.avatar_url ? "none" : "inline" }}>
                    {user.username ? user.username[0] : "U"}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0284C7] transition-colors" />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 top-14 md:top-16 w-72 rounded-xl bg-white border border-[#DCE3EC] shadow-lg p-2.5 z-[60]">
                  <div className="flex items-center gap-3 px-3 py-3 border-b border-slate-100 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-[#102A43] flex items-center justify-center text-white font-extrabold uppercase overflow-hidden shrink-0">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt={user.username} className="w-full h-full object-cover" />
                      ) : (
                        user.username ? user.username[0] : "U"
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-800 truncate">
                        {(user.username || "User").replace(/[_.-]+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase())}
                      </p>
                      <p className="text-[11px] text-slate-400 font-semibold truncate">
                        Kelola profil & akun
                      </p>
                    </div>
                  </div>

                  {/* Mobile Navigation inside dropdown */}
                  <div className="md:hidden border-b border-slate-100 pb-2 mb-2">
                    <Link
                      to="/dashboard"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43] transition"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#F0F4F8] flex items-center justify-center text-[#102A43]">
                        <Home className="w-4 h-4" />
                      </span>
                      Dashboard
                    </Link>
                    <Link
                      to="/menu"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43] transition"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#F0F4F8] flex items-center justify-center text-[#102A43]">
                        <Utensils className="w-4 h-4" />
                      </span>
                      Daftar Makanan
                    </Link>
                    <Link
                      to="/diet"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43] transition"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#F0F4F8] flex items-center justify-center text-[#102A43]">
                        <Sprout className="w-4 h-4" />
                      </span>
                      Program Diet
                    </Link>
                    <Link
                      to="/progress"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43] transition"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#F0F4F8] flex items-center justify-center text-[#102A43]">
                        <TrendingUp className="w-4 h-4" />
                      </span>
                      Jurnal Harian
                    </Link>
                  </div>

                  {user.role === "admin" && (
                    <Link
                      to="/admin"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-amber-700 hover:bg-amber-50 transition"
                    >
                      <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                        <Shield className="w-4 h-4" />
                      </span>
                      Dashboard Admin
                    </Link>
                  )}

                  <Link
                    to="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-slate-700 hover:bg-[#F0F4F8] hover:text-[#102A43] transition"
                  >
                    <span className="w-8 h-8 rounded-lg bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                      <UserCheck className="w-4 h-4" />
                    </span>
                    Edit Profil
                  </Link>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-[#D94E41] hover:bg-rose-50 transition cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-rose-50 text-[#D94E41] flex items-center justify-center">
                      <LogOut className="w-4 h-4" />
                    </span>
                    Keluar
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div></div>
          )}

        </div>
      </div>
    </header>
  );
}
