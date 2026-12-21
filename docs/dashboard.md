<!-- arsip -->

﻿# Dashboard (`/`)

## 1. Ringkasan Fungsi
Halaman pembuka: satu layar menjawab "bagaimana kondisi pasar hari ini?". Menampilkan IHSG, regime volatilitas, berita terbaru, ringkasan breadth, leaderboard likuiditas, sinyal teknikal, dan chart emiten terpilih. Pengguna: semua (trader, analis, PM). Dipakai saat membuka aplikasi / cek cepat kondisi sesi.

## 2. Route & Berkas
- URL: `/` → [`routes/+page.svelte`](../web/src/routes/+page.svelte)
- Komponen: [MarketOverview](../web/src/lib/components/MarketOverview.svelte), [TopLeadersPanel](../web/src/lib/components/TopLeadersPanel.svelte), [TopBrokersPanel](../web/src/lib/components/TopBrokersPanel.svelte), [SignalsPanel](../web/src/lib/components/SignalsPanel.svelte), [TechnicalChart](../web/src/lib/components/TechnicalChart.svelte), [MarketRegimeCard](../web/src/lib/components/MarketRegimeCard.svelte), [DataHealthCard](../web/src/lib/components/DataHealthCard.svelte), [LastUpdated](../web/src/lib/components/LastUpdated.svelte)
- Hooks: `useMarketOverview`, `useMarketTradeSummary`, `useDataHealth`, `useMarketRegime`, `useMarketLeaders`, `useTopBrokers`, `useSignals`, `useTechnical`, `useNarration` ([hooks.svelte.ts](../web/src/lib/hooks.svelte.ts))

## 3. Penjelasan Per-Card

