import os
import csv
import json
import re
from typing import List, Dict, Any, Optional
from app.config import settings
from app.core.allergen_guardrail import allergen_guardrail
from app.core.logger_config import neo4j_logger

try:
    from neo4j import GraphDatabase, Driver
    HAS_NEO4J = True
except ImportError:
    GraphDatabase = None
    Driver = Any
    HAS_NEO4J = False


CURATED_FOOD_IMAGES = {
    # Ayam & Unggas
    "dada ayam": "/food-images/dada-ayam.jpg",
    "ayam dada": "/food-images/dada-ayam.jpg",
    "ayam goreng": "/food-images/ayam-goreng.jpg",
    "ayam bakar": "/food-images/dada-ayam.jpg",
    "sop ayam": "/food-images/sop-ayam.jpg",
    "sup ayam": "/food-images/sop-ayam.jpg",
    "soto ayam": "/food-images/soto-ayam.jpg",
    "soto mie bogor": "/food-images/soto-ayam.jpg",
    "soto mie": "/food-images/soto-ayam.jpg",
    "bubur ayam": "/food-images/bubur-oatmeal.jpg",
    "ayam": "/food-images/dada-ayam.jpg",

    # Telur
    "telur rebus": "/food-images/telur-rebus.jpg",
    "telur dadar": "/food-images/telur-dadar.jpg",
    "telur ceplok": "/food-images/telur-dadar.jpg",
    "omelet": "/food-images/omelet.jpg",
    "telur ayam": "/food-images/telur-rebus.jpg",
    "telur": "/food-images/telur-rebus.jpg",

    # Nasi & Karbohidrat Kompleks
    "beras merah, nasi": "/food-images/nasi-merah.jpg",
    "nasi beras merah": "/food-images/nasi-merah.jpg",
    "nasi merah pulen": "/food-images/nasi-merah.jpg",
    "nasi merah": "/food-images/nasi-merah.jpg",
    "beras merah": "/food-images/nasi-merah.jpg",
    "nasi goreng": "/food-images/nasi-goreng.jpg",
    "nasi putih": "/food-images/nasi-putih.jpg",
    "nasi biasa": "/food-images/nasi-putih.jpg",
    "nasi uduk": "/food-images/nasi-putih.jpg",
    "nasi lemak": "/food-images/nasi-putih.jpg",
    "nasi kuning": "/food-images/nasi-putih.jpg",
    "roti gandum": "/food-images/roti-gandum.jpg",
    "oatmeal": "/food-images/oatmeal.jpg",
    "havermut": "/food-images/oatmeal.jpg",
    "bubur oatmeal": "/food-images/bubur-oatmeal.jpg",
    "kentang rebus": "/food-images/kentang-rebus.jpg",
    "kentang": "/food-images/kentang-rebus.jpg",
    "jagung rebus": "/food-images/jagung-rebus.jpg",
    "jagung": "/food-images/jagung-rebus.jpg",
    "ubi rebus": "/food-images/ubi-rebus.jpg",
    "ubi jalar": "/food-images/ubi-rebus.jpg",
    "ubi": "/food-images/ubi-rebus.jpg",

    # Tahu & Tempe (Kedelai Sehat)
    "tahu kukus": "/food-images/tahu.jpg",
    "tahu rebus": "/food-images/tahu.jpg",
    "tahu putih": "/food-images/tahu.jpg",
    "tahu mentah": "/food-images/tahu.jpg",
    "tahu": "/food-images/tahu.jpg",
    "tempe kukus": "/food-images/tempe.jpg",
    "tempe rebus": "/food-images/tempe.jpg",
    "tempe bacem": "/food-images/tempe.jpg",
    "tempe": "/food-images/tempe.jpg",

    # Sayuran & Hidangan Berkuah Sehat
    "sayur sawi": "/food-images/sayur-bayam.jpg",
    "sawi hijau": "/food-images/sayur-bayam.jpg",
    "sawi putih": "/food-images/sayur-bening.jpg",
    "sawi": "/food-images/sayur-bayam.jpg",
    "sayur bening bayam oyong": "/food-images/sayur-bening.jpg",
    "sayur bening bayam": "/food-images/sayur-bening.jpg",
    "sayur bening oyong": "/food-images/sayur-bening.jpg",
    "sayur bening": "/food-images/sayur-bening.jpg",
    "sayur bayam": "/food-images/sayur-bayam.jpg",
    "bayam": "/food-images/sayur-bayam.jpg",
    "oyong": "/food-images/sayur-bening.jpg",
    "gambas": "/food-images/sayur-bening.jpg",
    "buncis wortel": "/food-images/buncis-wortel.jpg",
    "buncis": "/food-images/buncis-wortel.jpg",
    "wortel": "/food-images/buncis-wortel.jpg",
    "sop ayam": "/food-images/sop-ayam.jpg",
    "sup ayam": "/food-images/sop-ayam.jpg",
    "soto ayam": "/food-images/soto-ayam.jpg",
    "soto mie bogor": "/food-images/soto-ayam.jpg",
    "soto mie": "/food-images/soto-ayam.jpg",
    "capcay": "/food-images/capcay.jpg",
    "gado-gado": "/food-images/gado-gado.jpg",
    "gado gado": "/food-images/gado-gado.jpg",
    "pecel": "/food-images/gado-gado.jpg",
    "salad sayur": "/food-images/salad-sayur.jpg",
    "salad": "/food-images/salad-sayur.jpg",

    # Buah-buahan
    "apel": "/food-images/buah-apel.jpg",
    "pepaya": "/food-images/buah-pepaya.jpg",
    "pir": "/food-images/buah-pir.jpg",
    "alpukat": "/food-images/alpukat.jpg",
    "pisang": "/food-images/pisang.jpg",
    "jus": "/food-images/jus-buah.jpg",
    "jus buah": "/food-images/jus-buah.jpg",

    # Minuman & Camilan
    "es teh": "/food-images/es-teh.jpg",
    "es teh manis": "/food-images/es-teh.jpg",
    "teh manis": "/food-images/es-teh.jpg",
    "kopi": "/food-images/kopi.jpg",
    "kopi susu": "/food-images/kopi.jpg",
    "almond": "/food-images/almond.jpg",
    "kacang almond": "/food-images/almond.jpg",

    # Hidangan Nusantara Tambahan
    "mie ayam": "/food-images/mie-ayam.jpg",
    "bakmi ayam": "/food-images/mie-ayam.jpg",
    "soto betawi": "/food-images/soto-betawi.jpg",
    "ayam bakar taliwang": "/food-images/ayam-taliwang.jpg",
    "ayam taliwang": "/food-images/ayam-taliwang.jpg",
    "gudeg": "/food-images/gudeg.jpg",
    "kangkung": "/food-images/kangkung.jpg",
    "plecing kangkung": "/food-images/kangkung.jpg",
    "cah kangkung": "/food-images/kangkung.jpg",
    "rawon": "/food-images/rawon.jpg",
    "nasi rawon": "/food-images/rawon.jpg",
}

_EXCEL_FOOD_IMAGES: Dict[str, str] = {}
_EXCEL_FOOD_KEYS: List[str] = []


def _load_excel_food_images() -> None:
    global _EXCEL_FOOD_IMAGES, _EXCEL_FOOD_KEYS
    if _EXCEL_FOOD_IMAGES:
        return
    json_path = os.path.join(settings.KNOWLEDGE_BASE_DIR, "neo4j", "food_image_links.json")
    if os.path.exists(json_path):
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            by_name = data.get("by_name") or {}
            if isinstance(by_name, dict):
                _EXCEL_FOOD_IMAGES = {str(k).lower().strip(): str(v).strip() for k, v in by_name.items() if v}
                _EXCEL_FOOD_KEYS = sorted(
                    [k for k in _EXCEL_FOOD_IMAGES.keys() if len(k) >= 4],
                    key=len,
                    reverse=True
                )
        except Exception as e:
            neo4j_logger.warning("Gagal memuat food_image_links.json: %s", e)


def resolve_food_image(food_name: str) -> str:
    """
    Mengembalikan URL gambar HD terbaik untuk makanan tertentu.
    Prioritas 1: Link gambar resmi dari food_items_dengan_link_gambar.xlsx (792+ item).
    Prioritas 2: CURATED_FOOD_IMAGES & fallback kategori dengan regex word-boundary.
    """
    fn = (food_name or "").lower().strip()
    if not fn:
        return "/food-images/sayur-bening.jpg"

    _load_excel_food_images()
    if fn in _EXCEL_FOOD_IMAGES:
        return _EXCEL_FOOD_IMAGES[fn]
    for k in _EXCEL_FOOD_KEYS:
        if k in fn and re.search(rf"\b{re.escape(k)}\b", fn, re.IGNORECASE):
            return _EXCEL_FOOD_IMAGES[k]

    # 1. Cari kecocokan kata kunci dengan urutan dari frasa terpanjang
    sorted_keys = sorted(CURATED_FOOD_IMAGES.keys(), key=len, reverse=True)
    for key in sorted_keys:
        # Gunakan regex word boundary
        pattern = rf"\b{re.escape(key)}\b"
        if re.search(pattern, fn, re.IGNORECASE):
            return CURATED_FOOD_IMAGES[key]

    # 2. Fallback cerdas berbasis kategori hidangan (Bukan sembarangan dada ayam!)
    if any(k in fn for k in ["sayur", "bayam", "oyong", "gambas", "sop", "sup", "labu", "kuah"]):
        return "/food-images/sayur-bening.jpg"
    elif any(k in fn for k in ["ikan", "pepes", "laut", "kembung", "nila", "lele"]):
        return "/food-images/pepes-ikan.jpg"
    elif any(k in fn for k in ["telur", "telor"]):
        return "/food-images/telur-rebus.jpg"
    elif any(k in fn for k in ["nasi", "beras", "merah"]):
        return "/food-images/nasi-merah.jpg"
    elif any(k in fn for k in ["tahu", "tempe"]):
        return "/food-images/tempe.jpg"
    elif any(k in fn for k in ["ayam", "unggas"]):
        return "/food-images/dada-ayam.jpg"

    return "/food-images/sayur-bening.jpg"


EXCLUDE_FOOD_KEYWORDS = [
    "enteral", "glucerna", "wrp", "bubuk", "formula", "kemasan", "bumbu", 
    "tepung", "minyak", "margarin", "sirup", "selasih", "suplemen", "dideh", 
    "darah", "perisa", "pewarna", "snack", "bar", "keripik", "kerupuk", 
    "asin", "terong asam", "terong hintalo", "terung bengkulu", "terung belanda", "terong, segar", "terong",
    "hazelnut", "walnut", "almond", "plum", "canned", "syrup", "juice pack", "drained solids", "water pack",
    "mentah", "abadi", "roti", "bread", "krim", "biskuit", "kue", "permen", 
    "wafer", "cokelat", "goreng", "instan", "cerelac", "sun bubur"
]

