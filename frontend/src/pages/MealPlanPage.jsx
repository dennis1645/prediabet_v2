import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { RotateCw, CheckCircle2, Check, Clock, Sparkles } from "lucide-react";
import api from "../services/api";
import { showToast } from "../utils/alerts";

const WAKTU_ICONS = {
  "Sarapan Pagi": "🌅",
  "Selingan Pagi": "🍎",
  "Makan Siang": "☀️",
  "Selingan Sore": "🥜",
  "Makan Malam": "🌙",
};

const parseLoggedMeals = (notes) => {
  if (!notes) return { Sarapan: [], "Makan Siang": [], "Makan Malam": [], Selingan: [] };
  const lines = notes.split("\n");
  const result = { Sarapan: [], "Makan Siang": [], "Makan Malam": [], Selingan: [] };

  for (const line of lines) {
    const match = line.match(/^\[(.*?)\]\s*(.*?)(?:\s*\((?:[^()]*?(\d+)\s*kkal)\))?\s*$/);
    if (match) {
      const slotRaw = match[1].trim().toLowerCase();
      const foodName = match[2].trim();
      const calories = match[3] ? parseInt(match[3], 10) : 0;

      let key = "Selingan";
      if (slotRaw.includes("selingan") || slotRaw.includes("snack")) key = "Selingan";
      else if (slotRaw.includes("sarapan") || slotRaw.includes("pagi")) key = "Sarapan";
      else if (slotRaw.includes("siang")) key = "Makan Siang";
      else if (slotRaw.includes("malam")) key = "Makan Malam";

      result[key].push({ nama: foodName, kalori: calories, raw: line });
    }
  }
  return result;
};

const mapSlotToKey = (waktu) => {
  const w = (waktu || "").toLowerCase();
  if (w.includes("sarapan")) return "Sarapan";
  if (w.includes("siang")) return "Makan Siang";
  if (w.includes("malam")) return "Makan Malam";
  return "Selingan";
};