### Hero IHSG (Volume/Value/Emiten + Reguler/Non-Reguler)
| Field | Isi |
|---|---|
| Nama card | IHSG · Composite (hero) |
| Komponen | `HeroIndex`/`SegmentBox` di [`routes/+page.svelte`](../web/src/routes/+page.svelte) |
| Fungsi | Harga IHSG + perubahan, volume/value total, jumlah emiten aktif, rincian pasar reguler vs non-reguler |
| Sumber data | `GET /api/market/overview` ([app.py:275](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_market_overview` ([inti.py:199](../../idx-scraper/src/idx_scraper/api/services/inti.py)) → tabel `index_quotes`; `GET /api/market/trade-summary` → `research.market_segment_daily` |
| Rumus/Logika | `index_quotes` close/change/percent; segment share = value segmen ÷ total ([inti.py:56](../../idx-scraper/src/idx_scraper/api/services/inti.py) `_segment`, `_share`) |
| Periode/Window | Sesi terbaru; volume dalam lot (1 lot = 100 lembar) |
| Interaksi | Hover `InfoHint` untuk definisi pasar |
| Empty/Loading/Error | Bila `trade.date` null → teks "data sesi terbaru belum tersedia" |

### Kesehatan Data (gerbang kepercayaan)
| Field | Isi |
|---|---|
| Nama card | Kesehatan Data |
| Komponen | [DataHealthCard.svelte](../web/src/lib/components/DataHealthCard.svelte) |
| Fungsi | Menjawab "boleh percaya angka di layar ini?": kesegaran EOD, cakupan kolom `foreign_*`, jumlah baris per sesi vs median, hari bursa tanpa sesi. Ditempatkan tepat setelah hero supaya sisa halaman dibaca dengan kesadaran itu |
| Sumber data | `GET /api/data-health` ([app.py:243](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_data_health` ([kesehatan.py](../../idx-scraper/src/idx_scraper/api/services/kesehatan.py)) → `research.prices_pit`, `index_quotes`, `research.raw_eod`, `index_summary_daily` |
| Rumus/Logika | Evaluator murni di `idx_scraper/health.py`. Dipakai bersama `idx health` (exit 1 kalau ada temuan) + job `health_eod` (Telegram) + endpoint ini, jadi tak ada dua cerita berbeda: `evaluate_health` (tanggal vs hari bursa), `evaluate_field_coverage` (`foreign_net` per sesi), `evaluate_row_counts` (baris < 50% median) & `evaluate_session_gaps` (+ `count_sessions_between`: berapa sesi tertinggal) |
| Periode/Window | 30 sesi terakhir untuk kolom & baris; seluruh riwayat `raw_eod` untuk lubang sesi. Pemeriksa baris melewati sesi hari ini (`in_progress`): saat ingest sore berjalan, sesi yang belum lengkap itu bukan kerusakan — lubang sesi tak perlu perlakuan itu karena hanya dihitung di dalam rentang sesi yang sudah ada |
| Interaksi | Hover `InfoHint`; badge status Sehat / Menunggu / Waspada / Bermasalah |
| Status & bahaya | `Menunggu` = sesi hari ini belum masuk (normal sebelum ±16:15 WIB) — BUKAN alarm. `Waspada` = sesi tertinggal, kolom bolong, sesi separuh, atau pemeriksa yang tak memeriksa apa pun (`checked == 0`). `Bermasalah` = sudah lewat batas 16:00 WIB. Payload `ok` = "bersih DAN lengkap", jadi hari kerja pagi `ok: false` itu wajar; penanda darurat adalah `freshness.overdue`. Keadaan `checked == 0` juga membuat `idx health` keluar 1 dan job Telegram berbunyi — "tidak ada yang diperiksa" bukan hijau |
| Empty/Loading/Error | Endpoint belum aktif → teks kuning "penjaga data tidak terbaca … perlakukan angka dengan curiga" |
| Catatan | Hari bursa dipilah dari kalender IHSG (`index_summary_daily` ∪ `index_quotes`) — libur nasional tidak perlu daftar manual. Bila acuan IHSG kosong, evaluator jatuh ke basis hari-kerja dan footer kartu mengatakannya; bila acuan lebih pendek dari rentang `raw_eod`, basis ditandai `kalender-bursa-pendek` karena lubang di luar cakupannya tidak terlihat |

### Suasana Pasar (Regime)
| Field | Isi |
|---|---|
| Nama card | Suasana Pasar |
| Komponen | [MarketRegimeCard.svelte](../web/src/lib/components/MarketRegimeCard.svelte) |
| Fungsi | Status tren & volatilitas IHSG (ADX(14)+DI, realized vol 20 hari) |
| Sumber data | `GET /api/market/regime` ([app.py:293](../../idx-scraper/src/idx_scraper/api/app.py)) → `analytics.get_market_regime` ([market.py:20](../../idx-scraper/src/idx_scraper/api/analytics/market.py)) → `index_summary_daily`, fallback breadth `research.latest_pit` |
| Rumus/Logika | Regime dari ADX/DI + realized vol → label tren/ranging/transisi; klasifikasi di `research/regime.py` |
| Periode/Window | 20 hari (vol), ADX 14 |
| Interaksi | — |
| Empty/Loading/Error | Skeleton/Empty/Error via [EmptyState](../web/src/lib/components/EmptyState.svelte)/[ErrorState](../web/src/lib/components/ErrorState.svelte)/[Skeleton](../web/src/lib/components/Skeleton.svelte) |

### MarLabs News
| Field | Isi |
|---|---|
| Nama card | MarLabs News |
| Komponen | [NewsCards.svelte](../web/src/lib/components/NewsCards.svelte) (LatestNewsCard) |
| Fungsi | Judul terbaru dari Stockbit Snips (7 hari terakhir), Top 3 di kartu. Tombol "Lihat semua" membuka modal berisi semua berita; klik judul membuka sumber di tab baru |
| Sumber data | GET /api/news/latest?limit=20 → `news.latest` → tabel `news_items` (sumber: snips.stockbit.com) |
| Rumus/Logika | Urut published_at desc; retensi 7 hari (auto-prune) |
| Periode/Window | Real-time (ingest tiap NEWS_INTERVAL, default 900 detik) |
| Interaksi | Tombol "Lihat semua" → modal; klik judul buka sumber di tab baru |
| Empty/Loading/Error | Skeleton/Empty/Error; auto-refresh refresh 120s |
### Ringkasan Pasar (Breadth)
| Field | Isi |
|---|---|
| Nama card | Ringkasan Pasar |
| Komponen | [MarketOverview.svelte](../web/src/lib/components/MarketOverview.svelte) |
| Fungsi | Jumlah naik/turun/stagnan, breadth |
| Sumber data | `GET /api/market/overview` → `services.get_market_overview` → `index_quotes` |
| Rumus/Logika | Agregasi field `totals` di `get_market_overview` |
| Periode/Window | Sesi terbaru |
| Interaksi | — |
| Empty/Loading/Error | Skeleton/Empty/Error |

### Leaderboard (Volume / Value / Frekuensi)
| Field | Isi |
|---|---|
| Nama card | Top Leader (3 varian) |
| Komponen | [TopLeadersPanel.svelte](../web/src/lib/components/TopLeadersPanel.svelte) (`metric="volume"/"value"/"frequency"`) |
| Fungsi | 5 emiten teratas per metrik likuiditas |
| Sumber data | `GET /api/market/leaders?metric=` ([app.py:304](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_market_leaders` ([pasar.py:149](../../idx-scraper/src/idx_scraper/api/services/pasar.py)) → `stock_summary_daily`/`stock_quotes` |
| Rumus/Logika | Realtime dari `stock_quotes` saat jam bursa, EOD dari `stock_summary_daily` ([pasar.py:34](../../idx-scraper/src/idx_scraper/api/services/pasar.py) `_leaders_eod`, `:82` `_leaders_intraday`) |
| Periode/Window | Sesi terbaru |
| Interaksi | Klik emiten → set `selected` → chart di bawah |
| Empty/Loading/Error | Skeleton/Empty/Error |

### Top Broker
| Field | Isi |
|---|---|
| Nama card | Top Broker |
| Komponen | [TopBrokersPanel.svelte](../web/src/lib/components/TopBrokersPanel.svelte); logo kode broker lewat [TickerLogo.svelte](../web/src/lib/components/TickerLogo.svelte) `basePath="/logos/brokers"`, monogram bila file tidak ada |
| Fungsi | Broker teraktif per nilai transaksi, dengan logo di samping kode broker |
| Sumber data | `GET /api/market/top-brokers` ([app.py:313](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_top_brokers` ([pasar.py:167](../../idx-scraper/src/idx_scraper/api/services/pasar.py)) → `research.broker_daily` |
| Rumus/Logika | Rank value per `broker_code` pada `trade_date` terbaru |
| Periode/Window | EOD harian seluruh pasar |
| Interaksi | — |
| Empty/Loading/Error | Skeleton/Empty/Error |

### Trading Signals
| Field | Isi |
|---|---|
| Nama card | Trading Signals |
| Komponen | [SignalsPanel.svelte](../web/src/lib/components/SignalsPanel.svelte) |
| Fungsi | Sinyal BUY/SELL/HOLD rule-based per emiten |
| Sumber data | `GET /api/signals` ([app.py:423](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_signals` ([sinyal.py:392](../../idx-scraper/src/idx_scraper/api/services/sinyal.py)) → `research.latest_pit` |
| Rumus/Logika | SMA20/50 + RSI(14) rule-based ([SignalsPanel.svelte:128](../web/src/lib/components/SignalsPanel.svelte)) |
| Periode/Window | SMA20/50, RSI 14, min 25 hari ([sinyal.py:392](../../idx-scraper/src/idx_scraper/api/services/sinyal.py)) |
| Interaksi | Klik emiten → chart |
| Empty/Loading/Error | Skeleton/Empty/Error |

### Technical Chart
| Field | Isi |
|---|---|
| Nama card | Technical Chart |
| Komponen | [TechnicalChart.svelte](../web/src/lib/components/TechnicalChart.svelte) |
| Fungsi | Close, MA20/50, Bollinger, RSI, MACD |
| Sumber data | `GET /api/stocks/{code}/technical` ([app.py:446](../../idx-scraper/src/idx_scraper/api/app.py)) → `services.get_technical_chart` ([sinyal.py:441](../../idx-scraper/src/idx_scraper/api/services/sinyal.py)) → `stock_daily`, live bar dari `stock_quotes` |
| Rumus/Logika | OHLC historis + live bar di-merge ([pasar.py:331](../../idx-scraper/src/idx_scraper/api/services/pasar.py) `_live_bar`, `:356` `_merge_live_bar`) |
| Periode/Window | ~60 sesi |
| Interaksi | Tampil saat ada emiten terpilih |
| Empty/Loading/Error | Empty bila belum pilih emiten |

## 4. Data Flow (end-to-end)
IDX/DataIDX → `cf_transport.py` → `live_capture.py` → PostgreSQL (`index_quotes`, `stock_quotes`, `index_summary_daily`, `stock_summary_daily`, `research.broker_daily`, `research.latest_pit`) → `paket analytics/` + `services.py` → FastAPI (`/api/market/*`, `/api/signals`, `/api/stocks/{code}/technical`) → auto-refresh (30s) → `routes/+page.svelte` render.

## 5. Cara Pengambilan / Update Data
- **Kapan dibuat**: campuran — `overview`/`leaders` on-demand dari snapshot terbaru; `trade-summary` dari agregat EOD.
- **Job**: interval `idx` (60s, refresh index), `wl` (60s, watchlist/leaders). Cron EOD `refresh_s2` 16:10 mengisi snapshot harian. Lihat [serve.py](../../idx-scraper/src/idx_scraper/cli/serve.py).
- **Refresh UI**: auto-refresh 30s (overview/leaders/signals/technical), 60s (trade-summary), 120s (news), 300s (regime).
- **Idempotensi**: upsert pada `trade_date`/`code`.
- **Fallback**: breadth dari `research.latest_pit` bila `index_summary_daily` kosong.

## 6. Dependensi & Relasi Menu
Feed ke hampir semua menu lain (klik emiten → `/stock/[code]`). Bergantung pada EOD pipeline yang juga mengisi Radar/Foreign/Aliran Dana.

## 7. Batasan & Edge Case
- Angka volume/value final hanya setelah pasar tutup.
- Data delayed ~5–15 menit (label UI).
- `stock_quotes` (live) bisa stale di luar jam bursa; leaderboard jatuh ke EOD.


