import db from "../database/connection.js";
import { generateDailyMealPlan, containsAllergen, extractAllergies, MEAL_FREQUENCY_OPTIONS, resolveMealFrequencyConfig } from "../clinical/mealPlanEngine.js";
import { hitungKesesuaianDiet, hitungTDEE, hitungTargetKaloriMakro, hitungBBI } from "../clinical/assessment.js";

export function getDashboard(req, res) {
  try {
    const profileRow = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);

    if (!profileRow) {
      return res.status(404).json({
        success: false,
        message: "Profil klinis belum ditemukan. Silakan lengkapi kuesioner terlebih dahulu.",
        needsQuestionnaire: true,
      });
    }

    const profile = JSON.parse(profileRow.full_profile_data);
    const analysis = JSON.parse(profileRow.analysis_result);

    // Sinkronkan TDEE/BMR/Target Kalori apabila profil aktivitas atau rumus klinis diperbarui
    let needsAnalysisSync = false;
    const { bmr: freshBmr, tdee: freshTdee } = hitungTDEE(profile);
    const { bbi: freshBbi, selisih_bbi: freshSelisihBbi } = hitungBBI(
      profile.tinggi_badan,
      profile.jenis_kelamin,
      profile.berat_badan
    );
    analysis.bbi = freshBbi;
    analysis.selisih_bbi = freshSelisihBbi;
    if (analysis.bmr !== freshBmr || analysis.tdee !== freshTdee) {
      const freshMacro = hitungTargetKaloriMakro(
        freshTdee,
        analysis.kategori_risiko || "",
        analysis.bmi || 23,
        profile.jenis_kelamin,
        analysis.active_diet || "",
        {
          ifPattern: profile.if_pattern || analysis.if_pattern,
          ifWindow: profile.if_window_label || analysis.if_window_label,
        }
      );
      analysis.bmr = freshBmr;
      analysis.tdee = freshTdee;
      analysis.target_kalori = freshMacro.targetKalori;
      analysis.target_karbo = freshMacro.karboGram;
      analysis.target_protein = freshMacro.proteinGram;
      analysis.target_lemak = freshMacro.lemakGram;
      if (freshMacro.catatanDiet && Array.isArray(analysis.catatan_pola_makan)) {
        analysis.catatan_pola_makan[0] = freshMacro.catatanDiet;
      }
      needsAnalysisSync = true;
    }

    if (!Array.isArray(analysis.diet_recommendations) || analysis.diet_recommendations.length === 0) {
      analysis.diet_recommendations = hitungKesesuaianDiet(profile, analysis.bmi, analysis.kategori_risiko);
      needsAnalysisSync = true;
    }

    // Pastikan meal plan selalu terisi & bebas dari alergen/pantangan terbaru (misal vegetarian)
    const allergies = extractAllergies(profile);

    const hasAllergenViolation =
      Array.isArray(analysis.meal_plan) &&
      analysis.meal_plan.some(
        (slot) => Array.isArray(slot.items) && slot.items.some((item) => containsAllergen(item.nama, allergies))
      );

    if (needsAnalysisSync || !analysis.meal_plan || analysis.meal_plan.length === 0 || hasAllergenViolation) {
      analysis.meal_plan = generateDailyMealPlan(
        analysis.target_kalori || 1850,
        allergies,
        analysis.active_diet || "",
        profile.meal_frequency || "",
        { profile }
      );

      const now = new Date().toISOString();
      try {
        db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
          JSON.stringify(analysis),
          now,
          req.user.id
        );
      } catch (eSave) {
        console.warn("Notice: could not auto-save initial meal plan to profiles:", eSave.message);
      }
    }

    // Ambil log progress hari ini (WIB / Asia/Jakarta agar sinkron dengan Jurnal Harian & Chatbot)
    const wibFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
    const today = wibFmt.format(new Date());
    const todayLog = db
      .prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?")
      .get(req.user.id, today);

    // Hitung Health Score & Ringkasan Progress Mingguan secara dinamis dari 7 hari terakhir
    const sevenDaysAgoDate = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    const sevenDaysAgoStr = wibFmt.format(sevenDaysAgoDate);

    const weeklyLogs = db
      .prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal >= ? ORDER BY tanggal DESC")
      .all(req.user.id, sevenDaysAgoStr);

    const activeLogs = weeklyLogs.filter(
      (l) => (l.actual_kalori || 0) > 0 || (l.duration_minutes || 0) > 0 || (l.notes && l.notes.trim().length > 0)
    );
    const daysLogged = activeLogs.length;
    const totalExerciseMinutes = Math.round(
      weeklyLogs.reduce((sum, l) => sum + (parseFloat(l.duration_minutes) || 0), 0)
    );

    // Hitung Health Score (Model 3 Pilar Klinis — MCDA Weighted Sum)
    // Referensi: PERKENI (2021), WHO (2020), DPP (Knowler et al., 2002), & Burke et al. (2011)
    // Rumus: 0.50 * Kepatuhan Kalori/3J + 0.30 * Aktivitas Fisik (150 mnt/mgg) + 0.20 * Konsistensi (>=5 hr/mgg)
    const targetKal = analysis.target_kalori || 1850;
    let avgAdherence = 0;

    if (daysLogged > 0) {
      const adherenceList = activeLogs.map((l) => {
        if (l.meal_plan_adherence_percent > 0) return Math.min(100, l.meal_plan_adherence_percent);
        if ((l.actual_kalori || 0) > 0) {
          const diffRatio = Math.abs(l.actual_kalori - targetKal) / Math.max(targetKal, 1);
          return Math.max(0, Math.round((1 - Math.min(diffRatio, 1)) * 100));
        }
        return 0;
      });
      avgAdherence = Math.round(adherenceList.reduce((a, b) => a + b, 0) / adherenceList.length);
    }

    const exerciseScore = Math.min(totalExerciseMinutes / 150, 1) * 100;
    const consistencyScore = Math.min(daysLogged / 5, 1) * 100;
    const foodQuality = Math.round((avgAdherence / 10) * 10) / 10;

    const scoreVal =
      daysLogged === 0
        ? 0
        : Math.min(
            100,
            Math.round(0.5 * avgAdherence + 0.3 * exerciseScore + 0.2 * consistencyScore)
          );

    let scoreStatus = "Belum Ada Catatan Minggu Ini";
    let insightMsg =
      "Belum ada catatan asupan atau aktivitas fisik pada minggu ini. Mulai catat makanan atau olahraga pertama Anda di Jurnal Harian untuk memantau Health Score secara real-time.";
    const priorities = [];

    if (daysLogged > 0) {
      if (scoreVal >= 80) scoreStatus = "Kondisi Stabil & Baik";
      else if (scoreVal >= 60) scoreStatus = "Cukup Baik (Terus Tingkatkan)";
      else scoreStatus = "Perlu Konsistensi";

      insightMsg = `Tercatat ${daysLogged} hari log aktif pada minggu ini dengan rata-rata kepatuhan ${avgAdherence}% dan total aktivitas fisik ${totalExerciseMinutes} menit.`;

      const todayCal = Math.round(todayLog?.actual_kalori || 0);
      const exercisePct = Math.min(100, Math.round((totalExerciseMinutes / 150) * 100));
      const consistencyPct = Math.min(100, Math.round((daysLogged / 5) * 100));

      const pillarGaps = [];
      if (avgAdherence < 85) {
        const calGapMsg =
          todayCal < targetKal * 0.6
            ? `Kepatuhan kalori & pola 3J minggu ini baru ${avgAdherence}% (hari ini ${todayCal}/${targetKal} kkal). Lengkapi catatan makan utama & selingan di Jurnal Harian agar mendekati target.`
            : `Kepatuhan kalori & pola 3J minggu ini ${avgAdherence}%. Pertahankan porsi sesuai target ${targetKal} kkal/hari agar skor pilar utama (50%) semakin optimal.`;
        pillarGaps.push({ pct: avgAdherence, msg: calGapMsg });
      }
      if (totalExerciseMinutes < 150) {
        const remMin = 150 - totalExerciseMinutes;
        const estDays = Math.max(1, Math.ceil(remMin / 30));
        pillarGaps.push({
          pct: exercisePct,
          msg: `Aktivitas fisik minggu ini ${totalExerciseMinutes}/150 menit. Tambahkan ${remMin} menit (mis. jalan cepat 30 menit × ${estDays} hari) untuk mencapai target PERKENI & WHO.`,
        });
      }
      if (daysLogged < 5) {
        const remDays = 5 - daysLogged;
        pillarGaps.push({
          pct: consistencyPct,
          msg: `Konsistensi pencatatan baru ${daysLogged}/5 hari minggu ini. Catat jurnal ${remDays} hari lagi agar pilar pemantauan diri mencapai poin penuh.`,
        });
      }

      pillarGaps.sort((a, b) => a.pct - b.pct);
      for (const g of pillarGaps) priorities.push(g.msg);

      if (priorities.length === 0) {
        priorities.push("Ketiga pilar (Kalori 3J, Aktivitas 150 menit, dan Konsistensi 5 hari) sudah optimal! Pertahankan ritme sehat Anda.");
      }
    } else {
      priorities.push("Catat menu makan hari ini di Dashboard atau Jurnal Harian untuk mengaktifkan perhitungan Health Score.");
    }

    analysis.health_score = {
      score: scoreVal,
      status: scoreStatus,
      metrics: {
        days_logged: daysLogged,
        avg_adherence: avgAdherence,
        total_exercise_minutes: totalExerciseMinutes,
      },
      breakdown: {
        food_quality: foodQuality,
        calorie_adherence_50: Math.round(0.5 * avgAdherence),
        exercise_30: Math.round(0.3 * exerciseScore),
        consistency_20: Math.round(0.2 * consistencyScore),
      },
    };
    analysis.weekly_insight = {
      message: insightMsg,
      priorities,
    };

    const lastProfileDate = new Date(profileRow.questionnaire_completed_at || profileRow.updated_at || Date.now());
    const daysSinceUpdate = (Date.now() - lastProfileDate.getTime()) / (1000 * 60 * 60 * 24);
    const needsUpdate = Number.isFinite(daysSinceUpdate) && daysSinceUpdate >= 30;

    // Bangun seri data 7 hari terakhir (H-6 s/d hari ini) untuk grafik naik-turun kalori & olahraga
    const logByDate = new Map(weeklyLogs.map((l) => [l.tanggal, l]));
    const weeklyTrend = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
      const dateStr = wibFmt.format(d);
      const row = logByDate.get(dateStr);
      weeklyTrend.push({
        tanggal: dateStr,
        label: dateStr.slice(5),
        kalori: Math.round(row?.actual_kalori || 0),
        olahraga_menit: Math.round(row?.duration_minutes || 0),
        target_kalori: targetKal,
      });
    }

    res.json({
      success: true,
      data: {
        user: req.user,
        profile,
        analysis,
        todayLog: todayLog || null,
        weeklyTrend,
        needsUpdate,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ success: false, message: "Gagal memuat data dashboard." });
  }
}

