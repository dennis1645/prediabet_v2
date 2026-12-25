import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Sparkles,
  ArrowRight,
  RotateCw,
  Bell,
  HeartPulse,
  CheckCircle2,
  Check,
  AlertTriangle,
  Info,
  Clock,
  Utensils,
  Flame,
  Zap,
  Scale,
  ListCheck,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import api from "../services/api";
import { showToast } from "../utils/alerts";

export default function DashboardPage() {
  const { user, profile, analysis, setAnalysis, loading } = useAuth();
  const navigate = useNavigate();
  const [shuffling, setShuffling] = useState(false);
  const [liveData, setLiveData] = useState({ profile, analysis, needsUpdate: false });
  const [mealPlan, setMealPlan] = useState(analysis?.meal_plan || []);
  const [shuffleToast, setShuffleToast] = useState("");
  const [editingFreq, setEditingFreq] = useState(false);
  const [savingFreq, setSavingFreq] = useState(false);

  const formatDisplayName = (rawName) =>
    (rawName || "Sahabat Sehat")
      .replace(/[_.-]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const handleUpdateFrequency = async (frequencyKey) => {
    setSavingFreq(true);
    try {
      const res = await api.updateMealFrequency(frequencyKey);
      if (res.success && res.data?.analysis) {
        setAnalysis(res.data.analysis);
        setLiveData((prev) => ({
          ...prev,
          profile: res.data.profile || prev.profile,
          analysis: res.data.analysis,
        }));
        if (Array.isArray(res.data.analysis.meal_plan)) {
          setMealPlan(res.data.analysis.meal_plan);
        }
        setEditingFreq(false);
        showToast(res.message || "Pola waktu makan diperbarui!", "success");
      }
    } catch (err) {
      showToast(err.message || "Gagal mengubah pola waktu makan.", "error");
    } finally {
      setSavingFreq(false);
    }
  };

  // Jika pengguna belum mengisi kuesioner kesehatan, wajib dialihkan ke kuesioner terlebih dahulu
  React.useEffect(() => {
    if (!loading && !profile) {
      navigate("/questionnaire", { replace: true });
    }
  }, [profile, loading, navigate]);

  // Sync state if analysis updates
  React.useEffect(() => {
    if (analysis?.meal_plan) {
      setMealPlan(analysis.meal_plan);
    }
  }, [analysis]);

  // Load fresh dashboard data from backend API
  React.useEffect(() => {
    async function loadFreshDashboard() {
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
        console.warn("Could not load live dashboard from server, using cached session:", err.message);
        if (err.status === 404 || err.needsQuestionnaire) {
          navigate("/questionnaire", { replace: true });
        }
      }
    }
    loadFreshDashboard();
  }, [navigate, setAnalysis]);

  const currentAnalysis = liveData.analysis || analysis || {};

  // Macro calculation
  const totalMacroKal =
    (currentAnalysis.target_karbo || 231) * 4 +
    (currentAnalysis.target_protein || 92) * 4 +
    (currentAnalysis.target_lemak || 62) * 9;

  const karboPct = totalMacroKal
    ? Math.round((((currentAnalysis.target_karbo || 231) * 4) / totalMacroKal) * 100)
    : 50;
  const proteinPct = totalMacroKal
    ? Math.round((((currentAnalysis.target_protein || 92) * 4) / totalMacroKal) * 100)
    : 20;
  const lemakPct = totalMacroKal
    ? Math.round((((currentAnalysis.target_lemak || 62) * 9) / totalMacroKal) * 100)
    : 30;

  const diffCal = (currentAnalysis.target_kalori || 1850) - (currentAnalysis.tdee || 2150);

  const healthScore = currentAnalysis.health_score || {
    score: 0,
    status: "Belum Ada Catatan Minggu Ini",
    metrics: { days_logged: 0, avg_adherence: 0, total_exercise_minutes: 0 },
    breakdown: { food_quality: 0 },
  };

  const weeklyInsight = currentAnalysis.weekly_insight || {
    message: "Mulai catat asupan makanan dan aktivitas fisik Anda di Jurnal Harian untuk mengaktifkan evaluasi Health Score mingguan.",
    priorities: ["Catat menu makan atau olahraga hari ini untuk melihat skor progres mingguan Anda."],
  };

  const waktuIcons = {
    "Sarapan Pagi": "🌅",
    "Selingan Pagi": "🍎",
    "Makan Siang": "☀️",
    "Selingan Sore": "🥜",
    "Makan Malam": "🌙",
  };

  // Interactive menu re-shuffle via backend API
  const handleRegenerateMenu = async () => {
    setShuffling(true);
    try {
      const res = await api.regenerateMealPlan();
      if (res.success && res.data?.meal_plan) {
        setMealPlan(res.data.meal_plan);
        showToast("success", "Menu harian berhasil diacak ulang dari server!");
      }
    } catch (err) {
      // Local fallback shuffle if offline
      const updated = mealPlan.map((slot) => ({
        ...slot,
        items: [...slot.items].sort(() => Math.random() - 0.5),
      }));
      setMealPlan(updated);
      showToast("info", "Menu diacak ulang secara lokal.");
    } finally {
      setShuffling(false);
    }
  };

  // Helper: Parse catatan makanan yang sudah dicatat di daily_progress_logs hari ini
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

  const loggedMeals = parseLoggedMeals(liveData.todayLog?.notes);

  // Aksi Cepat: Tandai menu rencana sebagai sudah dikonsumsi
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
        showToast("success", `${item.nama} berhasil dicatat ke menu ${mealTime} hari ini!`);
        const fresh = await api.getDashboard();
        if (fresh.success && fresh.data) {
          setLiveData(fresh.data);
        }
      }
    } catch (err) {
      showToast("error", "Gagal mencatat menu ke progres harian.");
    }
  };

  return (
    <div className="relative min-h-screen pb-20 font-sans">
      
      {/* Background Floating Orbs Sesuai dashboard.html */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-28 -left-24 w-[28rem] h-[28rem] rounded-full bg-emerald-200/40 blur-3xl"></div>
        <div className="absolute top-24 -right-28 w-[24rem] h-[24rem] rounded-full bg-teal-200/45 blur-3xl"></div>
        <div className="absolute bottom-0 left-1/3 w-[32rem] h-[18rem] rounded-full bg-cyan-100/40 blur-3xl"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 w-full relative z-10">
        
        {/* ========================================================= */}
        {/* 1. REMINDER UPDATE PROFIL (Hanya muncul >= 30 hari)        */}
        {/* ========================================================= */}
        {liveData?.needsUpdate && (
          <div className="mb-8 bg-white/80 backdrop-blur-xl rounded-[1.75rem] p-5 md:p-6 border-l-4 border-amber-400 border border-slate-200/60 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-5 animate-fade-in">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-xl shrink-0 shadow-xs">
                <Bell className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-600 mb-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                  <span>Reminder Profil Klinis</span>
                </div>
                <h3 className="text-amber-950 font-extrabold text-base md:text-lg">
                  Waktunya Update Profil Kesehatanmu
                </h3>
                <p className="text-amber-800/90 text-sm mt-0.5 leading-relaxed max-w-2xl">
                  Kondisi metabolisme tubuh selalu berkembang. Perbarui berat badan dan data lab terkini agar target kalori 3J serta menu harian tetap presisi.
                </p>
              </div>
            </div>
            <Link
              to="/questionnaire"
              className="shrink-0 w-full md:w-auto text-center bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-2xl font-extrabold text-sm transition-all shadow-lg shadow-amber-500/20 hover:-translate-y-0.5"
            >
              Perbarui Sekarang
            </Link>
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. HERO GREETING (Sesuai dashboard.html)                  */}
        {/* ========================================================= */}
        <section className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-6 md:p-8 lg:p-10 text-white shadow-2xl shadow-emerald-900/10 mb-8 animate-fade-in">
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute -top-24 -right-16 w-72 h-72 bg-white rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-1/3 w-96 h-32 bg-emerald-200 rounded-full blur-3xl"></div>
          </div>
          
          <div className="relative grid grid-cols-1 lg:grid-cols-[1.25fr_.75fr] gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3.5 py-1.5 text-xs font-bold mb-5 backdrop-blur">
                <span className="w-2 h-2 rounded-full bg-lime-300 animate-pulse"></span>
                <span>Dashboard Kesehatan Aktif</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
                Halo, {formatDisplayName(profile?.nama || user?.username)} 👋<br />
                <span className="text-emerald-100">menu harianmu siap.</span>
              </h1>
              <p className="mt-4 text-emerald-50/90 text-sm md:text-base leading-relaxed max-w-2xl font-normal">
                Target kalori, makronutrien, jadwal makan teratur, diet aktif, dan rekomendasi hidangan hari ini telah disesuaikan dengan panduan medis PERKENI.
              </p>
            </div>

            {/* Status Pills Widget */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-3xl bg-white/15 border border-white/20 backdrop-blur p-5">
                <p className="text-xs font-bold text-emerald-100 uppercase tracking-wider mb-2">Pola Makan</p>
                <div className="text-2xl font-black">Normal 3J</div>
                <p className="text-xs text-emerald-100 mt-1">{analysis.frekuensi_makan || "3x makan utama"}</p>
              </div>

              <div className="rounded-3xl bg-white/15 border border-white/20 backdrop-blur p-5">
                <p className="text-xs font-bold text-emerald-100 uppercase tracking-wider mb-2">Skor Risiko</p>
                <div className="text-3xl font-black">{analysis.skor_risiko || "68"}</div>
                <p className="text-xs text-emerald-100 mt-1 truncate">{analysis.kategori_risiko || "Prediabetes"}</p>
              </div>

              <div className="col-span-2 rounded-3xl bg-white/15 border border-white/20 backdrop-blur p-5">
                <p className="text-xs font-bold text-emerald-100 uppercase tracking-wider mb-1">Status Diet Aktif</p>
                <div className="text-xl font-black">{analysis.active_diet_label || "Diet Mediterania"}</div>
                <p className="text-xs text-emerald-100 mt-1 leading-relaxed">
                  Pola makan seimbang kaya serat dan rendah indeks glikemik untuk stabilisasi insulin.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. HEALTH SCORE MINGGU INI & RINGKASAN PROGRESS           */}
        {/* ========================================================= */}
        <section className="rounded-[2rem] p-5 md:p-7 mb-8 border border-emerald-100 bg-white/95 backdrop-blur-xl relative overflow-hidden shadow-sm animate-fade-in">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-100/70 blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-100/60 blur-3xl pointer-events-none"></div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.1fr_.9fr] gap-8 items-stretch">
            
            {/* Kiri: Health Score Widget */}
            <div className="flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-100 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 mb-4">
                  <HeartPulse className="w-4 h-4 text-emerald-600" />
                  <span>Health Score Minggu Ini</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                  <div className="flex items-end gap-2">
                    <span className="text-6xl md:text-7xl font-black tracking-tight text-slate-900 leading-none">
                      {healthScore.score}
                    </span>
                    <span className="text-xl md:text-2xl font-black text-slate-400 mb-2">/100</span>
                  </div>

                  <div className="sm:mb-2">
                    <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-100 px-4 py-2 rounded-2xl text-sm font-black">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{healthScore.status}</span>
                    </span>
                  </div>
                </div>

                {/* Score Bar */}
                <div className="mt-5 h-4 rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-700"
                    style={{ width: `${Math.min(100, healthScore.score)}%` }}
                  ></div>
                </div>

                <p className="text-sm md:text-base font-bold text-slate-700 mt-4 leading-relaxed">
                  {weeklyInsight.message}
                </p>

                <p className="text-xs font-semibold text-slate-400 mt-3 leading-relaxed">
                  Dihitung dari {healthScore.metrics.days_logged} hari catatan pada minggu berjalan.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                <Link
                  to="/progress"
                  className="inline-flex justify-center items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black px-5 py-3 rounded-2xl shadow-lg transition-all hover:-translate-y-0.5 text-sm"
                >
                  <span>Lihat Detail Progress</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/chatbot"
                  className="inline-flex justify-center items-center gap-2 bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-700 font-black px-5 py-3 rounded-2xl transition-all hover:-translate-y-0.5 text-sm"
                >
                  <span>Tanya Sahabat Predi</span>
                </Link>
              </div>
            </div>

            {/* Kanan: Ringkasan Progress Grid */}
            <div className="rounded-[1.75rem] bg-slate-50/90 border border-slate-100 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <ListCheck className="w-4 h-4 text-emerald-600" />
                      <span>Ringkasan Progress Mingguan</span>
                    </p>
                    <p className="text-xs font-bold text-slate-400 mt-0.5">Detail log harian ada di halaman Progress.</p>
                  </div>
                  <span className="hidden sm:inline-flex text-[10px] font-black text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full">
                    7 Hari Terakhir
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Catatan Log</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {healthScore.metrics.days_logged}
                      <span className="text-sm text-slate-400">/7 hari</span>
                    </p>
                  </div>
                  
                  <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Meal Plan</p>
                    <p className="text-2xl font-black text-emerald-700 mt-1">
                      {healthScore.metrics.avg_adherence}%
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Aktivitas Fisik</p>
                    <p className="text-2xl font-black text-orange-600 mt-1">
                      {healthScore.metrics.total_exercise_minutes}
                      <span className="text-sm text-slate-400">/150 mnt</span>
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Kualitas Makanan</p>
                    <p className="text-base font-black text-purple-700 mt-2">
                      {(() => {
                        const fq = Number(healthScore.breakdown?.food_quality || 0);
                        const label =
                          fq <= 0
                            ? "Belum Ada Data"
                            : fq >= 8
                            ? "Sangat Baik"
                            : fq >= 6
                            ? "Cukup Baik"
                            : "Perlu Perbaikan";
                        return `${label} (${fq}/10)`;
                      })()}
                    </p>
                  </div>
                </div>
              </div>

              {weeklyInsight.priorities && weeklyInsight.priorities.length > 0 && (
                <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-200/80 p-3.5 flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-black text-amber-900">Fokus Langkah Berikutnya:</p>
                    <p className="text-xs font-medium text-amber-800 mt-0.5 leading-relaxed">
                      {weeklyInsight.priorities[0]}
                    </p>
                  </div>
                </div>
              )}
            </div>

          </div>
        </section>

        {/* ========================================================= */}
        {/* 4. SUMMARY CARDS (BMI, RISIKO, TARGET KALORI, TDEE)       */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          
          {/* Card 1: BMI */}
          <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[1.75rem] p-6 relative overflow-hidden shadow-sm hover:-translate-y-1 transition-all">
            <div className="absolute -right-8 -top-8 w-28 h-28 bg-emerald-100 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl mb-4">
                <Scale className="w-6 h-6 text-emerald-600" />
              </div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">BMI Anda</p>
              <div className="text-4xl font-black text-slate-800 mt-1">{currentAnalysis.bmi || 0}</div>
              <span className="inline-flex mt-3 bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs font-extrabold px-3 py-1 rounded-full">
                {currentAnalysis.status_bmi || currentAnalysis.kategori_bmi || "Normal"}
              </span>
              {(() => {
                const bbiVal = Number(currentAnalysis.bbi || 0);
                if (!bbiVal) return null;
                const selisih = Number(currentAnalysis.selisih_bbi ?? 0);
                const selisihLabel =
                  Math.abs(selisih) < 0.5
                    ? "Ideal"
                    : selisih > 0
                    ? `+${selisih} kg dari ideal`
                    : `${selisih} kg dari ideal`;
                return (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-500">BBI (Ideal):</span>
                    <span className="font-black text-slate-800">
                      {bbiVal} kg <span className="font-semibold text-slate-500">({selisihLabel})</span>
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Card 2: Risiko Diabetes */}
          <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[1.75rem] p-6 relative overflow-hidden shadow-sm hover:-translate-y-1 transition-all">
            <div className="absolute -right-8 -top-8 w-28 h-28 bg-rose-100 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl mb-4">
                <HeartPulse className="w-6 h-6 text-rose-600" />
              </div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Risiko Diabetes</p>
              <div className="text-4xl font-black text-slate-800 mt-1">{currentAnalysis.skor_risiko ?? 0}</div>
              <span className="inline-flex mt-3 bg-rose-50 text-rose-700 border border-rose-100 text-xs font-extrabold px-3 py-1 rounded-full">
                {currentAnalysis.kategori_risiko || "Rendah"}
              </span>
            </div>
          </div>

          {/* Card 3: Target Kalori */}
          <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[1.75rem] p-6 relative overflow-hidden shadow-sm hover:-translate-y-1 transition-all">
            <div className="absolute -right-8 -top-8 w-28 h-28 bg-teal-100 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center text-xl mb-4">
                <Flame className="w-6 h-6 text-teal-600" />
              </div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Target Kalori</p>
              <div className="text-4xl font-black text-slate-800 mt-1">{currentAnalysis.target_kalori || 1850}</div>
              <div className="flex flex-wrap gap-2 mt-3">
                <span className="bg-teal-50 text-teal-700 border border-teal-100 text-xs font-extrabold px-3 py-1 rounded-full">
                  kkal / hari
                </span>
                <span className="bg-amber-50 text-amber-700 border border-amber-100 text-xs font-extrabold px-3 py-1 rounded-full">
                  {diffCal < 0 ? `Defisit ${Math.abs(diffCal)} kkal` : "Sesuai TDEE"}
                </span>
              </div>
            </div>
          </div>

          {/* Card 4: TDEE */}
          <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[1.75rem] p-6 relative overflow-hidden shadow-sm hover:-translate-y-1 transition-all">
            <div className="absolute -right-8 -top-8 w-28 h-28 bg-cyan-100 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center text-xl mb-4">
                <Zap className="w-6 h-6 text-cyan-600" />
              </div>
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider">TDEE</p>
              <div className="text-4xl font-black text-slate-800 mt-1">{currentAnalysis.tdee || 2150}</div>
              <p className="text-xs text-slate-500 font-semibold mt-3">Estimasi pembakaran energi harian.</p>
            </div>
          </div>

        </section>

        {/* ========================================================= */}
        {/* 5. NUTRITION CONTROL CENTER & ASIDE (Sesuai dashboard.html) */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          
          {/* Kiri (2 Kolom): Target Makro & Pola Makan */}
          <div className="lg:col-span-2 bg-white/85 backdrop-blur-xl border border-white rounded-[2rem] p-6 md:p-8 shadow-[0_24px_70px_rgba(15,23,42,0.06)]">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-1">
                  Nutrition Control Center
                </p>
                <h2 className="text-2xl font-black text-slate-800">Target Makro & Pola Makan</h2>
                <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                  Pantau komposisi target harian dan pengaturan diet/pola makan yang sedang aktif.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 bg-white border border-slate-200/80 rounded-2xl px-4 py-2 text-xs font-extrabold text-slate-600 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Live Profile</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* Pola Waktu Makan */}
              <div className="rounded-3xl bg-slate-50/80 border border-slate-200/70 p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white text-teal-600 flex items-center justify-center text-xl shadow-xs shrink-0">
                    <Clock className="w-6 h-6 text-teal-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">
                      Pola Waktu Makan
                    </p>
                    <h3 className="font-black text-slate-800 text-lg">
                      {!analysis.pola_waktu_makan || analysis.pola_waktu_makan === "makan_biasa"
                        ? "Pola Makan Teratur (3J)"
                        : String(analysis.pola_waktu_makan).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {analysis.frekuensi_makan || "3 kali makan utama + 2 kali selingan sehat."}
                    </p>
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setEditingFreq((v) => !v)}
                        className="text-[11px] bg-white border border-slate-200 text-slate-700 font-black px-3.5 py-1.5 rounded-xl hover:bg-slate-100 transition shadow-2xs cursor-pointer"
                      >
                        {editingFreq ? "Tutup Pilihan" : "Ubah Frekuensi Makan"}
                      </button>
                    </div>
                    {editingFreq && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: "normal_3j", label: "3x Utama + 2x Selingan (Normal 3J)" },
                          { id: "3_kali", label: "3x Makan Utama (Tanpa Selingan)" },
                          { id: "2_kali", label: "2x Makan Utama + 1x Selingan" },
                          { id: "2_kali_ketat", label: "2x Makan Utama (Tanpa Selingan)" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={savingFreq}
                            onClick={() => handleUpdateFrequency(opt.id)}
                            className={`text-left px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              (analysis.meal_frequency || "normal_3j") === opt.id
                                ? "bg-teal-600 text-white border-teal-600"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-teal-50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Diet Aktif */}
              <div className="rounded-3xl bg-emerald-50/80 border border-emerald-100 p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white text-emerald-600 flex items-center justify-center text-xl shadow-xs">
                    <Utensils className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-black text-emerald-600 uppercase tracking-wider mb-1">
                      Diet Aktif
                    </p>
                    <h3 className="font-black text-slate-800 text-lg">{analysis.active_diet_label || "Diet Mediterania"}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Pola makan seimbang kaya asam lemak tak jenuh dan serat larut penahan glukosa.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <Link
                        to="/diet"
                        className="text-[11px] bg-white border border-emerald-200 text-emerald-700 font-black px-3.5 py-1.5 rounded-xl hover:bg-emerald-50 transition shadow-2xs"
                      >
                        Ganti Program Diet
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Catatan Adaptasi Box (Sesuai dashboard.html) */}
            {analysis.catatan_pola_makan && (
              <div className="rounded-3xl bg-amber-50/80 border border-amber-200/80 p-5 mb-7">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white text-amber-600 flex items-center justify-center shadow-xs shrink-0">
                    <Lightbulb className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-amber-900 mb-2">Catatan Adaptasi Klinis</h4>
                    <ul className="space-y-1.5">
                      {analysis.catatan_pola_makan.map((catatan, i) => {
                        const displayNote =
                          !analysis.active_diet && typeof catatan === "string" && catatan.startsWith("Diet ")
                            ? "Pola seimbang 3J standar aktif: Atur jadwal teratur, jumlah kalori terukur, dan pilih jenis makanan rendah indeks glikemik."
                            : catatan;
                        return (
                          <li key={i} className="text-xs text-amber-800 leading-relaxed flex items-start gap-2">
                            <span className="text-amber-500 font-bold">•</span>
                            <span>{displayNote}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* 3 Makronutrien Bar Cards (Realisasi Tercatat vs Target Harian) */}
            {(() => {
              const actualKarbo = Math.round(liveData.todayLog?.actual_karbo || 0);
              const actualProtein = Math.round(liveData.todayLog?.actual_protein || 0);
              const actualLemak = Math.round(liveData.todayLog?.actual_lemak || 0);
              const targetKarbo = Math.max(analysis.target_karbo || 250, 1);
              const targetProtein = Math.max(analysis.target_protein || 90, 1);
              const targetLemak = Math.max(analysis.target_lemak || 65, 1);
              const karboProgress = Math.min(100, Math.round((actualKarbo / targetKarbo) * 100));
              const proteinProgress = Math.min(100, Math.round((actualProtein / targetProtein) * 100));
              const lemakProgress = Math.min(100, Math.round((actualLemak / targetLemak) * 100));

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs">
                    <div className="flex justify-between items-end mb-2">
                      <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Karbohidrat Hari Ini</p>
                        <h4 className="text-2xl font-black text-slate-800">
                          {actualKarbo}g <span className="text-sm font-bold text-slate-400">/ {targetKarbo}g</span>
                        </h4>
                      </div>
                      <span className="text-xs font-black text-emerald-600">{karboProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all" style={{ width: `${karboProgress}%` }}></div>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">Porsi target: {karboPct}% energi harian</p>
                  </div>

                  <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs">
                    <div className="flex justify-between items-end mb-2">
                      <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Protein Hari Ini</p>
                        <h4 className="text-2xl font-black text-slate-800">
                          {actualProtein}g <span className="text-sm font-bold text-slate-400">/ {targetProtein}g</span>
                        </h4>
                      </div>
                      <span className="text-xs font-black text-emerald-600">{proteinProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-cyan-500 transition-all" style={{ width: `${proteinProgress}%` }}></div>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">Porsi target: {proteinPct}% energi harian</p>
                  </div>

                  <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs">
                    <div className="flex justify-between items-end mb-2">
                      <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Lemak Sehat Hari Ini</p>
                        <h4 className="text-2xl font-black text-slate-800">
                          {actualLemak}g <span className="text-sm font-bold text-slate-400">/ {targetLemak}g</span>
                        </h4>
                      </div>
                      <span className="text-xs font-black text-emerald-600">{lemakProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all" style={{ width: `${lemakProgress}%` }}></div>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">Porsi target: {lemakPct}% energi harian</p>
                  </div>
                </div>
              );
            })()}
            {analysis.active_diet === "rendah_karbo" && (
              <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900 font-medium">
                <strong>Info Makro Diet Rendah Karbohidrat:</strong> Karbohidrat dibatasi ≤130g/hari (&lt;26% energi), protein ditingkatkan ke ~30%, dan lemak sehat mengisi sisa target kalori. Komposisi ini <strong>normal secara klinis</strong> agar kebutuhan energi tetap terpenuhi tanpa lonjakan glukosa darah.
              </div>
            )}
          </div>

          {/* Kanan (1 Kolom): ASIDE MASCOT & CHAT (Sesuai aside dashboard.html) */}
          <aside className="bg-white/85 backdrop-blur-xl border border-white rounded-[2rem] p-6 md:p-7 flex flex-col justify-between overflow-hidden relative shadow-[0_24px_70px_rgba(15,23,42,0.06)]">
            <div className="absolute -top-20 -right-20 w-44 h-44 bg-emerald-200/60 rounded-full blur-3xl pointer-events-none"></div>
            
            <div className="relative flex-1 flex flex-col">
              <div className="rounded-[1.75rem] bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-white text-center overflow-hidden relative mb-5 shadow-lg shadow-emerald-900/10">
                <div className="relative">
                  <img
                    src="/WajahMaskot2.png"
                    alt="Sahabat Predi"
                    className="w-32 h-32 object-contain mx-auto drop-shadow-2xl"
                  />
                  <h3 className="text-xl font-black mt-2">Sahabat Predi AI</h3>
                  <p className="text-xs sm:text-sm text-emerald-50 mt-2 leading-relaxed">
                    Sebagai pendamping nutrisi pribadimu, aku siap bantu evaluasi menu harian dan menjaga gula darah tetap stabil.
                  </p>
                </div>
              </div>

              <Link
                to="/chatbot"
                className="w-full inline-flex justify-center items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black py-3.5 px-5 rounded-2xl shadow-lg transition-all hover:-translate-y-0.5 text-sm"
              >
                <span>Mulai Konsultasi Chat</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="grid grid-cols-2 gap-3 mt-5">
                <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase">Frekuensi</p>
                  <p className="font-black text-slate-800 mt-1 text-sm">{analysis.frekuensi_makan || "3x makan"}</p>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase">Slot Waktu</p>
                  <p className="font-black text-slate-800 mt-1 text-sm">{mealPlan.length} Waktu Makan</p>
                </div>
              </div>
            </div>
          </aside>
        </section>

        {/* ========================================================= */}
        {/* 5B. GRAFIK KALORI, ISI PIRINGKU & PANDUAN OLAHRAGA        */}
        {/* ========================================================= */}
        {(() => {
          const todayData = liveData?.todayLog;
          const actualCal = Math.round(todayData?.actual_kalori || 0);
          const targetCal = Math.max(currentAnalysis.target_kalori || 1850, 1);
          const calPct = Math.min(100, Math.round((actualCal / targetCal) * 100));
          const surplusCal = Math.max(0, actualCal - targetCal);
          const weeklyExMin = Math.round(healthScore?.metrics?.total_exercise_minutes || 0);
          const weeklyExPct = Math.min(100, Math.round((weeklyExMin / 150) * 100));
          const isOverExercise = weeklyExMin > 300;
          const actualK = Math.round(todayData?.actual_karbo || 0);
          const actualP = Math.round(todayData?.actual_protein || 0);
          const actualL = Math.round(todayData?.actual_lemak || 0);
          const targetK = Math.max(currentAnalysis.target_karbo || 200, 1);
          const targetP = Math.max(currentAnalysis.target_protein || 90, 1);
          const targetL = Math.max(currentAnalysis.target_lemak || 65, 1);

          return (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 animate-fade-in">
              {/* Kiri: Grafik Kalori, Makro & Pengingat Olahraga 150 mnt/minggu */}
              <div className="lg:col-span-7 bg-white/85 backdrop-blur-xl border border-white rounded-[2rem] p-6 md:p-7 shadow-[0_20px_60px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-5">
                <div>
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-1">
                    Grafik Nutrisi &amp; Aktivitas
                  </p>
                  <h3 className="text-xl font-black text-slate-800">
                    Keseimbangan Energi &amp; Olahraga Mingguan
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Pantau perbandingan asupan hari ini terhadap target klinis dan progres olahraga 150 menit/minggu (PERKENI &amp; WHO).
                  </p>
                </div>

                {/* Bar Chart Asupan vs Target */}
                <div className="space-y-3 bg-slate-50/90 border border-slate-200/70 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700">Kalori Hari Ini</span>
                    <span className={surplusCal > 0 ? "text-amber-700 font-black" : "text-emerald-700 font-black"}>
                      {actualCal} / {targetCal} kkal ({calPct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${surplusCal > 0 ? "bg-amber-500" : "bg-emerald-600"}`}
                      style={{ width: `${calPct}%` }}
                    />
                  </div>

                  {/* Grafik Naik-Turun Kalori Realtime (7 Hari Terakhir) */}
                  {(() => {
                    const trend = Array.isArray(liveData?.weeklyTrend) && liveData.weeklyTrend.length > 0
                      ? liveData.weeklyTrend
                      : [{ label: "Hari Ini", kalori: actualCal, olahraga_menit: weeklyExMin, target_kalori: targetCal }];
                    const maxVal = Math.max(targetCal * 1.15, ...trend.map((t) => t.kalori || 0), 500);
                    const w = 360;
                    const h = 115;
                    const padX = 24;
                    const padY = 16;
                    const usableW = w - padX * 2;
                    const usableH = h - padY * 2;
                    const pts = trend.map((pt, idx) => {
                      const x = trend.length === 1 ? w / 2 : padX + (idx / (trend.length - 1)) * usableW;
                      const y = padY + usableH - ((pt.kalori || 0) / maxVal) * usableH;
                      return { ...pt, x, y };
                    });
                    const targetY = padY + usableH - (targetCal / maxVal) * usableH;
                    const polylinePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
                    const areaPts = pts.length > 1
                      ? `${pts[0].x.toFixed(1)},${(h - padY).toFixed(1)} ${polylinePts} ${pts[pts.length - 1].x.toFixed(1)},${(h - padY).toFixed(1)}`
                      : "";

                    return (
                      <div className="bg-white rounded-xl p-3 border border-slate-200/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-black text-slate-700">
                            Grafik Naik-Turun Kalori (7 Hari Terakhir)
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700">
                            Garis putus-putus = Target {targetCal} kkal
                          </span>
                        </div>
                        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible" role="img" aria-label="Grafik tren kalori 7 hari">
                          {/* Garis Target Kalori */}
                          <line
                            x1={padX}
                            y1={targetY}
                            x2={w - padX}
                            y2={targetY}
                            stroke="#10b981"
                            strokeWidth="1.2"
                            strokeDasharray="4 3"
                            opacity="0.7"
                          />
                          {/* Area di bawah kurva */}
                          {areaPts && (
                            <polygon points={areaPts} fill="#10b981" opacity="0.12" />
                          )}
                          {/* Garis Tren Naik-Turun */}
                          {pts.length > 1 && (
                            <polyline
                              fill="none"
                              stroke="#059669"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={polylinePts}
                            />
                          )}
                          {/* Titik Data + Label Tanggal & Kalori */}
                          {pts.map((p, i) => (
                            <g key={i}>
                              <circle cx={p.x} cy={p.y} r="3.8" fill="#ffffff" stroke="#059669" strokeWidth="2" />
                              <text x={p.x} y={p.y - 7} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                                {p.kalori}
                              </text>
                              <text x={p.x} y={h - 2} textAnchor="middle" fontSize="8" fontWeight="600" fill="#64748b">
                                {p.label}
                              </text>
                            </g>
                          ))}
                        </svg>
                      </div>
                    );
                  })()}

                  {/* Mini Bar Chart 3 Makro */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {[
                      { label: "Karbo", val: actualK, tgt: targetK, color: "bg-emerald-500" },
                      { label: "Protein", val: actualP, tgt: targetP, color: "bg-teal-500" },
                      { label: "Lemak", val: actualL, tgt: targetL, color: "bg-amber-500" },
                    ].map((m) => {
                      const pct = Math.min(100, Math.round((m.val / m.tgt) * 100));
                      return (
                        <div key={m.label} className="bg-white rounded-xl p-2.5 border border-slate-200/80">
                          <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                            <span>{m.label}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-1">
                            <div className={`h-full rounded-full ${m.color}`} style={{ width: `${pct}%` }} />
                          </div>
                          <div className="text-[10px] text-slate-400 font-semibold">{m.val}g / {m.tgt}g</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Olahraga Mingguan & Saran Jika Kalori Berlebih */}
                <div className="space-y-3">
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4">
                    <div className="flex items-center justify-between text-xs font-black text-emerald-900 mb-1.5">
                      <span>Target Olahraga Mingguan (Bebas Atur Jadwal)</span>
                      <span>{weeklyExMin} / 150 menit</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-emerald-100 overflow-hidden mb-2">
                      <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${weeklyExPct}%` }} />
                    </div>
                    <p className="text-[11px] text-emerald-800 leading-relaxed">
                      {weeklyExMin < 150
                        ? `Tersisa ${150 - weeklyExMin} menit lagi untuk mencapai anjuran minimal 150 menit/minggu (misal 30 menit × 5 hari atau sesuai jadwalmu).`
                        : "Target minimal 150 menit/minggu sudah tercapai! Pertahankan ritme yang nyaman untuk tubuh."}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1.5">
                      <strong>Batas Aman:</strong>{" "}
                      {isOverExercise
                        ? "Durasi olahraga minggu ini sudah di atas 300 menit — pastikan cukup istirahat agar tidak kelelahan atau hipoglikemia."
                        : "Hindari olahraga berlebihan (>300 menit/minggu atau intensitas berat mendadak) agar terhindar dari kelelahan dan risiko gula darah drop."}
                    </p>
                  </div>

                  {surplusCal > 0 && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                      <p className="font-black mb-1">
                        Kalori hari ini berlebih +{surplusCal} kkal — Rekomendasi Aktivitas Penyeimbang:
                      </p>
                      <p className="text-[11px] leading-relaxed">
                        Kamu bisa memilih salah satu aktivitas ringan–sedang berikut secara bertahap: <strong>Jalan Kaki Cepat</strong> (~{Math.max(15, Math.min(60, Math.round(surplusCal / 5)))} menit), <strong>Bersepeda Santai</strong> (~{Math.max(15, Math.min(50, Math.round(surplusCal / 6)))} menit), atau <strong>Senam / Aerobik Ringan</strong> (~{Math.max(15, Math.min(45, Math.round(surplusCal / 5.5)))} menit).
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Kanan: Isi Piringku (Kemenkes RI) & Referensi Porsi Harian */}
              <div className="lg:col-span-5 bg-white/85 backdrop-blur-xl border border-white rounded-[2rem] p-6 md:p-7 shadow-[0_20px_60px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-1">
                    Panduan Kemenkes RI
                  </p>
                  <h3 className="text-xl font-black text-slate-800">
                    Isi Piringku &amp; Porsi Harian
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Acuan porsi sekali makan (Isi Piringku) dan pembagian energi harian 3J (PERKENI 2021).
                  </p>
                </div>

                {/* Visual Piring SVG + Legenda */}
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50/90 border border-slate-200/70 rounded-2xl p-4">
                  <svg viewBox="0 0 160 160" className="w-36 h-36 shrink-0" role="img" aria-label="Diagram Isi Piringku Kemenkes RI">
                    <circle cx="80" cy="80" r="76" fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" />
                    {/* Kiri Atas: Sayuran (1/3 piring = 120 deg: 150..270) */}
                    <path d="M80,80 L80,10 A70,70 0 0,0 19.4,115 Z" fill="#10b981" opacity="0.88" />
                    {/* Kiri Bawah: Buah (1/6 piring = 60 deg: 90..150) */}
                    <path d="M80,80 L19.4,115 A70,70 0 0,0 80,150 Z" fill="#f59e0b" opacity="0.88" />
                    {/* Kanan Atas: Makanan Pokok (1/3 piring = 120 deg) */}
                    <path d="M80,80 L80,10 A70,70 0 0,1 140.6,115 Z" fill="#0ea5e9" opacity="0.82" />
                    {/* Kanan Bawah: Lauk Pauk (1/6 piring = 60 deg) */}
                    <path d="M80,80 L140.6,115 A70,70 0 0,1 80,150 Z" fill="#f97316" opacity="0.85" />
                    <circle cx="80" cy="80" r="70" fill="none" stroke="#ffffff" strokeWidth="2.5" />
                    <line x1="80" y1="10" x2="80" y2="150" stroke="#ffffff" strokeWidth="2.5" />
                    <line x1="80" y1="80" x2="19.4" y2="115" stroke="#ffffff" strokeWidth="2" />
                    <line x1="80" y1="80" x2="140.6" y2="115" stroke="#ffffff" strokeWidth="2" />
                  </svg>
                  <div className="space-y-2 text-xs w-full">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                      <span className="font-bold text-slate-700">Sayuran &amp; Lalapan (⅓ piring)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-amber-500 shrink-0" />
                      <span className="font-bold text-slate-700">Buah Segar (⅙ piring)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-sky-500 shrink-0" />
                      <span className="font-bold text-slate-700">Makanan Pokok GI Rendah (⅓ piring)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-orange-500 shrink-0" />
                      <span className="font-bold text-slate-700">Lauk Pauk Protein (⅙ piring)</span>
                    </div>
                  </div>
                </div>

                {/* Referensi Pembagian Porsi Harian */}
                <div>
                  <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2">
                    Referensi Pembagian Kalori Harian ({targetCal} kkal)
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { name: "Sarapan (25%)", kal: Math.round(targetCal * 0.25) },
                      { name: "Makan Siang (30%)", kal: Math.round(targetCal * 0.30) },
                      { name: "Makan Malam (25%)", kal: Math.round(targetCal * 0.25) },
                      { name: "2x Selingan (20%)", kal: Math.round(targetCal * 0.20) },
                    ].map((ref) => (
                      <div key={ref.name} className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center justify-between">
                        <span className="font-bold text-slate-700">{ref.name}</span>
                        <span className="font-black text-emerald-700">{ref.kal} kkal</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })()}

        {/* ========================================================= */}
        {/* 6. MEAL PLAN HARI INI (Sesuai dashboard.html Lengkap)     */}
        {/* ========================================================= */}
        {mealPlan.length > 0 && (
          <section className="animate-fade-in">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-1">
                  Today's Meal Plan
                </p>
                <h2 className="text-3xl font-black text-slate-800 flex items-center gap-3">
                  <span>🍽️</span>
                  <span>Rencana Makan Hari Ini</span>
                </h2>
                <p className="text-slate-500 text-sm mt-2 max-w-3xl leading-relaxed">
                  Rekomendasi disesuaikan dengan target{" "}
                  <b className="text-emerald-700">{analysis.target_kalori} kkal</b>, risiko klinis, pantangan, dan preferensi diet aktif Anda.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRegenerateMenu}
                disabled={shuffling}
                className="group inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-emerald-600 text-white px-5 py-3 rounded-2xl font-black shadow-xl shadow-slate-900/10 transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-75 text-sm"
              >
                <RotateCw className={`w-4 h-4 ${shuffling ? "animate-spin" : "group-hover:rotate-180 transition-transform duration-500"}`} />
                <span>{shuffling ? "Mengacak Menu..." : "Ganti Menu"}</span>
              </button>
            </div>

            {/* Toast feedback jika berhasil mengacak */}
            {shuffleToast && (
              <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{shuffleToast}</span>
              </div>
            )}

            <div className="space-y-8">
              {mealPlan.map((slot, idx) => {
                const totalSlotKal = slot.items.reduce((sum, item) => sum + (item.kalori || 0), 0);
                const targetSlotKal = slot.target_kalori_slot || Math.round(analysis.target_kalori / mealPlan.length);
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
                    className={`bg-white/85 backdrop-blur-xl border rounded-[2rem] p-5 md:p-6 shadow-[0_14px_40px_rgba(15,23,42,0.055)] hover:-translate-y-0.5 transition-all ${
                      isConsumed
                        ? matchesPlanned
                          ? "border-emerald-300 ring-1 ring-emerald-400/30"
                          : "border-teal-300 ring-1 ring-teal-400/30"
                        : "border-white"
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5 pb-4 border-b border-slate-100">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 flex items-center justify-center text-2xl shadow-xs shrink-0">
                          {waktuIcons[slot.waktu] || "🍽️"}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-xl md:text-2xl font-black text-slate-800 flex items-center gap-2">
                              <span>{slot.waktu}</span>
                              {slot.jam && (
                                <span className="text-xs bg-teal-50 text-teal-700 border border-teal-200/80 px-3 py-1 rounded-full font-black">
                                  {slot.jam}
                                </span>
                              )}
                            </h3>

                            {/* Badge Status Konsumsi Realtime */}
                            {isConsumed ? (
                              matchesPlanned ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-full shadow-2xs animate-fade-in">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Sudah Dikonsumsi (Sesuai Rencana)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-black text-teal-900 bg-teal-100 border border-teal-300 px-3 py-1 rounded-full shadow-2xs animate-fade-in">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                                  Sudah Dikonsumsi (Menu Diperbarui Sesuai Log)
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                Rencana Belum Dicatat
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 font-semibold mt-1">
                            {slot.items.length} menu makanan · target sekitar {targetSlotKal} kkal
                          </p>
                        </div>
                      </div>

                      <div className="min-w-[210px]">
                        <div className="flex justify-between text-xs font-black text-slate-500 mb-2">
                          <span>{isConsumed ? "Kalori Terkonsumsi" : "Target Slot"}</span>
                          <span className="text-emerald-700 font-black">
                            {isConsumed ? loggedForThisSlot.reduce((s, x) => s + (x.kalori || 0), 0) : totalSlotKal} kkal
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-500"
                            style={{ width: `${slotPct}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    {/* Jika pengguna mengonsumsi menu lain, tampilkan banner menu aktual yang dicatat */}
                    {isConsumed && !matchesPlanned && (
                      <div className="mb-5 p-4 rounded-2xl bg-teal-50/90 border border-teal-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                            ✓
                          </div>
                          <div>
                            <div className="text-xs font-black text-teal-950">
                              Menu Aktual yang Anda Konsumsi & Tercatat di Progres Hari Ini:
                            </div>
                            <div className="text-sm font-black text-teal-800 mt-0.5">
                              {loggedForThisSlot.map((l) => `${l.nama} (${l.kalori} kkal)`).join(" • ")}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-teal-800 bg-teal-200/80 px-2.5 py-1 rounded-full border border-teal-300 shrink-0">
                          Sinkron dengan Progress
                        </span>
                      </div>
                    )}

                    {/* Meal Item Cards */}
                    <div
                      className={`grid gap-4 ${
                        slot.items.length === 1
                          ? "grid-cols-1 max-w-md"
                          : slot.items.length === 2
                          ? "grid-cols-1 sm:grid-cols-2"
                          : slot.items.length === 3
                          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                          : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
                      }`}
                    >
                      {slot.items.map((item, itemIdx) => {
                        const itemConsumed = isConsumed && loggedNames.some((l) => l.includes(item.nama.toLowerCase()));

                        return (
                          <div
                            key={itemIdx}
                            className={`rounded-[1.65rem] bg-white border overflow-hidden shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all flex flex-col relative ${
                              itemConsumed ? "border-emerald-300 ring-2 ring-emerald-400/20" : "border-slate-200/80"
                            }`}
                          >
                            {/* Image Box */}
                            <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                              {item.gambar ? (
                                <img
                                  src={item.gambar}
                                  alt={item.nama}
                                  loading="lazy"
                                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center text-4xl bg-slate-50">
                                  {item.kategori === "Buah" ? "🍎" : item.kategori === "Sayur" ? "🥦" : item.kategori === "Lauk" ? "🍗" : "🍚"}
                                </div>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent pointer-events-none"></div>
                              
                              <span className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur text-white text-[10px] font-black px-3 py-1 rounded-full">
                                {slot.waktu}
                              </span>

                              {itemConsumed ? (
                                <span className="absolute top-3 right-3 bg-emerald-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Sudah Dimakan</span>
                                </span>
                              ) : (
                                <span className="absolute bottom-3 right-3 bg-white/95 text-amber-600 border border-white text-[11px] font-black px-3 py-1.5 rounded-full shadow-xs">
                                  {item.kalori} kkal
                                </span>
                              )}
                            </div>

                            {/* Content Box */}
                            <div className="p-4 flex flex-col flex-1 justify-between">
                              <div>
                                <h4 className="text-base font-black text-slate-800 leading-snug mb-1">
                                  {item.nama}
                                </h4>
                                <p className="text-xs text-slate-500 font-bold mb-3">{item.porsi}</p>
                              </div>

                              {/* 3 Makronutrien Badges */}
                              <div className="grid grid-cols-3 gap-1.5 mt-auto pt-2 border-t border-slate-100">
                                <div className="rounded-xl bg-sky-50 border border-sky-100 p-1.5 text-center">
                                  <p className="text-[9px] font-black text-sky-500 uppercase">Karbo</p>
                                  <p className="text-xs font-black text-sky-700">{item.karbo || 15}g</p>
                                </div>
                                <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-1.5 text-center">
                                  <p className="text-[9px] font-black text-emerald-500 uppercase">Protein</p>
                                  <p className="text-xs font-black text-emerald-700">{item.protein || 8}g</p>
                                </div>
                                <div className="rounded-xl bg-pink-50 border border-pink-100 p-1.5 text-center">
                                  <p className="text-[9px] font-black text-pink-500 uppercase">Lemak</p>
                                  <p className="text-xs font-black text-pink-700">{item.lemak || 4}g</p>
                                </div>
                              </div>

                              {/* Tombol aksi cepat jika belum dikonsumsi */}
                              {!itemConsumed && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkMealConsumed(slot, item)}
                                  className="w-full mt-3 inline-flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 rounded-xl py-2 px-3 text-xs font-bold transition shadow-2xs cursor-pointer active:scale-95"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Tandai Sudah Makan</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Disclaimer Medis Bawah */}
            <div className="mt-8 bg-white/80 backdrop-blur-md rounded-[1.75rem] p-5 text-center border border-slate-200/70 shadow-2xs">
              <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-3xl mx-auto">
                ⚠️ Rekomendasi nutrisi ini bersifat informatif berbasis dataset klinis metode 3J. Konsultasikan dengan dokter spesialis atau ahli gizi klinis untuk intervensi medis personal lebih lanjut.
              </p>
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
