# Checklist paritas 19 rute

Migrasi tuntas 25 Okt 2026: 19 rute sudah dilayani SvelteKit dan app Next di
akar repo hanya arsip. Tabel pertama adalah peta rute → berkas sumber; bagian
audit di bawahnya adalah catatan pengukuran 24 Okt 2026 (angka saat itu, bukan
kondisi yang dijanjikan hari ini).

Kalau mengubah tampilan: pakai tabel ini untuk menemukan berkasnya, lalu jaga
daftar "Perbedaan yang disengaja" tetap benar.

| Rute | Berkas SvelteKit | Komponen utama | Status |
|---|---|---|---|
| `/` | `routes/+page.svelte` | Screener valuasi dan Fibonacci, filter sektor, kesegaran EOD | perubahan 12 Des 2026 |
| `/pasar` | `routes/pasar/+page.svelte` | MarketOverview, NewsCards, TopLeadersPanel, TopBrokersPanel, SignalsPanel, MarketRegimeCard, DataHealthCard, TechnicalChart | dashboard sebelumnya |
| `/pantau` | `routes/pantau/+page.svelte` | WatchlistTable, AlertRules, TelegramStatus, SmartMoneyWatchCard, TechnicalChart | selesai |
| `/screener` | `routes/screener/+page.svelte` | filter, tabel hasil, ScreenerFactorsModal | selesai |
| `/rekomendasi` | `routes/rekomendasi/+page.svelte` | PortfolioStrip, ClaimRecord, papan kandidat, track record | selesai |
| `/keputusan` | `routes/keputusan/+page.svelte` | DecisionWorkspace (tanpa kode) | selesai |
| `/keputusan/[code]` | `routes/keputusan/[code]/+page.svelte` | DecisionWorkspace | selesai |
| `/jejak-sinyal` | `routes/jejak-sinyal/+page.svelte` | tiga tab horizon, tabel sinyal terbaru | selesai |
| `/backtest` | `routes/backtest/+page.svelte` | EquityCurveChart, RebalanceLedger, form parameter | selesai |
| `/faktor` | `routes/faktor/+page.svelte` | tabel faktor, kalibrasi | selesai |
| `/radar` | `routes/radar/+page.svelte` | SmartMoneyBanner, daftar emiten | selesai |
| `/radar/[code]` | `routes/radar/[code]/+page.svelte` | SmartMoneyBanner, track record | selesai |
| `/foreign` | `routes/foreign/+page.svelte` | ForeignFlowCard, chart arus harian, daftar mover | selesai |
| `/flow` | `routes/flow/+page.svelte` | FlowWorkspace (tanpa kode) | selesai |
| `/flow/[code]` | `routes/flow/[code]/+page.svelte` | FlowWorkspace | selesai |
| `/sentimen` | `routes/sentimen/+page.svelte` | gauge suhu pasar, breadth, akumulasi/distribusi | selesai |
| `/broker-activity` | `routes/broker-activity/+page.svelte` | BrokerActivityCard, BrokerFlowCard, FlowTimelineCard | selesai |
| `/sectors` | `routes/sectors/+page.svelte` | SectorRotationTable, peta sektor, RegimeBanner | selesai |
| `/stock/[code]` | `routes/stock/[code]/+page.svelte` | TechnicalChart, HistoryTable, BrokerSummary, ForeignFlowCard, FlowTimelineCard, BrokerFlowCard, BrokerActivityCard, OwnershipCard, EventStudyCard | selesai |
| `/dossier/[code]` | `routes/dossier/[code]/+page.svelte` | tujuh seksi dossier | selesai |

## Terminal riset, 20 Desember 2026

Di panel Alat pada chart, ML Detector menandai kandidat dari 30 sesi terakhir.
Smart Money dan Transaction Intelligence memakai agregat harian. Predictive
Market Radar memindai pola harga, transaksi, dan arus asing. ML Confluence
menyaring saham yang memenuhi semua syarat terpilih. Predictive Intelligence
menampilkan simulasi P10–P90 dan median P50 langsung di kanan candle terakhir.
Auto Setup menandai Entry dari harga penutupan, TP1 dan SL simulasi. Keduanya
aktif secara default di halaman chart. Panel tetap memuat uji historis.
Smart Money menambahkan histogram net asing, sedangkan titik emas menandai
lonjakan nilai transaksi. Radar dan Confluence merangkum sesi EOD di atas chart.
Data per emiten berasal dari `/api/chart-tools/{code}` untuk 5, 10, 20 atau 60 sesi.

Pada `/chart/[code]`, chart dan panel pasar mengisi ruang antara ticker dan
bilah perintah atau navigasi bawah. Daftar panjang di panel pasar dan Alat
bisa digulir terpisah. Tombol layar penuh memperluas chart hingga tepi layar.
Pada layar sempit atau pendek, tombol Opsi chart membuka kontrol tambahan.
Ticker disembunyikan jika tinggi layar tidak melebihi 540 px.