export function regenerateMealPlan(req, res) {
  try {
    const profileRow = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);

    if (!profileRow) {
      return res.status(404).json({
        success: false,
        message: "Profil pengguna tidak ditemukan.",
      });
    }

    const profile = JSON.parse(profileRow.full_profile_data);
    const analysis = JSON.parse(profileRow.analysis_result);

    if (!Array.isArray(analysis.diet_recommendations) || analysis.diet_recommendations.length === 0) {
      analysis.diet_recommendations = hitungKesesuaianDiet(profile, analysis.bmi, analysis.kategori_risiko);
    }

    const allergies = extractAllergies(profile);
    const currentNames = Array.isArray(analysis.meal_plan)
      ? analysis.meal_plan.flatMap((s) => (Array.isArray(s.items) ? s.items.map((it) => it.nama) : []))
      : [];
    const recentHistory = Array.isArray(analysis.recent_meal_names) ? analysis.recent_meal_names : [];
    const excludeNames = Array.from(new Set([...currentNames, ...recentHistory])).slice(-24);

    const newMealPlan = generateDailyMealPlan(
      analysis.target_kalori || 1850,
      allergies,
      analysis.active_diet || "",
      profile.meal_frequency || "",
      {
        profile,
        excludeNames,
        if_pattern: analysis.if_pattern || profile.if_pattern,
        if_start_hour: analysis.if_start_hour ?? profile.if_start_hour,
      }
    );

    analysis.recent_meal_names = Array.from(new Set([...currentNames, ...recentHistory])).slice(-18);
    analysis.meal_plan = newMealPlan;

    // Update profiles table
    const now = new Date().toISOString();
    db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
      JSON.stringify(analysis),
      now,
      req.user.id
    );

    res.json({
      success: true,
      message: "Rencana makan harian berhasil diacak ulang sesuai rekomendasi 3J!",
      data: {
        meal_plan: newMealPlan,
      },
    });
  } catch (error) {
    console.error("Regenerate meal plan error:", error);
    res.status(500).json({ success: false, message: "Gagal mengacak ulang meal plan." });
  }
}

