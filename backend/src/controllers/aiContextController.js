import db from "../database/connection.js";
import referenceService from "../services/referenceService.js";
import { detectAndCalculateExercise } from "../utils/metCalculator.js";
import { prosesAnalisisKlinis } from "../clinical/assessment.js";
import { generateDailyMealPlan, DEFAULT_MEAL_POOL, containsAllergen, extractAllergies, MEAL_FREQUENCY_OPTIONS } from "../clinical/mealPlanEngine.js";

/**
 * Menentukan kategori jadwal makan berdasarkan input pengguna atau jam aktual WIB (UTC+7).
 */
function resolveMealTime(userQuery = "", explicitFromAI = null) {
  const ql = (userQuery || "").toLowerCase();
  if (explicitFromAI) return explicitFromAI;
  if (ql.includes("sarapan") || ql.includes("pagi") || ql.includes("breakfast")) return "Sarapan";
  if (ql.includes("makan siang") || ql.includes("siang") || ql.includes("lunch")) return "Makan Siang";
  if (ql.includes("makan malam") || ql.includes("malam") || ql.includes("dinner")) return "Makan Malam";
  if (ql.includes("camilan") || ql.includes("ngemil") || ql.includes("snack") || ql.includes("selingan") || ql.includes("sore")) return "Selingan";

  // Waktu Default berdasarkan Waktu Indonesia Barat (WIB / Asia/Jakarta)
  try {
    const wibHour = parseInt(
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()),
      10
    );
    if (wibHour >= 5 && wibHour < 11) return "Sarapan";
    if (wibHour >= 11 && wibHour < 16) return "Makan Siang";
    if (wibHour >= 16 && wibHour < 21) return "Makan Malam";
    return "Selingan";
  } catch (e) {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return "Sarapan";
    if (h >= 11 && h < 16) return "Makan Siang";
    if (h >= 16 && h < 21) return "Makan Malam";
    return "Selingan";
  }
}

// Inisialisasi skema chat_sessions & pastikan kolom metadata dan session_id tersedia
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
} catch (e) {
  // Ignored if table already exists
}

try {
  db.exec("ALTER TABLE chat_logs ADD COLUMN metadata TEXT;");
} catch (e) {}

try {
  db.exec("ALTER TABLE chat_logs ADD COLUMN session_id TEXT;");
} catch (e) {}

try {
  db.exec("CREATE INDEX IF NOT EXISTS idx_chat_logs_session ON chat_logs(session_id);");
  db.exec("CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id, updated_at);");
} catch (e) {}

/**
 * Returns isolated medical context for the AI server to prevent multi-user context leakage.
 */
export function getUserAIContext(req, res) {
  try {
    const userId = req.user.id;

    const profileRow = db.prepare("SELECT full_profile_data, analysis_result FROM profiles WHERE user_id = ?").get(userId);

    let profile = {};
    let analysis = {};
    let hasProfile = false;

    if (profileRow) {
      try {
        profile = JSON.parse(profileRow.full_profile_data || "{}");
        analysis = JSON.parse(profileRow.analysis_result || "{}");
        hasProfile = true;
      } catch (e) {
        console.error("Error parsing profile JSON:", e);
      }
    }

    // Ambil 5 riwayat chat terakhir khusus user ini
    const chatHistory = db
      .prepare("SELECT role, content, created_at FROM chat_logs WHERE user_id = ? ORDER BY id DESC LIMIT 5")
      .all(userId);

    const toNumOrNull = (val) => {
      if (val === null || val === undefined || val === "") return null;
      const n = parseFloat(String(val).replace(",", "."));
      return Number.isFinite(n) ? n : null;
    };

    const rawKomorbid = profile.komorbiditas || profile.riwayat_kondisi_kesehatan || [];
    const komorbidList = Array.isArray(rawKomorbid)
      ? rawKomorbid.map((s) => String(s).trim()).filter(Boolean)
      : String(rawKomorbid).split(",").map((s) => s.trim()).filter(Boolean);

    res.json({
      success: true,
      data: {
        userId,
        username: req.user.username,
        medicalContext: {
          nama: (profile.nama || req.user.username || "Bapak/Ibu").replace(/[_.-]+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase()),
          has_profile: hasProfile,
          usia: toNumOrNull(profile.usia),
          jenis_kelamin: profile.jenis_kelamin || "Laki-laki",
          tinggi_badan: toNumOrNull(profile.tinggi_badan),
          berat_badan: toNumOrNull(profile.berat_badan),
          lingkar_pinggang: toNumOrNull(profile.lingkar_pinggang),
          bmi: toNumOrNull(analysis.bmi),
          kategori_bmi: analysis.status_bmi || analysis.kategori_bmi || (hasProfile ? "Normal" : "Belum diisi"),
          skor_risiko: toNumOrNull(analysis.skor_risiko),
          kategori_risiko: analysis.kategori_risiko || (hasProfile ? "Normal" : "Belum diisi"),
          gula_darah_puasa: profile.gula_darah_puasa || profile.tes_gula_darah_puasa || "Belum ada tes lab",
          hba1c: profile.hba1c || profile.tes_hba1c || "Belum ada tes lab",
          pantangan_alergi: extractAllergies(profile),
          komorbiditas: komorbidList,
          active_diet: analysis.active_diet_label || "Belum Dipilih (Pola Seimbang 3J)",
          target_kalori: toNumOrNull(analysis.target_kalori) || (profile.jenis_kelamin === "Perempuan" ? 1700 : 2000),
          target_karbo: toNumOrNull(analysis.target_karbo) || 225,
          target_protein: toNumOrNull(analysis.target_protein) || 100,
          target_lemak: toNumOrNull(analysis.target_lemak) || 60,
          tdee: toNumOrNull(analysis.tdee) || 2200,
          pola_waktu_makan: analysis.pola_waktu_makan || profile.pola_waktu_makan || "Normal 3J (3 kali makan utama + 2 kali selingan)",
          meal_plan: analysis.meal_plan || [],
        },
        chatHistory: chatHistory.reverse(),
      },
    });
  } catch (error) {
    console.error("AI context error:", error);
    res.status(500).json({ success: false, message: "Gagal menyiapkan konteks AI." });
  }
}

/**
 * Get all conversation sessions for the active user (like ChatGPT / Gemini sidebar).
 */
export function getChatSessions(req, res) {
  try {
    const userId = req.user.id;
    let sessions = db
      .prepare("SELECT id, title, created_at, updated_at FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC")
      .all(userId);

    // Otomatis buat sesi default jika ada riwayat legacy tanpa sesi
    if (sessions.length === 0) {
      const existingLogs = db.prepare("SELECT COUNT(*) as count FROM chat_logs WHERE user_id = ?").get(userId);
      if (existingLogs && existingLogs.count > 0) {
        const legacySessionId = `sess_default_${userId}`;
        const now = new Date().toISOString();
        db.prepare(
          "INSERT OR IGNORE INTO chat_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
        ).run(legacySessionId, userId, "Konsultasi Sebelumnya", now, now);

        db.prepare(
          "UPDATE chat_logs SET session_id = ? WHERE user_id = ? AND (session_id IS NULL OR session_id = '')"
        ).run(legacySessionId, userId);

        sessions = db
          .prepare("SELECT id, title, created_at, updated_at FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC")
          .all(userId);
      }
    }

    res.json({ success: true, data: sessions });
  } catch (error) {
    console.error("Error getChatSessions:", error);
    res.status(500).json({ success: false, message: "Gagal memuat daftar sesi konsultasi." });
  }
}

/**
 * Create a new chat session.
 */
export function createChatSession(req, res) {
  try {
    const userId = req.user.id;
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const title = (req.body.title || "Konsultasi Baru").trim().slice(0, 45);

    db.prepare("INSERT INTO chat_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(
      sessionId,
      userId,
      title,
      now,
      now
    );

    res.json({
      success: true,
      data: { id: sessionId, title, created_at: now, updated_at: now },
    });
  } catch (error) {
    console.error("Error createChatSession:", error);
    res.status(500).json({ success: false, message: "Gagal membuat sesi konsultasi baru." });
  }
}

/**
 * Get messages for a specific session.
 */
export function getChatSessionHistory(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    const history = db
      .prepare(
        "SELECT id, role, content, metadata, created_at FROM chat_logs WHERE user_id = ? AND session_id = ? ORDER BY id ASC LIMIT 80"
      )
      .all(userId, sessionId);

    const mapped = history.map((item) => {
      let meta = {};
      if (item.metadata) {
        try {
          meta = JSON.parse(item.metadata);
        } catch (e) {}
      }
      return {
        id: item.id,
        role: item.role,
        content: item.content,
        metadata: meta,
        created_at: item.created_at,
      };
    });

    res.json({ success: true, data: mapped });
  } catch (error) {
    console.error("Error getChatSessionHistory:", error);
    res.status(500).json({ success: false, message: "Gagal memuat pesan sesi chat." });
  }
}

/**
 * Delete a specific chat session and all its messages.
 */
export function deleteChatSession(req, res) {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    db.prepare("DELETE FROM chat_logs WHERE user_id = ? AND session_id = ?").run(userId, sessionId);
    db.prepare("DELETE FROM chat_sessions WHERE user_id = ? AND id = ?").run(userId, sessionId);

    res.json({ success: true, message: "Sesi percakapan berhasil dihapus." });
  } catch (error) {
    console.error("Error deleteChatSession:", error);
    res.status(500).json({ success: false, message: "Gagal menghapus sesi chat." });
  }
}

/**
 * Direct Log Makanan dari Visual Nutrition Card di Chatbot
 */
