import { DIET_CATALOG, hitungTargetKaloriMakro } from "../clinical/assessment.js";
import { generateDailyMealPlan, extractAllergies, MEAL_FREQUENCY_OPTIONS } from "../clinical/mealPlanEngine.js";
import db from "../database/connection.js";

export function getAllDiets(req, res) {
  try {
    const list = Object.values(DIET_CATALOG);
    res.json({
      success: true,
      data: list,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal memuat katalog diet." });
  }
}

export function getDietDetail(req, res) {
  try {
    const { slug } = req.params;
    const diet = DIET_CATALOG[slug] || Object.values(DIET_CATALOG).find((d) => d.slug === slug);

    if (!diet) {
      return res.status(404).json({
        success: false,
        message: "Program diet tidak ditemukan.",
      });
    }

    res.json({
      success: true,
      data: diet,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal memuat detail diet." });
  }
}

export function activateDiet(req, res) {
  try {
    const {
      dietId,
      ifPattern: rawIfPattern,
      ifStartHour: rawIfStartHour,
      absoluteFlags = {},
      specialConditions = {},
      doctorApproved = false,
    } = req.body;
    const selectedDiet = DIET_CATALOG[dietId];

    if (dietId && DIET_CATALOG[dietId] && !["mediterania", "intermittent_fasting"].includes(dietId)) {
      return res.status(400).json({
        success: false,
        message: `Program ${DIET_CATALOG[dietId].nama} masih dalam tahap pengembangan (Coming Soon). Saat ini program yang aktif penuh adalah Diet Mediterania dan Intermittent Fasting.`,
      });
    }

    if (!selectedDiet) {
      return res.status(400).json({
        success: false,
        message: "Pilihan program diet tidak valid.",
      });
    }

    const profileRow = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);
    if (!profileRow) {
      return res.status(404).json({ success: false, message: "Profil tidak ditemukan." });
    }

    const profile = JSON.parse(profileRow.full_profile_data);
    const analysis = JSON.parse(profileRow.analysis_result);

    // Validasi keamanan klinis khusus Intermittent Fasting
    let ifPattern = null;
    let ifStartHour = null;
    let ifWindowLabel = null;
    if (dietId === "intermittent_fasting") {
      const usia = parseFloat(profile.usia) || 0;
      const isUnder18 = usia > 0 && usia < 18;
      const komorbidStr = (
        Array.isArray(profile.komorbiditas) ? profile.komorbiditas.join(" ") : String(profile.komorbiditas || "")
      ).toLowerCase();
      const hasProfileAbsolute = /hamil|menyusui|program hamil|gangguan makan|eating disorder/.test(komorbidStr);
      if (
        isUnder18 ||
        hasProfileAbsolute ||
        absoluteFlags?.pregnantOrNursing ||
        absoluteFlags?.eatingDisorderHistory
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Intermittent Fasting TIDAK DIPERBOLEHKAN bagi ibu hamil/menyusui/program hamil, anak & remaja (<18 tahun), atau individu dengan riwayat gangguan makan.",
        });
      }

      const hasProfileSpecial = /insulin|diabetes tipe 1|ginjal|maag|gerd|tekanan darah rendah|hipotensi/.test(komorbidStr);
      const hasAnySpecial =
        hasProfileSpecial ||
        Boolean(
          specialConditions?.type1OrInsulin ||
            specialConditions?.kidneyDisorder ||
            specialConditions?.severeGerdOrLowBp
        );
      if (hasAnySpecial && !doctorApproved) {
        return res.status(400).json({
          success: false,
          message:
            "Kondisi medis khusus terdeteksi (Diabetes Tipe 1/Insulin, Gangguan Ginjal, atau Maag/GERD parah/Tekanan Darah Rendah). Wajib berkonsultasi dan mendapat persetujuan dokter terlebih dahulu sebelum mengaktifkan Intermittent Fasting.",
        });
      }

      ifPattern = ["12:12", "14:10", "16:8"].includes(rawIfPattern) ? rawIfPattern : "16:8";
      const eatHoursMap = { "12:12": 12, "14:10": 10, "16:8": 8 };
      const defaultStartMap = { "12:12": 8, "14:10": 10, "16:8": 12 };
      const parsedStart = Number(rawIfStartHour);
      ifStartHour =
        rawIfStartHour !== undefined && rawIfStartHour !== null && Number.isFinite(parsedStart)
          ? Math.max(0, Math.min(23, Math.floor(parsedStart)))
          : defaultStartMap[ifPattern];
      const endHour = (ifStartHour + eatHoursMap[ifPattern]) % 24;
      const fmtH = (h) => `${String(h).padStart(2, "0")}:00`;
      ifWindowLabel = `${fmtH(ifStartHour)}–${fmtH(endHour)}`;

      profile.if_pattern = ifPattern;
      profile.if_start_hour = ifStartHour;
      profile.if_window_label = ifWindowLabel;
      profile.if_doctor_approved = Boolean(doctorApproved);
      analysis.if_pattern = ifPattern;
      analysis.if_start_hour = ifStartHour;
      analysis.if_window_label = ifWindowLabel;
      analysis.if_doctor_approved = Boolean(doctorApproved);
    } else {
      delete profile.if_pattern;
      delete profile.if_start_hour;
      delete profile.if_window_label;
      delete analysis.if_pattern;
      delete analysis.if_start_hour;
      delete analysis.if_window_label;
    }

    const activeDietLabel =
      dietId === "intermittent_fasting"
        ? `Intermittent Fasting (${ifPattern} • ${ifWindowLabel})`
        : selectedDiet.nama;

    // Update active diet
    profile.active_diet = dietId;
    profile.active_diet_label = activeDietLabel;

    // Recalculate macro targets based on chosen diet
    const macro = hitungTargetKaloriMakro(
      analysis.tdee,
      analysis.kategori_risiko,
      analysis.bmi,
      profile.jenis_kelamin,
      dietId,
      { ifPattern, ifWindow: ifWindowLabel }
    );

    analysis.target_kalori = macro.targetKalori;
    analysis.target_karbo = macro.karboGram;
    analysis.target_protein = macro.proteinGram;
    analysis.target_lemak = macro.lemakGram;
    if (Array.isArray(analysis.catatan_pola_makan) && analysis.catatan_pola_makan.length > 0 && macro.catatanDiet) {
      analysis.catatan_pola_makan[0] = macro.catatanDiet;
    }
    analysis.active_diet = dietId;
    analysis.active_diet_label = activeDietLabel;

    // Regenerate meal plan for new diet
    const allergies = extractAllergies(profile);

    const nextFreq =
      dietId === "intermittent_fasting"
        ? ifPattern === "12:12"
          ? "normal_3j"
          : "2_kali"
        : profile.meal_frequency || "normal_3j";
    const freqMeta =
      dietId === "intermittent_fasting"
        ? {
            label: `Jendela Makan IF ${ifPattern} (${ifWindowLabel})`,
            short: ifPattern === "12:12" ? `3x makan + 1x selingan (${ifWindowLabel})` : `2x makan + 1x selingan (${ifWindowLabel})`,
          }
        : MEAL_FREQUENCY_OPTIONS[nextFreq] || MEAL_FREQUENCY_OPTIONS.normal_3j;
    profile.meal_frequency = nextFreq;
    profile.pola_waktu_makan = freqMeta.label;
    analysis.meal_frequency = nextFreq;
    analysis.pola_waktu_makan = freqMeta.label;
    analysis.frekuensi_makan = freqMeta.short;

    const excludeNames = Array.isArray(analysis.meal_plan)
      ? analysis.meal_plan.flatMap((s) => (Array.isArray(s.items) ? s.items.map((it) => it.nama) : []))
      : [];
    analysis.meal_plan = generateDailyMealPlan(analysis.target_kalori, allergies, dietId, nextFreq, {
      profile,
      excludeNames,
      if_pattern: ifPattern,
      if_start_hour: ifStartHour,
    });

    const now = new Date().toISOString();
    db.prepare("UPDATE profiles SET full_profile_data = ?, analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
      JSON.stringify(profile),
      JSON.stringify(analysis),
      now,
      req.user.id
    );

    res.json({
      success: true,
      message: `Program ${activeDietLabel} berhasil diaktifkan! Target makro dan jadwal meal plan telah diperbarui.`,
      data: {
        active_diet: dietId,
        active_diet_label: activeDietLabel,
        analysis,
      },
    });
  } catch (error) {
    console.error("Activate diet error:", error);
    res.status(500).json({ success: false, message: "Gagal mengaktifkan program diet." });
  }
}

export function deactivateDiet(req, res) {
  try {
    const profileRow = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);
    if (!profileRow) {
      return res.status(404).json({ success: false, message: "Profil tidak ditemukan." });
    }

    const profile = JSON.parse(profileRow.full_profile_data);
    const analysis = JSON.parse(profileRow.analysis_result);

    // Nonaktifkan diet khusus -> kembali ke belum memilih diet (Pola Seimbang 3J Standar)
    profile.active_diet = "";
    profile.active_diet_label = "Belum Dipilih (Pola Seimbang 3J)";
    analysis.active_diet = "";
    analysis.active_diet_label = "Belum Dipilih (Pola Seimbang 3J)";
    delete profile.if_pattern;
    delete profile.if_start_hour;
    delete profile.if_window_label;
    delete analysis.if_pattern;
    delete analysis.if_start_hour;
    delete analysis.if_window_label;

    const macro = hitungTargetKaloriMakro(
      analysis.tdee,
      analysis.kategori_risiko,
      analysis.bmi,
      profile.jenis_kelamin,
      ""
    );

    analysis.target_kalori = macro.targetKalori;
    analysis.target_karbo = macro.karboGram;
    analysis.target_protein = macro.proteinGram;
    analysis.target_lemak = macro.lemakGram;
    analysis.catatan_pola_makan = [
      "Konsumsi sayur atau serat larut terlebih dahulu sebelum karbohidrat untuk memperlambat penyerapan glukosa.",
      "Jaga jeda makan teratur 3–4 jam agar pelepasan insulin alami tubuh tetap stabil.",
      "Batasi konsumsi gorengan bertepung dan minuman berpemanis tambahan.",
    ];

    const allergies = extractAllergies(profile);

    const resetFreq = "normal_3j";
    const resetFreqMeta = MEAL_FREQUENCY_OPTIONS[resetFreq];
    profile.meal_frequency = resetFreq;
    profile.pola_waktu_makan = resetFreqMeta.label;
    analysis.meal_frequency = resetFreq;
    analysis.pola_waktu_makan = resetFreqMeta.label;
    analysis.frekuensi_makan = resetFreqMeta.short;

    const excludeNames = Array.isArray(analysis.meal_plan)
      ? analysis.meal_plan.flatMap((s) => (Array.isArray(s.items) ? s.items.map((it) => it.nama) : []))
      : [];
    analysis.meal_plan = generateDailyMealPlan(analysis.target_kalori, allergies, "", resetFreq, { profile, excludeNames });

    const now = new Date().toISOString();
    db.prepare("UPDATE profiles SET full_profile_data = ?, analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
      JSON.stringify(profile),
      JSON.stringify(analysis),
      now,
      req.user.id
    );

    res.json({
      success: true,
      message: "Program diet khusus dinonaktifkan. Kembali ke pola seimbang 3J standar.",
      data: {
        active_diet: "",
        active_diet_label: "Belum Dipilih (Pola Seimbang 3J)",
        analysis,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal menonaktifkan diet." });
  }
}
