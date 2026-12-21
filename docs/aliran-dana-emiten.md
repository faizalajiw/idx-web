<!-- arsip -->

# Aliran Dana Emiten (`/flow` + `/flow/[code]`)

## 1. Ringkasan Fungsi
Satu halaman untuk membaca aliran dana satu emiten: arah asing harian dan timeline skor akumulasi. Pengguna: analis yang sudah memilih emiten dan ingin melihat jejak aliran. Tanpa kode, halaman menampilkan pemilih dan empty state.

## 2. Route & Berkas
- URL indeks: `/flow` → [`routes/flow/+page.svelte`](../web/src/routes/flow/+page.svelte) (tanpa emiten)
- URL detail: `/flow/[code]` → [`routes/flow/[code]/+page.svelte`](../web/src/routes/flow/[code]/+page.svelte)
- Workspace: [`components/FlowWorkspace.svelte`](../web/src/lib/components/FlowWorkspace.svelte)
- Komponen: `ForeignFlowCard`, `FlowTimelineCard` ([components/](../web/src/lib/components/))
- Hook: `useWatchlist()` (untuk saran cepat, [hooks.svelte.ts](../web/src/lib/hooks.svelte.ts)); `useStockForeignFlow(code, 30, 10)` ([hooks.svelte.ts](../web/src/lib/hooks.svelte.ts)); `useStockBrokerActivity(code, lookback)` ([hooks.svelte.ts](../web/src/lib/hooks.svelte.ts), 300 detik)

## 3. Penjelasan Per-Card / Per-Panel

### Pemilih Emiten (StockPicker)
| Field | Isi |
|---|---|
| Nama card | Pemilih emiten |
| Komponen | [FlowWorkspace.svelte](../web/src/lib/components/FlowWorkspace.svelte) (`StockPicker`) |
| Fungsi | Input kode dan saran cepat (8 kode dari watchlist) |
| Sumber data | `useWatchlist()` → `GET /api/watchlist` ([app.py:354](../../idx-scraper/src/idx_scraper/api/app.py)) |
| Rumus/Logika | Filter kode berdasarkan teks; emiten aktif selalu ditawarkan |
| Periode/Window | — |
| Interaksi | Ketik kode + Enter/Lihat → `/flow/{KODE}`; chip cepat → link |
| Empty/Loading/Error | Saran kosong bila watchlist kosong |

### Arus Asing (ForeignFlowCard)
| Field | Isi |
|---|---|
| Nama card | Arus Asing |
| Komponen | [ForeignFlowCard.svelte](../web/src/lib/components/ForeignFlowCard.svelte) (`code` prop) |
| Fungsi | Arah net asing harian, streak, flip terakhir, dan lama sejak flip |
| Sumber data | `GET /api/stocks/{code}/foreign-flow?days=30&peer_days=10` ([app.py:559](../../idx-scraper/src/idx_scraper/api/app.py)) → `get_stock_foreign_flow` ([broker_flow.py:165](../../idx-scraper/src/idx_scraper/api/analytics/broker_flow.py)); cache `stock_foreign_flow:{code}:{days}:{peer_days}:{peer_limit}` |
| Rumus/Logika | Arah = tanda net asing harian; streak = jumlah sesi berturut-turut searah; flip = pergantian tanda; peer = emiten sebanding |
| Periode/Window | 30 sesi; peer 10 sesi |
| Interaksi | Hover pada titik peer; "Emiten ini" ditandai |
| Empty/Loading/Error | Pesan "Belum ada data aliran asing..." bila kosong; skeleton; error message |

### Timeline Aliran Dana (FlowTimelineCard)
| Field | Isi |
|---|---|
| Nama card | Timeline Aliran Dana |
| Komponen | [FlowTimelineCard.svelte](../web/src/lib/components/FlowTimelineCard.svelte) |
| Fungsi | Skor akumulasi per tanggal dan median pasar sebagai pembanding |
| Sumber data | `GET /api/stocks/{code}/broker-activity?lookback=60` ([app.py:540](../../idx-scraper/src/idx_scraper/api/app.py)) → `get_stock_broker_activity` ([broker_activity.py:270](../../idx-scraper/src/idx_scraper/api/analytics/broker_activity.py)); skor dari `broker_activity_snapshot` ([broker_activity.py:58](../../idx-scraper/src/idx_scraper/api/analytics/broker_activity.py)) |
| Rumus/Logika | Skor 0–100 dari faktor aliran yang lolos gate IC; median = median skor pasar pada tanggal itu |
| Periode/Window | Lookback 60 sesi (default) |
| Interaksi | Tooltip per titik: tanggal, skor, median |
| Empty/Loading/Error | Pesan: butuh ≥ 2 sesi berskor dan faktor tervalidasi IC |

Komposisi broker (asing/lokal/BUMN) tidak lagi ditampilkan di halaman ini karena bersifat pasar, bukan per emiten. Lihat [Aktivitas Broker](aktivitas-broker.md).

## 4. Data Flow (end-to-end)
```
Ingest EOD (foreign_flow, broker_activity) → Postgres
  → analytics.get_stock_foreign_flow / get_stock_broker_activity
  → GET /api/stocks/{code}/... → auto-refresh → ForeignFlowCard, FlowTimelineCard
```

## 5. Cara Pengambilan / Update Data
- **On-demand** dengan cache in-process (600–3600 detik). Data sumber diisi job EOD.
- **Job**: pipeline EOD `refresh_s2` (16:10 WIB) — termasuk tahap broker summary/bandarmologi ([serve.py](../../idx-scraper/src/idx_scraper/cli/serve.py)).
- **Refresh UI**: auto-refresh 30 detik (foreign, broker flow), 300 detik (broker activity per emiten).
- **Reset cache**: `POST /api/cache/clear`.
- **Idempotensi**: upsert per (tanggal, emiten/broker) [BELUM TERVERIFIKASI detail upsert].
- **Fallback**: pesan kosong; tidak ada sumber alternatif.

## 6. Dependensi & Relasi Menu
- Dibuka dari [Foreign Flow](foreign-flow.md), [Aktivitas Broker](aktivitas-broker.md), dan [Halaman Detail Emiten](halaman-detail.md).
- Skor berasal dari [Faktor & Kalibrasi](faktor.md) (IC gate).

## 7. Catatan Batasan & Edge Case
- Timeline butuh minimal 2 sesi berskor dan faktor tervalidasi; bila tidak, kartu kosong.
- Komposisi broker tidak ditampilkan di halaman ini (dihapus karena membingungkan; bersifat pasar, bukan per emiten).
- Data EOD: tidak real-time.
