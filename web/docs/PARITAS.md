# Market Labs minimal

| Rute | Fungsi |
|---|---|
| `/` | Screener valuasi dan Fibonacci |
| `/chart/[code]` | Grafik harian dan Market Labs Tools |
| `/pantau` | Tambah, hapus, dan pantau saham |
| `/academy` | Buku pedoman interaktif dengan pencarian topik, tautan dari alat chart, dan PDF |
| `/fundamental/[code]` | Histori laporan keuangan per emiten melalui Chart atau pencarian. Data awal tersedia untuk BBCA. |

Sidebar menampilkan
aktivitas pasar, arus asing, dan emiten terakhir dilihat. Daftar pantauan lengkap
tersedia di halaman Watchlist.
Data arus asing dimuat saat sidebar dibuka. Ticker tetap memperbarui ringkasan
pasar dan daftar pemimpin transaksi saat sidebar tertutup.
Card Screener dan Watchlist sejajar dengan tepi bawah sidebar. Daftar saham
bisa digulir di dalam masing-masing card. Watchlist menampilkan 25 saham per
halaman, filternya berlaku untuk seluruh daftar, dan logo dimuat saat mendekati
area yang terlihat. Pratinjau chart di Screener dimuat setelah pengguna memilih
kode emiten.

Di panel Alat pada chart, ML Detector menandai kandidat dari 30 sesi terakhir.
Smart Money dan Transaction Intelligence memakai agregat harian. Predictive
Market Radar memindai pola harga, transaksi, dan arus asing. ML Confluence
menyaring saham yang memenuhi semua syarat terpilih. Predictive Intelligence
menampilkan simulasi P10–P90 dan median P50 langsung di kanan candle terakhir.
Auto Setup menandai Entry dari harga penutupan, TP1 dan SL simulasi. Keduanya
aktif secara default di halaman chart. Panel tetap memuat uji historis.
Smart Money menambahkan histogram net asing, sedangkan titik emas menandai
lonjakan nilai transaksi. Radar dan Confluence merangkum sesi EOD di atas chart.
Chart memuat data per emiten dari `/api/chart-tools/{code}`. Cone memakai +5 sesi
sebagai default dan menyediakan opsi +10 sesi.
Pola Smart Money dimuat saat panel Radar dibuka atau Radar aktif di chart.

Pada `/chart/[code]`, chart dan panel pasar mengisi ruang antara ticker dan
bilah perintah atau navigasi bawah. Daftar panjang di panel pasar dan Alat
bisa digulir terpisah. Tombol layar penuh memperluas chart hingga tepi layar.
Pada layar sempit atau pendek, tombol Opsi chart membuka kontrol tambahan.
Ticker disembunyikan jika tinggi layar tidak melebihi 540 px.
Tombol Catatan di samping kode saham membuka satu catatan riset per emiten.
Catatan disimpan di browser dan bisa dihapus dengan menyimpan kolom kosong.
Kontrol Bandingkan menampilkan perubahan harga penutupan dua emiten di sesi
yang tersedia untuk keduanya. Grafik dimulai dari 0% pada tanggal awal
rentang terpilih.
