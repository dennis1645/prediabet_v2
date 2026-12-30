import React from "react";
import { Heart } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full bg-white border-t border-[#DCE3EC] py-7 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-500">
        <div className="flex items-center gap-2.5">
          <img src="/WajahMaskot2.png" alt="Predi" className="w-6 h-6 object-contain" />
          <span className="text-[#102A43] font-bold">&copy; {new Date().getFullYear()} PrediaBeat.</span>
          <span>Kendali Gula Darah di Genggaman Anda.</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-500">
          <span>Dirancang sesuai pedoman PERKENI &amp; Kemenkes RI</span>
          <Heart className="w-3.5 h-3.5 text-[#D94E41] fill-[#D94E41] inline" />
          <span>untuk pencegahan prediabetes di Indonesia.</span>
        </div>
      </div>
    </footer>
  );
}