Navigasi utama menampilkan Ringkasan, Screener, Chart, dan Watchlist.
Rute riset lama masih bisa dibuka lewat Ctrl+K. Panel pasar menggantikan sidebar
navigasi, dan bilah perintah menggantikan footer di desktop. Di ponsel,
navigasi berpindah ke bawah dan panel pasar dapat dibuka dari header.

Beranda memakai `universe` untuk filter mandiri dan tetap mendukung respons
lama berupa `rows`. Filter default mengambil irisan valuasi dan Fibonacci.
Harga dan fundamental memiliki tanggal sendiri. Hasil ditahan ketika sesi
belum terverifikasi. Preset, pilihan kolom, dan pengaturan chart tersimpan lokal.

Rute `/chart/[code]` menggunakan Lightweight Charts dengan batang harian
dan indikator dari API. Tombol kode memilih pratinjau di screener, nama emiten
membuka detail lama, dan ikon candlestick membuka chart. Ringkasan dan Watchlist
memakai pratinjau yang sama saat saham dipilih.

## Beranda Screener, 12 Desember 2026

Beranda mengambil irisan valuasi relatif dan pullback Fibonacci dari `GET /api/screener/value`.
Filter sektor bekerja pada hasil dari API. Tanggal penutupan dan kesegaran tampil
sebelum hasil. Ringkasan Pasar tersedia di `/pasar` melalui pencarian halaman.
Screener Strategi di `/screener` tetap menerima filter URL yang sudah ada.

Di desktop, hasil berupa tabel rapat dengan kode emiten sebagai tautan.
Di layar kecil, setiap baris menempatkan harga dan valuasi berdampingan, dengan
zona Fibonacci di bawahnya supaya angka utama terbaca tanpa gulir horizontal.

## `/sectors`

- Judul "Analisis Sektor", subjudul "Rata-rata pergerakan, nilai transaksi, dan arus asing per sektor · <tanggal>", `LastUpdated`.
- Banner "Kondisi IHSG": badge rezim + ADX, DI +/−, volatilitas, saran taktis, gerbang rezim, `FreshnessBadge` basis indeks, `LastUpdated`.
- Kartu "Rotasi Sektor — Aktivitas Broker": 23 kartu sektor, masing-masing nama, jumlah emiten, badge fase (Akumulasi/Membaik/Memudar/Terpuruk/Stabil), median skor, Δ 5 sesi, Δ 21 sesi, breadth, sparkline; paragraf penjelas metode di bawah grid.
- Kartu "Peta Sektor": tabel 6 kolom (Sektor, Rata-rata %, Breadth, Value, Foreign Net, Top Stock), heatmap baris, bar breadth, tautan `/stock/<kode>` pada Top Stock.
- Catatan kaki klasifikasi sektor.
- State: skeleton tinggi 96 saat memuat, `EmptyState` saat kosong, `ErrorState` saat gagal, pesan "belum tervalidasi" saat rotasi belum lolos IC.

## Audit paritas 2026-10-24

Diukur langsung terhadap dua app yang saat itu hidup bersamaan (app Next di
:3000 dan dev SvelteKit :3100), viewport 1440. Yang dibandingkan: `h1`, daftar `h2`,
header tabel, jumlah baris `tbody`, jumlah `.card`, dan `scrollWidth`.

| Rute | h1 | h2 | header tabel | baris | kartu | scrollW |
|---|---|---|---|---|---|---|
| `/` | sama | sama | - | - | 12 / 12 | 1432 / 1432 |
| `/pantau` | sama | sama | - | - | 6 / 6 | 1432 / 1432 |
| `/screener` | sama | sama | - | - | 1 / 1 | 1432 / 1432 |
| `/rekomendasi` | sama | sama | - | - | 25 / 25 | 1432 / 1432 |
| `/keputusan` | sama | sama | - | - | 2 / 2 | 1440 / 1440 |
| `/jejak-sinyal` | sama | sama | 7 kolom sama | 40 / 40 | 9 / 9 | 1432 / 1432 |
| `/backtest` | sama | sama | - | - | 7 / 7 | 1432 / 1432 |
| `/faktor` | sama | sama | sama | 42 / 42 | - | 1432 / 1432 |
| `/radar` | sama | sama | - | - | sama | 1432 / 1432 |
| `/foreign` | sama | sama | - | - | 4 / 4 | 1432 / 1432 |
| `/flow` | sama | sama | - | - | 1 / 1 | 1440 / 1440 |
| `/sentimen` | sama | sama | - | - | 6 / 6 | 1432 / 1432 |
| `/broker-activity` | sama | sama | sama | 44 / 44 | - | 1432 / 1440 |
| `/sectors` | sama | sama | 6 kolom sama | 23 / 23 | 23 / 23 | 1432 / 1432 |
| `/stock/BBCA` | sama | sama | 12 kolom sama | 26 / 26 | 15 / 15 | - |
| `/dossier/BBCA` | sama | sama | - | - | 7 / 7 | - |
| `/flow/BBRI` | sama | sama | - | - | 3 / 3 | - |
| `/radar/BBRI` | sama | sama | - | - | 2 / 2 | - |
| `/keputusan/BBRI` | sama | sama | - | - | 8 / 8 | - |

