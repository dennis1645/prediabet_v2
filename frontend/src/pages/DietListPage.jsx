import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { sampleDiets } from "../services/mockData";
import { Check, Star, Clock } from "lucide-react";
import api from "../services/api";
import { showSuccessAlert, showErrorAlert } from "../utils/alerts";

export default function DietListPage() {
  const { analysis, setAnalysis, updateProfileAndAnalysis } = useAuth();
  const [activeDietId, setActiveDietId] = useState(analysis?.active_diet || "");
  const [loadingId, setLoadingId] = useState("");

  React.useEffect(() => {
    setActiveDietId(analysis?.active_diet || "");
  }, [analysis?.active_diet]);

  const handleActivateDiet = async (diet) => {
    if (!diet?.available || diet?.comingSoon) return;
    try {
      setLoadingId(diet.id);
      const res = await api.activateDiet(diet.id);
      setActiveDietId(diet.id);
      if (res?.data?.analysis && setAnalysis) {
        setAnalysis(res.data.analysis);
      } else {
        updateProfileAndAnalysis({
          active_diet: diet.id,
          active_diet_label: diet.nama,
        });
      }
      await showSuccessAlert(
        "Program Diet Aktif!",
        `Program diet berhasil diubah ke "${diet.nama}". Target kalori (${res?.data?.analysis?.target_kalori ?? analysis?.target_kalori} kkal), makronutrien, dan meal plan Anda telah disesuaikan.`
      );
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Gagal mengaktifkan program diet di server. Silakan coba lagi.";
      await showErrorAlert("Tidak Dapat Mengaktifkan", msg);
    } finally {
      setLoadingId("");
    }
  };

  const handleDeactivateDiet = async () => {
    try {
      setLoadingId("deactivate");
      const res = await api.deactivateDiet();
      setActiveDietId("");
      if (res?.data?.analysis && setAnalysis) {
        setAnalysis(res.data.analysis);
      } else {
        updateProfileAndAnalysis({
          active_diet: "",
          active_diet_label: "Belum Dipilih (Pola Seimbang 3J)",
        });
      }
      await showSuccessAlert(
        "Kembali ke Pola Standar",
        "Program diet khusus dinonaktifkan. Target kalori dan meal plan kembali ke pola seimbang 3J standar PrediaBeat."
      );
    } catch (err) {
      await showErrorAlert("Gagal Menonaktifkan", "Terjadi kesalahan saat menonaktifkan program diet.");
    } finally {
      setLoadingId("");
    }
  };

  const availableDiet = sampleDiets.find((d) => d.available) || sampleDiets[0];
  const recs = Array.isArray(analysis?.diet_recommendations) ? analysis.diet_recommendations : [];
  const medRec = recs.find((r) => r.id === availableDiet.id);
  const topMatchScore = medRec?.match_score || 95;

  return (
    <div className="relative min-h-screen py-10">
      {/* Background Orbs */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-200/40 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-0 right-[-100px] w-96 h-96 bg-teal-200/30 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header Navigation */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800">
              Pilih Program Pola Makan
            </h1>
            <p className="text-slate-500 mt-2 max-w-3xl text-sm">
              Saat ini <strong>Diet Mediterania</strong> sudah aktif penuh dan terintegrasi ke target kalori, makronutrien, menu harian, dan Asisten Predi!. Program lainnya sedang dalam tahap pengembangan (Coming Soon).
            </p>
          </div>

          {activeDietId && (
            <button
              onClick={handleDeactivateDiet}
              disabled={loadingId === "deactivate"}
              className="bg-white border border-rose-200 text-rose-600 px-5 py-2.5 rounded-xl font-bold hover:bg-rose-50 transition-all shadow-xs cursor-pointer text-sm disabled:opacity-60"
            >
              Matikan Diet Khusus
            </button>
          )}
        </div>

        {/* 2 Banner Atas (Target Kalori & Program Aktif Siap Pakai) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-10">
          {/* Card Target Kalori */}
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-slate-100 shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Target Kalori Harian
              </div>
              <div className="text-4xl font-black text-emerald-700">
                {analysis.target_kalori} <span className="text-base font-semibold text-slate-500">kkal</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-100">
                  Karbo: {analysis.target_karbo}g
                </span>
                <span className="text-[11px] font-bold bg-teal-50 text-teal-800 px-2.5 py-1 rounded-lg border border-teal-100">
                  Protein: {analysis.target_protein}g
                </span>
                <span className="text-[11px] font-bold bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg border border-amber-100">
                  Lemak: {analysis.target_lemak}g
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                Dihitung dari profil tubuh, BMI, dan risiko Anda. Mengaktifkan Diet Mediterania menyesuaikan target kalori moderat (-150 kkal pada batas aman) serta rasio makro 45% / 22% / 33%.
              </p>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs font-bold text-slate-600">
              Diet Aktif:{" "}
              <span className="text-emerald-700 font-extrabold">
                {activeDietId ? (analysis?.active_diet_label || "Diet Mediterania") : "Belum Dipilih (Pola Seimbang 3J)"}
              </span>
            </div>
          </div>

          {/* Card Paling Direkomendasikan (Diet Mediterania Aktif Penuh) */}
          <div className="lg:col-span-2 bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl shadow-xl shadow-emerald-900/10 p-6 md:p-8 text-white relative overflow-hidden">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 bg-white/20 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-emerald-100 mb-3 border border-white/20">
                  <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                  Rekomendasi Utama Aktif ({topMatchScore}% Match)
                </div>
                <h2 className="text-2xl md:text-3xl font-black">{availableDiet.nama}</h2>
                <p className="text-sm text-emerald-50 mt-2 max-w-xl leading-relaxed">
                  {availableDiet.ringkas}
                </p>
                <p className="text-xs text-emerald-100/90 mt-2 font-semibold">
                  {availableDiet.aturan_harian}
                </p>
              </div>

              {activeDietId === availableDiet.id ? (
                <div className="bg-white/20 border border-white/30 text-white px-6 py-3 rounded-2xl font-black text-sm shrink-0 flex items-center gap-2">
                  <Check className="w-4 h-4 stroke-[3]" />
                  Sedang Aktif
                </div>
              ) : (
                <button
                  onClick={() => handleActivateDiet(availableDiet)}
                  disabled={loadingId === availableDiet.id}
                  className="bg-white text-emerald-700 px-6 py-3 rounded-2xl font-black hover:bg-emerald-50 transition-all shadow-md text-sm shrink-0 cursor-pointer disabled:opacity-70"
                >
                  {loadingId === availableDiet.id ? "Mengaktifkan..." : "Gunakan Diet Ini"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* GRID DIET CATALOG */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {sampleDiets.map((diet) => {
            const isActive = activeDietId === diet.id;
            const isComingSoon = Boolean(diet.comingSoon || !diet.available);

            return (
              <div
                key={diet.id}
                className={`bg-white/90 backdrop-blur-xl rounded-3xl overflow-hidden shadow-sm border transition-all flex flex-col justify-between group ${
                  isComingSoon
                    ? "border-slate-200/80 opacity-85"
                    : isActive
                    ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-xl"
                    : "border-slate-100 hover:shadow-xl hover:-translate-y-1"
                }`}
              >
                {/* Gambar Hero Diet */}
                <div className="relative h-56 bg-slate-100 overflow-hidden">
                  <img
                    src={diet.gambar}
                    alt={diet.nama}
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      isComingSoon ? "grayscale-[35%]" : "group-hover:scale-105"
                    }`}
                  />
                  <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-800 shadow-sm">
                    {diet.kategori}
                  </div>
                  {isComingSoon ? (
                    <div className="absolute top-4 right-4 bg-amber-500 text-white px-3.5 py-1.5 rounded-full text-xs font-black shadow-md flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Coming Soon
                    </div>
                  ) : (
                    isActive && (
                      <div className="absolute top-4 right-4 bg-emerald-600 text-white px-3.5 py-1.5 rounded-full text-xs font-black shadow-md flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        Sedang Aktif
                      </div>
                    )
                  )}
                </div>

                {/* Konten Rinci */}
                <div className="p-6 md:p-8 flex-grow flex flex-col justify-between">
                  <div>
                    <h3 className="text-2xl font-black text-slate-900 mb-2">
                      {diet.nama}
                    </h3>
                    <p className="text-slate-500 text-sm leading-relaxed mb-4">
                      {diet.ringkas}
                    </p>

                    <div className={`rounded-2xl p-3.5 border mb-4 text-xs font-semibold ${
                      isComingSoon
                        ? "bg-amber-50/80 border-amber-200/80 text-amber-800"
                        : "bg-emerald-50/70 border-emerald-100 text-emerald-900"
                    }`}>
                      {diet.aturan_harian}
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-5">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Kelebihan Klinis Utama:
                      </p>
                      <ul className="space-y-1.5 text-xs font-semibold text-slate-700">
                        {diet.kelebihan.map((point, pIdx) => (
                          <li key={pIdx} className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full ${isComingSoon ? "bg-slate-400" : "bg-emerald-500"}`}></span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Tombol Aksi */}
                  <div>
                    {isComingSoon ? (
                      <button
                        type="button"
                        disabled
                        className="w-full py-3.5 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 font-extrabold text-sm text-center flex items-center justify-center gap-2 cursor-not-allowed"
                      >
                        <Clock className="w-4 h-4" />
                        Coming Soon — Dalam Pengembangan
                      </button>
                    ) : isActive ? (
                      <div className="w-full py-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-sm text-center flex items-center justify-center gap-2">
                        <Check className="w-4 h-4 text-emerald-600 stroke-[3]" />
                        Program Pola Makan Aktif
                      </div>
                    ) : (
                      <button
                        onClick={() => handleActivateDiet(diet)}
                        disabled={loadingId === diet.id}
                        className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-sm transition-all shadow-md hover:shadow-lg cursor-pointer disabled:opacity-60"
                      >
                        {loadingId === diet.id ? "Mengaktifkan..." : "Pilih & Aktifkan Program Ini"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
