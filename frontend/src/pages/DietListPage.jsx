import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { sampleDiets } from "../services/mockData";
import { Check, Star, Clock, AlertTriangle, ShieldAlert, X, SlidersHorizontal } from "lucide-react";
import api from "../services/api";
import Swal, { showSuccessAlert, showErrorAlert } from "../utils/alerts";

const IF_PATTERNS = {
  "12:12": { label: "12:12", eatHours: 12, fastHours: 12, defaultStart: 8, desc: "12 jam makan • 12 jam puasa (pemula)" },
  "14:10": { label: "14:10", eatHours: 10, fastHours: 14, defaultStart: 10, desc: "10 jam makan • 14 jam puasa (menengah)" },
  "16:8": { label: "16:8", eatHours: 8, fastHours: 16, defaultStart: 12, desc: "8 jam makan • 16 jam puasa (populer)" },
};

const fmtHour = (hFloat) => {
  const totalMins = Math.round((((hFloat % 24) + 24) % 24) * 60);
  const hh = String(Math.floor(totalMins / 60)).padStart(2, "0");
  const mm = String(totalMins % 60).padStart(2, "0");
  return `${hh}:${mm}`;
};

export default function DietListPage() {
  const { profile, analysis, setAnalysis, updateProfileAndAnalysis } = useAuth();
  const [activeDietId, setActiveDietId] = useState(analysis?.active_diet || "");
  const [loadingId, setLoadingId] = useState("");

  // Modal state untuk konfigurasi & skrining keamanan Intermittent Fasting
  const [showIfModal, setShowIfModal] = useState(false);
  const [ifPattern, setIfPattern] = useState(analysis?.if_pattern || "16:8");
  const [ifStartHour, setIfStartHour] = useState(
    analysis?.if_start_hour !== undefined ? Number(analysis.if_start_hour) : 12
  );
  const [pregnantOrNursing, setPregnantOrNursing] = useState(false);
  const [eatingDisorderHistory, setEatingDisorderHistory] = useState(false);
  const [specialConditions, setSpecialConditions] = useState({
    type1OrInsulin: false,
    kidneyDisorder: false,
    severeGerdOrLowBp: false,
  });
  const [doctorApproved, setDoctorApproved] = useState(Boolean(analysis?.if_doctor_approved));

  React.useEffect(() => {
    setActiveDietId(analysis?.active_diet || "");
    if (analysis?.if_pattern) setIfPattern(analysis.if_pattern);
    if (analysis?.if_start_hour !== undefined) setIfStartHour(Number(analysis.if_start_hour));
  }, [analysis?.active_diet, analysis?.if_pattern, analysis?.if_start_hour]);

  const userAge = parseFloat(profile?.usia) || 0;
  const isUnder18 = userAge > 0 && userAge < 18;
  const komorbidText = (
    Array.isArray(profile?.komorbiditas) ? profile.komorbiditas.join(" ") : String(profile?.komorbiditas || "")
  ).toLowerCase();
  const hasProfileAbsoluteCondition = /hamil|menyusui|program hamil|gangguan makan|eating disorder/.test(
    komorbidText
  );
  const hasProfileSpecialCondition = /insulin|diabetes tipe 1|ginjal|maag|gerd|tekanan darah rendah|hipotensi/.test(
    komorbidText
  );

  const hasAbsoluteBlock = isUnder18 || hasProfileAbsoluteCondition || pregnantOrNursing || eatingDisorderHistory;
  const needsDoctorApproval =
    hasProfileSpecialCondition ||
    specialConditions.type1OrInsulin ||
    specialConditions.kidneyDisorder ||
    specialConditions.severeGerdOrLowBp;
  const canSubmitIf = !hasAbsoluteBlock && (!needsDoctorApproval || doctorApproved);

  const openIfModal = () => {
    const pat = analysis?.if_pattern || "16:8";
    setIfPattern(pat);
    setIfStartHour(
      analysis?.if_start_hour !== undefined ? Number(analysis.if_start_hour) : IF_PATTERNS[pat].defaultStart
    );
    setShowIfModal(true);
  };

  const handleSelectPattern = (pat) => {
    setIfPattern(pat);
    setIfStartHour(IF_PATTERNS[pat].defaultStart);
  };

  const handleActivateDiet = async (diet) => {
    if (!diet?.available || diet?.comingSoon) return;
    if (activeDietId && activeDietId !== diet.id) {
      const confirmRes = await Swal.fire({
        title: "Ganti Program Diet Aktif?",
        text: `Anda saat ini sedang menjalankan ${analysis?.active_diet_label || activeDietId}. Yakin ingin mengganti ke "${diet.nama}"?`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#059669",
        cancelButtonColor: "#64748b",
        confirmButtonText: "Ya, Ganti Diet",
        cancelButtonText: "Batal",
        customClass: {
          popup: "rounded-3xl shadow-2xl font-sans",
          confirmButton: "rounded-xl font-bold px-5 py-2.5",
          cancelButton: "rounded-xl font-bold px-5 py-2.5",
        },
      });
      if (!confirmRes.isConfirmed) return;
    }
    if (diet.id === "intermittent_fasting") {
      openIfModal();
      return;
    }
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
        err?.message ||
        "Gagal mengaktifkan program diet di server. Silakan coba lagi.";
      await showErrorAlert("Tidak Dapat Mengaktifkan", msg);
    } finally {
      setLoadingId("");
    }
  };

  const handleConfirmIf = async () => {
    if (!canSubmitIf) return;
    try {
      setLoadingId("intermittent_fasting");
      const res = await api.activateDiet("intermittent_fasting", {
        ifPattern,
        ifStartHour,
        absoluteFlags: { pregnantOrNursing, eatingDisorderHistory },
        specialConditions,
        doctorApproved,
      });
      setActiveDietId("intermittent_fasting");
      if (res?.data?.analysis && setAnalysis) {
        setAnalysis(res.data.analysis);
      }
      setShowIfModal(false);
      await showSuccessAlert(
        "Intermittent Fasting Aktif!",
        `Pola IF ${ifPattern} (jendela makan ${fmtHour(ifStartHour)}–${fmtHour(
          ifStartHour + IF_PATTERNS[ifPattern].eatHours
        )}) aktif. Jadwal & menu meal plan di Dashboard telah disesuaikan!`
      );
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Gagal mengaktifkan Intermittent Fasting.";
      await showErrorAlert("Validasi Klinis IF", msg);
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

  const availableDiet = sampleDiets.find((d) => d.id === "mediterania") || sampleDiets[0];
  const recs = Array.isArray(analysis?.diet_recommendations) ? analysis.diet_recommendations : [];
  const medRec = recs.find((r) => r.id === availableDiet.id);
  const topMatchScore = medRec?.match_score || 95;

  const patCfg = IF_PATTERNS[ifPattern] || IF_PATTERNS["16:8"];
  const endHourStr = fmtHour(ifStartHour + patCfg.eatHours);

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
              Saat ini <strong>Diet Mediterania</strong> dan <strong>Intermittent Fasting (12:12 / 14:10 / 16:8)</strong> aktif penuh serta terintegrasi ke target kalori, jadwal meal plan, dan Asisten Predi!. Program lainnya masih dalam tahap pengembangan (Coming Soon).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeDietId === "intermittent_fasting" && (
              <button
                onClick={openIfModal}
                className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-xs cursor-pointer text-sm flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Edit Pola & Jam IF
              </button>
            )}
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
        </div>

        {/* 2 Banner Atas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-10">
          {/* Card Target Kalori */}
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-slate-100 shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Target Kalori Harian
              </div>
              <div className="text-4xl font-black text-emerald-700">
                {analysis?.target_kalori || 1850} <span className="text-base font-semibold text-slate-500">kkal</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-100">
                  Karbo: {analysis?.target_karbo || 200}g
                </span>
                <span className="text-[11px] font-bold bg-teal-50 text-teal-800 px-2.5 py-1 rounded-lg border border-teal-100">
                  Protein: {analysis?.target_protein || 90}g
                </span>
                <span className="text-[11px] font-bold bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg border border-amber-100">
                  Lemak: {analysis?.target_lemak || 60}g
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                Dihitung dari profil tubuh, BMI, dan risiko Anda. Mengaktifkan Diet Mediterania atau Intermittent Fasting menyesuaikan target kalori, makro, serta jadwal makan secara otomatis.
              </p>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs font-bold text-slate-600">
              Diet Aktif:{" "}
              <span className="text-emerald-700 font-extrabold">
                {activeDietId ? (analysis?.active_diet_label || "Diet Aktif") : "Belum Dipilih (Pola Seimbang 3J)"}
              </span>
            </div>
          </div>

          {/* Banner Rekomendasi Utama */}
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

                <div className="p-6 md:p-8 flex-grow flex flex-col justify-between">
                  <div>
                    <h3 className="text-2xl font-black text-slate-900 mb-2">
                      {diet.nama}
                    </h3>
                    <p className="text-slate-500 text-sm leading-relaxed mb-4">
                      {diet.ringkas}
                    </p>

                    <div
                      className={`rounded-2xl p-3.5 border mb-4 text-xs font-semibold ${
                        isComingSoon
                          ? "bg-amber-50/80 border-amber-200/80 text-amber-800"
                          : "bg-emerald-50/70 border-emerald-100 text-emerald-900"
                      }`}
                    >
                      {diet.aturan_harian}
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-5">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Kelebihan Klinis Utama:
                      </p>
                      <ul className="space-y-1.5 text-xs font-semibold text-slate-700">
                        {diet.kelebihan.map((point, pIdx) => (
                          <li key={pIdx} className="flex items-center gap-2">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isComingSoon ? "bg-slate-400" : "bg-emerald-500"
                              }`}
                            ></span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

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
                      diet.id === "intermittent_fasting" ? (
                        <button
                          onClick={openIfModal}
                          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm text-center flex items-center justify-center gap-2 cursor-pointer transition-all"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          Aktif ({analysis?.if_pattern || "16:8"} • {analysis?.if_window_label || "12:00–20:00"}) — Edit Jadwal
                        </button>
                      ) : (
                        <div className="w-full py-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-sm text-center flex items-center justify-center gap-2">
                          <Check className="w-4 h-4 text-emerald-600 stroke-[3]" />
                          Program Pola Makan Aktif
                        </div>
                      )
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

      {/* MODAL PENGATURAN & SKRINING KEAMANAN INTERMITTENT FASTING */}
      {showIfModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black">Pengaturan & Skrining Intermittent Fasting</h3>
                <p className="text-xs text-emerald-100 mt-1">
                  Pilih pola jam makan & pastikan tidak ada kontraindikasi medis sebelum memulai.
                </p>
              </div>
              <button
                onClick={() => setShowIfModal(false)}
                className="p-2 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* 1. Pilihan Pola */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  1. Pilih Pola Puasa & Jendela Makan
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {Object.values(IF_PATTERNS).map((pat) => (
                    <button
                      key={pat.label}
                      type="button"
                      onClick={() => handleSelectPattern(pat.label)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        ifPattern === pat.label
                          ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div className="text-lg font-black text-slate-900">{pat.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{pat.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Edit Jam Mulai Makan */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      2. Atur Jam Mulai Makan (Edit Jadwal)
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Jendela makan aktif:{" "}
                      <strong className="text-emerald-700">
                        {fmtHour(ifStartHour)} – {endHourStr}
                      </strong>{" "}
                      ({patCfg.eatHours} jam makan, {patCfg.fastHours} jam puasa)
                    </div>
                  </div>
                  <select
                    value={ifStartHour}
                    onChange={(e) => setIfStartHour(Number(e.target.value))}
                    className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-800"
                  >
                    {[6, 7, 8, 9, 10, 11, 12, 13, 14].map((h) => (
                      <option key={h} value={h}>
                        Mulai {fmtHour(h)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                    <div className="font-bold text-emerald-700">{fmtHour(ifStartHour)}</div>
                    <div className="text-slate-600">Mulai makan</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                    <div className="font-bold text-emerald-700">
                      {fmtHour(ifStartHour + (ifPattern === "12:12" ? 5 : ifPattern === "14:10" ? 5 : 4))}
                    </div>
                    <div className="text-slate-600">Makan / camilan</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                    <div className="font-bold text-emerald-700">{fmtHour(ifStartHour + patCfg.eatHours - 0.5)}</div>
                    <div className="text-slate-600">Makan terakhir</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                    <div className="font-bold text-slate-800">{endHourStr}</div>
                    <div className="text-slate-600">Mulai puasa s/d {fmtHour(ifStartHour)}</div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 mt-2.5">
                  <strong>Minuman saat berpuasa:</strong> Air putih, Kopi hitam tanpa gula, Teh tanpa gula.
                </p>
              </div>

              {/* 3. Validasi Keras (Tidak Boleh Mengambil IF) */}
              <div className="bg-rose-50/70 rounded-2xl p-4 border border-rose-200">
                <div className="flex items-center gap-2 text-rose-800 font-extrabold text-xs uppercase tracking-wider mb-2">
                  <ShieldAlert className="w-4 h-4" />
                  3. Skrining Kontraindikasi Mutlak (Tidak Diperbolehkan IF)
                </div>
                <div className="space-y-2 text-xs text-slate-700">
                  {isUnder18 && (
                    <div className="text-rose-700 font-bold">
                      • Usia Anda di profil tercatat {userAge} tahun (&lt;18 tahun) — anak &amp; remaja tidak diperbolehkan melakukan IF.
                    </div>
                  )}
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pregnantOrNursing}
                      onChange={(e) => setPregnantOrNursing(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span>Sedang hamil, menyusui, atau sedang program hamil</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eatingDisorderHistory}
                      onChange={(e) => setEatingDisorderHistory(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span>Memiliki riwayat gangguan makan (eating disorder)</span>
                  </label>
                </div>
                {hasAbsoluteBlock && (
                  <div className="mt-3 p-3 bg-rose-100 border border-rose-300 rounded-xl text-xs font-bold text-rose-900">
                    Validasi Keras: Anda TIDAK DIPERBOLEHKAN mengambil program Intermittent Fasting karena alasan keselamatan medis. Silakan pilih Diet Mediterania atau Pola Seimbang 3J.
                  </div>
                )}
              </div>

              {/* 4. Validasi Kondisi Khusus (Wajib Persetujuan Dokter) */}
              <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-200">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs uppercase tracking-wider mb-2">
                  <AlertTriangle className="w-4 h-4" />
                  4. Kondisi Khusus (Hanya dengan Persetujuan Dokter)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={specialConditions.type1OrInsulin}
                      onChange={(e) =>
                        setSpecialConditions((prev) => ({ ...prev, type1OrInsulin: e.target.checked }))
                      }
                      className="mt-0.5 rounded"
                    />
                    <span>Diabetes tipe 1 atau pemakai insulin</span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={specialConditions.kidneyDisorder}
                      onChange={(e) =>
                        setSpecialConditions((prev) => ({ ...prev, kidneyDisorder: e.target.checked }))
                      }
                      className="mt-0.5 rounded"
                    />
                    <span>Gangguan ginjal</span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={specialConditions.severeGerdOrLowBp}
                      onChange={(e) =>
                        setSpecialConditions((prev) => ({ ...prev, severeGerdOrLowBp: e.target.checked }))
                      }
                      className="mt-0.5 rounded"
                    />
                    <span>Maag / GERD parah atau tekanan darah rendah</span>
                  </label>
                </div>

                {needsDoctorApproval && (
                  <div className="mt-3 p-3 bg-amber-100 border border-amber-300 rounded-xl text-xs text-amber-950 space-y-2">
                    <div className="font-bold">
                      Terdeteksi kondisi khusus{hasProfileSpecialCondition ? " (dari profil komorbiditas Anda)" : ""}. Wajib berkonsultasi dengan dokter terlebih dahulu!
                    </div>
                    <label className="flex items-start gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={doctorApproved}
                        onChange={(e) => setDoctorApproved(e.target.checked)}
                        className="mt-0.5 rounded"
                      />
                      <span>Saya sudah berkonsultasi dan mendapat persetujuan dokter untuk menjalankan Intermittent Fasting.</span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowIfModal(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmIf}
                disabled={!canSubmitIf || loadingId === "intermittent_fasting"}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm cursor-pointer disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                {loadingId === "intermittent_fasting"
                  ? "Menyimpan..."
                  : activeDietId === "intermittent_fasting"
                  ? "Simpan Perubahan Jadwal IF"
                  : "Aktifkan Intermittent Fasting"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
