import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import {
  BookOpen,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Activity,
  FileText,
  Save,
  Plus,
  X,
  Check,
  Minus,
  Bell,
  Copy,
  Camera,
  Trash2,
  Pencil,
} from "lucide-react";
import Swal, { showSuccessAlert, showErrorAlert, showToast } from "../utils/alerts";
import {
  sanitizeNameInput,
  isValidName,
  sanitizePhoneInput,
  isValidWhatsAppNumber,
} from "../utils/validation";

const ACTIVITY_LABELS = {
  sedentary: "Sangat Sedikit Gerak (Banyak duduk)",
  ringan: "Ringan (Olahraga ringan 1–3 hari/minggu)",
  sedang: "Sedang (Olahraga teratur 3–5 hari/minggu)",
  berat: "Sangat Aktif (Latihan berat / pekerja lapangan)",
};

const resolveActivityKey = (val) => {
  const s = String(val || "").toLowerCase();
  if (!s || s.includes("sedentary") || s.includes("tidak pernah") || s.includes("jarang")) return "sedentary";
  if (s.includes("1-2") || s.includes("1-3") || s.includes("ringan")) return "ringan";
  if (s.includes("3-4") || s.includes("3-5") || s.includes("sedang")) return "sedang";
  if (s.includes("berat") || s.includes("sangat aktif") || s.includes("5")) return "berat";
  return "ringan";
};

const JOURNAL_CHAPTERS = [
  {
    id: 0,
    num: "01",
    tab: "Identitas Akun",
    title: "Identitas & Kontak",
    subtitle: "Catatan nama panggilan, alamat email aktif, serta nomor WhatsApp pengingat harian.",
    icon: User,
  },
  {
    id: 1,
    num: "02",
    tab: "Profil Fisik & TDEE",
    title: "Profil Dasar & Data Fisik",
    subtitle: "Digunakan untuk menghitung BMR, TDEE, dan Indeks Massa Tubuh (BMI) secara akurat.",
    icon: Activity,
  },
  {
    id: 2,
    num: "03",
    tab: "Keamanan & Sandi",
    title: "Keamanan Akun",
    subtitle: "Perbarui kata sandi secara berkala untuk menjaga privasi data rekam medis Anda.",
    icon: Lock,
  },
  {
    id: 3,
    num: "04",
    tab: "Frekuensi Makan 3J",
    title: "Preferensi Jadwal Makan",
    subtitle: "Bebas atur jumlah makan utama (1–3x) dan selingan (0–3x) sesuai ritme harian Anda.",
    icon: Clock,
  },
  {
    id: 4,
    num: "05",
    tab: "Alergi & Komorbid",
    title: "Alergi & Kondisi Klinis",
    subtitle: "Catat pantangan alergi dan riwayat penyakit penyerta agar Sahabat Predi & Meal Plan 100% aman.",
    icon: ShieldAlert,
  },
  {
    id: 5,
    num: "06",
    tab: "Pengingat WhatsApp",
    title: "Notifikasi & Bot WhatsApp",
    subtitle: "Atur jadwal pengingat jam makan, minum obat, dan olahraga otomatis via Bot WhatsApp.",
    icon: Bell,
  },
];

const PRESET_PANTANGAN = [
  { label: "Tidak Ada", value: "Tidak Ada" },
  { label: "Daging Sapi", value: "Daging Sapi" },
  { label: "Daging Kambing", value: "Daging Kambing" },
  { label: "Daging Ayam", value: "Daging Ayam" },
  { label: "Daging Babi", value: "Daging Babi" },
  { label: "Ikan", value: "Ikan" },
  { label: "Seafood & Udang", value: "Seafood" },
  { label: "Telur", value: "Telur" },
  { label: "Susu & Laktosa", value: "Susu" },
  { label: "Kacang-kacangan", value: "Kacang" },
  { label: "Santan", value: "Santan" },
  { label: "Gluten / Terigu", value: "Gluten" },
  { label: "Gorengan", value: "Gorengan" },
  { label: "Vegetarian (Tanpa Daging & Ikan)", value: "Vegetarian" },
  { label: "Vegan (Tanpa Produk Hewani)", value: "Vegan" },
];

const PRESET_KOMORBID = [
  { label: "Tidak Ada", value: "Tidak Ada" },
  { label: "Hipertensi", value: "Hipertensi" },
  { label: "Kolesterol Tinggi", value: "Kolesterol" },
  { label: "Asam Urat", value: "Asam Urat" },
  { label: "PCOS", value: "PCOS" },
  { label: "Riwayat Diabetes Gestasional", value: "Gestasional" },
  { label: "Penyakit Jantung", value: "Jantung" },
  { label: "Asma", value: "Asma" },
  { label: "Fatty Liver", value: "Fatty Liver" },
  { label: "Hamil / Menyusui / Program Hamil", value: "Hamil / Menyusui" },
  { label: "Riwayat Gangguan Makan", value: "Riwayat Gangguan Makan" },
  { label: "Diabetes Tipe 1 / Pemakai Insulin", value: "Diabetes Tipe 1 / Insulin" },
  { label: "Gangguan Ginjal", value: "Gangguan Ginjal" },
  { label: "Maag / GERD Parah", value: "Maag / GERD" },
  { label: "Tekanan Darah Rendah (Hipotensi)", value: "Tekanan Darah Rendah" },
];

const parseList = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  return String(val).split(",").map((s) => s.trim()).filter(Boolean);
};

