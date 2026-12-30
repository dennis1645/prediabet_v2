import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, MapPin, Mail } from "lucide-react";

export default function Footer() {
  return (
    <footer
      id="contact"
      className="bg-[#0B192C] text-slate-300 mt-12 pt-14 pb-10 border-t border-[#1E3A5F] w-full"
    >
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
                <Link to="/dashboard" className="hover:text-[#38BDF8] transition-colors">
                  Dashboard &amp; Health Score
                </Link>
              </li>
              <li>
                <Link to="/menu" className="hover:text-[#38BDF8] transition-colors">
                  Database Pangan Rendah GI
                </Link>
              </li>
              <li>
                <Link to="/diet" className="hover:text-[#38BDF8] transition-colors">
                  Program Diet &amp; 3J
                </Link>
              </li>
              <li>
                <Link to="/chatbot" className="hover:text-[#38BDF8] transition-colors">
                  Konsultasi Sahabat Predi AI
                </Link>
              </li>
              <li>
                <Link to="/progress" className="hover:text-[#38BDF8] transition-colors">
                  Jurnal Harian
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
                <Link to="/#faq" className="hover:text-[#38BDF8] transition-colors">
                  Apa Itu Prediabetes?
                </Link>
              </li>
              <li>
                <Link to="/#fitur" className="hover:text-[#38BDF8] transition-colors">
                  Metode 3J (PERKENI)
                </Link>
              </li>
              <li>
                <Link to="/#cara-kerja" className="hover:text-[#38BDF8] transition-colors">
                  Alur Skrining Klinis
                </Link>
              </li>
              <li>
                <Link to="/#aplikasi" className="hover:text-[#38BDF8] transition-colors">
                  Aplikasi Smartphone
                </Link>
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
  );
}