Satu selisih `scrollWidth` di `/broker-activity` (1432 vs 1440): app Next
menampilkan scrollbar vertikal, app Svelte tidak pada snapshot itu. Keduanya
tidak luber (isi <= layar).

Reflow 390 px di app Svelte: 19 rute, `scrollWidth` 382 atau 390 (sama dengan
lebar layar bila tidak ada scrollbar). Tanpa luber horizontal.

Perbedaan yang disengaja dan berlaku di semua rute:

- Judul tab `<Halaman> · Market Labs`; app Next hanya "Market Labs" kecuali
  tiga halaman yang punya metadata sendiri.
- Recharts diganti `LineArea`/`Bars`; tooltip menampilkan nama seri, bukan
  hanya label titik.
- Ikon lucide 1.x: sepuluh nama yang berganti dipetakan ke geometri yang sama
  (`Filter`→`Funnel`, `History`→`RotateCcwClock`, `Waves`→`WavesHorizontal`,
  `Globe2`→`Earth`, `AlertTriangle`→`TriangleAlert`, `CheckCircle2`→`CircleCheck`,
  `HelpCircle`→`CircleQuestionMark`, `BarChart3`→`ChartColumn`,
  `LineChart`→`ChartLine`, `Building2`→`BuildingComplex`). Dua di antaranya
  sempat salah petakan (`CircleCheckBig`, `Building`) dan dikoreksi di fase 10:
  path SVG-nya dibandingkan langsung dengan `lucide-react` 1.47.

## Audit sisa migrasi (fase 10)

Pemeriksaan ulang seluruh permukaan migrasi, bukan hanya rute yang sudah
dicentang:

| Yang dibandingkan | Hasil |
|---|---|
| 43 komponen Next `components/*.tsx` | semuanya punya padanan Svelte (`States` dipecah jadi `EmptyState`, `ErrorState`, `Skeleton`) |
| 224 ekspor `lib/*.ts` Next | semua nama ada di `web/src/lib` |
| 48 hook + `refreshInterval` per hook | 48 lawan 48, 0 beda interval |
| Endpoint `/api/*` di `api.ts` | 7 lawan 7, sama |
| 63 selector kelas `globals.css` | 63 lawan 63, tanpa selisih |
| `var(--x)` yang dipakai | 37 dipakai, semuanya terdefinisi |
| `aria-label` + `role` | 28 label Next semua ada; dua label baru muncul setelah halaman galat diport |
| Glyph ikon per berkas | 63 berkas dibandingkan lewat path SVG: 0 glyph hilang |
| Kunci localStorage | 6 kunci sama |
| `public/logos` | 1002 berkas, termasuk `manifest.json` |
| Grup menu sidebar | 5 grup, 14 item, label dan href sama |
| Pintasan keyboard | Ctrl/Cmd+K, Esc, panah tab, Enter watchlist sama |

Temuan yang diperbaiki:

- **Halaman galat tidak ada.** Rute tak dikenal menampilkan "404 Not Found"
  polos SvelteKit, sedangkan app Next punya halaman not-found ("Halaman tidak
  ditemukan", tombol "Kembali ke beranda"/"Kembali", ThemeToggle) dan
  halaman error ("Halaman ingin disajikan tapi kami mengalami masalah.",
  "Muat lagi"/"Kembali", aria-label "Muat ulang halaman"/"Kembali ke halaman
  sebelumnya"). Sekarang `src/routes/+error.svelte` bercabang pada
  `page.status === 404` dengan copy, tombol, dan atribut yang sama.
- **Dua bentuk URL untuk satu tampilan.** `/flow` memakai `?code=` di Svelte
  sedangkan Next memakai `/flow/<kode>`; `SmartMoneyBanner` dan `/radar/[code]`
  sudah memakai bentuk path. Form, chip saran, dan `goto` disamakan ke
  `/flow/<kode>`; pembacaan `?code=` dihapus supaya hanya ada satu bentuk.
- **Dua ikon berbeda geometri** (lihat daftar deviasi di atas).

Deviasi yang diterima:

- Halaman loading app Next ("Menyiapkan halaman...") tidak diport. SPA tidak punya
  suspense per rute: perpindahan halaman instan dan data dimuat dengan skeleton
  di dalam komponen. Halaman `+error.svelte` yang baru menambah 1,2 KB gzip
  pada muatan awal setiap rute karena node galat dimuat bersama shell.

## Suite tes

`web/e2e/` menyalin suite app Next dengan baseURL `:3100`: 14 rute x (status
200 + h1 tampil) dan (tidak luber di 390), tiga halaman bebas galat konsol.
Fase 10 menambah `galat-dan-flow.spec.ts` (halaman tidak ditemukan, form
`/flow` berpindah ke `/flow/<kode>`). Total 47 tes, semuanya lulus.

## Checklist elemen (diisi per rute)

Template yang dipakai untuk setiap rute:

- Judul dan subjudul
- Kartu dan urutannya
- Label kolom tabel
- Tombol, tautan, ikon bermakna
- Chip, badge, penanda status
- State kosong, memuat, error
- Perilaku khusus (shortcut, drawer, filter)
