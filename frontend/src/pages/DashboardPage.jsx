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
  const [hoveredCalIdx, setHoveredCalIdx] = useState(null);
  const [hoveredExIdx, setHoveredExIdx] = useState(null);
  const [hoveredPlateSlice, setHoveredPlateSlice] = useState(null);
  const [activeChartTab, setActiveChartTab] = useState("kalori");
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
      

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 w-full relative z-10">
        
        {/* ========================================================= */}
        {/* 1. REMINDER UPDATE PROFIL (Hanya muncul >= 30 hari)        */}
        {/* ========================================================= */}
        {liveData?.needsUpdate && (
          <div className="mb-8 bg-white  rounded-xl p-5 md:p-6 border-l-4 border-amber-400 border border-slate-200/60 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-5 animate-fade-in">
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
              className="shrink-0 w-full md:w-auto text-center bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-2xl font-extrabold text-sm transition-all shadow-lg shadow-amber-500/20 "
            >
              Perbarui Sekarang
            </Link>
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. BANNER GRADASI BIRU + MASKOT + RINGKASAN STATUS        */}
        {/* ========================================================= */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#071324] via-[#102A43] to-[#0284C7] p-6 sm:p-7 text-white mb-6 shadow-md border border-[#1E3A5F]">
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_auto_.75fr] gap-6 items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#7DD3FC] mb-2">
                Ringkasan Klinis Harian
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                Halo, {formatDisplayName(profile?.nama || user?.username)}
              </h1>
              <p className="mt-2 text-slate-200 text-sm leading-relaxed max-w-xl">
                Target kalori, makronutrien, jadwal makan 3J, dan rekomendasi hidangan hari ini telah disesuaikan dengan profil medis Anda.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to="/progress"
                  className="inline-flex items-center gap-2 bg-white text-[#102A43] hover:bg-[#E0F2FE] font-bold text-xs px-4 py-2.5 rounded-lg transition-colors"
                >
                  <span>Catat Jurnal Hari Ini</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/diet"
                  className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs px-4 py-2.5 rounded-lg transition-colors"
                >
                  <span>Atur Program Diet</span>
                </Link>
              </div>
            </div>

            {/* Maskot Sahabat Predi */}
            <div className="hidden sm:flex items-center justify-center px-2">
              <img
                src="/Maskot.png"
                alt="Maskot Sahabat Predi"
                className="w-32 lg:w-36 h-auto object-contain drop-shadow-[0_12px_24px_rgba(2,132,199,0.45)] animate-float-slow"
              />
            </div>

            {/* 3 Kartu Status Ringkas */}
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                <p className="text-[10px] font-bold text-[#BAE6FD] uppercase tracking-wider">Pola Makan</p>
                <div className="text-lg font-extrabold mt-1">Normal 3J</div>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">{analysis.frekuensi_makan || "3x makan utama"}</p>
              </div>

              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                <p className="text-[10px] font-bold text-[#BAE6FD] uppercase tracking-wider">Skor Risiko</p>
                <div className="text-2xl font-extrabold mt-0.5">{analysis.skor_risiko || "68"}</div>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">{analysis.kategori_risiko || "Prediabetes"}</p>
              </div>

              <div className="col-span-2 rounded-xl bg-white/10 border border-white/15 p-3.5">
                <p className="text-[10px] font-bold text-[#BAE6FD] uppercase tracking-wider">Status Diet Aktif</p>
                <div className="text-sm font-extrabold mt-1 truncate">
                  {analysis.active_diet_label || "Pola Seimbang 3J"}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. 4 KARTU METRIK UTAMA (Langsung terbaca tanpa scroll)   */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 tabular-nums">
          
          {/* Card 1: BMI & BBI */}
          <div className="bg-white border border-[#DCE3EC] rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">BMI &amp; BBI Ideal</p>
              <div className="w-8 h-8 rounded-lg bg-[#F0F4F8] text-[#0284C7] flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-[#102A43]">{currentAnalysis.bmi || 0}</span>
              <span className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] px-2 py-0.5 rounded">
                {currentAnalysis.status_bmi || currentAnalysis.kategori_bmi || "Normal"}
              </span>
            </div>
            {(() => {
              const bbiVal = Number(currentAnalysis.bbi || 0);
              if (!bbiVal) return null;
              const selisih = Number(currentAnalysis.selisih_bbi ?? 0);
              const selisihLabel =
                Math.abs(selisih) < 0.5
                  ? "Ideal"
                  : selisih > 0
                  ? `+${selisih} kg`
                  : `${selisih} kg`;
              return (
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-500">BBI (Ideal):</span>
                  <span className="font-bold text-[#102A43]">
                    {bbiVal} kg <span className="text-slate-500 font-medium">({selisihLabel})</span>
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Card 2: Risiko Diabetes */}
          <div className="bg-white border border-[#DCE3EC] rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Risiko Diabetes</p>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-[#D94E41] flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-[#102A43]">{currentAnalysis.skor_risiko ?? 0}</span>
              <span className="text-xs font-bold text-[#D94E41] bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                {currentAnalysis.kategori_risiko || "Rendah"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">
              Evaluasi skor klinis PERKENI
            </p>
          </div>

          {/* Card 3: Target Kalori */}
          <div className="bg-white border border-[#DCE3EC] rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Kalori</p>
              <div className="w-8 h-8 rounded-lg bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-[#102A43]">{currentAnalysis.target_kalori || 1850}</span>
              <span className="text-xs font-semibold text-slate-500">kkal / hari</span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">Penyesuaian:</span>
              <span className="font-bold text-amber-700">
                {diffCal < 0 ? `Defisit ${Math.abs(diffCal)} kkal` : "Sesuai TDEE"}
              </span>
            </div>
          </div>

          {/* Card 4: TDEE */}
          <div className="bg-white border border-[#DCE3EC] rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">TDEE Harian</p>
              <div className="w-8 h-8 rounded-lg bg-[#F0F4F8] text-[#102A43] flex items-center justify-center">
                <Zap className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-[#102A43]">{currentAnalysis.tdee || 2150}</span>
              <span className="text-xs font-semibold text-slate-500">kkal</span>
            </div>
            <p className="text-xs text-slate-500 mt-3 pt-2.5 border-t border-slate-100">
              Estimasi pembakaran energi harian
            </p>
          </div>

        </section>

        {/* ========================================================= */}
        {/* 4. HEALTH SCORE & RINGKASAN PROGRESS MINGGUAN             */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
          {/* Kiri (5 cols): Health Score */}
          <div className="lg:col-span-5 rounded-xl p-5 sm:p-6 border border-[#DCE3EC] bg-white shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                  <HeartPulse className="w-4 h-4" />
                  <span>Health Score Minggu Ini</span>
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] px-2.5 py-1 rounded-md text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{healthScore.status}</span>
                </span>
              </div>

              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-5xl font-extrabold tracking-tight text-[#102A43]">
                  {healthScore.score}
                </span>
                <span className="text-lg font-bold text-slate-400">/100</span>
              </div>

              <div className="mt-4 h-2.5 rounded-full bg-[#F0F4F8] overflow-hidden border border-[#DCE3EC]">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-all duration-700"
                  style={{ width: `${Math.min(100, healthScore.score)}%` }}
                />
              </div>

              <p className="text-sm font-medium text-slate-600 mt-4 leading-relaxed">
                {weeklyInsight.message}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400 font-medium">
                Dari {healthScore.metrics.days_logged} hari log minggu ini
              </span>
              <Link
                to="/progress"
                className="inline-flex items-center gap-1.5 bg-[#102A43] hover:bg-[#0B1F33] text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors"
              >
                <span>Detail Progress</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Kanan (7 cols): Ringkasan Progress Mingguan */}
          <div className="lg:col-span-7 rounded-xl bg-white border border-[#DCE3EC] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-base font-extrabold text-[#102A43] flex items-center gap-2">
                    <ListCheck className="w-4 h-4 text-[#0284C7]" />
                    <span>Ringkasan Progress Mingguan</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Rekap 7 hari terakhir dari Jurnal Harian</p>
                </div>
                <span className="text-[11px] font-bold text-[#0369A1] bg-[#E0F2FE] border border-[#BAE6FD] px-2.5 py-1 rounded-md">
                  7 Hari Terakhir
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                <div className="rounded-xl bg-[#F6F8FB] border border-[#DCE3EC] p-3.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Kalori &amp; 3J</p>
                    <span className="text-[10px] font-extrabold text-[#0284C7]">Bobot 50%</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#0284C7] mt-1">
                    {healthScore.metrics.avg_adherence}%
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    Skor {healthScore.breakdown?.calorie_adherence_50 ?? Math.round(0.5 * healthScore.metrics.avg_adherence)} / 50
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8FB] border border-[#DCE3EC] p-3.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Aktivitas</p>
                    <span className="text-[10px] font-extrabold text-[#0284C7]">Bobot 30%</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#102A43] mt-1">
                    {healthScore.metrics.total_exercise_minutes}
                    <span className="text-xs text-slate-400 font-semibold">/150m</span>
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    Skor {healthScore.breakdown?.exercise_30 ?? Math.round(0.3 * Math.min(healthScore.metrics.total_exercise_minutes / 150, 1) * 100)} / 30
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8FB] border border-[#DCE3EC] p-3.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Konsistensi</p>
                    <span className="text-[10px] font-extrabold text-[#0284C7]">Bobot 20%</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#102A43] mt-1">
                    {healthScore.metrics.days_logged}
                    <span className="text-xs text-slate-400 font-semibold">/5 hari</span>
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    Skor {healthScore.breakdown?.consistency_20 ?? Math.round(0.2 * Math.min(healthScore.metrics.days_logged / 5, 1) * 100)} / 20
                  </p>
                </div>
              </div>
            </div>

            {weeklyInsight.priorities && weeklyInsight.priorities.length > 0 && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold text-amber-900">Fokus Langkah Berikutnya:</p>
                  <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                    {weeklyInsight.priorities[0]}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ========================================================= */}
        {/* 5. NUTRITION CONTROL CENTER & ASIDE (Sesuai dashboard.html) */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          
          {/* Kiri (2 Kolom): Target Makro & Pola Makan */}
          <div className="lg:col-span-2 bg-white  border border-[#DCE3EC] rounded-xl p-6 md:p-8 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-black text-[#0284C7] uppercase tracking-widest mb-1">
                  Nutrition Control Center
                </p>
                <h2 className="text-2xl font-black text-slate-800">Target Makro & Pola Makan</h2>
                <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                  Pantau komposisi target harian dan pengaturan diet/pola makan yang sedang aktif.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 bg-white border border-slate-200/80 rounded-2xl px-4 py-2 text-xs font-extrabold text-slate-600 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse"></span>
                <span>Live Profile</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* Pola Waktu Makan */}
              <div className="rounded-3xl bg-slate-50/80 border border-slate-200/70 p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white text-[#0284C7] flex items-center justify-center text-xl shadow-xs shrink-0">
                    <Clock className="w-6 h-6 text-[#0284C7]" />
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
                                ? "bg-[#0284C7] text-white border-teal-600"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-[#F0F4F8]"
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
              <div className="rounded-3xl bg-[#F0F4F8] border border-[#DCE3EC] p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white text-[#0284C7] flex items-center justify-center text-xl shadow-xs">
                    <Utensils className="w-6 h-6 text-[#0284C7]" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-black text-[#0284C7] uppercase tracking-wider mb-1">
                      Diet Aktif
                    </p>
                    <h3 className="font-black text-slate-800 text-lg">{analysis.active_diet_label || "Diet Mediterania"}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Pola makan seimbang kaya asam lemak tak jenuh dan serat larut penahan glukosa.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <Link
                        to="/diet"
                        className="text-[11px] bg-white border border-[#BAE6FD] text-[#0369A1] font-black px-3.5 py-1.5 rounded-xl hover:bg-[#F0F4F8] transition shadow-2xs"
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
                      <span className="text-xs font-black text-[#0284C7]">{karboProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-[#102A43] transition-all" style={{ width: `${karboProgress}%` }}></div>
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
                      <span className="text-xs font-black text-[#0284C7]">{proteinProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-[#0284C7] transition-all" style={{ width: `${proteinProgress}%` }}></div>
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
                      <span className="text-xs font-black text-[#0284C7]">{lemakProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-[#102A43] transition-all" style={{ width: `${lemakProgress}%` }}></div>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">Porsi target: {lemakPct}% energi harian</p>
                  </div>
                </div>
              );
            })()}
            {analysis.active_diet === "rendah_karbo" && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#F0F4F8] border border-[#BAE6FD] text-xs text-emerald-900 font-medium">
                <strong>Info Makro Diet Rendah Karbohidrat:</strong> Karbohidrat dibatasi ≤130g/hari (&lt;26% energi), protein ditingkatkan ke ~30%, dan lemak sehat mengisi sisa target kalori. Komposisi ini <strong>normal secara klinis</strong> agar kebutuhan energi tetap terpenuhi tanpa lonjakan glukosa darah.
              </div>
            )}
          </div>

          {/* Kanan (1 Kolom): ASIDE MASCOT & CHAT (Sesuai aside dashboard.html) */}
          <aside className="bg-white  border border-[#DCE3EC] rounded-xl p-6 md:p-7 flex flex-col justify-between overflow-hidden relative shadow-xs">
            
            
            <div className="relative flex-1 flex flex-col">
              <div className="rounded-xl bg-[#102A43] p-6 text-white text-center overflow-hidden relative mb-5 shadow-lg shadow-slate-900/10">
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
                className="w-full inline-flex justify-center items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black py-3.5 px-5 rounded-2xl shadow-lg transition-all  text-sm"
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
        {/* 5B. ANALYTICS HUB DINAMIS (3 GRAFIK INTERAKTIF + PIRINGKU) */}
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

          const trend =
            Array.isArray(liveData?.weeklyTrend) && liveData.weeklyTrend.length > 0
              ? liveData.weeklyTrend
              : [{ label: "Hari Ini", kalori: actualCal, olahraga_menit: weeklyExMin, target_kalori: targetCal }];

          const plateSlices = [
            {
              id: "sayur",
              label: "Sayuran & Lalapan",
              portion: "⅓ piring",
              desc: "Serat tinggi untuk memperlambat lonjakan glukosa darah.",
              color: "#0284C7",
              d: "M80,80 L80,10 A70,70 0 0,0 19.4,115 Z",
            },
            {
              id: "buah",
              label: "Buah Segar Rendah GI",
              portion: "⅙ piring",
              desc: "Pilih apel, pir, jambu biji, atau alpukat tanpa gula tambahan.",
              color: "#F59E0B",
              d: "M80,80 L19.4,115 A70,70 0 0,0 80,150 Z",
            },
            {
              id: "pokok",
              label: "Makanan Pokok GI Rendah",
              portion: "⅓ piring",
              desc: "Nasi merah, oat, jagung, atau ubi rebus dalam porsi terukur.",
              color: "#0EA5E9",
              d: "M80,80 L80,10 A70,70 0 0,1 140.6,115 Z",
            },
            {
              id: "lauk",
              label: "Lauk Pauk Protein",
              portion: "⅙ piring",
              desc: "Ikan, dada ayam tanpa kulit, tahu, tempe kukus/pepes.",
              color: "#102A43",
              d: "M80,80 L140.6,115 A70,70 0 0,1 80,150 Z",
            },
          ];

          const activePlate = plateSlices.find((s) => s.id === hoveredPlateSlice) || plateSlices[0];

          return (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 animate-fade-in">
              {/* Kiri: Interactive Multi-Chart Hub */}
              <div className="lg:col-span-7 bg-white border border-[#DCE3EC] rounded-2xl p-6 md:p-7 shadow-2xs flex flex-col justify-between gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-widest mb-1">
                      Interactive Analytics Hub
                    </p>
                    <h3 className="text-xl font-extrabold text-[#102A43]">
                      Grafik Nutrisi, Kalori &amp; Olahraga
                    </h3>
                  </div>

                  {/* Switcher 3 Grafik Dinamis */}
                  <div className="inline-flex rounded-xl bg-[#F0F4F8] p-1 border border-[#DCE3EC] self-start">
                    {[
                      { id: "kalori", label: "Tren Kalori" },
                      { id: "olahraga", label: "Aktivitas Fisik" },
                      { id: "makro", label: "Target Makro" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveChartTab(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          activeChartTab === tab.id
                            ? "bg-[#102A43] text-white shadow-2xs"
                            : "text-slate-600 hover:text-[#102A43]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Progress Bar Kalori Hari Ini */}
                <div className="bg-[#F8FAFC] border border-[#DCE3EC] rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                    <span className="text-[#102A43]">Asupan Kalori Hari Ini</span>
                    <span className={surplusCal > 0 ? "text-amber-700 font-black" : "text-[#0369A1] font-black"}>
                      {actualCal} / {targetCal} kkal ({calPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${surplusCal > 0 ? "bg-amber-500" : "bg-[#0284C7]"}`}
                      style={{ width: `${calPct}%` }}
                    />
                  </div>
                </div>

                {/* GRAFIK 1: INTERACTIVE AREA/LINE CHART KALORI 7 HARI */}
                {activeChartTab === "kalori" && (() => {
                  const maxVal = Math.max(targetCal * 1.2, ...trend.map((t) => t.kalori || 0), 600);
                  const w = 440;
                  const h = 175;
                  const padX = 32;
                  const padY = 22;
                  const usableW = w - padX * 2;
                  const usableH = h - padY * 2;
                  const pts = trend.map((pt, idx) => {
                    const x = trend.length === 1 ? w / 2 : padX + (idx / (trend.length - 1)) * usableW;
                    const y = padY + usableH - ((pt.kalori || 0) / maxVal) * usableH;
                    return { ...pt, x, y, idx };
                  });
                  const targetY = padY + usableH - (targetCal / maxVal) * usableH;
                  const polylinePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
                  const areaPts =
                    pts.length > 1
                      ? `${pts[0].x.toFixed(1)},${(h - padY).toFixed(1)} ${polylinePts} ${pts[pts.length - 1].x.toFixed(1)},${(h - padY).toFixed(1)}`
                      : "";
                  const activePt = hoveredCalIdx !== null ? pts[hoveredCalIdx] : pts[pts.length - 1];

                  return (
                    <div className="bg-white rounded-2xl p-4 border border-[#DCE3EC] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-[#102A43]">
                          Tren Kalori Masuk (7 Hari Terakhir)
                        </span>
                        {activePt && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#102A43] text-white text-[11px] font-bold tabular-nums">
                            {activePt.label}: {activePt.kalori} kkal (Target {targetCal})
                          </span>
                        )}
                      </div>
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 overflow-visible" role="img" aria-label="Grafik tren kalori 7 hari">
                        <defs>
                          <linearGradient id="calAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        {[0.25, 0.5, 0.75].map((r) => {
                          const gy = padY + usableH * r;
                          return <line key={r} x1={padX} y1={gy} x2={w - padX} y2={gy} stroke="#E2E8F0" strokeWidth="1" />;
                        })}
                        <line
                          x1={padX}
                          y1={targetY}
                          x2={w - padX}
                          y2={targetY}
                          stroke="#0284C7"
                          strokeWidth="1.5"
                          strokeDasharray="5 4"
                        />
                        {areaPts && <polygon points={areaPts} fill="url(#calAreaGrad)" />}
                        {pts.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#102A43"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polylinePts}
                          />
                        )}
                        {pts.map((p) => {
                          const isHover = hoveredCalIdx === p.idx;
                          return (
                            <g
                              key={p.idx}
                              onMouseEnter={() => setHoveredCalIdx(p.idx)}
                              onMouseLeave={() => setHoveredCalIdx(null)}
                              className="cursor-pointer"
                            >
                              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={isHover ? "6" : "4.2"}
                                fill={isHover ? "#0284C7" : "#ffffff"}
                                stroke="#102A43"
                                strokeWidth="2.2"
                              />
                              <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#102A43">
                                {p.kalori}
                              </text>
                              <text x={p.x} y={h - 3} textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748B">
                                {p.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}

                {/* GRAFIK 2: INTERACTIVE BAR CHART AKTIVITAS OLAHRAGA 7 HARI */}
                {activeChartTab === "olahraga" && (() => {
                  const maxMin = Math.max(45, ...trend.map((t) => t.olahraga_menit || 0));
                  const w = 440;
                  const h = 175;
                  const padX = 30;
                  const padY = 22;
                  const usableW = w - padX * 2;
                  const usableH = h - padY * 2;
                  const barW = Math.min(34, usableW / Math.max(trend.length * 1.6, 1));
                  const goalY = padY + usableH - (30 / maxMin) * usableH;
                  const activeEx = hoveredExIdx !== null ? trend[hoveredExIdx] : trend[trend.length - 1];

                  return (
                    <div className="bg-white rounded-2xl p-4 border border-[#DCE3EC] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-[#102A43]">
                          Durasi Olahraga Harian (Target 30 mnt/hari)
                        </span>
                        {activeEx && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#0284C7] text-white text-[11px] font-bold tabular-nums">
                            {activeEx.label}: {activeEx.olahraga_menit || 0} menit
                          </span>
                        )}
                      </div>
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 overflow-visible" role="img" aria-label="Grafik aktivitas olahraga 7 hari">
                        <line x1={padX} y1={goalY} x2={w - padX} y2={goalY} stroke="#0284C7" strokeWidth="1.5" strokeDasharray="5 4" />
                        {trend.map((pt, idx) => {
                          const xCenter = trend.length === 1 ? w / 2 : padX + (idx / (trend.length - 1)) * usableW;
                          const val = pt.olahraga_menit || 0;
                          const barH = Math.max(4, (val / maxMin) * usableH);
                          const y = padY + usableH - barH;
                          const isHover = hoveredExIdx === idx;
                          return (
                            <g
                              key={idx}
                              onMouseEnter={() => setHoveredExIdx(idx)}
                              onMouseLeave={() => setHoveredExIdx(null)}
                              className="cursor-pointer"
                            >
                              <rect
                                x={xCenter - barW / 2}
                                y={y}
                                width={barW}
                                height={barH}
                                rx="6"
                                fill={isHover ? "#0284C7" : val >= 30 ? "#102A43" : "#93C5FD"}
                              />
                              <text x={xCenter} y={y - 6} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#102A43">
                                {val}m
                              </text>
                              <text x={xCenter} y={h - 3} textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748B">
                                {pt.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}

                {/* GRAFIK 3: INTERACTIVE GROUPED BAR CHART MAKRO (AKTUAL VS TARGET) */}
                {activeChartTab === "makro" && (
                  <div className="bg-white rounded-2xl p-4 border border-[#DCE3EC] space-y-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[#102A43]">Perbandingan Makronutrisi Hari Ini (Gram)</span>
                      <span className="text-[11px] font-bold text-[#0369A1]">Aktual vs Target Klinis</span>
                    </div>
                    <div className="space-y-3">
                      {[
                        { label: "Karbohidrat", val: actualK, tgt: targetK, bar: "bg-[#0284C7]" },
                        { label: "Protein", val: actualP, tgt: targetP, bar: "bg-[#102A43]" },
                        { label: "Lemak Sehat", val: actualL, tgt: targetL, bar: "bg-amber-500" },
                      ].map((m) => {
                        const pct = Math.min(100, Math.round((m.val / m.tgt) * 100));
                        return (
                          <div key={m.label} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-bold tabular-nums">
                              <span className="text-[#102A43]">{m.label}</span>
                              <span className="text-slate-600">
                                <b className="text-[#102A43]">{m.val}g</b> / {m.tgt}g ({pct}%)
                              </span>
                            </div>
                            <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                              <div className={`h-full rounded-full ${m.bar} transition-all duration-500`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Ringkasan Olahraga Mingguan */}
                <div className="rounded-2xl bg-[#F0F4F8] border border-[#BAE6FD] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black text-[#102A43] tabular-nums">
                    <span>Progres Olahraga Mingguan (WHO &amp; PERKENI)</span>
                    <span className="text-[#0369A1]">{weeklyExMin} / 150 menit ({weeklyExPct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E0F2FE] overflow-hidden">
                    <div className="h-full rounded-full bg-[#0284C7] transition-all" style={{ width: `${weeklyExPct}%` }} />
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {isOverExercise
                      ? "Durasi minggu ini >300 menit — pastikan cukup istirahat untuk mencegah hipoglikemia."
                      : weeklyExMin < 150
                      ? `Tersisa ${150 - weeklyExMin} menit lagi minggu ini (mis. jalan cepat 30 menit × 5 hari).`
                      : "Target minimal 150 menit/minggu sudah tercapai!"}
                  </p>
                </div>

                {surplusCal > 0 && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                    <p className="font-black mb-1">
                      Kalori berlebih +{surplusCal} kkal — Saran Aktivitas Penyeimbang:
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      Jalan Kaki Cepat (~{Math.max(15, Math.min(60, Math.round(surplusCal / 5)))} mnt) atau Bersepeda Santai (~{Math.max(15, Math.min(50, Math.round(surplusCal / 6)))} mnt).
                    </p>
                  </div>
                )}
              </div>

              {/* Kanan: Interactive Isi Piringku & Pembagian Kalori 3J */}
              <div className="lg:col-span-5 bg-white border border-[#DCE3EC] rounded-2xl p-6 md:p-7 shadow-2xs flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-widest mb-1">
                    Panduan Interaktif Kemenkes RI
                  </p>
                  <h3 className="text-xl font-extrabold text-[#102A43]">
                    Isi Piringku &amp; Porsi Harian
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Arahkan kursor atau klik bagian piring untuk melihat fungsi klinisnya.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#F8FAFC] border border-[#DCE3EC] rounded-2xl p-4">
                  <svg viewBox="0 0 160 160" className="w-36 h-36 shrink-0" role="img" aria-label="Diagram Isi Piringku Kemenkes RI">
                    <circle cx="80" cy="80" r="76" fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" />
                    {plateSlices.map((s) => {
                      const isSel = activePlate.id === s.id;
                      return (
                        <path
                          key={s.id}
                          d={s.d}
                          fill={s.color}
                          opacity={isSel ? 1 : 0.72}
                          className="cursor-pointer transition-opacity"
                          onMouseEnter={() => setHoveredPlateSlice(s.id)}
                          onClick={() => setHoveredPlateSlice(s.id)}
                        />
                      );
                    })}
                    <circle cx="80" cy="80" r="70" fill="none" stroke="#ffffff" strokeWidth="2.5" pointerEvents="none" />
                    <line x1="80" y1="10" x2="80" y2="150" stroke="#ffffff" strokeWidth="2.5" pointerEvents="none" />
                    <line x1="80" y1="80" x2="19.4" y2="115" stroke="#ffffff" strokeWidth="2" pointerEvents="none" />
                    <line x1="80" y1="80" x2="140.6" y2="115" stroke="#ffffff" strokeWidth="2" pointerEvents="none" />
                  </svg>

                  <div className="space-y-1.5 text-xs w-full">
                    {plateSlices.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onMouseEnter={() => setHoveredPlateSlice(s.id)}
                        onClick={() => setHoveredPlateSlice(s.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                          activePlate.id === s.id ? "bg-[#E0F2FE] text-[#102A43]" : "hover:bg-white text-slate-700"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-bold">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <span>{s.label}</span>
                        </span>
                        <span className="text-[11px] font-extrabold text-[#0369A1]">{s.portion}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Detail Slice Aktif */}
                <div className="rounded-xl bg-[#F0F4F8] border border-[#BAE6FD] p-3.5 text-xs">
                  <p className="font-extrabold text-[#102A43]">
                    {activePlate.label} ({activePlate.portion})
                  </p>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">{activePlate.desc}</p>
                </div>

                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Pembagian Kalori Harian ({targetCal} kkal)
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    {[
                      { name: "Sarapan (25%)", kal: Math.round(targetCal * 0.25) },
                      { name: "Makan Siang (30%)", kal: Math.round(targetCal * 0.30) },
                      { name: "Makan Malam (25%)", kal: Math.round(targetCal * 0.25) },
                      { name: "2x Selingan (20%)", kal: Math.round(targetCal * 0.20) },
                    ].map((ref) => (
                      <div key={ref.name} className="rounded-xl bg-[#F8FAFC] border border-[#DCE3EC] px-3 py-2 flex items-center justify-between">
                        <span className="font-bold text-slate-700">{ref.name}</span>
                        <span className="font-extrabold text-[#0369A1]">{ref.kal} kkal</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })()}

        {/* ========================================================= */}
        {/* 6. RINGKASAN RENCANA MAKAN 3J (Dipisah ke /meal-plan)     */}
        {/* ========================================================= */}
        {mealPlan.length > 0 && (
          <section className="bg-white border border-[#DCE3EC] rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-widest mb-1">
                  Today&apos;s Meal Plan 3J
                </p>
                <h2 className="text-xl font-extrabold text-[#102A43]">
                  Rencana Makan Hari Ini ({mealPlan.length} Slot Waktu)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Menu lengkap beserta porsi, makronutrisi, dan tombol catat tersedia di halaman khusus <b className="text-[#102A43]">Rencana Makan</b>.
                </p>
              </div>
              <Link
                to="/meal-plan"
                className="inline-flex items-center justify-center gap-2 bg-[#102A43] hover:bg-[#1E3A5F] text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors shrink-0"
              >
                <span>Buka Rencana Makan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {mealPlan.map((slot, idx) => {
                const totalSlotKal = slot.items.reduce((sum, item) => sum + (item.kalori || 0), 0);
                const slotKey = mapSlotToKey(slot.waktu);
                const isConsumed = (loggedMeals[slotKey] || []).length > 0;
                return (
                  <Link
                    key={idx}
                    to="/meal-plan"
                    className={`p-3.5 rounded-xl border transition-colors ${
                      isConsumed
                        ? "bg-[#F0F9FF] border-[#0284C7]"
                        : "bg-[#F8FAFC] border-[#DCE3EC] hover:border-[#0284C7]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg">{waktuIcons[slot.waktu] || "🍽️"}</span>
                      <span className="text-[11px] font-bold text-[#0369A1] tabular-nums">{slot.jam}</span>
                    </div>
                    <p className="text-xs font-extrabold text-[#102A43] mt-2 truncate">{slot.waktu}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {slot.items.length} menu · {totalSlotKal} kkal
                    </p>
                    <p className={`text-[10px] font-bold mt-2 ${isConsumed ? "text-[#0284C7]" : "text-slate-400"}`}>
                      {isConsumed ? "✓ Sudah dicatat" : "Belum dicatat"}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
