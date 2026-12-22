# Laporan Kurasi & Pembersihan Dataset (`knowledge_base_new_agentic`)

**Sumber:** `D:\Kuliah\prediabeat_app\knowledge_base_new` + Cross-Check `D:\Kuliah\prediabeat_app\Dataset_new`  
**Output:** `D:\Kuliah\riset_arsitektur\knowledge_base_new_agentic`

---

## 1. Statistik Sebelum vs Sesudah (`nodes_food.csv`)
| Metrik | Sebelum | Sesudah | Keterangan |
| :--- | :---: | :---: | :--- |
| Total Baris `nodes_food.csv` | 2248 | 2182 | 66 duplikat identik digabung (edge Neo4j di-remap), 184 didisambiguasi |
| Kolom `kategori` & `food_role` | Tidak ada | 100% terisi | Memisahkan makanan siap santap vs bahan mentah/bumbu |
| Kolom `gi_numeric` | Tidak ada (fallback 25.0 di kode) | `NULL` (kosong jika tanpa sumber sah) | Zero fabricated GI |
| Anomali `F1660 gula pasir` | 16 kkal / `low` | 387 kkal / 100g karbo / `high` / `condiment_sweetener` | Takaran saji diset `1 sdt (5g)` |
| Entri Atwater $\delta_E > 0{,}25$ | Tidak terdeteksi | 186 ditandai `needs_audit=true` | Siap diverifikasi manual lanjutan |

### Distribusi `food_role` Hasil Kurasi
| `food_role` | Jumlah | Fungsi di Arsitektur Agentic |
| :--- | :---: | :--- |
| `ready_meal` | 1406 | Boleh direkomendasikan di Meal Plan & `find_safe_foods` |
| `fruit_snack` | 324 | Boleh direkomendasikan untuk Selingan / Buah |
| `beverage` | 84 | Satuan volume `ml` / `gelas (200ml)` |
| `condiment_sweetener` | 94 | Info takaran sendok, **tanpa** kartu catat makan |
| `raw_dry_ingredient` | 148 | Diblokir dari rekomendasi menu siap makan |
| `unverified_meal` | 126 | $\delta_E > 0{,}25$, ditahan dari rekomendasi otomatis hingga audit TKPI/USDA |

### Distribusi `glikemik_risk`
- `low`: 1053
- `moderate`: 902
- `high`: 227

---

## 2. Statistik Bahan & Alias (`nodes_ingredient.csv` & `nodes_alias.csv`)
- `nodes_ingredient.csv`: dari `814` baris (100% `perlu_review_manual`) → **`794` baris bersih** (`20` baris instruksi/noise dihapus).
  - `verified_allergen`: 323
  - `verified_safe`: 441
  - `needs_manual_check`: 30
- `nodes_alias.csv`: dari `1041` baris → **`1018` baris bersih** (`23` baris noise/instruksi dihapus).

---

## 3. Artefak Turunan yang Dihasilkan
1. `neo4j/nodes_food.csv`, `nodes_ingredient.csv`, `nodes_alias.csv`, dan seluruh `rels_*.csv` yang sudah di-remap ID-nya.
2. `sqlite/nutrition_clean.db` (tabel `foods` = 2182 baris, tabel `ingredients` = 794 baris).
3. `vector_docs/food_documents_clean.json` (2182 dokumen terstruktur siap ingest ke **Qdrant**).