export default function ProfileJournalPage({ initialMode = "profile" }) {
  const { user, setUser, profile, analysis, setAnalysis, setProfile, updateAccount, updateProfileAndAnalysis } = useAuth();
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar_url]);

  const [activePage, setActivePage] = useState(initialMode === "settings" ? 2 : 0);

  useEffect(() => {
    setActivePage(initialMode === "settings" ? 2 : 0);
  }, [initialMode]);
  const [slideDir, setSlideDir] = useState("next");
  const touchStartX = useRef(null);

  // Bab 1: Identitas
  const [nama, setNama] = useState(profile?.nama || user?.username || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || profile?.phone_number || "");
  const [savingIdentity, setSavingIdentity] = useState(false);

  // Bab 2: Profil Dasar & Data Fisik (BMR, TDEE, BMI)
  const [usia, setUsia] = useState(profile?.usia ?? "");
  const [jenisKelamin, setJenisKelamin] = useState(profile?.jenis_kelamin || "Laki-laki");
  const [tinggiBadan, setTinggiBadan] = useState(profile?.tinggi_badan ?? "");
  const [beratBadan, setBeratBadan] = useState(profile?.berat_badan ?? "");
  const [lingkarPinggang, setLingkarPinggang] = useState(profile?.lingkar_pinggang ?? "");
  const [aktivitas, setAktivitas] = useState(() =>
    resolveActivityKey(profile?.aktivitas || profile?.frekuensi_olahraga)
  );
  const [savingPhysical, setSavingPhysical] = useState(false);

  // Bab 3: Keamanan & Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Bab 3: Frekuensi Makan Fleksibel (1-3 makan utama, 0-3 selingan)
  const parseInitialFreq = () => {
    const f = analysis?.meal_frequency || profile?.meal_frequency || "normal_3j";
    if (typeof f === "string" && f.startsWith("custom_")) {
      const parts = f.split("_");
      return {
        main: Math.max(1, Math.min(3, parseInt(parts[1], 10) || 3)),
        snacks: Math.max(0, Math.min(3, parseInt(parts[2], 10) ?? 2)),
      };
    }
    if (f === "3_kali") return { main: 3, snacks: 0 };
    if (f === "2_kali") return { main: 2, snacks: 1 };
    if (f === "2_kali_ketat") return { main: 2, snacks: 0 };
    return { main: 3, snacks: 2 };
  };
  const initFreq = parseInitialFreq();
  const [mainMeals, setMainMeals] = useState(initFreq.main);
  const [snacks, setSnacks] = useState(initFreq.snacks);
  const [savingFreq, setSavingFreq] = useState(false);

  // Bab 5: Alergi & Komorbiditas
  const [selectedPantangan, setSelectedPantangan] = useState(() => parseList(profile?.pantangan_alergi || profile?.pantangan_makanan));
  const [selectedKomorbid, setSelectedKomorbid] = useState(() => parseList(profile?.komorbiditas || profile?.riwayat_kondisi_kesehatan));
  const [customPantangan, setCustomPantangan] = useState("");
  const [customKomorbid, setCustomKomorbid] = useState("");
  const [savingClinical, setSavingClinical] = useState(false);

  // Sinkronkan state form saat profile berubah (misal setelah edit dari /questionnaire atau reload)
  useEffect(() => {
    if (!profile) return;
    setSelectedPantangan(parseList(profile.pantangan_alergi || profile.pantangan_makanan));
    setSelectedKomorbid(parseList(profile.komorbiditas || profile.riwayat_kondisi_kesehatan));
    if (profile.usia !== undefined) setUsia(profile.usia);
    if (profile.jenis_kelamin) setJenisKelamin(profile.jenis_kelamin);
    if (profile.tinggi_badan !== undefined) setTinggiBadan(profile.tinggi_badan);
    if (profile.berat_badan !== undefined) setBeratBadan(profile.berat_badan);
    if (profile.lingkar_pinggang !== undefined) setLingkarPinggang(profile.lingkar_pinggang);
    if (profile.aktivitas || profile.frekuensi_olahraga) {
      setAktivitas(resolveActivityKey(profile.aktivitas || profile.frekuensi_olahraga));
    }
  }, [profile]);

  // Bab 5: Pengingat & Bot WhatsApp
  const [waSettings, setWaSettings] = useState({
    phone_number: user?.phone_number || profile?.phone_number || "",
    enabled: false,
    breakfast_enabled: true,
    breakfast_time: "07:00",
    snack_enabled: true,
    snack_time: "15:30",
    lunch_enabled: true,
    lunch_time: "12:30",
    dinner_enabled: true,
    dinner_time: "18:30",
    medicine_enabled: false,
    medicine_time: "08:00",
    medicine_note: "Obat / Suplemen Harian",
    exercise_enabled: false,
    exercise_time: "17:00",
    custom_reminders: [],
    bot_linked: false,
    link_code: "",
  });
  const [savingWa, setSavingWa] = useState(false);
  const [botStatus, setBotStatus] = useState({ status: "disconnected", connected: false, qr_data_url: null, connected_phone: null });
  const [botLoading, setBotLoading] = useState(false);
  const [newRemType, setNewRemType] = useState("medicine");
  const [newRemLabel, setNewRemLabel] = useState("");
  const [newRemTime, setNewRemTime] = useState("09:00");
  const [newRemNote, setNewRemNote] = useState("");
  const [editingRemId, setEditingRemId] = useState(null);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      showErrorAlert("Format Ditolak", "Hanya foto format JPG, PNG, atau WEBP yang diperbolehkan.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showErrorAlert("Ukuran Terlalu Besar", "Ukuran foto profil maksimal 2 MB.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadAvatar(dataUrl);
      if (res?.success && res.data?.user) {
        setUser(res.data.user);
        showToast("Foto profil berhasil diperbarui!", "success");
      }
    } catch (err) {
      showErrorAlert("Upload Gagal", err.message || "File tidak valid atau ditolak pemeriksaan keamanan.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAddOrUpdateCustomReminder = () => {
    if (!newRemLabel.trim() || !/^\d{2}:\d{2}$/.test(newRemTime)) {
      showErrorAlert("Validasi Jadwal", "Isi nama pengingat dan jam yang valid (HH:MM).");
      return;
    }
    setWaSettings((prev) => {
      const list = Array.isArray(prev.custom_reminders) ? [...prev.custom_reminders] : [];
      if (editingRemId) {
        return {
          ...prev,
          custom_reminders: list.map((item) =>
            item.id === editingRemId
              ? { ...item, type: newRemType, label: newRemLabel.trim(), time: newRemTime, note: newRemNote.trim() }
              : item
          ),
        };
      }
      list.push({
        id: `rem_${Date.now()}`,
        type: newRemType,
        label: newRemLabel.trim(),
        time: newRemTime,
        note: newRemNote.trim(),
        enabled: true,
      });
      return { ...prev, custom_reminders: list };
    });
    setEditingRemId(null);
    setNewRemLabel("");
    setNewRemNote("");
    showToast(editingRemId ? "Jadwal diperbarui (klik Simpan untuk menyimpan permanen)." : "Jadwal ditambahkan (klik Simpan untuk menyimpan permanen).", "info");
  };

  const handleEditCustomReminder = (item) => {
    setEditingRemId(item.id);
    setNewRemType(item.type || "medicine");
    setNewRemLabel(item.label || "");
    setNewRemTime(item.time || "09:00");
    setNewRemNote(item.note || "");
  };

  const handleDeleteCustomReminder = (id) => {
    setWaSettings((prev) => ({
      ...prev,
      custom_reminders: (prev.custom_reminders || []).filter((x) => x.id !== id),
    }));
    if (editingRemId === id) {
      setEditingRemId(null);
      setNewRemLabel("");
      setNewRemNote("");
    }
  };

  const handleToggleCustomReminder = (id) => {
    setWaSettings((prev) => ({
      ...prev,
      custom_reminders: (prev.custom_reminders || []).map((x) =>
        x.id === id ? { ...x, enabled: !x.enabled } : x
      ),
    }));
  };

  const fetchBotStatus = async () => {
    try {
      const res = await api.getWaBotStatus();
      if (res?.success && res.data) {
        setBotStatus(res.data);
      }
    } catch {}
  };

  useEffect(() => {
    let mounted = true;
    api.getWaReminders()
      .then((res) => {
        if (mounted && res?.success && res.data) {
          setWaSettings((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch(() => {});
    fetchBotStatus();
    return () => {
      mounted = false;
    };
  }, []);

  // Polling QR code / status Baileys saat Bab 05 aktif
  useEffect(() => {
    if (activePage !== 4) return;
    fetchBotStatus();
    const timer = setInterval(fetchBotStatus, 3000);
    return () => clearInterval(timer);
  }, [activePage]);

  const handleConnectBaileys = async (forceReset = false) => {
    setBotLoading(true);
    try {
      const res = await api.connectWaBot(forceReset);
      if (res?.success && res.data) {
        setBotStatus(res.data);
      }
      setTimeout(fetchBotStatus, 1200);
    } catch (err) {
      showErrorAlert("Gagal Memulai Bot WA", err.message || "Tidak dapat menghubungkan Baileys.");
    } finally {
      setBotLoading(false);
    }
  };

  const handleDisconnectBaileys = async () => {
    setBotLoading(true);
    try {
      const res = await api.disconnectWaBot();
      if (res?.success && res.data) {
        setBotStatus(res.data);
      }
      showToast("Koneksi Bot WhatsApp diputuskan.", "info");
    } catch (err) {
      showErrorAlert("Gagal", err.message || "Gagal memutus koneksi.");
    } finally {
      setBotLoading(false);
    }
  };

  const handleTestWaSend = async () => {
    setBotLoading(true);
    try {
      const res = await api.testSendWaReminder(waSettings.phone_number);
      showToast(res?.message || "Pesan uji coba terkirim!", "success");
    } catch (err) {
      showErrorAlert("Gagal Mengirim", err.message || "Pastikan Bot WA sudah scan barcode dan nomor valid.");
    } finally {
      setBotLoading(false);
    }
  };

  const handleSaveWaReminders = async (e) => {
    e.preventDefault();
    setSavingWa(true);
    try {
      const syncedPhone = (user?.phone_number || profile?.phone_number || waSettings.phone_number || "").trim();
      const res = await api.saveWaReminders({ ...waSettings, phone_number: syncedPhone });
      if (res?.success && res.data) {
        setWaSettings((prev) => ({ ...prev, ...res.data }));
      }
      await showSuccessAlert("Pengingat Tersimpan", res?.message || "Jadwal pengingat WhatsApp berhasil disimpan.");
    } catch (err) {
      showErrorAlert("Gagal Menyimpan", err.message || "Tidak dapat menyimpan pengaturan pengingat WhatsApp.");
    } finally {
      setSavingWa(false);
    }
  };

  const goToPage = (nextIdx) => {
    if (nextIdx === activePage || nextIdx < 0 || nextIdx >= JOURNAL_CHAPTERS.length) return;
    setSlideDir(nextIdx > activePage ? "next" : "prev");
    setActivePage(nextIdx);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) < 45) return;
    if (diff < 0 && activePage < JOURNAL_CHAPTERS.length - 1) {
      goToPage(activePage + 1);
    } else if (diff > 0 && activePage > 0) {
      goToPage(activePage - 1);
    }
  };

  const handleSaveIdentity = async (e) => {
    e.preventDefault();
    if (!isValidName(nama)) {
      showErrorAlert("Validasi Nama", "Nama minimal 3 huruf dan tidak boleh mengandung angka.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      showErrorAlert("Validasi Email", "Format alamat email tidak valid.");
      return;
    }
    if (!isValidWhatsAppNumber(phoneNumber, false)) {
      showErrorAlert(
        "Validasi WhatsApp",
        "Format nomor WhatsApp tidak valid. Gunakan angka 08xxxxxxxxxx atau +628xxxxxxxxxx (tanpa huruf)."
      );
      return;
    }
    setSavingIdentity(true);
    try {
      const res = await updateAccount({
        nama: nama.trim(),
        email: email.trim(),
        phone_number: phoneNumber.trim(),
      });
      await showSuccessAlert("Jurnal Diperbarui", res.message || "Identitas akun berhasil disimpan.");
    } catch (err) {
      showErrorAlert("Gagal Menyimpan", err.message || "Tidak dapat memperbarui identitas akun.");
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleSavePhysicalProfile = async (e) => {
    e.preventDefault();
    const usiaNum = parseInt(usia, 10);
    const tbNum = parseFloat(tinggiBadan);
    const bbNum = parseFloat(beratBadan);
    const lpNum = parseFloat(lingkarPinggang);

    if (!usiaNum || usiaNum < 10 || usiaNum > 120) {
      showErrorAlert("Validasi Usia", "Masukkan usia yang valid (10–120 tahun).");
      return;
    }
    if (!tbNum || tbNum < 100 || tbNum > 250) {
      showErrorAlert("Validasi Tinggi Badan", "Masukkan tinggi badan yang valid (100–250 cm).");
      return;
    }
    if (!bbNum || bbNum < 25 || bbNum > 300) {
      showErrorAlert("Validasi Berat Badan", "Masukkan berat badan yang valid (25–300 kg).");
      return;
    }
    if (lingkarPinggang !== "" && (!lpNum || lpNum < 40 || lpNum > 200)) {
      showErrorAlert("Validasi Lingkar Pinggang", "Masukkan lingkar pinggang yang valid (40–200 cm).");
      return;
    }

    setSavingPhysical(true);
    try {
      const updatedPayload = {
        ...(profile || {}),
        usia: usiaNum,
        jenis_kelamin: jenisKelamin,
        tinggi_badan: tbNum,
        berat_badan: bbNum,
        lingkar_pinggang: lpNum || profile?.lingkar_pinggang || 85,
        aktivitas,
      };
      const res = await updateProfileAndAnalysis(updatedPayload);
      const nextAnalysis = res?.data?.analysis;
      await showSuccessAlert(
        "Data Fisik & TDEE Diperbarui",
        nextAnalysis
          ? `BMR: ${nextAnalysis.bmr} kkal · TDEE: ${nextAnalysis.tdee} kkal · Target Kalori: ${nextAnalysis.target_kalori} kkal/hari.`
          : "Profil dasar & data fisik berhasil disimpan."
      );
    } catch (err) {
      showErrorAlert("Gagal Menyimpan", err.message || "Tidak dapat memperbarui data fisik.");
    } finally {
      setSavingPhysical(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showErrorAlert("Verifikasi Diperlukan", "Masukkan password saat ini terlebih dahulu.");
      return;
    }
    if (newPassword.length < 8) {
      showErrorAlert("Password Terlalu Pendek", "Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showErrorAlert("Konfirmasi Tidak Cocok", "Password baru dan konfirmasi password harus sama.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await updateAccount({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await showSuccessAlert("Password Diperbarui", res.message || "Kata sandi baru Anda sudah aktif.");
    } catch (err) {
      showErrorAlert("Gagal Mengganti Password", err.message || "Password saat ini tidak sesuai.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveMealFreq = async () => {
    setSavingFreq(true);
    try {
      const res = await api.updateMealFrequency({ mainMeals, snacks });
      if (res.success && res.data?.analysis) {
        setAnalysis(res.data.analysis);
        if (res.data.profile) setProfile(res.data.profile);
        await showSuccessAlert(
          "Jadwal Makan Diperbarui",
          `Pola makan Anda diatur ke ${mainMeals}x makan utama + ${snacks}x selingan dan meal plan Dashboard telah disesuaikan.`
        );
      }
    } catch (err) {
      showErrorAlert("Gagal Menyimpan", err.message || "Gagal memperbarui frekuensi makan.");
    } finally {
      setSavingFreq(false);
    }
  };

  const toggleChip = (val, currentList, setter) => {
    if (val === "Tidak Ada") {
      setter(["Tidak Ada"]);
      return;
    }
    const valLower = val.toLowerCase();
    const filtered = currentList.filter((item) => item.toLowerCase() !== "tidak ada");
    if (filtered.some((item) => item.toLowerCase() === valLower)) {
      setter(filtered.filter((item) => item.toLowerCase() !== valLower));
    } else {
      setter([...filtered, val]);
    }
  };

  const handleAddCustomPantangan = (e) => {
    if (e) e.preventDefault();
    const clean = customPantangan.trim();
    if (clean && !selectedPantangan.includes(clean)) {
      setSelectedPantangan((prev) => [...prev.filter((p) => p !== "Tidak Ada"), clean]);
      setCustomPantangan("");
    }
  };

  const handleAddCustomKomorbid = (e) => {
    if (e) e.preventDefault();
    const clean = customKomorbid.trim();
    if (clean && !selectedKomorbid.includes(clean)) {
      setSelectedKomorbid((prev) => [...prev.filter((k) => k !== "Tidak Ada"), clean]);
      setCustomKomorbid("");
    }
  };

  const handleSaveClinicalLists = async () => {
    setSavingClinical(true);
    try {
      const cleanPantangan = selectedPantangan.filter((p) => p !== "Tidak Ada");
      const cleanKomorbid = selectedKomorbid.filter((k) => k !== "Tidak Ada");
      const updatedPayload = {
        ...(profile || {}),
        pantangan_alergi: cleanPantangan,
        komorbiditas: cleanKomorbid,
      };
      await updateProfileAndAnalysis(updatedPayload);
      await showSuccessAlert(
        "Catatan Klinis Tersimpan!",
        "Alergi/pantangan dan komorbiditas Anda berhasil diperbarui. Sahabat Predi dan Meal Plan langsung menyesuaikannya."
      );
    } catch (err) {
      showErrorAlert("Gagal Menyimpan", err.message || "Gagal menyimpan alergi & komorbiditas.");
    } finally {
      setSavingClinical(false);
    }
  };

  const formatName = (val) =>
    (val || "Sahabat Sehat")
      .replace(/[_.-]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const currentChapter = JOURNAL_CHAPTERS[activePage];
  const ChapterIcon = currentChapter.icon;

  const SETTINGS_CHAPTERS = JOURNAL_CHAPTERS.filter((c) => [2, 3, 5].includes(c.id));

  // Hitung kelengkapan profil klinis nyata (untuk badge KTP)
  const completenessChecks = [
    Boolean(nama && nama.trim().length >= 2),
    Boolean(email && email.includes("@")),
    Boolean(usia && Number(usia) > 0),
    Boolean(tinggiBadan && Number(tinggiBadan) > 0),
    Boolean(beratBadan && Number(beratBadan) > 0),
    Boolean(phoneNumber && phoneNumber.trim().length >= 8),
  ];
  const completenessPct = Math.round(
    (completenessChecks.filter(Boolean).length / completenessChecks.length) * 100
  );

  // =========================================================
  // MODE 1: HALAMAN PROFIL KLINIS BERGAYA KTP (/profile)
  // =========================================================
  if (initialMode === "profile") {
    const activeAllergiesList = selectedPantangan.filter((p) => p.toLowerCase() !== "tidak ada");
    const activeKomorbidList = selectedKomorbid.filter((k) => k.toLowerCase() !== "tidak ada");
    const computedBbi =
      analysis?.bbi ||
      (profile?.tinggi_badan
        ? Math.round((Number(profile.tinggi_badan) - 100) * (profile?.jenis_kelamin === "Perempuan" ? 0.85 : 0.9))
        : null);
    const ktpDate = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const uidNum = Number(user?.id) || 1;
    const ageCode = String(Math.max(15, Number(profile?.usia) || 25)).padStart(2, "0");
    const genderOffset = profile?.jenis_kelamin === "Perempuan" ? "48" : "12";
    const nikPatientId = `327304${ageCode}${genderOffset}${String(100000 + ((uidNum * 7919) % 899999)).slice(0, 6)}`;

    return (
      <div className="min-h-screen py-6 sm:py-8 px-4 sm:px-6 lg:px-8 bg-[#F6F8FB]">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Hidden Avatar File Input */}
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarUpload}
            className="hidden"
          />

          {/* KARTU IDENTITAS KLINIS (Gaya e-KTP Indonesia + Peta Nusantara & Motif Guilloche) */}
          <section className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#D7EEF9] via-[#BEE2F5] to-[#E5F4FC] text-[#0F172A] border-2 border-[#7EC4E8] shadow-[0_18px_40px_-15px_rgba(16,42,67,0.28)]">
            {/* Motif Guilloche Gelombang Halus Ala e-KTP */}
            <svg
              aria-hidden="true"
              className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern id="ktp-guilloche" width="80" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M0 20 Q 20 0 40 20 T 80 20"
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="0.7"
                    strokeOpacity="0.45"
                  />
                  <path
                    d="M0 30 Q 20 10 40 30 T 80 30"
                    fill="none"
                    stroke="#0369A1"
                    strokeWidth="0.5"
                    strokeOpacity="0.3"
                  />
                  <path
                    d="M0 10 Q 20 30 40 10 T 80 10"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="0.5"
                    strokeOpacity="0.35"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#ktp-guilloche)" />
            </svg>

            {/* Watermark Peta Kepulauan Indonesia di Latar Belakang */}
            <svg
              aria-hidden="true"
              viewBox="0 0 900 340"
              className="absolute inset-x-0 bottom-4 w-full h-[78%] opacity-[0.14] text-[#0369A1] pointer-events-none select-none"
              fill="currentColor"
            >
              {/* Sumatra */}
              <path d="M55 78 L92 64 L132 102 L176 155 L210 198 L194 222 L152 195 L110 142 L68 106 Z" />
              {/* Jawa */}
              <path d="M225 232 L278 238 L345 245 L398 250 L404 266 L342 268 L272 260 L220 248 Z" />
              {/* Bali & Nusa Tenggara */}
              <path d="M418 256 L442 258 L444 268 L416 266 Z" />
              <path d="M454 258 L484 260 L486 270 L452 268 Z" />
              <path d="M498 260 L548 262 L552 274 L496 272 Z" />
              {/* Kalimantan */}
              <path d="M312 104 L366 86 L418 106 L432 146 L408 188 L352 194 L306 168 L296 132 Z" />
              {/* Sulawesi */}
              <path d="M472 112 L526 102 L542 122 L506 138 L528 164 L512 196 L486 184 L488 152 L462 146 Z" />
              {/* Maluku */}
              <path d="M578 124 L602 116 L608 144 L584 156 Z" />
              <path d="M582 178 L624 172 L626 188 L584 192 Z" />
              {/* Papua */}
              <path d="M652 134 L708 128 L768 154 L832 172 L836 232 L788 236 L744 206 L696 196 L662 168 Z" />
              {/* Lingkar Bola Dunia / Emblem Halus Ala e-KTP */}
              <circle cx="450" cy="175" r="128" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              <ellipse cx="450" cy="175" rx="68" ry="128" fill="none" stroke="currentColor" strokeWidth="1" />
              <line x1="322" y1="175" x2="578" y2="175" stroke="currentColor" strokeWidth="1" />
            </svg>

            {/* Header Resmi e-KTP */}
            <div className="relative z-10 pt-5 pb-3 px-6 text-center border-b border-[#0284C7]/20 bg-white/25">
              <div className="flex items-center justify-center gap-2">
                <img src="/WajahMaskot2.png" alt="PrediaBeat" className="w-6 h-6 object-contain" />
                <h2 className="text-sm sm:text-base font-black uppercase tracking-[0.14em] text-[#102A43]">
                  KARTU TANDA PASIEN
                </h2>
              </div>
              <p className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.12em] text-[#0369A1]">
                Aplikasi PrediaBeat
              </p>
              <span className="hidden sm:inline-flex items-center gap-1.5 absolute right-5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-[#102A43] text-white text-[10px] font-bold">
                Kelengkapan {completenessPct}%
              </span>
            </div>

            {/* Body KTP: Kiri Data Kolom Titik Dua, Kanan Foto Merah + Stempel */}
            <div className="relative z-10 p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[1fr_185px] gap-6 items-start md:items-center">
              {/* Kolom Kiri: Format Baris KTP */}
              <div className="space-y-2.5">
                {/* Baris NIK / No. Rekam Medis 16 Digit */}
                <div className="flex flex-wrap items-baseline gap-2 pb-1.5 border-b border-[#0284C7]/20">
                  <span className="w-32 sm:w-36 text-xs sm:text-sm font-black tracking-wide text-[#102A43] uppercase">
                    ID Pasien
                  </span>
                  <span className="text-sm sm:text-base font-black text-[#102A43] tracking-[0.12em] tabular-nums">
                    : {nikPatientId}
                  </span>
                </div>

                {/* Tabel Biodata Klinis KTP */}
                <dl className="grid grid-cols-1 gap-y-1.5 text-[11px] sm:text-xs font-bold text-[#0F172A] tabular-nums">
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Nama</dt>
                    <dd className="font-black uppercase">: {formatName(profile?.nama || user?.username)}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Email / Kontak</dt>
                    <dd className="truncate">: {user?.email || "-"} • {phoneNumber || "WA belum diisi"}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Usia / Kelamin</dt>
                    <dd className="uppercase">: {profile?.usia ? `${profile.usia} TAHUN` : "-"} / {profile?.jenis_kelamin || "-"}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Fisik (TB/BB/LP)</dt>
                    <dd>: {profile?.tinggi_badan || "-"} CM / {profile?.berat_badan || "-"} KG / LP {profile?.lingkar_pinggang || "-"} CM</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Aktivitas Fisik</dt>
                    <dd>: {ACTIVITY_LABELS[resolveActivityKey(profile?.aktivitas || profile?.frekuensi_olahraga)]}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">BMR / TDEE</dt>
                    <dd>: {analysis?.bmr || "-"} KKAL / {analysis?.tdee || "-"} KKAL</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Target Kalori</dt>
                    <dd className="text-[#0369A1] font-black">: {analysis?.target_kalori || "-"} KKAL / HARI</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">BMI / BBI Ideal</dt>
                    <dd>: {analysis?.bmi || "-"} / {computedBbi ? `${computedBbi} KG` : "-"}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Alergi Aktif</dt>
                    <dd className="text-[#B91C1C] font-extrabold uppercase">
                      : {activeAllergiesList.length > 0 ? activeAllergiesList.join(", ") : "TIDAK ADA"}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Komorbiditas</dt>
                    <dd className="text-[#92400E] font-extrabold uppercase">
                      : {activeKomorbidList.length > 0 ? activeKomorbidList.join(", ") : "TIDAK ADA"}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[142px_1fr]">
                    <dt className="text-[#1E3A5F]">Berlaku Hingga</dt>
                    <dd className="uppercase">: SEUMUR HIDUP</dd>
                  </div>
                </dl>

                {/* Chip & Micro-badge biar tidak kosong */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-200/70 border border-amber-500/40 text-[10px] font-black text-amber-950 tracking-wider">
                    <span className="w-3 h-2.5 rounded-xs border border-amber-700/60 bg-amber-300/80 inline-block" />
                    SMART CLINICAL ID
                  </div>
                  <span className="text-[10px] font-bold text-[#0369A1] uppercase tracking-wider">
                    Tersinkron Otomatis ke Sahabat Predi AI
                  </span>
                </div>
              </div>

              {/* Kolom Kanan: Pas Foto Latar Merah/Biru KTP + Tanggal + Tanda Tangan */}
              <div className="flex flex-col items-center text-center">
                <div className="w-32 h-40 sm:w-36 sm:h-44 rounded-lg bg-gradient-to-b from-[#DC2626] to-[#991B1B] border-2 border-white shadow-md overflow-hidden flex items-center justify-center">
                  {user?.avatar_url && !avatarFailed ? (
                    <img
                      src={user.avatar_url}
                      alt={user.username}
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl font-black text-white drop-shadow-xs">
                      {formatName(user?.username)[0]}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[10px] font-black uppercase tracking-wider text-[#102A43]">
                  PREDIABEAT KLINIS
                </p>
                <p className="text-[10px] font-bold text-[#1E3A5F] tabular-nums">{ktpDate}</p>
                {/* Tanda tangan digital tipis */}
                <svg viewBox="0 0 120 34" className="w-24 h-7 mt-0.5 text-[#102A43]" fill="none">
                  <path
                    d="M12 24 C 24 6, 32 30, 44 16 C 52 8, 56 26, 68 18 C 80 10, 92 22, 108 14"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* 3 TOMBOL AKSI KTP */}
            <div className="relative z-10 px-6 py-4 bg-white/55 backdrop-blur-xs border-t border-[#0284C7]/20 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-bold text-[#1E3A5F]">
                Data fisik, alergi & lab dikelola di halaman <span className="font-black text-[#102A43]">Skrining & Lab</span>.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#93C5FD] text-[#102A43] text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
                >
                  <Camera className="w-4 h-4 text-[#0284C7]" />
                  <span>{uploadingAvatar ? "Mengunggah..." : "Upload Foto"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/questionnaire")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <Activity className="w-4 h-4" />
                  <span>Edit Data Diri (Lab &amp; Fisik)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditProfileModal((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#102A43] hover:bg-[#1E3A5F] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <User className="w-4 h-4" />
                  <span>{showEditProfileModal ? "Tutup Form" : "Edit Profile"}</span>
                </button>
              </div>
            </div>
          </section>

          {/* FORM EDIT PROFILE (Hanya muncul saat tombol Edit Profile diklik) */}
          {showEditProfileModal && (
            <section className="rounded-2xl bg-white border border-[#DCE3EC] p-6 sm:p-8 shadow-sm animate-fade-in">
              <form
                onSubmit={async (e) => {
                  await handleSaveIdentity(e);
                  setShowEditProfileModal(false);
                }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#102A43]">Edit Identitas Akun</h3>
                    <p className="text-xs text-slate-500">Perubahan nama, email, dan WhatsApp akan langsung tersimpan.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEditProfileModal(false)}
                    className="text-xs font-bold text-slate-500 hover:text-[#102A43] cursor-pointer"
                  >
                    Tutup ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={nama}
                      onChange={(e) => setNama(sanitizeNameInput(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Alamat Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Nomor WhatsApp
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(sanitizePhoneInput(e.target.value))}
                      placeholder="08xxxxxxxxxx"
                      className="w-full px-3.5 py-2.5 bg-[#F6F8FB] border border-[#DCE3EC] rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingIdentity}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#0B1F33] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingIdentity ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // MODE 2: HALAMAN PENGATURAN AKUN & PREFERENSI (/settings)
  // =========================================================
  const visibleChapters = SETTINGS_CHAPTERS;
  const activeSettingsTab = visibleChapters.some((c) => c.id === activePage) ? activePage : 2;

  return (
    <div className="min-h-screen py-6 sm:py-8 px-4 sm:px-6 lg:px-8 bg-[#F6F8FB]">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-widest mb-1">
            Preferences &amp; Security
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43] tracking-tight">
            Pengaturan Akun &amp; Preferensi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola keamanan kata sandi, jadwal makan 3J, dan notifikasi WhatsApp otomatis.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
          {/* Sidebar Menu Pengaturan (3 Tab Fokus) */}
          <aside className="space-y-3">
            <div className="bg-white border border-[#DCE3EC] rounded-2xl p-2.5 space-y-1.5" role="tablist" aria-label="Menu Pengaturan">
              {visibleChapters.map((ch) => {
                const isActive = ch.id === activeSettingsTab;
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => goToPage(ch.id)}
                    className={`w-full text-left flex items-start gap-3 p-3.5 rounded-xl transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#102A43] text-white"
                        : "bg-transparent text-slate-700 hover:bg-[#F6F8FB]"
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? "bg-[#0284C7] text-white" : "bg-[#F0F4F8] text-[#0284C7]"
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold leading-tight">{ch.tab}</p>
                      <p className={`text-[11px] mt-1 leading-snug ${isActive ? "text-slate-300" : "text-slate-500"}`}>
                        {ch.id === 2
                          ? "Perbarui password akun"
                          : ch.id === 3
                          ? "Atur jumlah makan utama & selingan"
                          : "Jadwal pengingat makan & obat"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-[#DCE3EC] rounded-2xl p-4 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#102A43]">
                Kelola Data Lainnya
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Identitas &amp; foto pasien ada di{" "}
                <button type="button" onClick={() => navigate("/profile")} className="font-bold text-[#0284C7] hover:underline cursor-pointer">
                  Kartu Profil
                </button>
                , sedangkan data fisik, lab, alergi &amp; komorbiditas ada di{" "}
                <button type="button" onClick={() => navigate("/questionnaire")} className="font-bold text-[#0284C7] hover:underline cursor-pointer">
                  Skrining &amp; Lab
                </button>
                .
              </p>
            </div>
          </aside>

          {/* Panel Form Pengaturan Aktif */}
          <section className="bg-white border border-[#DCE3EC] rounded-2xl p-6 sm:p-8 shadow-2xs">
            <div key={activeSettingsTab}>
              {activeSettingsTab === 2 && (
                <form onSubmit={handleSavePassword} className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Ganti Kata Sandi</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Gunakan minimal 8 karakter kombinasi huruf dan angka demi keamanan akun medis Anda.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="journal-cur-pw" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Password Saat Ini
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        id="journal-cur-pw"
                        type={showCurrent ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Masukkan password saat ini"
                        className="w-full pl-10 pr-10 py-3 bg-white border border-stone-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent((v) => !v)}
                        aria-label="Tampilkan password saat ini"
                        className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="journal-new-pw" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Password Baru
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        id="journal-new-pw"
                        type={showNew ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full pl-10 pr-10 py-3 bg-white border border-stone-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((v) => !v)}
                        aria-label="Tampilkan password baru"
                        className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="journal-confirm-pw" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Konfirmasi Password Baru
                    </label>
                    <div className="relative flex items-center">
                      <CheckCircle2 className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        id="journal-confirm-pw"
                        type={showNew ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password baru"
                        className="w-full pl-10 pr-4 py-3 bg-white border border-stone-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-[#102A43] hover:bg-[#0B1F33] text-white font-extrabold text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{savingPassword ? "Memperbarui..." : "Perbarui Password"}</span>
                  </button>
                </form>
              )}

              {activeSettingsTab === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Atur Frekuensi Makan Bebas</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Minimal <strong>1x makan utama &amp; 0x selingan</strong>, maksimal <strong>3x makan utama &amp; 3x selingan</strong>. Kalori harian akan dibagi otomatis.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-white border border-stone-300 space-y-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        Makan Utama / Hari
                      </span>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setMainMeals((m) => Math.max(1, m - 1))}
                          disabled={mainMeals <= 1}
                          aria-label="Kurangi makan utama"
                          className="w-10 h-10 rounded-xl border border-stone-300 flex items-center justify-center text-slate-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <div className="text-center">
                          <div className="text-2xl font-black text-[#102A43]">{mainMeals}x</div>
                          <div className="text-[11px] text-slate-500">Min 1 · Max 3</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMainMeals((m) => Math.min(3, m + 1))}
                          disabled={mainMeals >= 3}
                          aria-label="Tambah makan utama"
                          className="w-10 h-10 rounded-xl border border-stone-300 flex items-center justify-center text-slate-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-white border border-stone-300 space-y-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        Selingan / Camilan
                      </span>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setSnacks((s) => Math.max(0, s - 1))}
                          disabled={snacks <= 0}
                          aria-label="Kurangi selingan"
                          className="w-10 h-10 rounded-xl border border-stone-300 flex items-center justify-center text-slate-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <div className="text-center">
                          <div className="text-2xl font-black text-[#0369A1]">{snacks}x</div>
                          <div className="text-[11px] text-slate-500">Min 0 · Max 3</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSnacks((s) => Math.min(3, s + 1))}
                          disabled={snacks >= 3}
                          aria-label="Tambah selingan"
                          className="w-10 h-10 rounded-xl border border-stone-300 flex items-center justify-center text-slate-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F0F4F8] border border-[#BAE6FD] px-4 py-3 text-xs font-bold text-[#102A43]">
                    Ringkasan Jadwal: {mainMeals}x Makan Utama + {snacks}x Selingan ({mainMeals + snacks} slot waktu makan di Dashboard)
                  </div>

                  <button
                    type="button"
                    disabled={savingFreq}
                    onClick={handleSaveMealFreq}
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-[#102A43] hover:bg-[#0B1F33] text-white font-extrabold text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingFreq ? "Menyimpan..." : "Simpan Frekuensi Makan"}</span>
                  </button>
                </div>
              )}

              {/* BAB 06: PENGINGAT & BOT WHATSAPP */}
              {activeSettingsTab === 5 && (
                <form onSubmit={handleSaveWaReminders} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#F0F4F8] border border-[#BAE6FD]">
                    <div>
                      <p className="text-xs font-black text-[#102A43] uppercase tracking-wider">Aktifkan Pengingat WhatsApp</p>
                      <p className="text-[11px] text-[#102A43] mt-0.5">Kirim pengingat jam makan, obat, dan olahraga otomatis ke WA Anda.</p>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waSettings.enabled}
                        onChange={(e) => setWaSettings((p) => ({ ...p, enabled: e.target.checked }))}
                        className="w-5 h-5 accent-[#0284C7] rounded cursor-pointer"
                      />
                      <span className="text-xs font-extrabold text-[#102A43]">
                        {waSettings.enabled ? "Aktif" : "Nonaktif"}
                      </span>
                    </label>
                  </div>

                  {/* Nomor WhatsApp diambil otomatis dari Bab 01 (Identitas Akun) */}
                  {(() => {
                    const activePhone = (user?.phone_number || profile?.phone_number || waSettings.phone_number || "").trim();
                    return (
                      <div className="p-3.5 rounded-2xl bg-white border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div>
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                            Nomor WhatsApp Tujuan (Otomatis dari Profil)
                          </p>
                          <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                            {activePhone ? activePhone : <span className="text-amber-700">Belum diisi di Identitas Akun</span>}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate("/profile")}
                          className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-extrabold transition cursor-pointer self-start sm:self-auto"
                        >
                          {activePhone ? "Ubah di Profil" : "Isi Nomor di Profil"}
                        </button>
                      </div>
                    );
                  })()}

                  {/* Jadwal Jam Makan */}
                  <div className="p-4 rounded-2xl bg-white border border-stone-200">
                    <div className="mb-3">
                      <p className="text-xs font-black text-slate-700 uppercase tracking-wider">Jadwal Pengingat Jam Makan (WIB)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Jam di bawah bisa diklik untuk diubah sesuai kebiasaan Anda, atau matikan centang jika jadwal makan tersebut tidak ingin diingatkan.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { key: "breakfast", label: "Sarapan" },
                        { key: "lunch", label: "Makan Siang" },
                        { key: "snack", label: "Selingan" },
                        { key: "dinner", label: "Makan Malam" },
                      ].map((slot) => {
                        const isOn = waSettings[`${slot.key}_enabled`] !== false;
                        return (
                          <div
                            key={slot.key}
                            className={`p-2.5 rounded-xl border transition ${
                              isOn ? "bg-slate-50 border-stone-200" : "bg-stone-100/70 border-stone-200/70 opacity-65"
                            }`}
                          >
                            <label className="flex items-center justify-between gap-2 mb-1.5 cursor-pointer">
                              <span className="text-[10px] font-black text-slate-600 uppercase">{slot.label}</span>
                              <input
                                type="checkbox"
                                checked={isOn}
                                onChange={(e) =>
                                  setWaSettings((p) => ({ ...p, [`${slot.key}_enabled`]: e.target.checked }))
                                }
                                className="w-3.5 h-3.5 accent-[#0284C7] cursor-pointer"
                                title={`Aktifkan/nonaktifkan pengingat ${slot.label}`}
                              />
                            </label>
                            <input
                              type="time"
                              disabled={!isOn}
                              value={waSettings[`${slot.key}_time`] || "07:00"}
                              onClick={(e) => isOn && e.currentTarget.showPicker?.()}
                              onChange={(e) =>
                                setWaSettings((p) => ({ ...p, [`${slot.key}_time`]: e.target.value }))
                              }
                              className="w-full px-2.5 py-2 bg-white border border-stone-200 hover:border-emerald-400 focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 rounded-lg text-xs font-bold text-slate-800 cursor-pointer disabled:cursor-not-allowed"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pengingat Obat & Olahraga */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800">Pengingat Minum Obat</span>
                        <input
                          type="checkbox"
                          checked={waSettings.medicine_enabled}
                          onChange={(e) => setWaSettings((p) => ({ ...p, medicine_enabled: e.target.checked }))}
                          className="w-4 h-4 accent-[#0284C7] cursor-pointer"
                        />
                      </div>
                      <input
                        type="time"
                        value={waSettings.medicine_time}
                        onClick={(e) => e.currentTarget.showPicker?.()}
                        onChange={(e) => setWaSettings((p) => ({ ...p, medicine_time: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-stone-200 hover:border-emerald-400 focus:border-[#0284C7] rounded-xl text-xs font-bold cursor-pointer"
                      />
                      <input
                        type="text"
                        value={waSettings.medicine_note}
                        onChange={(e) => setWaSettings((p) => ({ ...p, medicine_note: e.target.value }))}
                        placeholder="Nama obat / vitamin..."
                        className="w-full px-3 py-1.5 bg-slate-50 border border-stone-200 rounded-xl text-xs font-semibold"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800">Pengingat Olahraga</span>
                        <input
                          type="checkbox"
                          checked={waSettings.exercise_enabled}
                          onChange={(e) => setWaSettings((p) => ({ ...p, exercise_enabled: e.target.checked }))}
                          className="w-4 h-4 accent-[#0284C7] cursor-pointer"
                        />
                      </div>
                      <input
                        type="time"
                        value={waSettings.exercise_time}
                        onClick={(e) => e.currentTarget.showPicker?.()}
                        onChange={(e) => setWaSettings((p) => ({ ...p, exercise_time: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-stone-200 hover:border-emerald-400 focus:border-[#0284C7] rounded-xl text-xs font-bold cursor-pointer"
                      />
                      <p className="text-[11px] text-slate-500">Pengingat harian jalan santai / olahraga ringan 20–30 menit.</p>
                    </div>
                  </div>

                  {/* Pengingat Kustom Bebas (Tambah / Edit / Hapus Jadwal Makan, Obat, Olahraga) */}
                  <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3">
                    <div>
                      <p className="text-xs font-black text-slate-800 uppercase tracking-wider">
                        Jadwal Pengingat Kustom Saya (Bebas Tambah / Edit / Hapus)
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Tambahkan jadwal minum obat tambahan, jam makan khusus, atau pengingat olahraga pada jam berapa saja.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={newRemType}
                        onChange={(e) => setNewRemType(e.target.value)}
                        className="sm:col-span-3 px-2.5 py-2 bg-slate-50 border border-stone-200 rounded-xl text-xs font-bold"
                      >
                        <option value="medicine">Minum Obat</option>
                        <option value="meal">Jam Makan</option>
                        <option value="exercise">Olahraga</option>
                      </select>
                      <input
                        type="text"
                        value={newRemLabel}
                        onChange={(e) => setNewRemLabel(e.target.value)}
                        placeholder="Nama jadwal (misal: Metformin Malam)"
                        className="sm:col-span-4 px-3 py-2 bg-slate-50 border border-stone-200 rounded-xl text-xs font-semibold"
                      />
                      <input
                        type="time"
                        value={newRemTime}
                        onChange={(e) => setNewRemTime(e.target.value)}
                        className="sm:col-span-2 px-2 py-2 bg-slate-50 border border-stone-200 rounded-xl text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={handleAddOrUpdateCustomReminder}
                        className="sm:col-span-3 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{editingRemId ? "Update" : "Tambah"}</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={newRemNote}
                      onChange={(e) => setNewRemNote(e.target.value)}
                      placeholder="Catatan tambahan opsional (misal: 1 tablet setelah makan malam)..."
                      className="w-full px-3 py-1.5 bg-slate-50 border border-stone-200 rounded-xl text-xs font-medium"
                    />

                    {(waSettings.custom_reminders || []).length > 0 && (
                      <div className="space-y-2 pt-1 max-h-44 overflow-y-auto">
                        {(waSettings.custom_reminders || []).map((cr) => (
                          <div
                            key={cr.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={cr.enabled !== false}
                                onChange={() => handleToggleCustomReminder(cr.id)}
                                className="w-4 h-4 accent-[#0284C7] cursor-pointer shrink-0"
                              />
                              <span className="font-mono font-black text-[#102A43] bg-[#E0F2FE] px-2 py-0.5 rounded">
                                {cr.time}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-800 truncate">{cr.label}</p>
                                {cr.note && <p className="text-[10px] text-slate-500 truncate">{cr.note}</p>}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditCustomReminder(cr)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-100 hover:text-amber-800 cursor-pointer"
                                title="Edit jadwal"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomReminder(cr.id)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Hapus jadwal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Status Bot WhatsApp Server & Tautan Akun Pasien */}
                  <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-amber-950">Bot Pengingat Cerdas WhatsApp</span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              botStatus.connected
                                ? "bg-[#E0F2FE] text-[#102A43]"
                                : "bg-amber-200 text-amber-900"
                            }`}
                          >
                            {botStatus.connected ? "Bot WA Server Aktif" : "Bot WA Server Belum Dihubungkan Admin"}
                          </span>
                        </div>
                        <p className="text-[11px] text-amber-900 mt-1">
                          Anda bebas mengatur, menambah, mengedit, dan menghapus jadwal di atas kapan saja. Saat aktif, bot mengirim pengingat setiap 10 menit hingga Anda membalas konfirmasi (contoh: <em>&ldquo;Oke saya sudah minum&rdquo;</em> atau <em>&ldquo;Sudah makan&rdquo;</em>).
                        </p>
                      </div>

                      {botStatus.connected && (
                        <button
                          type="button"
                          disabled={botLoading}
                          onClick={handleTestWaSend}
                          className="px-3.5 py-2 rounded-xl bg-[#102A43] hover:bg-[#0B1F33] text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          Kirim Tes Pengingat
                        </button>
                      )}
                    </div>

                    {waSettings.link_code && (
                      <div className="pt-2 border-t border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-[11px] text-amber-900">
                          Kode tautan akun Anda: <code className="bg-white px-1.5 py-0.5 rounded font-bold">LINK {waSettings.link_code}</code>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`LINK ${waSettings.link_code}`);
                            showToast("Kode tautan WhatsApp disalin!", "success");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-[11px] font-extrabold hover:bg-amber-100 transition cursor-pointer self-start sm:self-auto"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Salin Kode</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingWa}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#0B1F33] text-white font-extrabold text-xs sm:text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingWa ? "Menyimpan..." : "Simpan Pengaturan Pengingat WA"}</span>
                  </button>
                </form>
              )}

            </div>
          </section>
        </div>
      </div>

      <style>{`
        @keyframes journalSlideNext {
          from { opacity: 0; transform: translateX(18px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes journalSlidePrev {
          from { opacity: 0; transform: translateX(-18px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
      `}</style>
    </div>
  );
}