export function updateMealFrequency(req, res) {
  try {
    const { frequency, mainMeals, snacks } = req.body;
    let freqKey = frequency;
    if (mainMeals !== undefined && snacks !== undefined) {
      const m = Math.max(1, Math.min(3, parseInt(mainMeals, 10) || 3));
      const s = Math.max(0, Math.min(3, parseInt(snacks, 10) || 0));
      freqKey = `custom_${m}_${s}`;
    }
    const option = freqKey && (MEAL_FREQUENCY_OPTIONS[freqKey] || freqKey.startsWith("custom_"))
      ? resolveMealFrequencyConfig(freqKey)
      : null;
    if (!option) {
      return res.status(400).json({
        success: false,
        message: "Pilihan frekuensi makan tidak valid (minimal 1x makan 0x selingan, maksimal 3x makan 3x selingan).",
      });
    }

    const profileRow = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);
    if (!profileRow) {
      return res.status(404).json({ success: false, message: "Profil tidak ditemukan." });
    }

    const profile = JSON.parse(profileRow.full_profile_data);
    const analysis = JSON.parse(profileRow.analysis_result);

    if (!Array.isArray(analysis.diet_recommendations) || analysis.diet_recommendations.length === 0) {
      analysis.diet_recommendations = hitungKesesuaianDiet(profile, analysis.bmi, analysis.kategori_risiko);
    }

    profile.meal_frequency = option.id;
    profile.pola_waktu_makan = option.label;
    analysis.meal_frequency = option.id;
    analysis.pola_waktu_makan = option.label;
    analysis.frekuensi_makan = option.short;

    const allergies = extractAllergies(profile);

    analysis.meal_plan = generateDailyMealPlan(
      analysis.target_kalori || 1850,
      allergies,
      analysis.active_diet || "",
      option.id,
      { profile }
    );

    const now = new Date().toISOString();
    db.prepare("UPDATE profiles SET full_profile_data = ?, analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
      JSON.stringify(profile),
      JSON.stringify(analysis),
      now,
      req.user.id
    );

    res.json({
      success: true,
      message: `Pola makan diubah ke ${option.label}.`,
      data: {
        profile,
        analysis,
      },
    });
  } catch (error) {
    console.error("Update meal frequency error:", error);
    res.status(500).json({ success: false, message: "Gagal mengubah frekuensi makan." });
  }
}
