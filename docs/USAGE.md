# Panduan Penggunaan `perf-jira`

Panduan langkah demi langkah untuk mengambil data KPI pribadi dari Jira Cloud, mengatur hari libur, menyinkronkan ke Google Sheets, dan melihat visualisasi performa bulanan di `report.html`.

> Untuk detail teknis rumus metrik (lead time, aturan sub-task, dan struktur kode), lihat [README.md](../README.md).

---

## Quick Start (< 5 Menit)

```bash
# 1. Install dependency
bun install

# 2. Salin konfigurasi environment dan isi kredensial Jira
cp .env.example .env

# 3. Jalankan mode interaktif
bun run start
```

Setelah selesai, buka file `report.html` di browser desktop untuk melihat grafik dan ringkasan performa bulanan.

---

## 1. Persiapan Awal (Setup & `.env`)

### Prasyarat
- [Bun](https://bun.sh/) sudah terpasang (`bun --version`)
- Akun Jira Cloud + API Token
- ID Scrum Board Jira tempat sprint berjalan

### Cara Mendapatkan Kredensial Jira
1. **API Token (`JIRA_API_TOKEN`)**: buat di [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens).
2. **Board ID (`JIRA_BOARD_ID`)**: buka board Scrum di Jira, lalu lihat angka setelah `/boards/` pada URL browser. Contoh: `.../boards/123` → `JIRA_BOARD_ID=123`.

### Konfigurasi `.env`

Salin dari [`.env.example`](../.env.example) lalu sesuaikan:

```env
# Wajib
JIRA_BASE_URL=https://your-org.atlassian.net
JIRA_EMAIL=nama@perusahaan.com
JIRA_API_TOKEN=your-api-token
JIRA_BOARD_ID=123

# Opsional
# JIRA_HOLIDAYS_FILE=./holidays.json
# JIRA_STORY_POINTS_FIELD=customfield_10016
# JIRA_FEEDBACK_COUNT_FIELD=customfield_10161

# Opsional — Google Sheets (ketiganya harus diisi agar aktif)
# GOOGLE_SHEET_ID=your-spreadsheet-id
# GOOGLE_SHEET_SUMMARY_TAB_NAME=Dashboard
# GOOGLE_SERVICE_ACCOUNT_FILE=./credentials/kpi-metric.json
```

| Variabel | Wajib | Fungsi |
| :--- | :---: | :--- |
| `JIRA_BASE_URL` | Ya | URL workspace Jira Cloud tanpa trailing slash |
| `JIRA_EMAIL` | Ya | Email akun Atlassian pemilik API token |
| `JIRA_API_TOKEN` | Ya | API token Jira |
| `JIRA_BOARD_ID` | Ya | ID Scrum board untuk mengambil daftar closed sprint |
| `JIRA_HOLIDAYS_FILE` | Tidak | Path file override hari libur (default `./holidays.json`) |
| `JIRA_STORY_POINTS_FIELD` | Tidak | Override custom field ID untuk Story Points jika auto-detect gagal |
| `JIRA_FEEDBACK_COUNT_FIELD` | Tidak | Override custom field ID untuk Feedback Count (default `customfield_10161`) |

---

## 2. Menjalankan Tool

### A. Mode Interaktif (Direkomendasikan)

```bash
bun run start
```

Urutan prompt yang akan muncul:
1. **Bulan** — pilih bulan (default: bulan berjalan zona waktu `Asia/Jakarta`).
2. **Tahun** — masukkan tahun (default: tahun berjalan).
3. **Capacity & Deduction per Sprint** — untuk setiap closed sprint di bulan tersebut, masukkan:
   - **Capacity**: total kapasitas Story Points untuk 1 sprint tersebut (misal `400` untuk skala ratusan, atau `8` untuk skala man-day). Nilai ini **tidak** dikalikan ulang dengan jumlah hari kerja.
   - **Deduction**: pengurangan kapasitas (misal cuti/izin/non-project). Harus lebih kecil dari capacity (default `0`).

> Jika di bulan tersebut tidak ada closed sprint, CLI akan meminta satu pasang capacity & deduction sebagai *month fallback*.

### B. Mode Non-Interaktif (Flags)

Cocok untuk dijalankan cepat tanpa prompt:

```bash
bun run start -- --month <1-12> --year <YYYY> [--capacity <n>] [--deduction <n>] [--out <path>]
```

Contoh:

```bash
# Ambil KPI November 2026 (capacity default 400, deduction 0)
bun run start -- --month 11 --year 2026

# Dengan skala man-day (capacity 8 per sprint)
bun run start -- --month 11 --year 2026 --capacity 8

# Dengan pengurangan kapasitas (deduction)
bun run start -- --month 11 --year 2026 --capacity 400 --deduction 100

# Simpan CSV ke lokasi khusus
bun run start -- --month 11 --year 2026 --out ./reports/kpi-2026-11.csv
```

> Catatan: pada mode non-interaktif, `--capacity` dan `--deduction` berlaku sama untuk **semua** sprint di bulan tersebut. Jika kapasitas antar sprint berbeda (misalnya ada cuti di salah satu sprint), gunakan mode interaktif (`bun run start`).

---

## 3. Mengatur Hari Libur (`holidays.json`)

Hari libur dipakai untuk:
- Menghitung **lead time** tiket agar hari libur tidak dihitung sebagai hari kerja.
- Menghitung **working days** per sprint/bulan dan menampilkan jumlah libur yang dikecualikan.

### Cara Kerja Hybrid
Tool menggabungkan libur nasional Indonesia dari library `date-holidays` (`ID`) dengan override di [`holidays.json`](../holidays.json):

```
Daftar Libur Final = Libur Nasional (ID) + add − remove
```

### Format `holidays.json`

```json
{
  "add": [
    "2026-03-04",
    "2026-05-18",
    "2026-11-05"
  ],
  "remove": [
    "2026-05-01"
  ]
}
```

- **`add`**: tambahkan tanggal cuti bersama, libur perusahaan, atau tanggal merah yang belum tercatat di library.
- **`remove`**: kecualikan tanggal dari library jika tim tetap masuk kerja pada hari tersebut.
- **Format tanggal wajib `YYYY-MM-DD`** (misal `"2026-11-05"`). Format lain akan memicu error validasi.
- File ini **opsional** — jika tidak ada, hanya libur nasional dari library yang digunakan.

---

## 4. Output & Static HTML Report (`report.html`)

Setiap kali `bun run start` selesai, tool menghasilkan 4 hal secara otomatis:

| Output | Lokasi | Keterangan |
| :--- | :--- | :--- |
| Ringkasan Terminal | Console | Tabel tiket, detail per sprint, kapasitas, SP %, dan avg lead time |
| File CSV | `kpi-YYYY-MM.csv` | Daftar task lengkap (siap diimpor ke spreadsheet) |
| Snapshot Bulanan | `history/YYYY-MM.json` | Data mentah ringkasan + sprint + task untuk bulan tersebut |
| Dashboard HTML | `report.html` | Laporan interaktif gabungan dari seluruh file di `history/` |

### Cara Membangun Grafik Multi-Bulan
Cukup jalankan `bun run start` untuk beberapa bulan (misal Agustus, September, Oktober, November). Setiap run otomatis menyimpan `history/YYYY-MM.json` dan men-generate ulang `report.html` dengan seluruh bulan yang sudah tersimpan.

> Re-run bulan yang sama akan **menimpa** snapshot `history/YYYY-MM.json` bulan tersebut dengan data terbaru (aman untuk koreksi kapasitas/deduction).

### Fitur di `report.html`

![Preview KPI Performance Report](assets/report-preview.svg)

Buka `report.html` langsung di browser desktop (layout dikunci `1280px`, menggunakan Tailwind CSS & Chart.js via CDN, tidak butuh server lokal):

1. **Ringkasan & Kapasitas Semua Bulan**:
   - **Grafik Bulanan**: menampilkan tren performa lintas bulan beserta garis **Target 100%**.
   - **Auto-normalisasi Beda Skala**: jika antar bulan terdapat perubahan skala estimasi (misalnya Agustus–September memakai skala `400` SP dan Oktober–November memakai skala `8` SP), grafik otomatis memakai mode **`Pencapaian (%)`** agar semua bulan tetap proporsional. Kamu tetap bisa beralih lewat tombol **`Pencapaian (%)` / `Raw SP`** di pojok kanan atas grafik.
   - **Tabel Kapasitas Semua Bulan**: klik baris bulan mana pun (atau klik bar pada grafik) untuk langsung berpindah ke detail bulan tersebut.
2. **Detail Bulan Terpilih**:
   - **5 Kartu KPI**: Story Points & `%`, Average Lead Time, Tasks Selesai, Total Feedback, dan Hari Kerja/Libur.
   - **Performa per Sprint**: grafik dan tabel perbandingan `Capacity` vs `Achieved` tiap closed sprint (termasuk catatan *deduction* jika ada).
   - **Daftar Tiket Bulan Ini**: dilengkapi link langsung ke Jira, filter per sprint, dan filter "Hanya task lengkap".

---

## 5. Integrasi Google Sheets (Opsional)

Integrasi ini otomatis aktif jika **ketiga** variabel `GOOGLE_*` di `.env` sudah diisi.

### Langkah Setup
1. Siapkan Google Sheet yang memiliki tab ringkasan (misal `Dashboard`).
2. Share spreadsheet tersebut ke **email service account** dengan akses **Editor**.
3. Simpan file JSON kredensial service account di luar git (misal `./credentials/kpi-metric.json`).
4. Sesuaikan pemetaan kolom/baris di [`src/sheets/mapping.ts`](../src/sheets/mapping.ts) (`startColumn` untuk Januari, serta baris untuk SP %, Avg Lead Time, dan Total Feedback).
5. Isi 3 variabel berikut di `.env`:
   ```env
   GOOGLE_SHEET_ID=your-spreadsheet-id
   GOOGLE_SHEET_SUMMARY_TAB_NAME=Dashboard
   GOOGLE_SERVICE_ACCOUNT_FILE=./credentials/kpi-metric.json
   ```
6. Jalankan `bun run start`. Tool akan:
   - Memperbarui sel ringkasan bulan tersebut pada tab `GOOGLE_SHEET_SUMMARY_TAB_NAME`.
   - Membuat atau mengganti isi tab tugas bulanan (misal `November 2026`) secara idempoten.

---

## 6. Troubleshooting & Tips

| Masalah | Penyebab & Solusi |
| :--- | :--- |
| Error autentikasi Jira (`401` / `403`) | Pastikan `JIRA_BASE_URL`, `JIRA_EMAIL`, dan `JIRA_API_TOKEN` di `.env` benar dan token masih aktif. |
| Story Points terbaca `-` atau `0` | Auto-detect field Story Points mungkin berbeda di instance Jira kamu. Cek field ID-nya lalu set `JIRA_STORY_POINTS_FIELD` di `.env`. |
| Sub-task tidak muncul di laporan | Untuk tipe `Sub-task`, kelayakan bulan & status selesai mengikuti **parent task**. Jika parent belum *Done* / belum *resolved* di bulan tersebut, sub-task tidak dihitung. |
| Error `Invalid holidays.json ... date` | Pastikan seluruh tanggal di `add` dan `remove` memakai format `YYYY-MM-DD` (contoh `"2026-11-05"`). |
| Ingin update data bulan tertentu | Jalankan ulang `bun run start` untuk bulan tersebut — CSV, `history/YYYY-MM.json`, Google Sheet tab bulanan, dan `report.html` akan diperbarui otomatis. |
| Cek kualitas kode setelah modifikasi | Jalankan `bun test` dan `bun run typecheck`. |

> **Keamanan:** Jangan pernah commit `.env`, folder `credentials/`, `history/`, `report.html`, atau file `*.csv` ke git (sudah terdaftar di [`.gitignore`](../.gitignore)).