export default function MealPlanPage() {
  const { profile, analysis, setAnalysis, loading } = useAuth();
  const navigate = useNavigate();
  const [liveData, setLiveData] = useState({ analysis, todayLog: null });
  const [mealPlan, setMealPlan] = useState(analysis?.meal_plan || []);
  const [activeMealSlot, setActiveMealSlot] = useState("ALL");
  const [shuffling, setShuffling] = useState(false);

  useEffect(() => {
    if (!loading && !profile) {
      navigate("/questionnaire", { replace: true });
    }
  }, [profile, loading, navigate]);

  useEffect(() => {
    if (analysis?.meal_plan) {
      setMealPlan(analysis.meal_plan);
    }
  }, [analysis]);

  useEffect(() => {
    async function loadData() {
      try {
        const res = await api.getDashboard();
        if (res.success && res.data) {
          if (res.data.analysis) {
            setAnalysis(res.data.analysis);
            if (res.data.analysis.meal_plan) {
              setMealPlan(res.data.analysis.meal_plan);
            }
          }
          setLiveData(res.data);
        }
      } catch (err) {
        console.warn("Failed to load meal plan:", err.message);
      }
    }
    loadData();
  }, [setAnalysis]);

  const currentAnalysis = liveData.analysis || analysis || {};
  const loggedMeals = parseLoggedMeals(liveData.todayLog?.notes);

  const handleRegenerateMenu = async () => {
    setShuffling(true);
    try {
      const res = await api.regenerateMealPlan();
      if (res.success && res.data?.meal_plan) {
        setMealPlan(res.data.meal_plan);
        showToast("Menu harian berhasil diacak ulang!", "success");
      }
    } catch (err) {
      const updated = mealPlan.map((slot) => ({
        ...slot,
        items: [...slot.items].sort(() => Math.random() - 0.5),
      }));
      setMealPlan(updated);
      showToast("Menu diacak ulang secara lokal.", "info");
    } finally {
      setShuffling(false);
    }
  };

  const handleMarkMealConsumed = async (slot, item) => {
    try {
      const mealTime = mapSlotToKey(slot.waktu);
      const res = await api.logFoodDirect({
        food_name: item.nama,
        calories: item.kalori || 150,
        meal_time: mealTime,
        protein: item.protein || 10,
        karbo: item.karbo || 20,
        lemak: item.lemak || 5,
      });

      if (res && res.success) {
        showToast(`${item.nama} dicatat ke progres ${mealTime} hari ini!`, "success");
        const fresh = await api.getDashboard();
        if (fresh.success && fresh.data) {
          setLiveData(fresh.data);
        }
      }
    } catch (err) {
      showToast("Gagal mencatat menu ke progres harian.", "error");
    }
  };

  return (
    <div className="min-h-screen py-6 sm:py-8 px-4 sm:px-6 lg:px-8 bg-[#F6F8FB]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-widest mb-1">
              Today&apos;s Meal Plan 3J
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">
              Rencana Makan Hari Ini
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              Diselaraskan dengan target{" "}
              <b className="text-[#0369A1]">{currentAnalysis.target_kalori || 1850} kkal/hari</b>, indeks glikemik rendah, dan profil klinis Anda.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRegenerateMenu}
            disabled={shuffling}
            className="inline-flex items-center justify-center gap-2 bg-[#102A43] hover:bg-[#1E3A5F] text-white px-4 py-2.5 rounded-xl font-bold transition-colors cursor-pointer disabled:opacity-75 text-xs sm:text-sm shrink-0"
          >
            <RotateCw className={`w-4 h-4 ${shuffling ? "animate-spin" : ""}`} />
            <span>{shuffling ? "Mengacak Menu..." : "Ganti Menu"}</span>
          </button>
        </div>

        {/* Filter Tabs */}
        {mealPlan.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveMealSlot("ALL")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  activeMealSlot === "ALL"
                    ? "bg-[#102A43] text-white border-[#102A43]"
                    : "bg-white text-slate-600 border-[#DCE3EC] hover:border-[#0284C7]"
                }`}
              >
                Semua Slot ({mealPlan.length})
              </button>
              {mealPlan.map((slot, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveMealSlot(slot.waktu)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    activeMealSlot === slot.waktu
                      ? "bg-[#0284C7] text-white border-[#0284C7]"
                      : "bg-white text-slate-600 border-[#DCE3EC] hover:border-[#0284C7]"
                  }`}
                >
                  <span>{WAKTU_ICONS[slot.waktu] || "🍽️"}</span>
                  <span>{slot.waktu}</span>
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {mealPlan
                .filter((slot) => activeMealSlot === "ALL" || slot.waktu === activeMealSlot)
                .map((slot, idx) => {
                  const totalSlotKal = slot.items.reduce((sum, item) => sum + (item.kalori || 0), 0);
                  const targetSlotKal = slot.target_kalori_slot || Math.round((currentAnalysis.target_kalori || 1850) / mealPlan.length);
                  const slotPct = Math.min(100, Math.round((totalSlotKal / targetSlotKal) * 100));

                  const slotKey = mapSlotToKey(slot.waktu);
                  const loggedForThisSlot = loggedMeals[slotKey] || [];
                  const isConsumed = loggedForThisSlot.length > 0;
                  const loggedNames = loggedForThisSlot.map((l) => l.nama.toLowerCase());
                  const matchesPlanned = slot.items.some((item) =>
                    loggedNames.some((lname) => lname.includes(item.nama.toLowerCase()) || item.nama.toLowerCase().includes(lname))
                  );

                  return (
                    <article
                      key={idx}
                      className={`bg-white border rounded-2xl p-4 sm:p-5 transition-all ${
                        isConsumed ? "border-[#0284C7]" : "border-[#DCE3EC]"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 mb-4 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#102A43] flex items-center justify-center text-lg shrink-0">
                            {WAKTU_ICONS[slot.waktu] || "🍽️"}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-base sm:text-lg font-extrabold text-[#102A43]">
                                {slot.waktu}
                              </h2>
                              {slot.jam && (
                                <span className="text-[11px] bg-[#F0F4F8] text-[#0369A1] border border-[#BAE6FD] px-2.5 py-0.5 rounded-full font-bold tabular-nums">
                                  {slot.jam}
                                </span>
                              )}
                              {isConsumed ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0369A1] bg-[#E0F2FE] border border-[#BAE6FD] px-2.5 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3 text-[#0284C7]" />
                                  {matchesPlanned ? "Sudah Dikonsumsi" : "Tercatat (Log Aktual)"}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  Belum Dicatat
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {slot.items.length} menu · target ~{targetSlotKal} kkal
                            </p>
                          </div>
                        </div>

                        <div className="min-w-[180px] tabular-nums">
                          <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1.5">
                            <span>{isConsumed ? "Terkonsumsi" : "Estimasi Slot"}</span>
                            <span className="text-[#0369A1] font-extrabold">
                              {isConsumed ? loggedForThisSlot.reduce((s, x) => s + (x.kalori || 0), 0) : totalSlotKal} kkal
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0284C7] transition-all duration-500"
                              style={{ width: `${slotPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {isConsumed && !matchesPlanned && (
                        <div className="mb-3.5 px-3.5 py-2.5 rounded-xl bg-[#F0F4F8] border border-[#BAE6FD] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="text-[#102A43] font-bold">
                            Tercatat di Progres:{" "}
                            <span className="text-[#0369A1]">
                              {loggedForThisSlot.map((l) => `${l.nama} (${l.kalori} kkal)`).join(" • ")}
                            </span>
                          </div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0369A1] bg-white px-2 py-0.5 rounded-md border border-[#BAE6FD]">
                            Sinkron Progress
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {slot.items.map((item, itemIdx) => {
                          const itemConsumed = isConsumed && loggedNames.some((l) => l.includes(item.nama.toLowerCase()));

                          return (
                            <div
                              key={itemIdx}
                              className={`flex items-center gap-3.5 p-3 rounded-xl border transition-all ${
                                itemConsumed
                                  ? "bg-[#F0F9FF] border-[#0284C7]"
                                  : "bg-[#F8FAFC] border-[#DCE3EC] hover:border-[#93C5FD]"
                              }`}
                            >
                              <div className="w-20 h-20 rounded-xl bg-white border border-[#DCE3EC] overflow-hidden shrink-0 flex items-center justify-center">
                                {item.gambar ? (
                                  <img
                                    src={item.gambar}
                                    alt={item.nama}
                                    loading="lazy"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-2xl">
                                    {item.kategori === "Buah" ? "🍎" : item.kategori === "Sayur" ? "🥦" : item.kategori === "Lauk" ? "🍗" : "🍚"}
                                  </span>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <h3 className="text-sm font-extrabold text-[#102A43] truncate">
                                      {item.nama}
                                    </h3>
                                    <p className="text-[11px] text-slate-500 font-semibold truncate">
                                      {item.porsi}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE3EC] text-[11px] font-extrabold text-[#102A43] shrink-0 tabular-nums">
                                    {item.kalori} kkal
                                  </span>
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-[10px] font-bold tabular-nums">
                                    <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800">
                                      K {item.karbo || 15}g
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE3EC] text-[#102A43]">
                                      P {item.protein || 8}g
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800">
                                      L {item.lemak || 4}g
                                    </span>
                                  </div>

                                  {itemConsumed ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0284C7]">
                                      <Check className="w-3.5 h-3.5" />
                                      Sudah
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkMealConsumed(slot, item)}
                                      className="inline-flex items-center gap-1 bg-white hover:bg-[#102A43] text-[#102A43] hover:text-white border border-[#DCE3EC] hover:border-[#102A43] rounded-lg py-1 px-2.5 text-[11px] font-bold transition-colors cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Catat</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
            </div>
          </>
        ) : (
          <div className="bg-white border border-[#DCE3EC] rounded-2xl p-8 text-center">
            <Sparkles className="w-8 h-8 text-[#0284C7] mx-auto mb-3" />
            <p className="text-sm font-bold text-[#102A43]">Rencana makan belum tersedia.</p>
            <p className="text-xs text-slate-500 mt-1">Klik tombol Ganti Menu untuk menyusun rencana makan 3J Anda.</p>
          </div>
        )}

        <div className="bg-white rounded-xl p-4 text-center border border-[#DCE3EC]">
          <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-3xl mx-auto">
            ⚠️ Rekomendasi nutrisi ini bersifat informatif berbasis dataset klinis metode 3J. Konsultasikan dengan dokter spesialis atau ahli gizi klinis untuk intervensi medis personal lebih lanjut.
          </p>
        </div>
      </div>
    </div>
  );
}