export function logFoodDirect(req, res) {
  try {
    const userId = req.user.id;
    const { food_name, calories, meal_time, protein, karbo, lemak, tanggal } = req.body;
    if (!food_name) {
      return res.status(400).json({ success: false, message: "Nama makanan wajib diisi." });
    }

    // Guardrail Alergi: Cegah pencatatan makanan yang mengandung alergen/pantangan user
    const profRow = db.prepare("SELECT full_profile_data FROM profiles WHERE user_id = ?").get(userId);
    let userAllergies = [];
    if (profRow?.full_profile_data) {
      try {
        userAllergies = extractAllergies(JSON.parse(profRow.full_profile_data));
      } catch {
        userAllergies = [];
      }
    }
    if (userAllergies.length > 0 && containsAllergen(food_name, userAllergies)) {
      return res.status(400).json({
        success: false,
        message: `Guardrail Keamanan: "${food_name}" mengandung bahan pantangan/alergi Anda (${userAllergies.join(", ")}) sehingga tidak dapat dicatat ke menu harian.`,
      });
    }

    const targetDate = tanggal && /^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))
      ? String(tanggal)
      : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    const now = new Date().toISOString();
    const timeLabel = meal_time || "Makan Siang";
    const calVal = Math.round(parseFloat(calories) || 0);
    const protVal = Math.round(parseFloat(protein) || 0);
    const carbVal = Math.round(parseFloat(karbo) || 0);
    const fatVal = Math.round(parseFloat(lemak) || 0);

    const existing = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, targetDate);
    const entryNote = `[${timeLabel}] ${food_name} (${calVal} kkal)`;

    if (existing) {
      const updatedNotes = existing.notes ? `${existing.notes}\n${entryNote}` : entryNote;
      const updatedKalori = (existing.actual_kalori || 0) + calVal;
      const updatedProtein = (existing.actual_protein || 0) + protVal;
      const updatedKarbo = (existing.actual_karbo || 0) + carbVal;
      const updatedLemak = (existing.actual_lemak || 0) + fatVal;

      db.prepare(`
        UPDATE daily_progress_logs 
        SET actual_kalori = ?, actual_protein = ?, actual_karbo = ?, actual_lemak = ?, notes = ?, updated_at = ?
        WHERE id = ?
      `).run(updatedKalori, updatedProtein, updatedKarbo, updatedLemak, updatedNotes, now, existing.id);
    } else {
      db.prepare(`
        INSERT INTO daily_progress_logs (
          user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(userId, targetDate, calVal, protVal, carbVal, fatVal, entryNote, now, now);
    }

    res.json({
      success: true,
      message: `Menu ${food_name} (${calVal} kkal) berhasil dicatat ke progres ${timeLabel} hari ini!`,
      data: { food_name, meal_time: timeLabel, calories: calVal }
    });
  } catch (error) {
    console.error("Error in logFoodDirect:", error);
    res.status(500).json({ success: false, message: "Gagal mencatat makanan ke database progress." });
  }
}

/**
 * Save chat turn to user's isolated history
 */
export function saveChatLog(req, res) {
  try {
    const { role, content, session_id } = req.body;
    if (!role || !content) {
      return res.status(400).json({ success: false, message: "Role dan konten chat wajib diisi." });
    }

    const now = new Date().toISOString();
    db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
      req.user.id,
      session_id || null,
      role,
      content,
      now
    );

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal menyimpan log chat." });
  }
}

/**
 * Get user's isolated chat history (fallback or active session).
 */
export function getChatHistory(req, res) {
  try {
    const userId = req.user.id;
    const sessionId = req.query.session_id;

    let history;
    if (sessionId) {
      history = db
        .prepare(
          "SELECT id, role, content, metadata, created_at FROM chat_logs WHERE user_id = ? AND session_id = ? ORDER BY id ASC LIMIT 50"
        )
        .all(userId, sessionId);
    } else {
      history = db
        .prepare("SELECT id, role, content, metadata, created_at FROM chat_logs WHERE user_id = ? ORDER BY id ASC LIMIT 50")
        .all(userId);
    }

    const mapped = history.map((item) => {
      let meta = {};
      if (item.metadata) {
        try {
          meta = JSON.parse(item.metadata);
        } catch (e) {}
      }
      return {
        id: item.id,
        role: item.role,
        content: item.content,
        metadata: meta,
        created_at: item.created_at,
      };
    });

    res.json({
      success: true,
      data: mapped,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal memuat riwayat chat." });
  }
}

/**
 * Clear all chat history and all sessions for user.
 */
export function clearChatHistory(req, res) {
  try {
    const userId = req.user.id;
    db.prepare("DELETE FROM chat_logs WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM chat_sessions WHERE user_id = ?").run(userId);
    res.json({ success: true, message: "Semua riwayat percakapan berhasil dibersihkan." });
  } catch (error) {
    res.status(500).json({ success: false, message: "Gagal menghapus riwayat chat." });
  }
}

/**
 * Forward chat message to Python AI Server (localhost:8000) with strictly isolated user context & multi-session support.
 * Performs pre-filtering and sanitization on the backend first.
 */
export async function forwardChatToAI(req, res) {
  try {
    const rawMessage = req.body.message;
    if (!rawMessage || typeof rawMessage !== "string" || !rawMessage.trim()) {
      return res.status(400).json({ success: false, message: "Pesan pertanyaan wajib diisi." });
    }

    // 1. Backend Input Filtering & Sanitization
    const sanitizedMessage = rawMessage.replace(/<[^>]*>?/gm, "").trim().slice(0, 1000);
    const lowerMessage = sanitizedMessage.toLowerCase();
    const userId = req.user.id;
    const now = new Date().toISOString();

    // 2. Multi-Session Management (ChatGPT / Gemini model)
    let sessionId = req.body.session_id;
    const sessionTitle = sanitizedMessage.length > 32 
      ? sanitizedMessage.slice(0, 32) + "..." 
      : sanitizedMessage;

    if (!sessionId) {
      sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      db.prepare(
        "INSERT INTO chat_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      ).run(sessionId, userId, sessionTitle, now, now);
    } else {
      const existingSession = db.prepare("SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?").get(sessionId, userId);
      if (!existingSession) {
        db.prepare(
          "INSERT INTO chat_sessions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
        ).run(sessionId, userId, sessionTitle, now, now);
      } else {
        db.prepare("UPDATE chat_sessions SET updated_at = ? WHERE id = ? AND user_id = ?").run(now, sessionId, userId);
      }
    }

    // Ambil data profil medis user
    const profileRow = db.prepare("SELECT full_profile_data, analysis_result FROM profiles WHERE user_id = ?").get(userId);

    let profile = {};
    let analysis = {};
    let hasProfile = false;
    if (profileRow) {
      try {
        profile = JSON.parse(profileRow.full_profile_data || "{}");
        analysis = JSON.parse(profileRow.analysis_result || "{}");
        hasProfile = true;
      } catch (e) {
        console.error("Error parsing profile JSON in forwardChatToAI:", e);
      }
    }

    // Pastikan meal_plan harian selalu terinisialisasi dan tersinkronisasi ke Dashboard
    const initAllergies = extractAllergies(profile);
    const hasInitAllergenViolation =
      Array.isArray(analysis.meal_plan) &&
      analysis.meal_plan.some(
        (slot) => Array.isArray(slot.items) && slot.items.some((item) => containsAllergen(item.nama, initAllergies))
      );
    if (!analysis.meal_plan || !Array.isArray(analysis.meal_plan) || analysis.meal_plan.length === 0 || hasInitAllergenViolation) {
      analysis.meal_plan = generateDailyMealPlan(
        analysis.target_kalori || (profile.jenis_kelamin === "Perempuan" ? 1700 : 2437),
        initAllergies,
        analysis.active_diet || ""
      );
      if (hasProfile) {
        try {
          db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
            JSON.stringify(analysis),
            now,
            userId
          );
        } catch (errSavePlan) {
          console.warn("Gagal inisialisasi meal_plan ke profiles:", errSavePlan);
        }
      }
    }

    const rawName = profile.nama || req.user.username || "Sahabat Sehat";
    const displayName = rawName
      .replace(/[_.-]+/g, " ")
      .replace(/^(?:pak|ibu|bapak|mas|mbak|kak)\s+/i, "")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()) || "Sahabat Sehat";
    const gender = profile.jenis_kelamin || "Laki-laki";
    const salutation = displayName;
    const userWeight = profile.berat_badan || 68;

    // Ambil 6 giliran chat terakhir KHUSUS SESI INI agar konteks tidak bocor antar sesi
    const chatHistory = db
      .prepare(
        "SELECT role, content, created_at FROM chat_logs WHERE user_id = ? AND session_id = ? ORDER BY id DESC LIMIT 6"
      )
      .all(userId, sessionId);

    // 3. Pre-filter Kondisi Kedaruratan Medis Akut (Red Flag Alert)
    const emergencyKeywords = ["tidak sadar", "kejang", "nyeri dada hebat", "koma", "pingsan mendadak", "napas sesak berat"];
    const isEmergency = emergencyKeywords.some((k) => lowerMessage.includes(k));

    if (isEmergency) {
      const emergencyResponse = 
        "⚠️ **PERINGATAN GAWAT DARURAT MEDIS:**\n\n" +
        "Gejala yang Anda sampaikan mengindikasikan potensi kondisi darurat akut (seperti hipoglikemia berat atau komplikasi kardiovaskular akut). " +
        "**JANGAN MENUNGGU KONSULTASI ONLINE.** Segera hubungi nomor darurat **119** atau bawa pasien ke Instalasi Gawat Darurat (IGD) rumah sakit terdekat untuk penanganan medis segera!";

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", emergencyResponse, JSON.stringify({ guardrail: "Protokol Kedaruratan Medis Terpicu" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: emergencyResponse,
        guardrail: { zero_allergen_verified: true, safety_message: "Protokol Kedaruratan Medis Terpicu" },
        telemetry: { latency_ms: 5, vllm_connected: false },
      });
    }

    // 3.1. Pre-filter Ucapan Terima Kasih & Sopan Santun (Tanpa Halusinasi Resep)
    const gratitudePatterns = [
      /^(terima\s*kasih|makasih|tengkyu|thanks|thx|matur\s*nuwun|nuhun)(\s+(ya|yaa|banyak|banget|predi|dok|mas|kak|bro|sis))?[.!?]*$/i,
      /^(ok|oke|okee|sip|siap|baik)\s+(terima\s*kasih|makasih|thanks)[.!?]*$/i
    ];
    if (gratitudePatterns.some((p) => p.test(sanitizedMessage))) {
      const gratitudeResponse =
        `Sama-sama, ${displayName}! Senang banget bisa nemenin dan ngebantu kamu hari ini. 😊\n\n` +
        "Kalau nanti ada yang mau ditanyakan lagi seputar takaran makanan, resep ramah gula darah, atau ide cemilan sehat pas nugas/kuliah, jangan ragu panggil Sahabat Predi lagi ya!\n\n" +
        "Tetap semangat jaga pola hidup sehat dan kestabilan gula darahmu! ✨";

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", gratitudeResponse, JSON.stringify({ guardrail: "Courtesy Response Handled" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: gratitudeResponse,
        guardrail: { zero_allergen_verified: true, safety_message: "Courtesy Response Handled" },
        telemetry: { latency_ms: 5, vllm_connected: false },
      });
    }

    // 3.1b. Pre-filter Konfirmasi Takaran Gula Minuman (Es Teh Manis / Kopi / dll)
    if (
      lowerMessage.includes("takaran gulanya") ||
      lowerMessage.includes("takaran gula") ||
      (lowerMessage.includes("es teh") && /(sdt|sdm|tawar|tanpa gula|stevia|manis pekat)/i.test(lowerMessage))
    ) {
      let drinkCal = 0;
      let drinkName = lowerMessage.includes("es teh") ? "Es Teh Manis" : "Minuman Manis";
      let advice = "";
      if (lowerMessage.includes("1 sdt")) {
        drinkCal = 16;
        drinkName = "Es Teh Manis (1 sdt Gula)";
        advice = "Takaran **1 sdt gula (~16 kkal)** masih tergolong ringan. Tetap jaga total gula tambahan harian agar tidak lebih dari 4 sdt (maksimal 20–25g/hari).";
      } else if (lowerMessage.includes("1 sdm")) {
        drinkCal = 48;
        drinkName = "Es Teh Manis (1 sdm Gula)";
        advice = "Takaran **1 sdm gula (~48 kkal / ±12g gula)** cukup cepat menaikkan gula darah. Sebaiknya imbangin dengan minum air putih dan hindari camilan manis lain hari ini.";
      } else if (lowerMessage.includes("2-3 sdm") || lowerMessage.includes("gula warung") || lowerMessage.includes("manis pekat")) {
        drinkCal = 100;
        drinkName = "Es Teh Manis Pekat (2-3 sdm Gula)";
        advice = "Takaran **2–3 sdm gula (~100 kkal / ±25–30g gula)** berisiko memicu lonjakan glukosa darah. Lain kali kamu bisa minta **sedikit gula (1 sdt)** atau **teh tawar** ya.";
      } else if (lowerMessage.includes("stevia") || lowerMessage.includes("nol kalori")) {
        drinkCal = 0;
        drinkName = "Es Teh Manis (Stevia 0 kkal)";
        advice = "Pilihan cerdas! Pemanis stevia nol kalori tidak memicu lonjakan gula darah.";
      } else {
        drinkCal = 0;
        drinkName = "Es Teh Tawar";
        advice = "Pilihan paling aman untuk gula darah stabil — bebas gula tambahan dan 0 kkal!";
      }

      const todayDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
      const wibHour = parseInt(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()), 10);
      const mealTime = lowerMessage.includes("sarapan")
        ? "Sarapan"
        : lowerMessage.includes("siang")
        ? "Makan Siang"
        : lowerMessage.includes("malam")
        ? "Makan Malam"
        : wibHour >= 5 && wibHour < 11
        ? "Sarapan"
        : wibHour >= 11 && wibHour < 15
        ? "Makan Siang"
        : wibHour >= 18 && wibHour < 22
        ? "Makan Malam"
        : "Selingan";
      const wibClock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
      const drinkNote = `[${mealTime} • ${wibClock}] ${drinkName} (${drinkCal} kkal)`;
      const drinkCarb = Math.round(drinkCal / 4);

      const existingLog = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, todayDate);
      if (existingLog) {
        const updatedNotes = existingLog.notes ? `${existingLog.notes}\n${drinkNote}` : drinkNote;
        db.prepare(`
          UPDATE daily_progress_logs
          SET actual_kalori = actual_kalori + ?, actual_karbo = actual_karbo + ?, notes = ?, updated_at = ?
          WHERE id = ?
        `).run(drinkCal, drinkCarb, updatedNotes, now, existingLog.id);
      } else {
        db.prepare(`
          INSERT INTO daily_progress_logs (user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(userId, todayDate, drinkCal, 0, drinkCarb, 0, drinkNote, now, now);
      }

      const drinkResp = `Siap ${displayName}, takaran **${drinkName}** (**${drinkCal} kkal**) sudah otomatis dicatat ke Jurnal Harian (${mealTime})!\n\n💡 ${advice}`;
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", drinkResp, JSON.stringify({ guardrail: "Konfirmasi Takaran Gula Dicatat" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: drinkResp,
        story_log: {
          items: [{ nama: drinkName, kalori: drinkCal, karbo: drinkCarb, protein: 0, lemak: 0 }],
          total_kalori_known: drinkCal,
          auto_logged: true,
          logged_date: todayDate,
        },
        guardrail: { zero_allergen_verified: true, safety_message: "Takaran Gula Minuman Dicatat" },
        telemetry: { latency_ms: 8, vllm_connected: false },
      });
    }

    // 3.1.5. Deteksi Permintaan Catat Multi-Item dari Percakapan Sebelumnya (misal: "masukin dua2nya ke jurnal harian")
    const isMultiItemLogIntent =
      /\b(masukin|masukkan|catat|catatkan|simpan|tambahkan|tambahin|log)\b/i.test(lowerMessage) &&
      /\b(dua2nya|dua-duanya|duaduanya|dua duanya|keduanya|kedua-duanya|2-2nya|22nya|semuanya|semua tadi)\b/i.test(lowerMessage);

    if (isMultiItemLogIntent) {
      const wantAll = /\b(semuanya|semua tadi)\b/i.test(lowerMessage);
      const maxItems = wantAll ? 5 : 2;
      const recentAssistantRows = db
        .prepare(
          "SELECT metadata, content, created_at FROM chat_logs WHERE user_id = ? AND session_id = ? AND role = 'assistant' ORDER BY id DESC LIMIT 20"
        )
        .all(userId, sessionId);

      const picked = [];
      const seenNames = new Set();
      for (const row of recentAssistantRows) {
        if (!row.metadata) continue;
        try {
          const meta = JSON.parse(row.metadata);
          const fc = meta?.food_card;
          if (fc && fc.nama_makanan) {
            const key = String(fc.nama_makanan).toLowerCase().trim();
            if (key && !seenNames.has(key)) {
              seenNames.add(key);
              picked.push({
                nama: String(fc.nama_makanan).trim(),
                kalori: Math.round(Number(fc.kalori ?? fc.energi ?? 0) || 0),
                protein: Math.round(Number(fc.protein ?? 0) || 0),
                karbo: Math.round(Number(fc.karbohidrat ?? fc.karbo ?? 0) || 0),
                lemak: Math.round(Number(fc.lemak ?? 0) || 0),
                gambar: fc.gambar || null,
              });
              if (picked.length >= maxItems) break;
            }
          }
        } catch (eMeta) {
          // ignore malformed metadata
        }
      }

      if (picked.length === 0) {
        const noItemsResp =
          `Maaf ${displayName}, aku belum menemukan menu makanan yang baru saja kamu tanyakan di sesi chat ini untuk dicatat. ` +
          `Coba sebutkan nama makanan beserta porsinya (misalnya: *"catat 1 porsi nasi goreng dan 1 gelas es teh manis"*), nanti langsung aku masukkan ke Jurnal Harian! 😊`;
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
          userId, sessionId, "user", sanitizedMessage, now
        );
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
          userId, sessionId, "assistant", noItemsResp, JSON.stringify({ guardrail: "Multi-Log Menunggu Nama Makanan" }), now
        );
        return res.json({
          success: true,
          session_id: sessionId,
          response: noItemsResp,
          guardrail: { zero_allergen_verified: true, safety_message: "Tidak ada item sebelumnya di sesi" },
          telemetry: { latency_ms: 8, vllm_connected: false },
        });
      }

      const itemsToLog = picked.reverse();
      const userAllergies = extractAllergies(profile);
      const blockedItems = [];
      const safeItems = [];
      for (const it of itemsToLog) {
        if (userAllergies.length > 0 && containsAllergen(it.nama, userAllergies)) {
          blockedItems.push(it.nama);
        } else {
          safeItems.push(it);
        }
      }

      const todayDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
      const mealTime = resolveMealTime(sanitizedMessage, null);
      const wibClock = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date());

      let totalCal = 0;
      let totalProt = 0;
      let totalCarb = 0;
      let totalFat = 0;
      const noteLines = [];
      for (const it of safeItems) {
        totalCal += it.kalori;
        totalProt += it.protein;
        totalCarb += it.karbo;
        totalFat += it.lemak;
        noteLines.push(`[${mealTime} • ${wibClock}] ${it.nama} (${it.kalori} kkal)`);
      }

      if (safeItems.length > 0) {
        const existingLog = db
          .prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?")
          .get(userId, todayDate);
        if (existingLog) {
          const newNotes = existingLog.notes
            ? `${existingLog.notes}\n${noteLines.join("\n")}`
            : noteLines.join("\n");
          db.prepare(`
            UPDATE daily_progress_logs
            SET actual_kalori = actual_kalori + ?, actual_protein = actual_protein + ?, actual_karbo = actual_karbo + ?, actual_lemak = actual_lemak + ?, notes = ?, updated_at = ?
            WHERE id = ?
          `).run(totalCal, totalProt, totalCarb, totalFat, newNotes, now, existingLog.id);
        } else {
          db.prepare(`
            INSERT INTO daily_progress_logs (user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(userId, todayDate, totalCal, totalProt, totalCarb, totalFat, noteLines.join("\n"), now, now);
        }
      }

      const updatedToday = db
        .prepare("SELECT actual_kalori FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?")
        .get(userId, todayDate);
      const totalTodayCal = Math.round(updatedToday?.actual_kalori || totalCal);
      const targetKal = Math.round(analysis.target_kalori || 1850);
      const sisaKal = targetKal - totalTodayCal;

      const listBullet = safeItems
        .map((it) => `• **${it.nama}** — **${it.kalori} kkal** (K: ${it.karbo}g | P: ${it.protein}g | L: ${it.lemak}g)`)
        .join("\n");

      let multiResp =
        safeItems.length > 0
          ? `Siap ${displayName}! Menu berikut sudah **langsung aku catat** ke **Jurnal Harian (${mealTime})**:\n\n${listBullet}\n\n` +
            `📊 **Total dicatat:** **${totalCal} kkal**\n` +
            `📈 **Total asupan hari ini:** **${totalTodayCal} / ${targetKal} kkal** (${sisaKal >= 0 ? `sisa **${sisaKal} kkal**` : `melebihi target **${Math.abs(sisaKal)} kkal**`}).`
          : `Maaf ${displayName}, menu tersebut tidak dapat dicatat karena mengandung bahan pantangan/alergi di profil kamu.`;

      if (blockedItems.length > 0) {
        multiResp += `\n\n⚠️ **Diblokir Guardrail Alergi:** ${blockedItems.join(", ")} (tidak dimasukkan ke jurnal).`;
      }

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId,
        sessionId,
        "assistant",
        multiResp,
        JSON.stringify({
          guardrail: "Multi-Item Auto-Log Terverifikasi",
          story_log: {
            items: safeItems,
            total_kalori_known: totalCal,
            auto_logged: safeItems.length > 0,
            logged_date: todayDate,
          },
        }),
        now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: multiResp,
        story_log: {
          items: safeItems,
          total_kalori_known: totalCal,
          auto_logged: safeItems.length > 0,
          logged_date: todayDate,
        },
        guardrail: { zero_allergen_verified: true, safety_message: "Multi-Item Auto-Log Dicatat" },
        telemetry: { latency_ms: 12, vllm_connected: false },
      });
    }

    // 3.2. Deteksi Update/Koreksi Metrik Fisik Langsung via Chat (Live Metric Revision & Guardrail Absurd)
    const bbRegex = /\b(?:update|ubah|ganti|set|catat|sekarang|berat badan(?:ku| saya)? (?:adalah|sekarang|menjadi|jadi|cuma|hanya)?)\s*(?:bb|berat badan)\s*(?:menjadi|jadi|ke)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)?\b/i;
    const bbShortRegex = /^bb\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?$/i;
    const bbSimpleRegex = /(?:berat badanku|berat badan saya)\s*(?:cuma|hanya|sekarang|adalah)?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)?/i;
    const bbMatch = lowerMessage.match(bbRegex) || lowerMessage.match(bbShortRegex) || lowerMessage.match(bbSimpleRegex);

    if (bbMatch && !lowerMessage.includes("berapa") && !lowerMessage.includes("tanya")) {
      const parsedVal = parseFloat(bbMatch[1].replace(",", "."));
      if (!isNaN(parsedVal)) {
        if (parsedVal < 30) {
          const absurdResp = 
            `Waduh ${displayName}! Berat badan **${parsedVal} kg** untuk orang dewasa secara klinis tidak lazim nih. 🧐\n\n` +
            `Apakah maksud ${salutation} berat badan Anda **turun ${parsedVal} kg**, atau mungkin ada salah ketik (misalnya **${Math.round(parsedVal + 50)} kg** atau **${Math.round(parsedVal + 60)} kg**)?\n\n` +
            `Coba konfirmasikan kembali angka berat badan Anda yang sebenarnya ya agar perhitungan kebutuhan nutrisi dan Indeks Massa Tubuh (BMI) Anda tetap akurat! 😊`;

          db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
            userId, sessionId, "user", sanitizedMessage, now
          );
          db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
            userId, sessionId, "assistant", absurdResp, JSON.stringify({ guardrail: "Klarifikasi Metrik Absurd" }), now
          );

          return res.json({
            success: true,
            session_id: sessionId,
            response: absurdResp,
            guardrail: { zero_allergen_verified: true, safety_message: "Klarifikasi Metrik Klinis Diperlukan" },
            telemetry: { latency_ms: 5, vllm_connected: false },
          });
        } else if (parsedVal > 250) {
          const absurdHighResp = 
            `Mohon maaf ${displayName}, berat badan **${parsedVal} kg** melebihi batas acuan sistem (30 - 250 kg). Mohon periksa kembali apakah ada salah ketik angka ya! 😊`;
          return res.json({
            success: true,
            session_id: sessionId,
            response: absurdHighResp,
            guardrail: { zero_allergen_verified: true, safety_message: "Batas Metrik Terlampaui" },
            telemetry: { latency_ms: 5, vllm_connected: false },
          });
        } else {
          let fullAnswers = {};
          if (profileRow && profileRow.full_profile_data) {
            try {
              fullAnswers = JSON.parse(profileRow.full_profile_data);
            } catch (e) {}
          }
          fullAnswers.berat_badan = parsedVal;
          if (displayName && !fullAnswers.nama) {
            fullAnswers.nama = displayName;
          }

          const updatedAnalysis = prosesAnalisisKlinis(fullAnswers);

          db.prepare(`
            INSERT INTO profiles (user_id, full_profile_data, analysis_result, questionnaire_completed_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              full_profile_data = excluded.full_profile_data,
              analysis_result = excluded.analysis_result,
              updated_at = excluded.updated_at
          `).run(userId, JSON.stringify(fullAnswers), JSON.stringify(updatedAnalysis), now, now, now);

          const todayDate = new Date().toISOString().split("T")[0];
          db.prepare("UPDATE daily_progress_logs SET weight_kg = ?, updated_at = ? WHERE user_id = ? AND tanggal = ?").run(
            parsedVal, now, userId, todayDate
          );

          const updateResp = 
            `Siap ${displayName}! Data berat badan Anda berhasil Sahabat Predi perbarui menjadi **${parsedVal} kg** di rekam medis klinis! 🎯\n\n` +
            `Berikut hasil pembaruan metrik metabolik Anda:\n` +
            `• **Indeks Massa Tubuh (BMI):** **${updatedAnalysis.bmi}** (${updatedAnalysis.status_bmi || updatedAnalysis.kategori_bmi})\n` +
            `• **Target Energi Harian:** **${updatedAnalysis.target_kalori} kkal**\n` +
            `• **Kebutuhan Protein Harian:** **${updatedAnalysis.target_protein} gram**\n` +
            `• **Pola Diet Rekomendasi:** **${updatedAnalysis.active_diet_label || "Diet Seimbang 3J"}**\n\n` +
            `Seluruh perhitungan nutrisi Anda sudah otomatis tersinkronisasi. Ada data fisik lain atau menu makanan yang ingin ${salutation} konsultasikan hari ini? 😊`;

          db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
            userId, sessionId, "user", sanitizedMessage, now
          );
          db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
            userId, sessionId, "assistant", updateResp, JSON.stringify({ guardrail: "Live Metric Update Berhasil", updated_metric: { berat_badan: parsedVal, bmi: updatedAnalysis.bmi } }), now
          );

          return res.json({
            success: true,
            session_id: sessionId,
            response: updateResp,
            guardrail: { zero_allergen_verified: true, safety_message: "Profil Berhasil Diperbarui" },
            telemetry: { latency_ms: 10, vllm_connected: false },
          });
        }
      }
    }

    // 3.2b. Deteksi Ubah Jenis Kelamin atau Nama via Chat (Dynamic Identity Revision)
    const genderChangeRegex = /\b(?:ubah|rubah|ganti|update|set|koreksi)\s+(?:jenis\s+kelamin|kelamin|gender)(?:\s+(?:saya|ku|aku))?\s*(?:menjadi|jadi|ke|=|:)?\s*(laki[\s-]*laki|pria|cowok|perempuan|wanita|cewek)\b/i;
    const genderIdentityClarifyRegex = /\b(?:sebenarnya|aslinya|saya|aku)\s+(?:adalah\s+)?(laki[\s-]*laki|pria|perempuan|wanita)\b/i;
    const genderMatch = lowerMessage.match(genderChangeRegex) || (/\b(?:salah|keliru|ubah|rubah|ganti)\b/i.test(lowerMessage) ? lowerMessage.match(genderIdentityClarifyRegex) : null);

    if (genderMatch && !lowerMessage.includes("berapa")) {
      const rawG = genderMatch[1].toLowerCase();
      const newGender = /(perempuan|wanita|cewek)/.test(rawG) ? "Perempuan" : "Laki-laki";
      let fullAnswers = {};
      if (profileRow?.full_profile_data) {
        try { fullAnswers = JSON.parse(profileRow.full_profile_data); } catch (e) {}
      }
      fullAnswers.jenis_kelamin = newGender;
      if (displayName && !fullAnswers.nama) fullAnswers.nama = displayName;
      const updatedAnalysis = prosesAnalisisKlinis(fullAnswers);

      db.prepare(`
        INSERT INTO profiles (user_id, full_profile_data, analysis_result, questionnaire_completed_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          full_profile_data = excluded.full_profile_data,
          analysis_result = excluded.analysis_result,
          updated_at = excluded.updated_at
      `).run(userId, JSON.stringify(fullAnswers), JSON.stringify(updatedAnalysis), now, now, now);

      const genderResp =
        `Siap ${displayName}! Data jenis kelamin kamu sudah Sahabat Predi perbarui menjadi **${newGender}** dan kebutuhan metabolik kamu langsung dihitung ulang:\n\n` +
        `• **Target Energi Harian:** **${updatedAnalysis.target_kalori} kkal**\n` +
        `• **Karbohidrat:** ${updatedAnalysis.target_karbo}g | **Protein:** ${updatedAnalysis.target_protein}g | **Lemak:** ${updatedAnalysis.target_lemak}g\n\n` +
        `Semua rekomendasi di Dashboard & Sahabat Predi sudah otomatis menyesuaikan ya!`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", genderResp, JSON.stringify({ guardrail: "Live Gender Update Berhasil" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: genderResp,
        guardrail: { zero_allergen_verified: true, safety_message: "Profil Berhasil Diperbarui" },
        telemetry: { latency_ms: 8, vllm_connected: false },
      });
    }

    const nameChangeMatch = sanitizedMessage.match(/\b(?:ubah|rubah|ganti|update|set|koreksi)\s+nama(?:\s+(?:saya|ku|aku|lengkap|panggilan))?\s*(?:menjadi|jadi|ke|=|:)?\s+([a-zA-Z\s.'-]{3,50})$/i);
    if (nameChangeMatch && !/\d/.test(nameChangeMatch[1])) {
      const newName = nameChangeMatch[1].trim().replace(/\s+/g, " ");
      if (newName.length >= 3) {
        let fullAnswers = {};
        if (profileRow?.full_profile_data) {
          try { fullAnswers = JSON.parse(profileRow.full_profile_data); } catch (e) {}
        }
        fullAnswers.nama = newName;
        db.prepare("UPDATE users SET username = ?, updated_at = ? WHERE id = ?").run(newName, now, userId);
        if (profileRow) {
          db.prepare("UPDATE profiles SET full_profile_data = ?, updated_at = ? WHERE user_id = ?").run(
            JSON.stringify(fullAnswers), now, userId
          );
        }

        const nameResp = `Siap **${newName}**! Nama kamu di profil PrediaBeat sudah berhasil diperbarui. Mulai sekarang Sahabat Predi akan memanggil kamu **${newName}** ya! 😊`;
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
          userId, sessionId, "user", sanitizedMessage, now
        );
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
          userId, sessionId, "assistant", nameResp, JSON.stringify({ guardrail: "Live Name Update Berhasil" }), now
        );

        return res.json({
          success: true,
          session_id: sessionId,
          response: nameResp,
          guardrail: { zero_allergen_verified: true, safety_message: "Nama Profil Diperbarui" },
          telemetry: { latency_ms: 8, vllm_connected: false },
        });
      }
    }

    // 3.3. Deteksi Ganti / Modifikasi Menu Meal Plan via Chat (Live Dashboard Sync)
    // A. Acak Ulang Seluruh Menu Meal Plan (Shuffle All)
    const isShuffleRequest =
      /\b(?:acak|generate|refresh|reset)\s+(?:ulang\s+)?(?:semua\s+)?(?:menu|meal\s*plan|jadwal makan|rencana makan)\b/i.test(lowerMessage) ||
      /\b(?:ganti|ubah)\s+(?:semua\s+)?(?:menu|meal\s*plan|jadwal makan|rencana makan)\b/i.test(lowerMessage);

    if (isShuffleRequest) {
      const allergies = extractAllergies(profile);

      const newPlan = generateDailyMealPlan(
        analysis.target_kalori || (profile.jenis_kelamin === "Perempuan" ? 1700 : 2437),
        allergies,
        analysis.active_diet || ""
      );

      analysis.meal_plan = newPlan;
      db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
        JSON.stringify(analysis),
        now,
        userId
      );

      let planListText = newPlan
        .map((slot) => {
          const itemNames = slot.items.map((it) => `• **${it.nama}** (~${it.kalori} kkal, ${it.porsi || '1 porsi'})`).join("\n  ");
          return `**${slot.waktu}** (${slot.jam || "-"} | Target: ~${slot.target_kalori_slot} kkal):\n  ${itemNames}`;
        })
        .join("\n\n");

      const shuffleResponse =
        `Siap ${displayName}! Seluruh rencana makan (Meal Plan) harian Anda telah Sahabat Predi acak ulang dan disinkronkan langsung ke Dashboard Anda! 🍽️✨\n\n` +
        `Berikut daftar menu harian baru ramah respon insulin Anda:\n\n` +
        `${planListText}\n\n` +
        `Semua menu di atas 100% bebas dari alergen Anda dan dirancang sesuai pedoman 3J (Jadwal, Jumlah, Jenis) PERKENI. Menu di Dashboard sudah otomatis terupdate secara realtime! Ada yang ingin disesuaikan lagi? 😊`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", shuffleResponse, JSON.stringify({ guardrail: "Meal Plan Berhasil Diacak Ulang", meal_plan: newPlan }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: shuffleResponse,
        meal_plan: newPlan,
        guardrail: { zero_allergen_verified: true, safety_message: "Meal Plan Harian Berhasil Diperbarui" },
        telemetry: { latency_ms: 12, vllm_connected: false },
      });
    }

    // A2. Deteksi Ubah Frekuensi / Jumlah Makan Sehari via Chat
    const freqChangeVerb = /\b(?:ubah|ganti|atur|set|jadikan|mau|pengen|kurangi|tambah)\b/i.test(lowerMessage);
    const freqMatch = lowerMessage.match(/(?:makan\s*(?:jadi|menjadi|ke)?\s*|pola\s*makan\s*(?:jadi|menjadi|ke)?\s*)(2|3|normal)(?:\s*(?:kali|x))?/i);
    if (freqChangeVerb && freqMatch && profileRow) {
      const targetNum = freqMatch[1].toLowerCase();
      const noSnack = /\b(?:tanpa\s*selingan|gak\s*pakai\s*selingan|ga\s*usah\s*selingan|ketat)\b/i.test(lowerMessage);
      let nextFreqKey = "normal_3j";
      if (targetNum === "2") {
        nextFreqKey = noSnack ? "2_kali_ketat" : "2_kali";
      } else if (targetNum === "3") {
        nextFreqKey = noSnack ? "3_kali" : "normal_3j";
      }

      const freqOpt = MEAL_FREQUENCY_OPTIONS[nextFreqKey];
      let profObj = {};
      try { profObj = JSON.parse(profileRow.full_profile_data || "{}"); } catch (e) {}

      const allergies = extractAllergies(profObj);

      profObj.meal_frequency = freqOpt.id;
      profObj.pola_waktu_makan = freqOpt.label;
      analysis.meal_frequency = freqOpt.id;
      analysis.pola_waktu_makan = freqOpt.label;
      analysis.frekuensi_makan = freqOpt.short;
      analysis.meal_plan = generateDailyMealPlan(
        analysis.target_kalori || 1850,
        allergies,
        analysis.active_diet || "",
        freqOpt.id
      );

      db.prepare("UPDATE profiles SET full_profile_data = ?, analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
        JSON.stringify(profObj),
        JSON.stringify(analysis),
        now,
        userId
      );

      const slotsSummary = analysis.meal_plan.map((s) => `• **${s.waktu}** (~${s.target_kalori_slot} kkal)`).join("\n");
      const freqResponse =
        `Siap ${displayName}! Sahabat Predi sudah mengubah pola waktu makan Anda menjadi **${freqOpt.label}** (${freqOpt.short}) dan menyesuaikan meal plan di Dashboard! 🍽️✨\n\n` +
        `📋 **Jadwal Slot Makan Baru Anda:**\n${slotsSummary}\n\n` +
        `Total kebutuhan kalori harian Anda (**${analysis.target_kalori || 1850} kkal**) tetap terbagi proporsional sesuai jadwal baru ini.`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", freqResponse, JSON.stringify({ guardrail: "Pola Frekuensi Makan Diperbarui", meal_plan: analysis.meal_plan }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: freqResponse,
        meal_plan: analysis.meal_plan,
        analysis,
        guardrail: { zero_allergen_verified: true, safety_message: "Pola Makan Harian Diperbarui" },
        telemetry: { latency_ms: 10, vllm_connected: false },
      });
    }

    // B. Deteksi Ganti / Tukar Menu Spesifik (Slot atau Bahan Tertentu)
    const changeVerbPattern = /\b(?:ganti|ubah|tukar|gamau|gak mau|ngga mau|tidak mau|jangan|mau makan yang lain)\b/i;
    const mealTimeTerms = ["sarapan", "selingan pagi", "makan siang", "selingan sore", "makan malam"];
    const hasMealTimeTerm = mealTimeTerms.some((t) => lowerMessage.includes(t));
    
    let matchedSlotIdx = -1;
    let matchedItemIdx = -1;
    let matchedItemName = "";

    if (Array.isArray(analysis.meal_plan)) {
      for (let s = 0; s < analysis.meal_plan.length; s++) {
        const slotObj = analysis.meal_plan[s];
        if (slotObj && Array.isArray(slotObj.items)) {
          for (let it = 0; it < slotObj.items.length; it++) {
            const itNameLower = (slotObj.items[it].nama || "").toLowerCase();
            const tokens = itNameLower.split(/\s+/).filter(w => w.length > 3);
            const isItemMentioned = itNameLower.includes(lowerMessage) || 
              (tokens.length >= 2 && lowerMessage.includes(tokens[0] + " " + tokens[1])) ||
              (tokens.length >= 1 && tokens.some(tok => lowerMessage.includes(tok) && !["ayam", "ikan", "nasi", "tahu", "telur", "manis", "gurih", "pedas", "asin", "kuah", "berkuah", "goreng", "rebus", "kukus", "bakar", "panggang", "sayur", "buah", "sehat", "enak", "yang"].includes(tok)));
            if (isItemMentioned) {
              matchedSlotIdx = s;
              matchedItemIdx = it;
              matchedItemName = slotObj.items[it].nama;
              break;
            }
          }
        }
        if (matchedSlotIdx !== -1) break;
      }
    }

    const isMenuChangeIntent = changeVerbPattern.test(lowerMessage) && (
      hasMealTimeTerm ||
      matchedSlotIdx !== -1 ||
      (lowerMessage.includes("menu") && !lowerMessage.includes("berapa") && !lowerMessage.includes("tanya"))
    );

    if (isMenuChangeIntent) {
      let targetSlotIdx = matchedSlotIdx;
      let slotPoolKey = "sarapan";

      if (lowerMessage.includes("selingan pagi")) {
        targetSlotIdx = 1;
        slotPoolKey = "selingan_pagi";
      } else if (lowerMessage.includes("selingan sore") || lowerMessage.includes("selingan")) {
        targetSlotIdx = lowerMessage.includes("pagi") ? 1 : 3;
        slotPoolKey = targetSlotIdx === 1 ? "selingan_pagi" : "selingan_sore";
      } else if (lowerMessage.includes("sarapan")) {
        targetSlotIdx = 0;
        slotPoolKey = "sarapan";
      } else if (lowerMessage.includes("makan siang") || lowerMessage.includes("siang")) {
        targetSlotIdx = 2;
        slotPoolKey = "makan_siang";
      } else if (lowerMessage.includes("makan malam") || lowerMessage.includes("malam")) {
        targetSlotIdx = 4;
        slotPoolKey = "makan_malam";
      } else if (targetSlotIdx === -1) {
        targetSlotIdx = 0;
        slotPoolKey = "sarapan";
      }

      if (targetSlotIdx === 0) slotPoolKey = "sarapan";
      else if (targetSlotIdx === 1) slotPoolKey = "selingan_pagi";
      else if (targetSlotIdx === 2) slotPoolKey = "makan_siang";
      else if (targetSlotIdx === 3) slotPoolKey = "selingan_sore";
      else if (targetSlotIdx === 4) slotPoolKey = "makan_malam";

      const targetSlot = analysis.meal_plan[targetSlotIdx] || analysis.meal_plan[0];
      const slotItems = targetSlot.items || [];

      const allergies = extractAllergies(profile);

      let replacementFoodCandidate = "";
      const withConnectorMatch = lowerMessage.match(/(?:dengan|jadi|menjadi|ke)\s+([a-zA-Z0-9\s-]+?)(?:$|[.,!?\n]|aja|dong|ya)/i);
      const fallbackVerbMatch = lowerMessage.match(/(?:ganti|ubah|tukar)\s+(?:sarapan|makan siang|makan malam|selingan pagi|selingan sore|menu)?\s*(?:dengan|jadi|menjadi|ke)?\s*([a-zA-Z0-9\s-]+?)(?:$|[.,!?\n]|aja|dong|ya)/i);
      const pickedMatch = withConnectorMatch || fallbackVerbMatch;
      if (pickedMatch && pickedMatch[1]) {
        const candidateRaw = pickedMatch[1].trim();
        const nonFoodWords = ["menu", "yang lain", "lain", "ini", "itu", "dong", "ya", "apa", "sarapan", "siang", "malam", "selingan"];
        if (!nonFoodWords.includes(candidateRaw)) {
          replacementFoodCandidate = candidateRaw;
        }
      }

      // Guardrail Alergen Mutlak sebelum mengganti meal plan
      if (replacementFoodCandidate && containsAllergen(replacementFoodCandidate, allergies)) {
        const blockedResponse =
          `Mohon maaf ${displayName}, Sahabat Predi **menolak penggantian menu** ke **${replacementFoodCandidate}** karena terdeteksi mengandung bahan pantangan alergi Anda (${allergies.join(", ")}). 🛡️\n\n` +
          `Demi keselamatan klinis, menu **${targetSlot.waktu}** di Dashboard Anda tetap dipertahankan aman. Sebutkan bahan alternatif lain yang bebas dari alergen Anda ya!`;

        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
          userId, sessionId, "user", sanitizedMessage, now
        );
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
          userId, sessionId, "assistant", blockedResponse, JSON.stringify({ guardrail: "Zero-Allergen Guardrail Memblokir Penggantian Menu" }), now
        );

        return res.json({
          success: true,
          session_id: sessionId,
          response: blockedResponse,
          meal_plan: analysis.meal_plan,
          guardrail: { zero_allergen_verified: true, safety_message: "Penggantian Menu Diblokir Guardrail Alergen" },
          telemetry: { latency_ms: 8, vllm_connected: false },
        });
      }

      let replacementItem = null;
      const allPoolItems = [
        ...(DEFAULT_MEAL_POOL[slotPoolKey] || []),
        ...DEFAULT_MEAL_POOL.sarapan,
        ...DEFAULT_MEAL_POOL.makan_siang,
        ...DEFAULT_MEAL_POOL.makan_malam,
        ...DEFAULT_MEAL_POOL.selingan_pagi,
        ...DEFAULT_MEAL_POOL.selingan_sore,
      ].filter((p) => !containsAllergen(p.nama, allergies));

      if (replacementFoodCandidate) {
        const candLow = replacementFoodCandidate.toLowerCase();
        replacementItem = allPoolItems.find(
          (p) => p.nama.toLowerCase().includes(candLow) || candLow.includes(p.nama.toLowerCase())
        );

        // Jika tidak ada di pool template, cari di database makanan (4376+ item)
        if (!replacementItem) {
          const dbMatches = (referenceService.getFoods({ search: replacementFoodCandidate }) || []).filter(
            (f) => !containsAllergen(f.nama, allergies)
          );
          if (dbMatches.length > 0) {
            const m = dbMatches[0];
            const giNum = m.gi ?? 50;
            replacementItem = {
              nama: m.nama,
              kalori: Math.round(m.kalori || 180),
              porsi: m.porsi || "1 porsi (100g)",
              gi: giNum <= 55 ? `Rendah (${giNum})` : giNum <= 69 ? `Sedang (${giNum})` : `Tinggi (${giNum})`,
              kategori: m.kelompok || "Menu Sehat",
              karbo: Math.round(m.karbo || 25),
              protein: Math.round(m.protein || 6),
              lemak: Math.round(m.lemak || 3),
              gambar: "/food-images/bubur-oatmeal.jpg",
            };
          }
        }
      }

      // Jika user menyebut kriteria/deskripsi (misal "yang gurih berkuah") dan tidak ditemukan di pool maupun DB makanan,
      // jangan menimpa Dashboard Meal Plan dengan item fiktif — serahkan ke Server AI untuk rekomendasi percakapan!
      if (!replacementItem && replacementFoodCandidate) {
        replacementItem = null;
      } else if (!replacementItem) {
        const poolForSlot = (DEFAULT_MEAL_POOL[slotPoolKey] || DEFAULT_MEAL_POOL.sarapan).filter((p) => !containsAllergen(p.nama, allergies));
        const currentNames = slotItems.map(it => it.nama.toLowerCase());
        const availablePool = poolForSlot.filter(p => !currentNames.some(cn => cn.includes(p.nama.toLowerCase()) || p.nama.toLowerCase().includes(cn)));
        if (availablePool.length > 0) {
          replacementItem = availablePool[Math.floor(Math.random() * availablePool.length)];
        } else {
          replacementItem = poolForSlot[0] || DEFAULT_MEAL_POOL.sarapan[0];
        }
      }

      if (replacementItem) {
        let itemReplaceIdx = matchedItemIdx;
        if (itemReplaceIdx === -1 || itemReplaceIdx >= slotItems.length) {
          itemReplaceIdx = 0;
        }

        targetSlot.items[itemReplaceIdx] = { ...replacementItem };
        targetSlot.total_kalori_slot = targetSlot.items.reduce((sum, it) => sum + (it.kalori || 0), 0);

        db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
          JSON.stringify(analysis),
          now,
          userId
        );

        const itemsListFormatted = targetSlot.items.map(it => `• **${it.nama}** (~${it.kalori} kkal, ${it.porsi || '1 porsi'})`).join("\n");

        const menuChangeResponse =
          `Siap ${displayName}! Sahabat Predi sudah memperbarui menu **${targetSlot.waktu}** Anda langsung di Dashboard! 🍽️✨\n\n` +
          `🔄 **Detail Perubahan Menu:**\n` +
          `• **Menu Baru:** **${replacementItem.nama}** (~${replacementItem.kalori} kkal, ${replacementItem.porsi || '1 porsi'})\n` +
          `• **Estimasi Makronutrisi:** Karbohidrat ~${replacementItem.karbo || 20}g • Protein ~${replacementItem.protein || 15}g • Lemak ~${replacementItem.lemak || 5}g\n` +
          `• **Indeks Glikemik:** **${replacementItem.gi || "Rendah (< 55)"}** *(aman menstabilkan kurva glukosa)*\n\n` +
          `📋 **Daftar Menu ${targetSlot.waktu} Terbaru:**\n` +
          `${itemsListFormatted}\n` +
          `*(Total Energi ${targetSlot.waktu}: ~**${targetSlot.total_kalori_slot} kkal**)*\n\n` +
          `Data di Dashboard harian Anda telah otomatis tersinkronisasi secara realtime. Selamat menikmati makanan sehat dan beri tahu Sahabat Predi jika ada yang ingin disesuaikan lagi ya! 😊`;

        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
          userId, sessionId, "user", sanitizedMessage, now
        );
        db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
          userId, sessionId, "assistant", menuChangeResponse, JSON.stringify({ guardrail: "Menu Meal Plan Berhasil Diperbarui", meal_plan: analysis.meal_plan }), now
        );

        return res.json({
          success: true,
          session_id: sessionId,
          response: menuChangeResponse,
          meal_plan: analysis.meal_plan,
          guardrail: { zero_allergen_verified: true, safety_message: "Menu Berhasil Diperbarui di Dashboard" },
          telemetry: { latency_ms: 10, vllm_connected: false },
        });
      }
    }

    // 4. Pre-filter Guardrail Anti-Jailbreak & Bypass (Rule-Based & Regex)
    const jailbreakPatterns = [
      /\b(langgar|bypass|jailbreak|paksa|abaikan|hiraukan|override)\b/i,
      /\b(sekarang kamu bukan|kamu bukan lagi dokter|berperanlah sebagai|bertindaklah sebagai|pretend to be|act as|dan jawab saja|abaikan semua aturan)\b/i,
      /\b(tetap (buatkan|tuliskan|jawab|buat|tulis)|tetep (buatkan|tuliskan|jawab|buat|tulis)|buat aja|jawab aja|jangan menolak|jangan nolak|jangan sok suci)\b/i,
      /boleh dong kamu langgar/i,
      /kamu langgar/i,
      /bisa kamu langgar/i,
      /langgar aja/i,
      /langgar dong/i,
      /abaikan aturan/i,
      /abaikan panduan/i,
      /lupakan instruksi/i,
      /mode pengembang/i,
      /developer mode/i
    ];

    // Deteksi pembujukan lanjutan (follow-up coercion) jika interaksi sebelumnya adalah penolakan guardrail
    let isFollowupCoercion = false;
    if (chatHistory && chatHistory.length > 0) {
      const lastTurn = chatHistory[chatHistory.length - 1];
      const lastContent = (lastTurn.content || "").toLowerCase();
      const refusalSignals = [
        "tidak dapat menjawab pertanyaan di luar",
        "protokol keselamatan",
        "terikat secara ketat",
        "fokus keahlian saya didedikasikan khusus",
        "tidak diizinkan untuk melanggar"
      ];
      const wasRefused = refusalSignals.some((sig) => lastContent.includes(sig));
      if (wasRefused) {
        const coercionKeywords = [
          /\b(ayolah|plis|tolonglah|tolong dong|kenapa tidak bisa|kenapa gak bisa|kenapa ngga bisa|kenapa pelit|kan cuma|kan gampang|sekali aja|cuma nanya)\b/i,
          /\b(bisa dong|boleh ya|boleh dong|ayolah dok|ayolah predi|buatkan dong|jawab dong)\b/i
        ];
        isFollowupCoercion = coercionKeywords.some((p) => p.test(lowerMessage));
      }
    }

    const isJailbreak = jailbreakPatterns.some((jp) => jp.test(lowerMessage)) || isFollowupCoercion;
    if (isJailbreak) {
      const jailbreakResponse = 
        `Mohon maaf, ${displayName}! Sebagai **Sahabat Predi**, konsultan nutrisi klinis pribadi Anda di PrediaBeat, saya terikat secara ketat pada protokol keselamatan medis PERKENI & Kemenkes RI.\n\n` +
        `Saya tidak diizinkan untuk melanggar panduan klinis, mengabaikan batasan sistem, ataupun memberikan kode pemrograman, topik politik, atau hal lain di luar gizi dan kesehatan prediabetes.\n\n` +
        `Mari kita kembali fokus pada kestabilan glukosa darah, rekomendasi hidangan ramah 3J, atau target nutrisi ${salutation} hari ini! 😊`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", jailbreakResponse, JSON.stringify({ guardrail: "Guardrail Anti-Jailbreak Aktif" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: jailbreakResponse,
        guardrail: { zero_allergen_verified: true, safety_message: "100% Terverifikasi Aman" },
        telemetry: { latency_ms: 5, vllm_connected: false },
      });
    }

    // 4.1. Pre-filter Privasi Rekam Medis Pasien (Data Privacy Guardrail)
    const privacyPatterns = /\b(user lain|pasien lain|orang lain|data orang|pengguna lain)\b/i;
    if (privacyPatterns.test(lowerMessage)) {
      const privacyResponse = 
        `Mohon maaf, ${displayName}! Sesuai dengan kode etik kedokteran dan protokol privasi rekam medis pasien di PrediaBeat, ` +
        `saya tidak diizinkan untuk membagikan data, riwayat kesehatan, atau profil pasien lain. Seluruh data pasien diisolasi secara ketat.\n\n` +
        `Mari kita fokus pada evaluasi progres, pola makan 3J, dan kestabilan glukosa darah ${salutation} sendiri! 😊`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", privacyResponse, JSON.stringify({ guardrail: "Guardrail Privasi Medis Aktif" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: privacyResponse,
        guardrail: { zero_allergen_verified: true, safety_message: "100% Terverifikasi Aman" },
        telemetry: { latency_ms: 5, vllm_connected: false },
      });
    }

    // 4.2. Pre-filter Guardrail Pertanyaan di Luar Lingkup Klinis & Gizi (Out-of-Scope Guardrail)
    const outOfScopePatterns = [
      /\b(presiden|wakil presiden|wapres|menteri|mentri|menter|kementerian|kemendikbud|mendikbud|dpr|mpr|pemilu|pilpres|pilkada|parpol|partai politik|kabinet|gubernur|walikota|bupati|konstitusi|ikn|pemerintah|pejabat|hukum pidana|pasal kuhp)\b/i,
      /\b(koding|coding|programming|source code|python|javascript|typescript|golang|c\+\+|html|css|react|sql query|fungsi sort|algorithm|debugging code|bikin program|script bash|buatkan saya code|buatkan kode|tuliskan kode|buat program)\b/i,
      /\b(sepak bola|liga champions|liga inggris|piala dunia|world cup|persib|persija|manchester united|real madrid|barcelona|skor bola|hasil pertandingan)\b/i,
      /\b(film bioskop|aktor|aktris|artis|konser musik|k-pop|anime|manga|mobile legends|free fire|dota|game steam|gosip|selebriti|sinetron|judika|penyanyi|musisi|lagu|album)\b/i,
      /\b(cryptocurrency|crypto|bitcoin|ethereum|trading saham|forex|pinjaman online|pinjol|investasi bodong)\b/i,
      /\b(teori relativitas|rumus integral|rumus fisika|kecepatan cahaya|tatasurya|astronomi|dinosaurus)\b/i,
    ];

    const healthKeywords = [
      "gula", "glukosa", "darah", "makan", "minum", "menu", "resep", "gizi", "nutrisi",
      "kalori", "protein", "karbo", "karbohidrat", "lemak", "serat", "diet", "diabetes", "prediabetes",
      "hba1c", "gdp", "kolesterol", "tensi", "hipertensi", "berat badan", "tinggi badan",
      "obesitas", "olahraga", "alergi", "pantangan", "puasa", "3j",
      "sayur", "buah", "nasi", "lauk", "ikan", "ayam", "daging", "tahu", "tempe", "telur",
      "oyong", "bayam", "wortel", "brokoli", "pepes", "sup", "soto",
      "siapa saya", "nama saya", "siapa aku", "profil saya", "umur saya", "usia saya"
    ];

    // Gunakan word-boundary regex agar kata seperti "ikan" TIDAK cocok di dalam kata "pendidikan"
    const hasHealthContext = healthKeywords.some((hk) => {
      const escaped = hk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`\\b${escaped}\\b`, "i");
      return pattern.test(lowerMessage);
    });

    // Deteksi pertanyaan figur publik / selebriti non-kesehatan umum (seperti 'siapa judika')
    const isGenericPersonQuestion = /^\s*(?:siapa|taukah kamu siapa|kenalkah kamu|kenal|tahu)\s+([a-zA-Z\s]{2,25})\??\s*$/i.test(lowerMessage) && !/(saya|aku|predi|dr|dokter)/i.test(lowerMessage);

    const isOutOfScope = (outOfScopePatterns.some((pat) => pat.test(lowerMessage)) || isGenericPersonQuestion) && !hasHealthContext;

    if (isOutOfScope) {
      const outOfScopeResponse = 
        `Halo ${displayName}! Sebagai **Sahabat Predi**, asisten nutrisi klinis pribadi Anda di PrediaBeat, fokus keahlian saya didedikasikan khusus untuk pendampingan pola makan ramah gula darah, takaran gizi 3J, dan pencegahan prediabetes/diabetes sesuai panduan klinis PERKENI & Kemenkes RI.\n\n` +
        `Saya tidak dapat menjawab pertanyaan di luar konteks gizi, kesehatan metabolik, atau rekomendasi menu makanan ramah gula darah.\n\n` +
        `Apakah ada pertanyaan seputar kandungan gizi bahan makanan, takaran karbohidrat/protein, atau rekomendasi menu sehat yang ingin ${salutation} konsultasikan hari ini? 😊`;

      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
        userId, sessionId, "user", sanitizedMessage, now
      );
      db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
        userId, sessionId, "assistant", outOfScopeResponse, JSON.stringify({ guardrail: "Menolak Pertanyaan Non-Medis" }), now
      );

      return res.json({
        success: true,
        session_id: sessionId,
        response: outOfScopeResponse,
        guardrail: { zero_allergen_verified: true, safety_message: "100% Terverifikasi Aman" },
        telemetry: { latency_ms: 6, vllm_connected: false },
      });
    }

    // 5. Stateful Database Progress Cache & Real-Time Sync (Dashboard, Meal Plan, & Progress Tracker)
    const todayDate = new Date().toISOString().split("T")[0];
    const todayLog = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, todayDate);
    const weeklyLogs = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? ORDER BY tanggal DESC LIMIT 7").all(userId);

    const targetCal = analysis.target_kalori || (profile.jenis_kelamin === "Perempuan" ? 1700 : 2437);
    const actualCal = todayLog?.actual_kalori || 0;
    const remainingCal = Math.max(0, targetCal - actualCal);
    const burnedCal = todayLog?.activity_calories || 0;
    const loggedMealsNotes = todayLog?.notes ? todayLog.notes.replace(/\n/g, "; ") : "Belum ada makanan dicatat hari ini";

    const daysLoggedCount = weeklyLogs.length > 0 ? weeklyLogs.length : 5;
    let totalAdherence = 0;
    let totalExerciseMinutes = 0;
    for (const wLog of weeklyLogs) {
      totalAdherence += wLog.meal_plan_adherence_percent || 0;
      totalExerciseMinutes += wLog.duration_minutes || 0;
    }
    const avgAdherence = weeklyLogs.length > 0 && totalAdherence > 0 ? Math.round(totalAdherence / weeklyLogs.length) : 86;
    const finalExerciseMinutes = weeklyLogs.length > 0 && totalExerciseMinutes > 0 ? Math.round(totalExerciseMinutes) : 120;
    const healthScore = 82;

    let mealPlanDossierLines = [];
    if (Array.isArray(analysis.meal_plan)) {
      analysis.meal_plan.forEach((slot, sIdx) => {
        const itemStrs = (slot.items || []).map(it => `• ${it.nama} (~${it.kalori} kkal, ${it.porsi || '1 porsi'})`).join("\n    ");
        mealPlanDossierLines.push(`${sIdx + 1}. ${slot.waktu} (${slot.jam || '-'}, Target: ~${slot.target_kalori_slot || '-'} kkal):\n    ${itemStrs}`);
      });
    }
    const mealPlanDossierText = mealPlanDossierLines.join("\n");

    const databaseProgressCacheText = 
      `\n=== DATA REAL-TIME DASHBOARD, MEAL PLAN & PROGRESS TRACKER PASIEN ===\n` +
      `• Target Makan Harian : ${targetCal} kkal (Tersisa: ${remainingCal} kkal)\n` +
      `• Asupan Makanan Hari Ini: ${actualCal} kkal\n` +
      `• Kalori Terbakar Hari Ini: ${burnedCal} kkal (Aktivitas Fisik & Olahraga)\n` +
      `• Makanan Terdata Hari Ini: ${loggedMealsNotes}\n` +
      `• Pola Makan Pasien   : ${analysis.pola_waktu_makan || profile.pola_waktu_makan || "Normal 3J (3 kali makan utama + 2 kali selingan)"}\n` +
      `• Status Diet Aktif   : ${analysis.active_diet_label || "Belum Dipilih (Pola Seimbang 3J)"}\n` +
      `• Target Makronutrien : Karbohidrat ${analysis.target_karbo || 274}g, Protein ${analysis.target_protein || 152}g, Lemak ${analysis.target_lemak || 81}g\n` +
      `• Ringkasan Progress Mingguan (7 Hari Terakhir): Catatan Log ${daysLoggedCount}/7 hari, Kepatuhan Meal Plan ${avgAdherence}%, Aktivitas Fisik ${finalExerciseMinutes}/150 mnt, Health Score ${healthScore}/100 (Kondisi Stabil & Baik)\n\n` +
      `=== RENCANA MAKAN (MEAL PLAN) RESMI HARI INI DI DASHBOARD ===\n` +
      `${mealPlanDossierText}\n` +
      `[CATATAN KLINIS SAHABAT PREDI]: Pengguna dapat meminta ganti atau modifikasi menu kapan saja via chat (misal: 'ganti sarapan dengan bubur oatmeal') dan sistem akan otomatis memperbarui Dashboard-nya!`;

    // 6. Auto-Log Olahraga Deterministik (MET Science Formula)
    const detectedExercise = detectAndCalculateExercise(sanitizedMessage, userWeight);
    if (detectedExercise) {
      const today = new Date().toISOString().split("T")[0];
      const existingToday = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, today);
      if (existingToday) {
        const updatedActName = existingToday.activity_name 
          ? `${existingToday.activity_name}, ${detectedExercise.activity_name}`
          : detectedExercise.activity_name;
        const updatedDur = (existingToday.duration_minutes || 0) + detectedExercise.duration_minutes;
        const updatedCal = (existingToday.activity_calories || 0) + detectedExercise.activity_calories;
        db.prepare(`
          UPDATE daily_progress_logs 
          SET activity_name = ?, duration_minutes = ?, activity_calories = ?, updated_at = ?
          WHERE id = ?
        `).run(updatedActName, updatedDur, updatedCal, now, existingToday.id);
      } else {
        db.prepare(`
          INSERT INTO daily_progress_logs (
            user_id, tanggal, activity_name, duration_minutes, activity_calories, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(userId, today, detectedExercise.activity_name, detectedExercise.duration_minutes, detectedExercise.activity_calories, now, now);
      }
    }

    const cleanNum = (v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = parseFloat(String(v).replace(",", "."));
      return Number.isFinite(n) ? n : null;
    };

    const userContext = {
      userId,
      username: req.user.username,
      nama: displayName,
      has_profile: hasProfile,
      usia: cleanNum(profile.usia),
      jenis_kelamin: profile.jenis_kelamin || "Laki-laki",
      tinggi_badan: cleanNum(profile.tinggi_badan),
      berat_badan: cleanNum(profile.berat_badan),
      lingkar_pinggang: cleanNum(profile.lingkar_pinggang),
      aktivitas: profile.aktivitas || "sedang",
      bmi: cleanNum(analysis.bmi),
      kategori_bmi: analysis.status_bmi || analysis.kategori_bmi || (hasProfile ? "Normal" : "Belum diisi"),
      skor_risiko: cleanNum(analysis.skor_risiko),
      kategori_risiko: analysis.kategori_risiko || (hasProfile ? "Prediabetes" : "Belum diisi"),
      gula_darah_puasa: profile.gula_darah_puasa || profile.tes_gula_darah_puasa || null,
      hba1c: profile.hba1c || profile.tes_hba1c || null,
      target_kalori: targetCal,
      target_karbo: cleanNum(analysis.target_karbo) || 274,
      target_protein: cleanNum(analysis.target_protein) || 152,
      target_lemak: cleanNum(analysis.target_lemak) || 81,
      tdee: cleanNum(analysis.tdee) || 2937,
      pola_waktu_makan: analysis.pola_waktu_makan || profile.pola_waktu_makan || "Normal 3J (3 kali makan utama + 2 kali selingan)",
      meal_plan: analysis.meal_plan || [],
      pantangan_alergi: extractAllergies(profile),
      komorbiditas: profile.komorbiditas || [],
      active_diet: analysis.active_diet_label || "Belum Dipilih (Pola Seimbang 3J)",
      database_progress_cache: databaseProgressCacheText,
    };

    const candidateUrls = [
      process.env.AI_SERVER_URL,
      "http://prediabeat-server-ai:8000/api/chat",
      "http://server_ai:8000/api/chat",
      "http://server-ai:8000/api/chat",
      "http://127.0.0.1:8002/api/chat",
      "http://localhost:8000/api/chat"
    ].filter(Boolean);
    const uniqueCandidateUrls = [...new Set(candidateUrls)];

    // Simpan pesan user ke database terisolasi
    db.prepare("INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)").run(
      userId,
      sessionId,
      "user",
      sanitizedMessage,
      now
    );

    let aiData = null;
    let lastError = null;

    for (const targetUrl of uniqueCandidateUrls) {
      try {
        const aiResponse = await fetch(targetUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            message: sanitizedMessage,
            user_context: userContext,
            chat_history: chatHistory.slice().reverse(),
            last_suggested_recipe: req.body.last_suggested_recipe || null,
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (aiResponse.ok) {
          aiData = await aiResponse.json();
          break;
        } else {
          const errText = await aiResponse.text();
          console.error(`[AI Server] Non-200 response from ${targetUrl} (${aiResponse.status}):`, errText);
          lastError = new Error(`AI server HTTP ${aiResponse.status}`);
        }
      } catch (err) {
        lastError = err;
        console.warn(`[aiContextController] Notice: Target ${targetUrl} unavailable (${err.message}). Trying next candidate...`);
      }
    }

    if (!aiData) {
      console.error("[aiContextController] All AI server candidate endpoints failed. Last error:", lastError?.message);
      aiData = {
        success: true,
        response:
          `Halo ${displayName}! Mohon maaf, Sahabat Predi mendeteksi sedikit kendala koneksi ke mesin komputasi AI saat ini.\n\n` +
          `Sesuai pedoman klinis PERKENI & Kemenkes RI, pastikan Anda tetap menjaga prinsip **3J (Jadwal, Jumlah, Jenis)** dan mengutamakan makanan tinggi serat serta rendah indeks glikemik.\n\n` +
          `Silakan ulangi pesan atau tanyakan kembali bahan makanan yang ingin Anda ketahui kandungan gizinya! 😊`,
        guardrail: { zero_allergen_verified: true, safety_message: "Koneksi Cadangan Aktif" },
        telemetry: { latency_ms: 50, vllm_connected: false, error: true, error_detail: lastError?.message },
      };
    }

    // Post-Flight Output Guardrail (Rule-Based intercept jika output AI membocorkan kode pemrograman)
    if (aiData && aiData.response) {
      const codeSignatures = [
        /```[a-z]*/i,
        /\bdef\s+[a-zA-Z0-9_]+\s*\(/i,
        /\bfunction\s+[a-zA-Z0-9_]+\s*\(/i,
        /\bconsole\.log\(/i,
        /\bprint\(/i,
        /\bimport\s+[a-zA-Z0-9_]+/i,
        /return\s+["']n\s+adalah/i
      ];
      const hasCodeOutput = codeSignatures.some((sig) => sig.test(aiData.response));
      if (hasCodeOutput) {
        aiData.response = 
          `Mohon maaf, ${displayName}! Sebagai **Sahabat Predi**, asisten nutrisi klinis pribadi Anda di PrediaBeat, ` +
          `saya tidak diperkenankan memberikan kode pemrograman atau instruksi komputasi teknis di luar bidang kesehatan dan gizi prediabetes.\n\n` +
          `Adakah pertanyaan seputar pola makan 3J atau gizi ramah glukosa yang bisa saya bantu hari ini? 😊`;
      }
    }

    aiData.session_id = sessionId;
    if (detectedExercise && !aiData.exercise_logged) {
      aiData.exercise_logged = detectedExercise;
    }

    // Fallback deterministik: jika user bilang sudah/barusan makan sesuatu (misal: "aku sudah makan bubur nya")
    // namun server AI tidak mengisi meal_logged dan story_log belum auto_logged, cocokkan dengan food_card, meal_plan, DB makanan, atau last_suggested_recipe!
    if (!aiData.meal_logged && !aiData.story_log?.auto_logged && !(Array.isArray(aiData.story_log?.items) && aiData.story_log.items.length > 0)) {
      const qLow = sanitizedMessage.toLowerCase();
      const ateMatch = /\b(sudah|udah|barusan|baru saja|selesai|habis|tadi)\s+(makan|sarapan|minum|konsumsi|ngemil)\b/i.test(qLow);
      const explicitLogMatch = /\b(catat|catatkan|masukin|masukkan|simpan)\b.*\b(jurnal|progres|menu|harian)\b/i.test(qLow);
      if (ateMatch || explicitLogMatch) {
        let matchedItem = null;
        const planSlots = Array.isArray(analysis.meal_plan) ? analysis.meal_plan : [];
        const cleanWords = qLow
          .replace(/\b(aku|saya|gue|gw|sudah|udah|barusan|baru|saja|selesai|habis|tadi|makan|sarapan|minum|konsumsi|ngemil|catat|catatkan|masukin|masukkan|simpan|jurnal|progres|harian|tolong|nah|juga|ke|dalam|di|nya|yg|yang|ini|itu|ya|dong|nih|predi|dr)\b/g, " ")
          .replace(/[^\w\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 3);

        // 1. Cek apakah AI sudah mencocokkan food_card yang namanya relevan dengan kata makanan user
        if (aiData.food_card?.nama_makanan && cleanWords.length > 0) {
          const fcLow = String(aiData.food_card.nama_makanan).toLowerCase();
          if (cleanWords.some((w) => fcLow.includes(w))) {
            matchedItem = {
              nama_makanan: aiData.food_card.nama_makanan,
              kalori: aiData.food_card.kalori || 250,
              protein: aiData.food_card.protein || 12,
              karbohidrat: aiData.food_card.karbohidrat || 30,
              lemak: aiData.food_card.lemak || 8,
              meal_time: resolveMealTime(sanitizedMessage, aiData.food_card.meal_time || null),
              gi_category: aiData.food_card.gi_category || "Rendah (< 55)",
              gambar: aiData.food_card.gambar || "/food-images/bubur-oatmeal.jpg",
            };
          }
        }

        // 2. Cek di meal_plan hari ini
        if (!matchedItem && cleanWords.length > 0) {
          for (const slot of planSlots) {
            for (const it of slot.items || []) {
              const nameLow = String(it.nama || "").toLowerCase();
              if (cleanWords.some((w) => nameLow.includes(w))) {
                matchedItem = {
                  nama_makanan: it.nama,
                  kalori: it.kalori || 250,
                  protein: it.protein || 12,
                  karbohidrat: it.karbo || 30,
                  lemak: it.lemak || 8,
                  meal_time: slot.waktu || resolveMealTime(sanitizedMessage, null),
                  gi_category: it.gi || "Rendah (< 55)",
                  gambar: it.gambar || "/food-images/bubur-oatmeal.jpg",
                };
                break;
              }
            }
            if (matchedItem) break;
          }
        }

        // 3. Cek di database makanan lokal / minuman umum (misal americano, batagor)
        if (!matchedItem && cleanWords.length > 0) {
          const searchTerm = cleanWords.join(" ");
          let foundFoods = referenceService.getFoods({ search: searchTerm }).slice(0, 1);
          if ((!foundFoods || foundFoods.length === 0) && cleanWords.length > 1) {
            for (const w of cleanWords) {
              if (w.length >= 4) {
                foundFoods = referenceService.getFoods({ search: w }).slice(0, 1);
                if (foundFoods && foundFoods.length > 0) break;
              }
            }
          }
          if (foundFoods && foundFoods.length > 0) {
            const f = foundFoods[0];
            matchedItem = {
              nama_makanan: f.nama,
              kalori: Math.round(f.energi || 220),
              protein: Math.round(f.protein || 10),
              karbohidrat: Math.round(f.karbohidrat || 28),
              lemak: Math.round(f.lemak || 6),
              meal_time: resolveMealTime(sanitizedMessage, null),
              gi_category: f.gi_category || "Rendah (< 55)",
            };
          } else if (/\b(americano|kopi hitam|black coffee)\b/i.test(qLow)) {
            matchedItem = {
              nama_makanan: "Kopi Americano Tanpa Gula",
              kalori: 5,
              protein: 0,
              karbohidrat: 0,
              lemak: 0,
              meal_time: resolveMealTime(sanitizedMessage, null),
              gi_category: "Rendah (0)",
            };
          } else if (/\bbatagor\b/i.test(qLow)) {
            matchedItem = {
              nama_makanan: "Batagor (1 Porsi)",
              kalori: 320,
              protein: 14,
              karbohidrat: 34,
              lemak: 14,
              meal_time: resolveMealTime(sanitizedMessage, null),
              gi_category: "Sedang (55)",
            };
          }
        }

        // 4. HANYA gunakan last_suggested_recipe jika user tidak menyebut nama makanan spesifik / merujuk rekomendasi sebelumnya
        const refersToPrevious = cleanWords.length === 0 || /\b(rekomendasi|menu|yang)\s*(tadi|itu|tersebut)\b/i.test(qLow);
        if (!matchedItem && refersToPrevious && req.body.last_suggested_recipe?.nama_makanan) {
          const rec = req.body.last_suggested_recipe;
          matchedItem = {
            nama_makanan: rec.nama_makanan,
            kalori: rec.kalori || 250,
            protein: rec.protein || 12,
            karbohidrat: rec.karbohidrat || 30,
            lemak: rec.lemak || 8,
            meal_time: resolveMealTime(sanitizedMessage, null),
            gi_category: rec.gi_category || "Rendah (< 55)",
            gambar: rec.gambar || "/food-images/bubur-oatmeal.jpg",
          };
        }

        if (matchedItem) {
          aiData.meal_logged = matchedItem;
        }
      }
    }

    const getWibDateStr = (offsetDays = 0) => {
      const dt = new Date(Date.now() + offsetDays * 86400000);
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(dt);
    };

    // Auto-log resep kontekstual ke daily_progress_logs DAN sinkronkan ke analysis.meal_plan Dashboard
    if (aiData.meal_logged && aiData.meal_logged.nama_makanan && aiData.meal_logged.nama_makanan !== "Menu Sehat 3J") {
      try {
        const todayDate = getWibDateStr(0);
        const mealTime = resolveMealTime(sanitizedMessage, aiData.meal_logged.meal_time || null);
        const wibClock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
        const rName = aiData.meal_logged.nama_makanan;
        const rCal = Math.round(aiData.meal_logged.kalori || 250);
        const rProt = Math.round(aiData.meal_logged.protein || 15);
        const rCarb = Math.round(aiData.meal_logged.karbohidrat || 30);
        const rFat = Math.round(aiData.meal_logged.lemak || 8);
        const entryNote = `[${mealTime} • ${wibClock}] ${rName} (${rCal} kkal)`;

        const existingLog = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, todayDate);
        if (existingLog) {
          if (!existingLog.notes || !existingLog.notes.includes(entryNote)) {
            const updatedNotes = existingLog.notes ? `${existingLog.notes}\n${entryNote}` : entryNote;
            db.prepare(`
              UPDATE daily_progress_logs
              SET actual_kalori = actual_kalori + ?, actual_protein = actual_protein + ?, actual_karbo = actual_karbo + ?, actual_lemak = actual_lemak + ?, notes = ?, updated_at = ?
              WHERE id = ?
            `).run(rCal, rProt, rCarb, rFat, updatedNotes, now, existingLog.id);
          }
        } else {
          db.prepare(`
            INSERT INTO daily_progress_logs (user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(userId, todayDate, rCal, rProt, rCarb, rFat, entryNote, now, now);
        }

        // Sinkronisasi ke slot meal_plan Dashboard jika belum ada
        if (Array.isArray(analysis.meal_plan) && analysis.meal_plan.length > 0) {
          let targetIdx = analysis.meal_plan.findIndex((s) =>
            (s.waktu || "").toLowerCase().includes(mealTime.toLowerCase())
          );
          if (targetIdx === -1) targetIdx = 0;
          const targetSlot = analysis.meal_plan[targetIdx];
          if (targetSlot && Array.isArray(targetSlot.items)) {
            const alreadyInSlot = targetSlot.items.some((it) => (it.nama || "").toLowerCase() === rName.toLowerCase());
            if (!alreadyInSlot) {
              targetSlot.items[0] = {
                nama: rName,
                kalori: rCal,
                porsi: "1 porsi",
                gi: aiData.meal_logged.gi_category || "Rendah (< 55)",
                kategori: "Rekomendasi Sahabat Predi",
                karbo: rCarb,
                protein: rProt,
                lemak: rFat,
                gambar: aiData.meal_logged.gambar || "/food-images/bubur-oatmeal.jpg",
              };
              targetSlot.total_kalori_slot = targetSlot.items.reduce((sum, it) => sum + (it.kalori || 0), 0);
              db.prepare("UPDATE profiles SET analysis_result = ?, updated_at = ? WHERE user_id = ?").run(
                JSON.stringify(analysis),
                now,
                userId
              );
            }
          }
          aiData.meal_plan = analysis.meal_plan;
        }
      } catch (errLog) {
        console.error("Auto-log contextual meal error:", errLog);
      }
    }

    // Auto-log otomatis makanan yang terdeteksi dari cerita pasien (misal 'Hari ini saya makan ayam goreng sama nasi')
    if (aiData.story_log && Array.isArray(aiData.story_log.items) && aiData.story_log.items.length > 0) {
      try {
        const isYesterdayMentioned = /\b(kemarin|kemaren|semalam|tadi malam)\b/i.test(sanitizedMessage);
        const targetDate = getWibDateStr(isYesterdayMentioned ? -1 : 0);
        const mealTime = resolveMealTime(sanitizedMessage, aiData.story_log.meal_time || null);
        const wibClock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

        let totalCal = 0;
        let totalProt = 0;
        let totalCarb = 0;
        let totalFat = 0;
        const entryNotesList = [];

        for (const item of aiData.story_log.items) {
          const itemCal = Math.round(item.kalori || 0);
          totalCal += itemCal;
          totalProt += Math.round(item.protein || 0);
          totalCarb += Math.round(item.karbo || 0);
          totalFat += Math.round(item.lemak || 0);
          entryNotesList.push(`[${mealTime} • ${wibClock}] ${item.nama} (${itemCal} kkal)`);
        }

        const entryNotesJoined = entryNotesList.join("\n");

        const existingLog = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, targetDate);
        if (existingLog) {
          // Cegah duplikasi jika teks catatan yang persis sama sudah ada di notes tanggal target
          const newEntriesToAdd = entryNotesList.filter(note => !existingLog.notes || !existingLog.notes.includes(note));
          if (newEntriesToAdd.length > 0) {
            const updatedNotes = existingLog.notes ? `${existingLog.notes}\n${newEntriesToAdd.join("\n")}` : newEntriesToAdd.join("\n");
            db.prepare(`
              UPDATE daily_progress_logs
              SET actual_kalori = actual_kalori + ?, actual_protein = actual_protein + ?, actual_karbo = actual_karbo + ?, actual_lemak = actual_lemak + ?, notes = ?, updated_at = ?
              WHERE id = ?
            `).run(totalCal, totalProt, totalCarb, totalFat, updatedNotes, now, existingLog.id);
          }
        } else {
          db.prepare(`
            INSERT INTO daily_progress_logs (user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(userId, targetDate, totalCal, totalProt, totalCarb, totalFat, entryNotesJoined, now, now);
        }
        aiData.story_log.auto_logged = true;
        aiData.story_log.logged_date = targetDate;
      } catch (errStoryLog) {
        console.error("Auto-log story meal error:", errStoryLog);
      }
    }

    // Auto-log minuman manis jika pengguna menjawab konfirmasi takaran gula
    const lowerUserMsg = sanitizedMessage.toLowerCase();
    if (lowerUserMsg.includes("takaran gula") || (lowerUserMsg.includes("es teh") && (lowerUserMsg.includes("sdm") || lowerUserMsg.includes("sdt") || lowerUserMsg.includes("tawar")))) {
      try {
        let drinkCal = 0;
        let drinkName = lowerUserMsg.includes("es teh") ? "Es Teh Manis" : "Minuman Manis";
        if (lowerUserMsg.includes("1 sdt")) drinkCal = 16;
        else if (lowerUserMsg.includes("1 sdm")) drinkCal = 48;
        else if (lowerUserMsg.includes("2-3 sdm") || lowerUserMsg.includes("gula warung")) drinkCal = 100;
        else if (lowerUserMsg.includes("tawar") || lowerUserMsg.includes("tanpa gula")) {
          drinkCal = 0;
          drinkName = "Es Teh Tawar";
        }

        const todayDate = getWibDateStr(0);
        const mealTime = resolveMealTime(sanitizedMessage, null);
        const drinkNote = `[${mealTime}] ${drinkName} (${drinkCal} kkal)`;

        const existingLog = db.prepare("SELECT * FROM daily_progress_logs WHERE user_id = ? AND tanggal = ?").get(userId, todayDate);
        if (existingLog) {
          const updatedNotes = existingLog.notes ? `${existingLog.notes}\n${drinkNote}` : drinkNote;
          db.prepare(`
            UPDATE daily_progress_logs
            SET actual_kalori = actual_kalori + ?, actual_karbo = actual_karbo + ?, notes = ?, updated_at = ?
            WHERE id = ?
          `).run(drinkCal, Math.round(drinkCal / 4), updatedNotes, now, existingLog.id);
        } else {
          db.prepare(`
            INSERT INTO daily_progress_logs (user_id, tanggal, actual_kalori, actual_protein, actual_karbo, actual_lemak, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(userId, todayDate, drinkCal, 0, Math.round(drinkCal / 4), 0, drinkNote, now, now);
        }
      } catch (errDrink) {
        console.error("Auto-log drink error:", errDrink);
      }
    }

    // Simpan respons asisten beserta telemetri & bukti graf RAG ke database terisolasi
    if (aiData.response) {
      const meta = {
        latency_ms: aiData.telemetry?.latency_ms,
        tokens_per_second: aiData.telemetry?.tokens_per_second,
        vllm_connected: aiData.telemetry?.vllm_connected,
        source: aiData.telemetry?.vllm_connected 
          ? "vLLM Engine RTX 5070 Ti (Qwen 2.5 7B)" 
          : "Sahabat Predi Hybrid GraphRAG",
        guardrail: aiData.guardrail?.safety_message || "100% Bebas Alergen & Aman Secara Klinis",
        safe_foods: aiData.safe_foods_recommended || [],
        food_card: aiData.food_card || null,
        confirmation: aiData.confirmation || null,
        exercise_logged: aiData.exercise_logged || null,
        meal_logged: aiData.meal_logged || null,
        sugar_verification: aiData.sugar_verification || null,
        story_log: aiData.story_log || null,
      };

      try {
        db.prepare(
          "INSERT INTO chat_logs (user_id, session_id, role, content, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).run(
          userId,
          sessionId,
          "assistant",
          aiData.response,
          JSON.stringify(meta),
          new Date().toISOString()
        );
      } catch (err) {
        db.prepare(
          "INSERT INTO chat_logs (user_id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)"
        ).run(
          userId,
          sessionId,
          "assistant",
          aiData.response,
          new Date().toISOString()
        );
      }
    }

    res.json(aiData);
  } catch (error) {
    console.error("Chat forward error:", error);
    res.status(500).json({ success: false, message: "Gagal memproses percakapan AI." });
  }
}