STAPLE_PATTERNS = {
    "karbohidrat": [
        "beras merah", "kentang", "jagung", "havermut", "oatmeal", "ubi"
    ],
    "protein": [
        "ayam, dada", "dada ayam", "ikan mas", "ikan", "telur", "tahu", "tempe"
    ],
    "sayuran": [
        "bayam", "gambas", "oyong", "buncis", "labu siam", "wortel", "sawi"
    ],
    "buah": [
        "apel", "pepaya", "jambu biji", "jambu", "jeruk", "pisang"
    ]
}


class Neo4jClinicalGraphManager:
    """Manajer koneksi dan penelusuran graf medis deterministik Neo4j."""

    def __init__(self):
        self.uri = settings.NEO4J_URI
        self.user = settings.NEO4J_USER
        self.password = settings.NEO4J_PASSWORD
        self.database = settings.NEO4J_DATABASE
        self.driver: Optional[Driver] = None
        self._local_foods_cache: Optional[List[Dict[str, Any]]] = None
        self._last_connect_attempt = 0.0
        self._connect_cooldown = 3.0
        self._connect()

    def _connect(self):
        if not HAS_NEO4J:
            neo4j_logger.warning("Library 'neo4j' belum terpasang atau mode standalone aktif.")
            return

        import time
        self._last_connect_attempt = time.time()

        try:
            neo4j_logger.info("Mencoba menghubungkan driver Neo4j ke %s (user: %s)...", self.uri, self.user)
            self.driver = GraphDatabase.driver(
                self.uri,
                auth=(self.user, self.password),
                connection_timeout=3.0,
                max_connection_lifetime=300
            )
            self.driver.verify_connectivity()
            neo4j_logger.info("SUKSES: Terhubung ke database Neo4j di %s (database: %s)", self.uri, self.database)
            self.ensure_seeded()
        except Exception as e:
            neo4j_logger.warning("Neo4j belum siap di %s (%s). Fallback engine CSV aktif sambil menunggu Neo4j siap.", self.uri, str(e))
            self.driver = None

    def ensure_seeded(self):
        """Memastikan node makanan terisi di Neo4j jika database graf masih kosong."""
        if not self.driver:
            return
        try:
            with self.driver.session(database=self.database) as session:
                res = session.run("MATCH (m:Food) RETURN count(m) AS cnt").single()
                cnt = res["cnt"] if res else 0
                neo4j_logger.info("Pengecekan node makanan Neo4j: ditemukan %d node Food.", cnt)
                if cnt == 0:
                    neo4j_logger.info("Database Neo4j kosong. Memulai inisialisasi auto-seeding node makanan dari CSV...")
                    foods = self._load_local_dataset()
                    if foods:
                        batch_size = 500
                        for i in range(0, len(foods), batch_size):
                            batch = foods[i:i + batch_size]
                            session.run("""
                                UNWIND $batch AS item
                                MERGE (m:Food {nama_makanan: item.nama})
                                SET m.kalori_kal = item.kalori,
                                    m.karbohidrat_g = item.karbohidrat,
                                    m.protein_g = item.protein,
                                    m.lemak_g = item.lemak,
                                    m.serat_g = item.serat,
                                    m.sodium_mg = item.sodium_mg,
                                    m.glikemik_indeks = item.gi,
                                    m.kategori_spesifik = item.kategori,
                                    m.cara_olah = item.cara_olah
                            """, batch=batch)
                        neo4j_logger.info("SUKSES: Berhasil menyuntikkan %d node makanan ke database Neo4j!", len(foods))
        except Exception as e:
            neo4j_logger.error("GAGAL saat auto-seeding Neo4j: %s. Tetap menggunakan CSV fallback.", str(e))

    def is_connected(self) -> bool:
        if not HAS_NEO4J:
            return False
        if not self.driver:
            import time
            now = time.time()
            if now - getattr(self, "_last_connect_attempt", 0.0) < getattr(self, "_connect_cooldown", 3.0):
                return False
            self._connect()
        if not self.driver:
            return False
        try:
            self.driver.verify_connectivity()
            return True
        except Exception as e:
            neo4j_logger.warning("Koneksi Neo4j terputus saat dicek: %s", str(e))
            self.driver = None
            return False

    def execute_cypher(self, query: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        if not self.is_connected():
            neo4j_logger.error("Cypher execution gagal: Neo4j tidak terhubung. Query: %s", query.strip())
            raise ConnectionError("Database Neo4j tidak terhubung.")
        neo4j_logger.debug("Menjalankan Cypher Query: %s | Params: %s", query.strip(), params)
        try:
            with self.driver.session(database=self.database) as session:
                result = session.run(query, params or {})
                data = result.data()
                neo4j_logger.debug("Hasil Cypher: %d records dikembalikan.", len(data))
                return data
        except Exception as e:
            neo4j_logger.error("Error saat eksekusi Cypher: %s | Query: %s", str(e), query.strip())
            raise

    def balance_staples(
        self,
        foods: List[Dict[str, Any]],
        allergens: List[str],
        limit: int = 8,
        conditions: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        """Menyusun rekomendasi makanan seimbang 3J (Karbohidrat, Lauk, Sayur, Buah segar) disesuaikan kondisi komorbiditas."""
        cond_str = " ".join(conditions or []).lower()
        is_hipertensi = "hipertensi" in cond_str or "darah tinggi" in cond_str
        is_asam_urat = "asam urat" in cond_str or "gout" in cond_str

        safe_candidates = allergen_guardrail.filter_safe_food_candidates(foods, allergens)

        def is_comorbid_safe(f: Dict[str, Any]) -> bool:
            f_name = str(f.get("nama") or "").lower()
            sod = f.get("sodium_mg") if f.get("sodium_mg") is not None else 0
            if is_hipertensi and sod > 140:
                return False
            if is_asam_urat and any(p in f_name for p in ["jeroan", "remis", "kerang", "sapi", "kambing", "bebek"]):
                return False
            return True

        safe_wholesome = [
            f for f in safe_candidates 
            if (f.get("gi") if f.get("gi") is not None else 35) <= 55 
            and (f.get("sodium_mg") if f.get("sodium_mg") is not None else 0) <= (140 if is_hipertensi else 350)
            and (f.get("kalori") if f.get("kalori") is not None else 50) >= 15
            and is_comorbid_safe(f)
            and not any(bad in str(f.get("nama") or "").lower() for bad in EXCLUDE_FOOD_KEYWORDS)
        ]

        # Buat variasi urutan staples berdasarkan profil pengguna agar rekomendasi personal dan terisolasi
        seed_offset = sum(ord(c) for c in (cond_str + " ".join(allergens))) % 5

        selected = []
        selected_names = set()
        for cat, patterns in STAPLE_PATTERNS.items():
            cat_count = 0
            # Rotasi patterns sesuai seed kondisi pasien
            rotated_patterns = patterns[seed_offset % len(patterns):] + patterns[:seed_offset % len(patterns)]
            for pat in rotated_patterns:
                for f in safe_wholesome:
                    f_name = str(f.get("nama") or "")
                    if pat in f_name.lower() and f_name not in selected_names:
                        item_copy = dict(f)
                        if not item_copy.get("cara_olah") or item_copy.get("cara_olah") in ["Kukus/Rebus", "", "none"]:
                            if cat == "karbohidrat":
                                item_copy["cara_olah"] = "Kukus matang pulen"
                            elif cat == "protein":
                                item_copy["cara_olah"] = "Kukus / Rebus rempah alami / Pepes"
                            elif cat == "sayuran":
                                item_copy["cara_olah"] = "Rebus sup kaldu bening / Kukus"
                            elif cat == "buah":
                                item_copy["cara_olah"] = "Buah potong segar pencuci mulut terpisah"
                        selected.append(item_copy)
                        selected_names.add(f_name)
                        cat_count += 1
                        break
                if cat_count >= 2:
                    break

        if len(selected) < limit:
            for f in safe_wholesome:
                f_name = str(f.get("nama") or "")
                if f_name not in selected_names:
                    selected.append(f)
                    selected_names.add(f_name)
                    if len(selected) >= limit:
                        break

        return selected[:limit]

    def get_safe_foods_by_profile(
        self,
        conditions: List[str],
        allergens: List[str],
        limit: int = 8
    ) -> List[Dict[str, Any]]:
        """
        Mencari makanan yang aman untuk kondisi klinis pasien dan 
        100% TIDAK MENGANDUNG alergen terlarang, seimbang sesuai prinsip 3J Kemenkes.
        """
        # 1. Coba lewat Neo4j jika instance aktif
        if self.is_connected():
            cypher_query = """
            MATCH (m:Food)
            WHERE NONE(a IN $allergens WHERE toLower(m.nama_makanan) CONTAINS toLower(a))
              AND NONE(bad IN $exclude_words WHERE toLower(m.nama_makanan) CONTAINS bad)
              AND (m.glikemik_indeks IS NULL OR m.glikemik_indeks <= 55)
              AND (m.sodium_mg IS NULL OR m.sodium_mg <= 350)
              AND (m.kalori_kal IS NULL OR m.kalori_kal >= 15)
            RETURN m.nama_makanan AS nama, 
                   m.kalori_kal AS kalori, 
                   m.karbohidrat_g AS karbohidrat,
                   m.protein_g AS protein, 
                   m.lemak_g AS lemak, 
                   m.serat_g AS serat,
                   m.sodium_mg AS sodium_mg, 
                   COALESCE(m.glikemik_indeks, 35) AS gi,
                   m.kategori_spesifik AS kategori,
                   m.cara_olah AS cara_olah
            ORDER BY gi ASC, kalori ASC
            LIMIT 60
            """
            try:
                with self.driver.session(database=self.database) as session:
                    records = session.run(
                        cypher_query,
                        allergens=allergens,
                        exclude_words=EXCLUDE_FOOD_KEYWORDS
                    ).data()
                    if records:
                        balanced = self.balance_staples(records, allergens, limit)
                        if balanced:
                            return balanced
            except Exception as e:
                print(f"[Neo4j Manager] Error querying Cypher: {e}")

        # 2. Fallback: Eksekusi mesin deterministik dari dataset 4.375 bahan makanan
        return self._get_fallback_foods_from_dataset(conditions, allergens, limit)

    def _load_local_dataset(self) -> List[Dict[str, Any]]:
        if self._local_foods_cache is not None:
            return self._local_foods_cache

        items = []

        # 1. Baca nodes_food.csv (prioritaskan knowledge_base_clean, lalu knowledge_base_new + fallback knowledge_base)
        seen_names = set()
        clean_dir = getattr(settings, "KNOWLEDGE_BASE_CLEAN_DIR", "")
        csv_candidates = [
            os.path.join(clean_dir, "neo4j", "nodes_food.csv") if clean_dir else "",
            os.path.join(settings.KNOWLEDGE_BASE_DIR, "neo4j", "nodes_food.csv"),
            os.path.join(os.path.dirname(settings.KNOWLEDGE_BASE_DIR), "knowledge_base", "neo4j", "nodes_food.csv"),
        ]
        for csv_path in [p for p in csv_candidates if p]:
            if not os.path.exists(csv_path):
                continue
            try:
                with open(csv_path, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        nama = (row.get("nama_kanonik") or row.get("nama_asli") or row.get("nama_makanan") or "").strip()
                        if not nama or nama.lower() in seen_names:
                            continue
                        # Filter kebersihan dari knowledge_base_clean: jangan rekomendasikan bahan mentah/bumbu/belum teraudit
                        food_role = (row.get("food_role") or "").strip().lower()
                        needs_audit = str(row.get("needs_audit") or "").strip().lower() in ("true", "1", "yes")
                        if food_role in ("raw_dry_ingredient", "condiment_sweetener", "unverified_meal") or needs_audit:
                            continue
                        seen_names.add(nama.lower())

                        def get_val(key_base):
                            for k in [key_base, f"{key_base}:float", f"{key_base}:int"]:
                                if k in row and row[k] is not None and row[k] != "":
                                    try:
                                        return float(row[k])
                                    except ValueError:
                                        pass
                            return 0.0

                        kalori = get_val("energi_kal") or get_val("kalori_kal")
                        karbo = get_val("karbohidrat_g") or get_val("kh_g")
                        protein = get_val("protein_g")
                        lemak = get_val("lemak_g")
                        serat = get_val("serat_g")
                        gula = get_val("gula_g")
                        sodium = get_val("natrium_mg") or get_val("sodium_mg")

                        gi_risk = (row.get("glikemik_risk") or "moderate").lower()
                        gi_val = 25.0 if gi_risk == "low" else (45.0 if gi_risk == "moderate" else 70.0)

                        kat_raw = str(row.get("kategori_spesifik") or row.get("kategori") or "").strip()
                        kat_utama = str(row.get("kategori_utama") or "").strip()
                        if "nasi" in nama.lower() or kat_raw.lower() == "nasi":
                            kat_display = "Makanan Pokok"
                        elif kat_raw and kat_raw != "-":
                            kat_display = kat_raw
                        elif kat_utama:
                            kat_display = kat_utama.split(",")[0].strip()
                        elif protein >= 10.0:
                            kat_display = "Lauk Sumber Protein"
                        elif serat >= 2.0 or "sayur" in nama.lower() or "daun" in nama.lower():
                            kat_display = "Sayuran & Serat"
                        else:
                            kat_display = "Bahan Makanan"

                        default_cara = (
                            "Siap Minum (Sajikan dingin / suhu ruang tanpa tambahan gula)"
                            if (kat_display == "Minuman" or re.search(r"\b(yogurt|yoghurt|susu|kopi|teh|jus|air|smoothie|soda|sirup)\b", nama.lower()))
                            else "Kukus/Rebus"
                        )
                        items.append({
                            "nama": nama,
                            "nama_makanan": nama,
                            "kalori": kalori,
                            "karbohidrat": karbo,
                            "protein": protein,
                            "lemak": lemak,
                            "serat": serat,
                            "gula": gula,
                            "sodium_mg": sodium,
                            "gi": gi_val,
                            "kategori": kat_display,
                            "cara_olah": row.get("cara_olah") or default_cara,
                            "gambar": resolve_food_image(nama)
                        })
            except Exception as e:
                print(f"[Neo4j Manager] Gagal membaca {csv_path}: {e}")

        # 2. Baca nodes_recipe.csv (453 Resep Masakan Nusantara)
        recipe_csv_path = os.path.join(settings.KNOWLEDGE_BASE_DIR, "neo4j", "nodes_recipe.csv")
        if os.path.exists(recipe_csv_path):
            try:
                with open(recipe_csv_path, mode="r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        nama = (row.get("nama_resep") or row.get("nama_resep_clean") or "").strip()
                        if not nama:
                            continue

                        def get_rval(key_base):
                            for k in [key_base, f"{key_base}:float", f"{key_base}:int"]:
                                if k in row and row[k] is not None and row[k] != "":
                                    try:
                                        return float(row[k])
                                    except ValueError:
                                        pass
                            return 0.0

                        kalori = get_rval("energi_kal")
                        karbo = get_rval("karbohidrat_g")
                        protein = get_rval("protein_g")
                        lemak = get_rval("lemak_g")
                        serat = get_rval("serat_g")
                        sodium = get_rval("natrium_mg")

                        gi_risk = (row.get("glikemik_risk") or "moderate").lower()
                        gi_val = 25.0 if gi_risk == "low" else (45.0 if gi_risk == "moderate" else 70.0)

                        items.append({
                            "nama": nama,
                            "nama_makanan": nama,
                            "kalori": kalori,
                            "karbohidrat": karbo,
                            "protein": protein,
                            "lemak": lemak,
                            "serat": serat,
                            "gula": gula,
                            "sodium_mg": sodium,
                            "gi": gi_val,
                            "kategori": "Resep Masakan 3J",
                            "cara_olah": "Kukus/Rebus/Tumis Sehat",
                            "gambar": resolve_food_image(nama)
                        })
            except Exception as e:
                print(f"[Neo4j Manager] Gagal membaca nodes_recipe.csv: {e}")

        self._local_foods_cache = items
        return items

    def _get_fallback_foods_from_dataset(
        self,
        conditions: List[str],
        allergens: List[str],
        limit: int = 8
    ) -> List[Dict[str, Any]]:
        foods = self._load_local_dataset()
        if not foods:
            return [
                {
                    "nama": "Pepes Ikan Mas Daun Kemangi Kukus",
                    "kalori": 180, "karbohidrat": 2.0, "protein": 26.0, "lemak": 7.5,
                    "serat": 1.2, "sodium_mg": 65, "gi": 0, "kategori": "Lauk Protein",
                    "cara_olah": "Kukus"
                },
                {
                    "nama": "Sayur Bening Bayam Oyong Jagung Manis",
                    "kalori": 65, "karbohidrat": 12.0, "protein": 2.8, "lemak": 0.4,
                    "serat": 3.8, "sodium_mg": 45, "gi": 25, "kategori": "Sayuran",
                    "cara_olah": "Rebus"
                },
                {
                    "nama": "Nasi Beras Merah Pulen",
                    "kalori": 145, "karbohidrat": 31.0, "protein": 3.2, "lemak": 1.1,
                    "serat": 4.5, "sodium_mg": 5, "gi": 50, "kategori": "Karbohidrat Kompleks",
                    "cara_olah": "Kukus"
                }
            ]

        return self.balance_staples(foods, allergens, limit, conditions=conditions)

    def find_specific_food(self, query: str, chat_history: List[Any] = None) -> Optional[Dict[str, Any]]:
        """
        Mencari item makanan spesifik dari Neo4j / dataset jika pengguna menanyakan
        kandungan gizi (protein, kalori, karbohidrat, gram, dsb.) secara spesifik.
        """
        q = (query or "").lower().strip()
        # Normalisasi typo umum pada nama makanan Indonesia
        typo_map = {
            "sappi": "sapi",
            "gilong": "giling",
            "buntutt": "buntut",
            "kambng": "kambing",
            "tempee": "tempe",
            "tempeh": "tempe",
            "gule": "gulai",
            "gulee": "gulai",
            "aym": "ayam",
            "ayamm": "ayam",
            "telor": "telur",
            "tlr": "telur",
            "baso": "bakso",
            "sotto": "soto",
            "sotoo": "soto",
            "rendng": "rendang",
            "nassi": "nasi",
            "nsi": "nasi",
            "bayem": "bayam",
            "duren": "durian",
            "kangkng": "kangkung",
            "ikn": "ikan",
        }
        for typo, fix in typo_map.items():
            q = re.sub(rf"\b{typo}\b", fix, q)

        COMMON_FOOD_ALIASES = {
            # Hidangan Olahan Populer & Porsi Lengkap (Diprioritaskan sebelum kata tunggal)
            "nasi padang ayam pop": ["Nasi Padang Ayam Pop", "nasi padang"],
            "nasi padang rendang": ["Nasi Padang Lauk Rendang", "nasi padang"],
            "nasi padang keliling": ["Nasi Padang Keliling (Porsi)", "nasi padang"],
            "nasi padang": ["Nasi Padang Keliling (Porsi)", "Nasi Padang Ayam Pop", "Nasi Padang Lauk Rendang", "nasi padang"],
            "padang": ["Nasi Padang Keliling (Porsi)", "Nasi Padang Ayam Pop", "nasi padang"],
            "ansi padang": ["Nasi Padang Keliling (Porsi)", "Nasi Padang Ayam Pop", "nasi padang"],
            "nasi goreng spesial": ["Nasi Goreng Spesial (Telur + Ayam)", "Nasi Goreng"],
            "nasi goreng tuna": ["Nasi Goreng Tuna", "Nasi Goreng"],
            "nasi goreng shirataki": ["Nasi Goreng Shirataki (Diet)", "Nasi Goreng"],
            "nasi goreng": ["Nasi Goreng"],
            "nasgor": ["Nasi Goreng"],
            "ayam goreng tepung": ["Ayam Goreng"],
            "ayam goreng": ["Ayam Goreng", "ayam, daging"],
            "ayam bakar": ["Ayam Bakar", "ayam, daging"],
            "ayam gulai": ["gulai ayam", "Ayam Gulai"],
            "gulai ayam": ["gulai ayam", "Ayam Gulai"],
            "soto ayam": ["Soto Ayam", "soto ayam"],
            "sop ayam": ["Sup Ayam", "Sop Ayam"],
            "sup ayam": ["Sup Ayam", "Sop Ayam"],
            "ayam krispi": ["Ayam Goreng"],
            "telur dadar": ["Telur Dadar"],
            "telur ceplok": ["Telur Ceplok", "Telur Dadar"],
            "telur rebus": ["Telur Rebus", "telur ayam"],
            "indomie goreng": ["Indomie Mi Goreng", "Indomie, mie goreng", "indomie mi goreng"],
            "indomie mi goreng": ["Indomie Mi Goreng", "Indomie, mie goreng", "indomie mi goreng"],
            "indomie mie goreng": ["Indomie Mi Goreng", "Indomie, mie goreng", "indomie mi goreng"],
            "indomie ayam bawang": ["Indomie Rasa Ayam Bawang", "Indomie, rasa ayam bawang"],
            "indomie soto": ["Indomie, rasa soto mie", "Indomie, soto spesial"],
            "indomie kari ayam": ["Indofood, indomie rasa kari ayam", "Indomie, kari ayam (4 jan 2020)"],
            "indomie": ["Indomie Mi Goreng", "Indomie, mie goreng", "Indomie Rasa Ayam Bawang"],
            "mie goreng": ["Indomie, mie goreng", "Indomie Mi Goreng", "ABC, mie goreng spesial", "mie goreng", "mi goreng"],
            "mi goreng": ["Indomie, mie goreng", "ABC, mie goreng spesial", "mi goreng", "mie goreng"],
            "bihun goreng": ["Bihun goreng instan", "bihun goreng"],
            "yogurt cimory plain": ["Cimory, yogurt plain", "Cimory, yogurt plain thick and creamy"],
            "cimory plain": ["Cimory, yogurt plain", "Cimory, yogurt plain thick and creamy"],
            "yogurt cimory original": ["Cimory, yogurt original", "Cimory, Squeeze Yoghurt Original (ml)"],
            "cimory original": ["Cimory, yogurt original", "Cimory, Squeeze Yoghurt Original (ml)"],
            "yogurt cimory stroberi": ["Cimory, yogurt stroberi", "Cimory, yogurt strawberry", "Cimory, Squeeze Yogurt Strawberry"],
            "cimory stroberi": ["Cimory, yogurt stroberi", "Cimory, yogurt strawberry"],
            "cimory strawberry": ["Cimory, yogurt strawberry", "Cimory, Squeeze Yogurt Strawberry"],
            "cimory blueberry": ["Cimory, yogurt blueberry", "Cimory, Squeeze Yogurt Blueberry"],
            "cimory mango": ["Cimory, yogurt mango", "Cimory, Yogurt Squeeze Mango Sticky Rice"],
            "cimory lychee": ["Cimory, yogurt lychee"],
            "cimory squeeze": ["Cimory, Squeeze Yoghurt Original (ml)", "Cimory, Squeeze Yogurt Blueberry", "Cimory, Squeeze Yogurt Strawberry"],
            "cimory low fat": ["Cimory, yogurt set low fat"],
            "yogurt cimory": ["Cimory, yogurt", "Cimory, yogurt original", "Cimory, yogurt plain", "Cimory, yoghurt"],
            "cimory": ["Cimory, yogurt", "Cimory, yogurt original", "Cimory, yogurt plain", "Cimory, yoghurt"],
            "sop kaki sapi": ["Sop kaki sapi, masakan", "Sop kaki sapi"],
            "sup kaki sapi": ["Sop kaki sapi, masakan", "Sop kaki sapi"],
            "sop buntut": ["Sop buntut, masakan", "Sop Buntut"],
            "sup buntut": ["Sop buntut, masakan", "Sop Buntut"],
            "sop iga sapi": ["Sop Iga Sapi (Bening)"],
            "sop iga": ["Sop Iga Sapi (Bening)"],
            "sop konro": ["Sop konro, masakan", "Sop Konro"],
            "sop saudara": ["Sop saudara, masakan"],
            "sop kambing": ["Sop kambing, masakan"],
            "sop daging sapi": ["Sop daging sapi, masakan", "Sop daging", "Sup daging sapi"],
            "sup daging sapi": ["Sop daging", "Sup daging sapi", "Soto daging"],
            "sop daging": ["Sop daging", "Soto daging"],
            "sup daging": ["Sop daging", "Soto daging"],
            "daging sapi": ["Rendang sapi, masakan", "Empal (daging) goreng", "Sapi, daging, segar"],
            "rendang sapi": ["Rendang sapi, masakan", "Rendang Sapi", "Rumah makan sederhana, Rendang"],
            "rendang": ["Rendang sapi, masakan", "Rendang Sapi", "Rumah makan sederhana, Rendang"],
            "sate taichan": ["Sate Taichan", "sate taichan"],
            "seblak": ["Seblak", "seblak", "Seblak Coet"],
            "sate kambing": ["Sate Kambing", "Kambing, daging, segar"],
            "sate ayam": ["Sate Ayam", "Sate Lilit Ayam"],
            "sate sapi": ["Sate", "Empal (daging) goreng"],
            "sate": ["Sate Ayam", "Sate Kambing", "Sate"],
            "daging kambing": ["Kambing, daging, segar", "Sate Kambing"],
            "kambing": ["Sate Kambing", "Kambing, daging, segar", "Gulai kambing"],
            "kfc": ["KFC, Dada ayam", "KFC, Chicken breast original recipe", "KFC"],
            "dada ayam mentah": ["dada ayam (kulit tidak dimakan)", "dada ayam"],
            "dada ayam rebus": ["dada ayam (kulit tidak dimakan)", "dada ayam"],
            "dada ayam kukus": ["dada ayam (kulit tidak dimakan)", "dada ayam"],
            "dada ayam panggang": ["daging ayam (panggang)", "ayam bakar", "dada ayam"],
            "dada ayam bakar": ["ayam bakar", "dada ayam"],
            "dada ayam goreng": ["dada ayam goreng tanpa pelapis (kulit dimakan)", "ayam goreng"],
            "dada ayam fillet": ["dada ayam (kulit tidak dimakan)", "dada ayam"],
            "dada ayam": ["dada ayam (kulit tidak dimakan)", "dada ayam", "ayam dada", "daging dada ayam", "fillet dada ayam"],
            "dada aym": ["dada ayam", "ayam dada"],
            "aym": ["dada ayam", "ayam, daging", "ayam"],
            "ayam": ["dada ayam", "ayam, daging", "ayam"],
            "telur": ["telur ayam", "telur rebus", "telur"],
            "telor": ["telur ayam", "telur rebus", "telur"],
            "tlr": ["telur ayam", "telur rebus", "telur"],
            "tempe mentah": ["tempe kedelai murni", "tempe, segar", "tempe pasar"],
            "tempe segar": ["tempe kedelai murni", "tempe, segar"],
            "tempe goreng": ["tempe goreng", "tempe pasar goreng", "tempe mendoan"],
            "tempe kukus": ["tempe kukus", "tempe rebus"],
            "tempe rebus": ["tempe kukus", "tempe rebus"],
            "tempe bakar": ["tempe bakar kecap", "sate tempe"],
            "orek tempe": ["orek tempe basah"],
            "tempe orek": ["orek tempe basah"],
            "tempe": ["tempe kedelai murni", "tempe, segar", "tempe goreng", "tempe"],
            "tahu goreng": ["tahu goreng"],
            "tahu mentah": ["tahu, mentah", "tahu putih"],
            "tahu kukus": ["Tahu Kukus", "Tahu Rebus"],
            "tahu rebus": ["Tahu Rebus", "Tahu Kukus"],
            "tahu sutra": ["tahu sutra", "tahu putih"],
            "tahu putih": ["Tahu Kukus", "Tahu Rebus", "Tahu, mentah"],
            "tahu": ["Tahu Kukus", "Tahu Rebus", "Tahu, mentah", "tahu putih", "tahu"],
            "yogurt polos": ["yogurt polos rendah lemak", "yogurt polos", "yogurt"],
            "yogurt": ["yogurt polos rendah lemak", "yogurt polos", "yogurt"],
            "yoghurt": ["yogurt polos rendah lemak", "yogurt polos", "yogurt"],
            "durian": ["durian", "buah durian"],
            "pisang ambon": ["pisang ambon", "pisang"],
            "pisang": ["pisang ambon", "pisang kepok", "pisang"],
            "semangka": ["semangka"],
            "apel": ["apel", "apel malang"],
            "pir": ["pir"],
            "pepaya": ["pepaya"],
            "alpukat": ["alpukat"],
            "brokoli": ["brokoli", "brokoli rebus"],
            "kembang kol": ["kembang kol"],
            "ubi rebus": ["ubi jalar, rebus", "ubi rebus", "ubi jalar"],
            "ubi": ["ubi jalar, rebus", "ubi jalar", "ubi"],
            "air putih": ["air putih", "air mineral"],
            "air mineral": ["air putih", "air mineral"],
            "ikan asin": ["ikan asin", "ikan teri asin"],
            "mie instan": ["mie instan", "mi instan"],
            "mi instan": ["mie instan", "mi instan"],
            "kopi susu": ["kopi susu", "kopi susu kekinian"],
            "labu siam": ["labu siam"],
            "kangkung": ["kangkung"],
            "sawi": ["Sawi, segar", "Sawi Hijau", "Sawi putih / pecai, segar", "sawi"],
            "sawi hijau": ["Sawi Hijau", "Sawi, segar"],
            "sawi putih": ["Sawi putih / pecai, segar", "Sawi, segar"],
            "ikan mas": ["ikan mas"],
            "ikan": ["ikan mas", "ikan nila", "ikan kembung", "ikan"],
            "ikn": ["ikan mas", "ikan nila", "ikan kembung", "ikan"],
            "pepes ikan": ["pepes ikan", "ikan mas"],
            "nasi merah": ["Beras merah, Nasi", "nasi merah"],
            "beras merah": ["Beras merah, Nasi", "nasi merah"],
            "nsi mrh": ["Beras merah, Nasi", "nasi merah"],
            "nasi putih": ["Nasi Putih", "Nasi"],
            "nasi biasa": ["Nasi Putih", "Nasi"],
            "nsi": ["Nasi Putih", "Nasi"],
            "nasi": ["Nasi Putih", "Nasi"],
            "nasi uduk": ["Nasi Uduk", "Nasi"],
            "nsi uduk": ["Nasi Uduk", "Nasi"],
            "nasi lemak": ["Nasi Uduk", "Nasi Putih"],
            "nasi kuning": ["Nasi Kuning"],
            "tahu gejrot": ["Tahu Gejrot", "tahu"],
            "tahu gjrot": ["Tahu Gejrot", "tahu"],
            "bayam": ["bayam, segar", "bayam"],
            "oyong": ["gambas (oyong)", "oyong"],
            "gambas": ["gambas (oyong)", "gambas"],
            "buncis": ["buncis, segar", "buncis"],
            "wortel": ["wortel, segar", "wortel"],
            "apel": ["apel, segar", "apel"],
            "pepaya": ["pepaya muda", "pepaya"],
            "jambu": ["Jambu biji", "Jambu air", "Jambu Kristal"],
            "nanas": ["Nanas, segar", "Potongan Nanas"],
            "oatmeal": ["havermut", "oatmeal"],
            "kentang": ["kentang rebus", "kentang"],
            "jagung": ["Jagung kuning pipil, rebus", "Jagung muda, rebus", "jagung rebus", "jagung"],
            "jagung rebus": ["Jagung kuning pipil, rebus", "Jagung muda, rebus"],
            "ubi": ["ubi rebus", "ubi jalar", "ubi"],
            "singkong": ["Ketela pohon/ singkong kukus", "singkong"],
        }

        # 0b. Deteksi umum makanan/minuman yang BELUM tersedia di dataset (bukan cuma nasi bakar, tapi semua hidangan yang 0 hasil di database!)
        foods = self._load_local_dataset()
        DISH_BASES = {
            "nasi", "mie", "mi", "bihun", "kwetiau", "sate", "soto", "bakso", "sop", "sup",
            "bubur", "lontong", "ketupat", "rendang", "gulai", "opor", "rawon", "pempek",
            "siomay", "batagor", "martabak", "seblak", "dimsum", "sushi", "ramen", "udon",
            "pasta", "pizza", "burger", "kebab", "roti", "kue", "bolu", "brownies", "donat",
            "cromboloni", "croissant", "boba", "kopi", "teh", "jus", "es", "yogurt", "yoghurt"
        }
        NON_MODIFIERS = {
            "ini", "itu", "yang", "dan", "atau", "untuk", "buat", "pada", "dari", "ke", "di",
            "apa", "apakah", "berapa", "gimana", "bagaimana", "kenapa", "boleh", "bisa", "aman",
            "sehat", "bagus", "cocok", "baik", "buruk", "bahaya", "harus", "perlu", "wajib",
            "hari", "pagi", "siang", "sore", "malam", "besok", "kemarin", "minggu", "bulan",
            "saya", "aku", "gue", "gw", "anda", "kamu", "kita", "kami", "orang", "pasien",
            "banyak", "sedikit", "porsi", "piring", "mangkok", "gelas", "cup", "gram", "kkal",
            "kalori", "makro", "protein", "karbo", "karbohidrat", "lemak", "gula", "serat",
            "biasa", "aja", "saja", "dong", "nih", "ya", "kah", "lah", "kan", "nya", "satu", "dua",
            "ada", "ngga", "nggak", "gak", "ga", "tidak", "tak", "belum", "sudah", "udah", "bukan",
            "sama", "bersama", "dengan", "pakai", "pake", "tanpa", "kalau", "kalo", "jika", "bila",
            "mau", "ingin", "pengen", "suka", "coba", "tolong", "kasih", "minta", "cari", "tanya",
            "jelasin", "makan", "minum", "konsumsi", "masak", "bikin", "menu", "resep", "saran",
            "sih", "kok", "deh", "yah", "loh", "enak", "segar",
            "bumbu", "sambal", "kuah", "saos", "saus", "pakai", "pake", "dengan", "plus", "atau", "pecel"
        }

        is_safety_q = any(k in q for k in ["aman", "boleh", "alergi", "pantangan", "bahaya"])
        # Cek 1: Frasa 2-kata <base> <modifier> (misal "nasi bakar", "nasi liwet", "sate taichan", "es boba")
        q_tokens = re.findall(r"[a-zA-Z]+", q)
        for idx in range(len(q_tokens) - 1):
            if is_safety_q:
                break
            w1, w2 = q_tokens[idx], q_tokens[idx + 1]
            if w1 in DISH_BASES and w2 not in NON_MODIFIERS and w2 not in DISH_BASES and len(w2) >= 3:
                phrase = f"{w1} {w2}"
                # Lewati jika frasa sudah punya alias resmi atau memang ada item yang cocok di dataset
                if phrase in COMMON_FOOD_ALIASES:
                    continue
                has_exact = any(re.search(rf"\b{re.escape(phrase)}\b", (f.get("nama") or "").lower()) for f in foods)
                if not has_exact:
                    base_alts = [
                        f.get("nama") for f in foods
                        if re.search(rf"\b{re.escape(w1)}\b", (f.get("nama") or "").lower())
                    ][:3]
                    return {
                        "nama": f"{phrase.title()} (Belum Tersedia di Dataset)",
                        "nama_makanan": phrase.title(),
                        "not_found_item": phrase,
                        "available_alternatives": base_alts or ["Nasi Putih", "Nasi Merah", "Pepes Ikan Mas"],
                        "kalori": 0,
                        "protein": 0,
                        "karbohidrat": 0,
                        "lemak": 0,
                        "gi": None,
                        "cara_olah": "Pilih varian makanan yang tersedia di database PrediaBeat.",
                    }

        # Cek 2: Hidangan tunggal khas yang tidak ada sama sekali di dataset (misal "seblak", "cromboloni", "boba", "risol")
        SINGLE_MISSING_CHECK = [
            "seblak", "cromboloni", "takoyaki", "okonomiyaki", "gyoza",
            "topokki", "tteokbokki", "bibimbap", "risol", "risoles",
            "cilok", "cireng", "batagor", "siomay"
        ]
        for single_dish in SINGLE_MISSING_CHECK:
            if re.search(rf"\b{re.escape(single_dish)}\b", q, re.IGNORECASE):
                has_single = any(single_dish in (f.get("nama") or "").lower() for f in foods)
                if not has_single:
                    return {
                        "nama": f"{single_dish.title()} (Belum Tersedia di Dataset)",
                        "nama_makanan": single_dish.title(),
                        "not_found_item": single_dish,
                        "available_alternatives": ["Nasi Beras Merah Pulen", "Sup Ayam Kampung", "Tahu Kukus"],
                        "kalori": 0,
                        "protein": 0,
                        "karbohidrat": 0,
                        "lemak": 0,
                        "gi": None,
                        "cara_olah": "Pilih varian makanan yang tersedia di database PrediaBeat.",
                    }

        # 1. PRIORITAS UTAMA: Cari kecocokan frasa makanan langsung di query pasien saat ini!
        # Deteksi negasi/koreksi pasien: contoh 'itu mah nasi putih bukan nasi padang' -> abaikan 'nasi putih'
        negated_terms = set()
        for neg_match in re.finditer(r"(?:bukan|jangan|jgn|jg|tanpa|gak|ga|nggak|ngga|tidak|tdk|hindari|bukanlah|itu mah|itu kan)\s+([a-zA-Z\s]{2,30}?)(?=\s+(?:tapi|melainkan|tetapi|sm|sama|dan)|[,.;!?]|$)", q, re.IGNORECASE):
            neg_chunk = neg_match.group(1).strip()
            for ak in COMMON_FOOD_ALIASES.keys():
                if ak in neg_chunk:
                    negated_terms.add(ak)

        search_terms = []
        for alias_key in sorted(COMMON_FOOD_ALIASES.keys(), key=len, reverse=True):
            if alias_key in negated_terms:
                continue
            # Gunakan regex word-boundary agar kata seperti "ikan" TIDAK cocok di dalam "pendidikan" atau "bisikan"
            pattern = rf"\b{re.escape(alias_key)}\b"
            if re.search(pattern, q, re.IGNORECASE) and alias_key not in search_terms:
                search_terms.append(alias_key)

        # Jika hanya cocok alias generik / pendek sementara query punya frasa lebih spesifik di dataset
        # (misal 'ayam bakar taliwang' > 'ayam bakar', 'ikan bawal' > 'ikan', 'bihun rasa soto ayam' > 'ayam'),
        # prioritaskan kecocokan multi-kata langsung di dataset!
        max_alias_words = max((len(st.split()) for st in search_terms), default=0) if search_terms else 0
        if search_terms:
            q_stripped = re.sub(
                r"^(?:halo\s+)?(?:berapa\s+(?:kalori|makro|protein|karbo(?:hidrat)?|lemak|gula|serat|nilai\s+gizi|kandungan\s+gizi)\s+(?:dari|pada)?|apakah\s+(?:saya\s+)?(?:boleh|bisa|aman)\s+(?:makan|konsumsi)\s+|boleh\s+(?:gak|tidak|kah)?\s*(?:makan|konsumsi)\s+|cek\s+(?:kalori|makro|gizi)\s+)",
                "",
                q
            ).strip()
            stop_q_pre = {
                "berapa", "kalori", "makro", "nilai", "kandungan", "nutrisi", "gizi", "dari", "pada", "dalam", "untuk", "buat",
                "apakah", "boleh", "bisa", "aman", "sehat", "makan", "dimakan", "konsumsi", "saya", "aku",
                "kamu", "anda", "yang", "dan", "atau", "ini", "itu", "ada", "ngga", "tidak", "gak", "kah",
                "cek", "info", "tolong", "dong", "ya", "nih", "sih", "tentang", "seputar", "menu", "makanan"
            }
            tokens_pre = [t.replace("yoghurt", "yogurt") for t in re.findall(r"[a-zA-Z0-9]+", q_stripped or q) if len(t) >= 3 and t not in stop_q_pre and t not in negated_terms]
            if len(tokens_pre) >= 2 and len(tokens_pre) > max_alias_words:
                phrase_pre = " ".join(tokens_pre)
                best_pre = None
                best_pre_score = (9999, 9999)
                for f in foods:
                    fn = (f.get("nama") or "").lower().strip().replace("yoghurt", "yogurt")
                    if not fn:
                        continue
                    if fn == phrase_pre:
                        sc = (0, len(fn))
                    elif re.search(rf"\b{re.escape(phrase_pre)}\b", fn):
                        sc = (1, len(fn))
                    elif all(re.search(rf"\b{re.escape(t)}\b", fn) for t in tokens_pre):
                        sc = (2, len(fn))
                    else:
                        continue
                    if sc < best_pre_score:
                        best_pre_score = sc
                        best_pre = f
                if best_pre:
                    fn_disp = best_pre.get("nama", "")
                    return {
                        "nama": fn_disp,
                        "nama_makanan": fn_disp,
                        "kalori": best_pre.get("kalori", 0),
                        "karbohidrat": best_pre.get("karbohidrat", 0),
                        "protein": best_pre.get("protein", 0),
                        "lemak": best_pre.get("lemak", 0),
                        "serat": best_pre.get("serat", 0),
                        "gula": best_pre.get("gula", 0),
                        "sodium_mg": best_pre.get("sodium_mg", 0),
                        "gi": best_pre.get("gi"),
                        "kategori": best_pre.get("kategori", "Bahan Makanan"),
                        "cara_olah": best_pre.get("cara_olah", "Kukus/Rebus"),
                        "gambar": resolve_food_image(fn_disp),
                    }

        # 2. HANYA JIKA TIDAK ADA MAKANAN DI QUERY, periksa apakah ini follow-up atau pertanyaan profil/tubuh murni
        if not search_terms:
            # Cegah follow-up jika pertanyaan saat ini berkaitan dengan tubuh / profil medis (tensi, gula darah, berat badan)
            is_medical_body_query = any(k in q for k in [
                "berat badan", "tinggi", "bb", "tb", "bmi", "usia", "umur",
                "gula darah", "hba1c", "kolesterol", "tensi", "tekanan darah",
                "alergi", "pantangan", "lingkar pinggang", "profil", "makan berapa kali", "jadwal",
                "sehat", "ideal", "apakah sehat", "apakah ideal", "normal"
            ]) and not any(k in q for k in ["makan", "protein", "kalori", "karbo", "lemak", "gizi"])
            if is_medical_body_query:
                return None

            food_nutri_keywords = ["protein", "kalori", "gram", "karbo", "lemak", "gi", "gizi", "nutrisi", "takaran", "kandungan", "gula", "serat"]
            is_follow_up = (
                any(q.startswith(k) for k in [
                    "berapa gram", "berapa banyak", "berapa kalori", "berapa protein", "berapa jumlah", 
                    "berapa lemak", "berapa karbo", "berapa gi", "berapa nya", "berapa protein nya", 
                    "berapa proteinnya", "berapa kalorinya", "kalau proteinnya", "kalau kalorinya",
                    "bagaimana proteinnya", "gimana kalorinya", "kandungan gizinya", "gizinya apa"
                ])
                or (q.startswith("berapa") and any(w in q for w in food_nutri_keywords))
                or q in [
                    "berapa?", "berapa gram?", "berapa banyak?", "berapa kalori?", "berapa protein?", 
                    "berapa protein nya?", "berapa proteinnya?", "berapa kalorinya?", "berapa karbonya?", 
                    "berapa lemaknya?", "protein nya?", "proteinnya?", "kalorinya?", "kandungannya?"
                ]
                or any(k in q for k in ["protein nya", "proteinnya", "kalorinya", "karbonya", "lemaknya", "kandungannya"])
            )
            if is_follow_up and chat_history and not any(w in q for w in ["air", "ikan", "mie", "mi ", "kopi", "teh", "nasi", "tahu", "tempe", "ayam", "buah", "susu"]):
                # Periksa dari pesan paling akhir mundur ke belakang
                for turn in reversed(chat_history):
                    text = (turn.content if hasattr(turn, "content") else turn.get("content", "")).lower()
                    for alias_key in sorted(COMMON_FOOD_ALIASES.keys(), key=len, reverse=True):
                        pattern = rf"\b{re.escape(alias_key)}\b"
                        if re.search(pattern, text, re.IGNORECASE):
                            search_terms.append(alias_key)
                            break
                    if search_terms:
                        break

            # 2.5. Pencarian langsung ke seluruh 6.249+ item dataset (agar makanan seperti 'martabak india', 'yangko', 'gendar goreng', dan follow-up varian rasa selalu ketemu!)
            if not search_terms:
                q_norm = q
                for typo, norm in [
                    (r"\b(strawbery|strobery|stoberi|stroberi)\b", "strawberry"),
                    (r"\bbluberi\b", "blueberry"),
                    (r"\bvanila\b", "vanilla"),
                    (r"\bleci\b", "lychee"),
                ]:
                    q_norm = re.sub(typo, norm, q_norm)

                stop_q = {
                    "berapa", "kalori", "makro", "protein", "karbo", "karbohidrat", "lemak", "gula", "serat",
                    "gizi", "nilai", "kandungan", "nutrisi", "dari", "pada", "dalam", "untuk", "buat",
                    "apakah", "boleh", "bisa", "aman", "sehat", "makan", "dimakan", "konsumsi", "saya", "aku",
                    "kamu", "anda", "yang", "dan", "atau", "ini", "itu", "ada", "ngga", "tidak", "gak", "kah",
                    "cek", "info", "tolong", "dong", "ya", "nih", "sih", "tentang", "seputar", "menu", "makanan",
                    "rasa", "varian", "kalau", "kalo", "nah", "nya"
                }
                tokens_q = [t for t in re.findall(r"[a-zA-Z0-9]+", q_norm) if len(t) >= 3 and t not in stop_q and t not in negated_terms]

                # Follow-up varian rasa/merk ("yang rasa strawbery?") -> gabungkan dengan subjek makanan/merk di chat_history!
                is_variant_followup = bool(re.match(r"^(?:kalau |kalo |nah )?(?:yang )?(?:rasa|varian|merk|merek|ukuran)\b", q))
                if is_variant_followup and chat_history and tokens_q:
                    prev_tokens = []
                    for turn in reversed(chat_history[-4:]):
                        t_txt = (turn.content if hasattr(turn, "content") else turn.get("content", "")).lower()
                        for brand_kw in ["cimory", "biokul", "bio kul", "greenfields", "activia", "yoyic", "yoforia", "yummy", "yogurt", "yoghurt", "susu", "teh", "kopi", "jus"]:
                            if re.search(rf"\b{re.escape(brand_kw)}\b", t_txt):
                                prev_tokens.extend(brand_kw.split())
                        if prev_tokens:
                            break
                    if prev_tokens:
                        tokens_q = list(dict.fromkeys(prev_tokens + tokens_q))

                if tokens_q:
                    phrase_q = " ".join(tokens_q)
                    best_direct = None
                    best_score = (9999, 9999)
                    for f in foods:
                        fn = (f.get("nama") or "").lower().strip()
                        if not fn:
                            continue
                        if fn == phrase_q:
                            score = (0, len(fn))
                        elif len(phrase_q) >= 4 and re.search(rf"\b{re.escape(phrase_q)}\b", fn):
                            score = (1, len(fn))
                        elif all(re.search(rf"\b{re.escape(t)}\b", fn) for t in tokens_q):
                            score = (2, len(fn))
                        elif len(tokens_q) >= 2 and sum(1 for t in tokens_q if re.search(rf"\b{re.escape(t)}\b", fn)) >= 2:
                            matched_cnt = sum(1 for t in tokens_q if re.search(rf"\b{re.escape(t)}\b", fn))
                            score = (3 + (len(tokens_q) - matched_cnt), len(fn))
                        else:
                            continue
                        if score < best_score:
                            best_score = score
                            best_direct = f
                    if best_direct:
                        fn_disp = best_direct.get("nama", "")
                        return {
                            "nama": fn_disp,
                            "nama_makanan": fn_disp,
                            "kalori": best_direct.get("kalori", 0),
                            "karbohidrat": best_direct.get("karbohidrat", 0),
                            "protein": best_direct.get("protein", 0),
                            "lemak": best_direct.get("lemak", 0),
                            "serat": best_direct.get("serat", 0),
                            "gula": best_direct.get("gula", 0),
                            "sodium_mg": best_direct.get("sodium_mg", 0),
                            "gi": best_direct.get("gi"),
                            "kategori": best_direct.get("kategori", "Bahan Makanan"),
                            "cara_olah": best_direct.get("cara_olah", "Kukus/Rebus"),
                            "gambar": resolve_food_image(fn_disp),
                        }

        if not search_terms:
            return None

        is_generic_sate = (
            "sate" in search_terms
            and not any(sp in q for sp in ["sate ayam", "sate kambing", "sate sapi", "sate lilit", "sate bandeng", "sate taichan", "sate padang", "sate tempe", "sate pusut", "sate penyu"])
        )
        is_generic_cimory = (
            ("yogurt cimory" in search_terms or "cimory" in search_terms)
            and not any(v in q for v in ["plain", "original", "stroberi", "strawberry", "blueberry", "mango", "lychee", "markisa", "mixed", "squeeze", "low fat", "set", "thick"])
        )

        def rank_food_match(item_name: str, target_keyword: str) -> tuple:
            lower = str(item_name or "").lower()
            tk = str(target_keyword or "").lower()

            # Cegah keripik / kerupuk / olahan kering terpilih jika user tidak menanyakannya
            if any(bad in lower for bad in ["keripik", "kerupik", "kerupuk", "kering"]) and not any(bad in tk for bad in ["keripik", "kerupik", "kerupuk", "kering"]):
                return (9999, len(lower))

            # Cegah sagu rendang mengalahkan rendang sapi, dan bihun mengalahkan mie goreng
            if "rendang" in tk and "sagu" in lower and "sagu" not in tk:
                return (9999, len(lower))
            if ("mie" in tk or "mi goreng" in tk) and "bihun" in lower and "bihun" not in tk:
                return (9999, len(lower))

            # Prioritas Pengolahan Spesifik (Mentah vs Goreng vs Kukus/Rebus)
            if "goreng" in tk:
                if "goreng" in lower and not any(bad in lower for bad in ["kering", "keripik", "kerupik", "kerupuk", "tepung", "kulit"]):
                    return (-10, len(lower))
                if "goreng" in lower:
                    return (-8, len(lower))
                return (999, len(lower))
            elif any(m in tk for m in ["mentah", "segar", "murni"]):
                if any(m in lower for m in ["mentah", "segar", "murni"]) and not any(bad in lower for bad in ["goreng", "keripik", "kerupik", "kerupuk"]):
                    return (-10, len(lower))
                if "goreng" in lower:
                    return (999, len(lower))
            elif any(m in tk for m in ["kukus", "rebus"]):
                if any(m in lower for m in ["kukus", "rebus"]) and "goreng" not in lower:
                    return (-10, len(lower))
                if "goreng" in lower:
                    return (999, len(lower))

            # Cegah kontaminasi silang (Cross-contamination prevention: Ayam vs Telur)
            if any(k in tk for k in ["ayam", "dada", "unggas"]) and "telur" in lower and "telur" not in tk:
                return (9999, len(lower))
            if any(k in tk for k in ["telur", "telor"]) and ("dada ayam" in lower or ("ayam" in lower and "dada" in lower)):
                return (9999, len(lower))

            # Cegah kontaminasi silang Nasi Padang vs Nasi Putih biasa
            if "padang" in tk and "padang" not in lower:
                return (9999, len(lower))
            if "padang" in tk and "padang" in lower:
                return (-2, len(lower))

            # Prioritas -2: Cocok persis (Exact match)
            if lower == tk or lower == f"{tk}, segar" or lower == f"{tk}, mentah":
                return (-2, len(lower))

            # Prioritas -1: Prefix match
            if lower.startswith(tk) or f" {tk}" in lower:
                return (-1, len(lower))
            
            # Prioritas 0: Cocok persis makanan olahan / bentuk sehat standar
            if tk in ["nasi goreng", "nasgor"] and "nasi goreng" in lower:
                return (0, len(lower))
            if tk in ["ayam goreng"] and "ayam goreng" in lower:
                return (0, len(lower))
            if tk in ["ayam bakar"] and "ayam bakar" in lower:
                return (0, len(lower))
            if tk in ["telur dadar"] and "telur dadar" in lower:
                return (0, len(lower))
            if tk in ["dada ayam"] and "dada ayam" in lower:
                return (0, len(lower))

            is_pure_tofu = tk in ["tahu", "tahu putih", "tahu kukus"] and lower in ["tahu kukus", "tahu rebus", "tahu, mentah", "tahu"]
            is_pure_skinless_chicken = "tanpa kulit" in lower
            is_unwanted_derivative = any(bad in lower for bad in ["kembang tahu", "moon", "ampas", "babi", "minyak", "goreng", "jelantah"])

            prio = 0 if (is_pure_tofu or is_pure_skinless_chicken) else (9 if is_unwanted_derivative else 1)
            return (prio, len(lower))

        def apply_portion_scaling(matched_item: dict, user_q: str) -> dict:
            if not matched_item:
                return matched_item

            item_copy = dict(matched_item)
            f_name_lower = str(item_copy.get("nama") or "").lower()

            is_piring = any(p in user_q for p in ["piring", "sepiring", "1 piring", "porsi", "seporsi", "1 porsi"])
            is_potong = any(p in user_q for p in ["potong", "sepotong", "1 potong"])
            is_butir = any(p in user_q for p in ["butir", "sebutir", "1 butir"])

            qty = 1
            m_qty = re.search(r'(?<!/)\b(\d+)\s*(?:butir|potong|piring|buah|mangkok|porsi)\b', user_q)
            if not m_qty:
                m_qty = re.search(r'(?<!/)\b(\d+)\b(?!\s*/)', user_q)
            if m_qty:
                try:
                    val = int(m_qty.group(1))
                    if 1 <= val <= 10:
                        qty = val
                except ValueError:
                    pass

            if "dada ayam" in f_name_lower or "dada ayam" in user_q:
                is_goreng = "goreng" in f_name_lower or "goreng" in user_q
                is_mentah = "mentah" in f_name_lower or "mentah" in user_q or "fillet" in f_name_lower or "fillet" in user_q
                if is_goreng:
                    item_copy["nama"] = "Dada Ayam Goreng"
                    item_copy["nama_makanan"] = "Dada Ayam Goreng"
                    item_copy["porsi_label"] = f"{qty} Potong Dada Ayam Goreng (~{qty * 100} gram)" if qty > 1 else "1 Potong Dada Ayam Goreng (~100 gram)"
                    item_copy["kalori"] = 216 * qty
                    item_copy["protein"] = round(31.7 * qty, 1)
                    item_copy["karbohidrat"] = 0
                    item_copy["lemak"] = round(9.1 * qty, 1)
                    item_copy["gi"] = 0
                    item_copy["cara_olah"] = "Goreng minyak (Disarankan batasi agar lemak jenuh tidak menurunkan sensitivitas insulin)"
                    item_copy["alasan_klinis"] = "Dada ayam goreng mengandung kalori dan lemak lebih tinggi (~9.1g lemak per 100g) dibandingkan dada ayam kukus/rebus akibat serapan minyak."
                elif is_mentah:
                    item_copy["nama"] = "Dada Ayam Mentah Fillet"
                    item_copy["nama_makanan"] = "Dada Ayam Mentah Fillet"
                    item_copy["porsi_label"] = f"{qty} Potong Dada Ayam Mentah Fillet (~{qty * 100} gram)" if qty > 1 else "1 Potong Dada Ayam Mentah Fillet (~100 gram)"
                    item_copy["kalori"] = 120 * qty
                    item_copy["protein"] = round(26.0 * qty, 1)
                    item_copy["karbohidrat"] = 0
                    item_copy["lemak"] = round(1.5 * qty, 1)
                    item_copy["gi"] = 0
                    item_copy["cara_olah"] = "Mentah segar (Wajib dimasak hingga matang sempurna sebelum dikonsumsi)"
                    item_copy["alasan_klinis"] = "Dada ayam fillet mentah tanpa kulit sangat rendah lemak (hanya ~1.5g) dan padat protein berkualitas tinggi."
                else:
                    item_copy["nama"] = "Dada Ayam Rebus/Kukus"
                    item_copy["nama_makanan"] = "Dada Ayam Rebus/Kukus"
                    item_copy["porsi_label"] = f"{qty} Potong Dada Ayam Rebus/Kukus (~{qty * 100} gram)" if qty > 1 else "1 Potong Dada Ayam (~100 gram)"
                    item_copy["kalori"] = 165 * qty
                    item_copy["protein"] = round(31.0 * qty, 1)
                    item_copy["karbohidrat"] = 0
                    item_copy["lemak"] = round(3.6 * qty, 1)
                    item_copy["gi"] = 0
                    item_copy["cara_olah"] = "Kukus/Panggang tanpa kulit dan tanpa minyak jelantah"
                    item_copy["alasan_klinis"] = "Dada ayam tanpa kulit merupakan sumber protein murni berkualitas tinggi (lean protein) bebas karbohidrat dan sangat ramah respon insulin."
            elif "tempe" in f_name_lower or "tempe" in user_q:
                is_goreng = "goreng" in f_name_lower or "goreng" in user_q or "mendoan" in f_name_lower
                is_mentah = "mentah" in f_name_lower or "mentah" in user_q or "murni" in f_name_lower or "segar" in f_name_lower
                if is_goreng:
                    item_copy["nama"] = "Tempe Goreng"
                    item_copy["nama_makanan"] = "Tempe Goreng"
                    unit_gram = 50 if is_potong else 100
                    scale = (unit_gram / 100.0) * qty
                    item_copy["porsi_label"] = f"{qty} Potong Tempe Goreng (~{qty * 50}g)" if is_potong else f"Tempe Goreng (~{qty * 100}g)"
                    item_copy["kalori"] = round(236 * scale)
                    item_copy["protein"] = round(11.3 * scale * (100/50) if is_potong else 11.3 * qty, 1)
                    item_copy["karbohidrat"] = round(10.1 * scale, 1)
                    item_copy["lemak"] = round(14.0 * scale, 1)
                    item_copy["gi"] = 45
                    item_copy["cara_olah"] = "Digoreng (Minyak meningkatkan lemak total & beban inflamasi)"
                    item_copy["alasan_klinis"] = "Tempe goreng menyerap minyak cukup tinggi sehingga lemaknya melonjak menjadi ~11-14g. Untuk menjaga kestabilan glukosa, batasi frekuensi gorengan dan utamakan tempe kukus/bacem tanpa gula."
                elif is_mentah:
                    item_copy["nama"] = "Tempe Mentah (Segar)"
                    item_copy["nama_makanan"] = "Tempe Mentah (Segar)"
                    unit_gram = 50 if is_potong else 100
                    scale = (unit_gram / 100.0) * qty
                    item_copy["porsi_label"] = f"{qty} Potong Tempe Mentah / Segar (~{qty * 50}g)" if is_potong else f"Tempe Mentah Kedelai Murni (~{qty * 100}g)"
                    item_copy["kalori"] = round(201 * scale)
                    item_copy["protein"] = round(20.8 * scale, 1)
                    item_copy["karbohidrat"] = round(13.5 * scale, 1)
                    item_copy["lemak"] = round(8.8 * scale, 1)
                    item_copy["gi"] = 30
                    item_copy["cara_olah"] = "Segar/Mentah (Olah dengan dikukus, pepes, atau direbus)"
                    item_copy["alasan_klinis"] = "Tempe kedelai murni kaya protein nabati, isoflavon, dan serat pangan prebiotik yang memperlambat laju penyerapan gula darah."
                else:
                    item_copy["nama"] = "Tempe Kukus"
                    item_copy["nama_makanan"] = "Tempe Kukus"
                    unit_gram = 50 if is_potong else 100
                    scale = (unit_gram / 100.0) * qty
                    item_copy["porsi_label"] = f"{qty} Potong Tempe Kukus (~{qty * 50}g)" if is_potong else f"Tempe Kukus (~{qty * 100}g)"
                    item_copy["kalori"] = round(96 * scale)
                    item_copy["protein"] = round(9.5 * scale, 1)
                    item_copy["karbohidrat"] = round(4.7 * scale, 1)
                    item_copy["lemak"] = round(4.3 * scale, 1)
                    item_copy["lemak"] = round(4.3 * scale, 1)
                    item_copy["gi"] = 25
                    item_copy["cara_olah"] = "Kukus/Rebus ramah respon insulin"
                    item_copy["alasan_klinis"] = "Tempe kukus sangat ideal bagi penderita prediabetes karena rendah lemak (hanya ~4.3g) dan bebas minyak jelantah."
            elif ("yogurt" in f_name_lower or "yoghurt" in f_name_lower) and "cimory" not in f_name_lower and "cimory" not in user_q:
                item_copy["porsi_label"] = f"{qty} Cup Yogurt Rendah Lemak (~{qty * 150} gram)" if qty > 1 else "1 Cup Yogurt Rendah Lemak (~150 gram)"
                item_copy["kalori"] = 95 * qty
                item_copy["protein"] = round(8.0 * qty, 1)
                item_copy["karbohidrat"] = round(10.5 * qty, 1)
                item_copy["lemak"] = round(2.3 * qty, 1)
                item_copy["gi"] = 28
                item_copy["cara_olah"] = "Konsumsi langsung tanpa sirup gula atau kental manis"
                item_copy["alasan_klinis"] = "Yogurt plain rendah lemak kaya probiotik untuk kesehatan mikrobiota usus dan asam laktat yang membantu memperlambat pengosongan lambung serta meredam lonjakan glukosa."
            elif "nasi padang" in f_name_lower or "padang" in f_name_lower or "padang" in user_q:
                item_copy["porsi_label"] = f"{qty} Porsi Nasi Padang (~{qty * 350} gram)" if qty > 1 else "1 Porsi Nasi Padang (~350 gram)"
                item_copy["kalori"] = 580 * qty
                item_copy["protein"] = 26 * qty
                item_copy["karbohidrat"] = 65 * qty
                item_copy["lemak"] = 22 * qty
                item_copy["gi"] = 68
                item_copy["cara_olah"] = "Kombinasi nasi putih, lauk olahan rempah/santan, dan sayur daun singkong"
                item_copy["alasan_klinis"] = "Nasi Padang boleh dikonsumsi penderita prediabetes dengan strategi 3J: minta 1/2 porsi nasi, pilih lauk ayam pop atau ikan bakar, perbanyak sayur daun singkong tanpa kuah santan kental, dan santap serat-protein sebelum nasi."
            elif "nasi goreng" in f_name_lower or "nasgor" in f_name_lower:
                item_copy["porsi_label"] = f"{qty} Piring Standar (~{qty * 280} gram)" if qty > 1 else "1 Piring Standar (~280 gram)"
                item_copy["kalori"] = 420 * qty
                item_copy["protein"] = 12 * qty
                item_copy["karbohidrat"] = 55 * qty
                item_copy["lemak"] = 15 * qty
                item_copy["gi"] = 58
                item_copy["cara_olah"] = "Digoreng dengan minyak & kecap manis (Batasi porsi & dampingi sayur)"
                item_copy["alasan_klinis"] = "Nasi goreng diolah dengan minyak dan kecap manis, sehingga 1 piring wajar mengandung sekitar ~420 kkal dengan GI sedang. Disarankan kontrol porsi."
            elif "telur" in f_name_lower:
                if "dadar" in f_name_lower or "ceplok" in f_name_lower or "telur dadar" in user_q or "telur ceplok" in user_q:
                    item_copy["porsi_label"] = f"{qty} Butir Telur Dadar/Ceplok" if qty > 1 else "1 Butir Telur Dadar/Ceplok"
                    item_copy["kalori"] = 110 * qty
                    item_copy["protein"] = round(6.5 * qty, 1)
                    item_copy["karbohidrat"] = round(0.8 * qty, 1)
                    item_copy["lemak"] = round(9.0 * qty, 1)
                else:
                    item_copy["porsi_label"] = f"{qty} Butir Telur Rebus" if qty > 1 else "1 Butir Telur Rebus"
                    item_copy["kalori"] = 78 * qty
                    item_copy["protein"] = round(6.3 * qty, 1)
                    item_copy["karbohidrat"] = round(0.6 * qty, 1)
                    item_copy["lemak"] = round(5.3 * qty, 1)
            elif "tempe" in f_name_lower and (is_potong or qty > 1):
                item_copy["porsi_label"] = f"{qty} Potong Tempe Sedang (~{qty * 50}g)"
                item_copy["kalori"] = 75 * qty
                item_copy["protein"] = round(7.0 * qty, 1)
                item_copy["karbohidrat"] = round(4.0 * qty, 1)
                item_copy["lemak"] = round(3.5 * qty, 1)
            elif "tahu" in f_name_lower and (is_potong or qty > 1):
                item_copy["porsi_label"] = f"{qty} Potong Tahu Kukus (~{qty * 50}g)"
                item_copy["kalori"] = 40 * qty
                item_copy["protein"] = round(4.0 * qty, 1)
                item_copy["karbohidrat"] = round(1.0 * qty, 1)

            if any(k in user_q for k in ["air putih", "air mineral", "air matang"]):
                item_copy["nama"] = "Air Putih / Air Mineral"
                item_copy["nama_makanan"] = "Air Putih / Air Mineral"
                item_copy["porsi_label"] = "Air Putih (0 kkal — bebas gula)"
                item_copy["kalori"] = 0
                item_copy["protein"] = 0
                item_copy["karbohidrat"] = 0
                item_copy["lemak"] = 0
                item_copy["gula"] = 0
                item_copy["gi"] = 0
                item_copy["kategori"] = "Minuman"
                item_copy["cara_olah"] = "Siap Minum (Bebas kalori & aman dikonsumsi setiap hari)"
                item_copy["alasan_klinis"] = "Air putih 0 kalori dan 0 gula, sangat dianjurkan untuk hidrasi optimal dan membantu metabolisme glukosa."
            elif "ikan asin" in user_q:
                item_copy["nama"] = "Ikan Asin"
                item_copy["nama_makanan"] = "Ikan Asin"
                item_copy["porsi_label"] = "Ikan Asin (per 100g)"
                item_copy["kalori"] = 193
                item_copy["protein"] = 42.0
                item_copy["karbohidrat"] = 0.0
                item_copy["lemak"] = 1.5
                item_copy["sodium_mg"] = 3200
                item_copy["gi"] = 0
                item_copy["cara_olah"] = "Tinggi Natrium/Garam (Hindari konsumsi harian terutama bagi penderita hipertensi)"
                item_copy["alasan_klinis"] = "Ikan asin memiliki kadar garam (natrium) sangat tinggi (~3.200 mg/100g) yang berisiko menaikkan tekanan darah secara signifikan pada penderita hipertensi."
            elif "mie instan" in user_q or "mi instan" in user_q:
                item_copy["nama"] = "Mie Instan"
                item_copy["nama_makanan"] = "Mie Instan"
                item_copy["porsi_label"] = f"{qty} Bungkus Mie Instan (~{qty * 85}g)"
                item_copy["kalori"] = 380 * qty
                item_copy["protein"] = round(8.0 * qty, 1)
                item_copy["karbohidrat"] = round(54.0 * qty, 1)
                item_copy["lemak"] = round(14.0 * qty, 1)
                item_copy["sodium_mg"] = 1100 * qty
                item_copy["gi"] = 65
                item_copy["cara_olah"] = "Tinggi Natrium & Tepung Terigu Olahan (Batasi frekuensi; jika sesekali, kurangi bumbu & tambah sayur + telur/tahu)"
                item_copy["alasan_klinis"] = "1 bungkus mie instan (~85g) mengandung ~380 kkal karbohidrat sederhana dan >1.000 mg natrium yang kurang ideal bagi kontrol gula darah & hipertensi bila dikonsumsi rutin."
            elif "kopi susu" in user_q:
                item_copy["nama"] = "Kopi Susu Kekinian"
                item_copy["nama_makanan"] = "Kopi Susu Kekinian"
                item_copy["porsi_label"] = "1 Gelas Kopi Susu Kekinian (~250 ml)"
                item_copy["kalori"] = 160
                item_copy["protein"] = 3.5
                item_copy["karbohidrat"] = 22.0
                item_copy["lemak"] = 6.0
                item_copy["gula"] = 18.0
                item_copy["gi"] = 60
                item_copy["kategori"] = "Minuman"
                item_copy["cara_olah"] = "Siap Minum (Pilih versi tanpa gula/stevia & susu rendah lemak; less sugar tetap menyumbang gula cair)"
                item_copy["alasan_klinis"] = "1 gelas kopi susu kekinian reguler mengandung ~160 kkal dengan gula cair ~18g; opsi less sugar 50% tetap mengandung ~9g gula tambahan."
                item_copy["lemak"] = round(2.3 * qty, 1)
            elif "ayam goreng" in f_name_lower or "ayam goreng" in user_q:
                item_copy["porsi_label"] = f"{qty} Potong Ayam Goreng Sedang" if qty > 1 else "1 Potong Ayam Goreng Sedang"
                item_copy["kalori"] = 245 * qty
                item_copy["protein"] = 18 * qty
                item_copy["karbohidrat"] = 0
                item_copy["lemak"] = 15 * qty
            elif "ayam bakar" in f_name_lower or "ayam bakar" in user_q:
                item_copy["porsi_label"] = f"{qty} Potong Ayam Bakar Sedang" if qty > 1 else "1 Potong Ayam Bakar Sedang"
                item_copy["kalori"] = 190 * qty
                item_copy["protein"] = 24 * qty
                item_copy["karbohidrat"] = 2 * qty
                item_copy["lemak"] = 8 * qty

            return item_copy

        # 0. Cek apakah pengguna meminta perbandingan dua atau lebih bahan makanan / olahan
        is_comparative = len(search_terms) >= 2 and (
            any(w in q for w in ["beda", "perbedaan", "dibanding", "bandingkan", "vs", "versus", "antara", "mana yang lebih", "bagusan mana", "lebih bagus", "lebih baik", "lebih sehat", "mendingan", "ataukah", "atau"])
            or (any(w in q for w in [" sama ", " dan ", " sm "]) and not any(r in q for r in ["resep", "cara masak", "cara buat", "masak"]))
        )
        if is_comparative:
            neo4j_logger.info("Permintaan perbandingan nutrisi terdeteksi untuk terms: %s", search_terms)
            foods = self._load_local_dataset()
            comparison_items = []
            seen_names = set()
            for term in search_terms[:3]:
                best_match = None
                for target in COMMON_FOOD_ALIASES.get(term, [term]):
                    target_lower = str(target or "").lower()
                    matches = [f for f in foods if target_lower in str(f.get("nama") or "").lower()]
                    if matches:
                        matches.sort(key=lambda x: rank_food_match(x.get("nama") or "", target))
                        m = dict(matches[0])
                        m["nama_makanan"] = m.get("nama")
                        m["gambar"] = resolve_food_image(m.get("nama") or "")
                        m = apply_portion_scaling(m, term)
                        best_match = m
                        break
                if best_match and best_match.get("nama") not in seen_names:
                    comparison_items.append(best_match)
                    seen_names.add(best_match.get("nama"))

            if len(comparison_items) >= 2:
                names = [it.get("nama") for it in comparison_items]
                return {
                    "nama_makanan": f"Perbandingan: {' vs '.join(names)}",
                    "nama": f"Perbandingan: {' vs '.join(names)}",
                    "is_comparison": True,
                    "items": comparison_items,
                    "kalori": comparison_items[0].get("kalori", 0),
                    "protein": comparison_items[0].get("protein", 0),
                    "karbohidrat": comparison_items[0].get("karbohidrat", 0),
                    "lemak": comparison_items[0].get("lemak", 0),
                    "gi_category": "Perbandingan Metode Pengolahan",
                    "cara_olah": "Mentah vs Goreng / Rebus",
                    "alasan_klinis": "Perbedaan metode pengolahan (menggoreng vs merebus/mengukus) sangat memengaruhi densitas kalori dan kadar lemak akibat penyerapan minyak."
                }

        # 1. Cari per-term secara berurutan (Neo4j lalu CSV lokal untuk term tsb) agar term spesifik seperti "yogurt cimory" tidak kalah oleh term generik "yogurt" di Neo4j!
        foods = self._load_local_dataset()
        for term in search_terms:
            targets = COMMON_FOOD_ALIASES.get(term, [term])
            if self.is_connected():
                neo4j_logger.info("Mencari bahan makanan spesifik di graf Neo4j untuk term: %s", term)
                for target in targets:
                    cypher = """
                    MATCH (m)
                    WHERE (m:FoodItem OR m:Recipe OR m:Food)
                      AND (toLower(coalesce(m.nama_kanonik, m.nama_resep, m.nama_makanan, '')) CONTAINS toLower($target)
                           OR toLower(coalesce(m.nama_asli, m.nama_resep_clean, '')) CONTAINS toLower($target))
                    RETURN coalesce(m.nama_kanonik, m.nama_resep, m.nama_makanan) AS nama,
                           coalesce(m.energi_kal, m.kalori_kal) AS kalori,
                           coalesce(m.karbohidrat_g, m.kh_g) AS karbohidrat,
                           m.protein_g AS protein,
                           m.lemak_g AS lemak,
                           m.serat_g AS serat,
                           coalesce(m.gula_g, 0.0) AS gula,
                           coalesce(m.natrium_mg, m.sodium_mg) AS sodium_mg,
                           coalesce(m.glikemik_indeks, CASE WHEN m.glikemik_risk = 'low' THEN 25.0 WHEN m.glikemik_risk = 'high' THEN 70.0 ELSE 45.0 END) AS gi,
                           coalesce(m.kategori_spesifik, 'Bahan Makanan') AS kategori,
                           coalesce(m.cara_olah, 'Kukus/Rebus') AS cara_olah
                    ORDER BY CASE
                        WHEN toLower(coalesce(m.nama_kanonik, m.nama_resep, m.nama_makanan, '')) = toLower($target) THEN 0
                        WHEN toLower(coalesce(m.nama_kanonik, m.nama_resep, m.nama_makanan, '')) STARTS WITH toLower($target) THEN 1
                        ELSE 2
                    END, size(coalesce(m.nama_kanonik, m.nama_resep, m.nama_makanan, '')) ASC
                    LIMIT 10
                    """
                    try:
                        with self.driver.session(database=self.database) as session:
                            res = session.run(cypher, target=target).data()
                            if res:
                                res.sort(key=lambda x: rank_food_match(x.get("nama") or "", target))
                                matched = res[0]
                                matched["nama_makanan"] = matched.get("nama")
                                matched["gambar"] = resolve_food_image(matched.get("nama") or "")
                                matched = apply_portion_scaling(matched, q)
                                if is_generic_sate:
                                    matched["ambiguous_choices"] = ["Sate Ayam", "Sate Kambing", "Sate Sapi"]
                                if term != search_terms[0]:
                                    matched["requested_variant"] = search_terms[0]
                                neo4j_logger.info("DITEMUKAN di Neo4j: '%s' cocok dengan target '%s' (Kalori: %s, Protein: %s)", matched.get("nama"), target, matched.get("kalori"), matched.get("protein"))
                                return matched
                    except Exception as e:
                        neo4j_logger.error("Gagal menjalankan Cypher query spesifik untuk '%s': %s", target, str(e))

            # Fallback ke CSV lokal untuk term ini sebelum turun ke term yang lebih generik
            for target in targets:
                target_lower = str(target or "").lower()
                matches = [f for f in foods if target_lower in str(f.get("nama") or "").lower()]
                if matches:
                    matches.sort(key=lambda x: rank_food_match(x.get("nama") or "", target))
                    matched = matches[0]
                    matched["nama_makanan"] = matched.get("nama")
                    matched["gambar"] = resolve_food_image(matched.get("nama") or "")
                    matched = apply_portion_scaling(matched, q)
                    if is_generic_sate:
                        matched["ambiguous_choices"] = ["Sate Ayam", "Sate Kambing", "Sate Sapi"]
                    if is_generic_cimory:
                        cimory_vars = [
                            f["nama"] for f in foods
                            if "cimory" in (f.get("nama") or "").lower() and ("yogurt" in (f.get("nama") or "").lower() or "yoghurt" in (f.get("nama") or "").lower())
                        ]
                        matched["variant_choices"] = cimory_vars[:8] or ["Cimory, yogurt original", "Cimory, yogurt plain", "Cimory, yogurt stroberi", "Cimory, yogurt blueberry", "Cimory, yogurt set low fat"]
                    if term != search_terms[0]:
                        matched["requested_variant"] = search_terms[0]
                    neo4j_logger.info("DITEMUKAN di Dataset Lokal (CSV): '%s' untuk target '%s' (Kalori: %s, Protein: %s)", matched.get("nama"), target, matched.get("kalori"), matched.get("protein"))
                    return matched

        neo4j_logger.warning("Tidak ditemukan bahan makanan spesifik untuk search terms: %s", search_terms)
        return None

neo4j_manager = Neo4jClinicalGraphManager()
