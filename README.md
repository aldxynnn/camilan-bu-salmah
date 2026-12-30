# Camilan Bu Salmah

**Dapur rumahan di Pelamunan, Kabupaten Serang, Banten** · [Situs usaha](https://camilan-bu-salmah.vercel.app/) · [Google Maps](https://maps.app.goo.gl/jPxMKCNa1mhjT5ff6) · [Catatan versi](CHANGELOG.md)

Saya membuat website ini saat **Kuliah Kerja Nyata (KKN)** untuk membantu UMKM Camilan Bu Salmah memperkenalkan dagangannya dan memudahkan pelanggan menghubungi pemilik usaha. Bu Salmah membuat camilan di rumah dan juga menerima permintaan khusus, termasuk suguhan untuk acara.

![Beranda Camilan Bu Salmah dengan tampah rempeyek di atas meja](docs/screenshots/beranda.jpg)

## Dari tampah ke WhatsApp

Pelanggan yang sudah tahu mau membeli apa bisa langsung memilih **Lihat Menu**. Untuk yang masih ingin melihat-lihat, **Jelajah Rasa** mengajak mereka menelusuri lima camilan dari rempeyek hingga odading. Keduanya terhubung ke daftar pesanan yang sama.

| Beranda | Jelajah Rasa | Menu |
| :---: | :---: | :---: |
| ![Tampah di beranda ponsel](docs/screenshots/hp-beranda.jpg) | ![Rempeyek terbelah dalam tur di ponsel](docs/screenshots/hp-jelajah.jpg) | ![Kelima camilan dan tombol tambah](docs/screenshots/hp-menu.jpg) |

1. Geser tampah, ketuk camilan untuk membaca detailnya, atau buka menu. Pilih **rempeyek, rengginang, donat, popcorn**, atau **odading**.
2. Tuliskan jumlah dengan satuan yang sesuai, misalnya *2 bungkus* atau *20 buah*. Untuk acara, pelanggan bisa menyebutkan tanggal dan kebutuhan khusus tanpa memilih produk terlebih dahulu.
3. **Lanjut ke WhatsApp** membuka draf pesan. Pelanggan memeriksa dan mengirimnya sendiri. Bu Salmah mengonfirmasi harga, ketersediaan, dan kesanggupan memenuhi pesanan.

Pilihan camilan dan jumlah disimpan di `sessionStorage` selama sesi tab. Situs tidak menyimpan catatan dan tanggal ke penyimpanan itu. Tidak ada akun pelanggan, pembayaran otomatis, atau basis data pesanan.

## Jelajah Rasa

![Donat dalam tur interaktif dengan pilihan adegan dan kontrol musik](docs/screenshots/jelajah.jpg)

Tombol di beranda memulai tur. Gulir untuk mengambil alih, ketuk nama camilan untuk melompat ke adegan lain, atau gunakan tombol panah saat fokus berada di tur. Saat 3D tersedia, ketuk camilan untuk mematahkan rempeyek, memutar rengginang, menabur meses, meletupkan jagung, atau menabur wijen. Musik dimulai hanya jika pengunjung menyalakannya.

### Cara kerja di perangkat berbeda

- **Beranda** menampilkan tampah, rempeyek, dan bayangan dalam lapisan 3D CSS sejak awal. Saat pengunjung berinteraksi dengan karusel, Web Worker menjalankan WebGL di OffscreenCanvas pada perangkat yang mendukungnya. Setelah gerakan selesai, tampah berhenti digambar ulang. Gerak pelan saat diam ditangani CSS.
- **Ukuran aset** untuk dua gambar utama, meja dan tampah pertama, sekitar 107 KB pada layar hingga 900 piksel dan 213 KB pada layar lebih lebar. Empat font lokal berjumlah 67 KB. Angka ini mengukur berkas tersebut saja.
- **Tur** menggunakan Three.js. Kode 3D dimuat ketika pengunjung mendekati tur atau berinteraksi dengan tautannya. Tekstur disiapkan per adegan dan Web Worker menghitung bentuk camilan di luar utas utama. Gerak kamera mengikuti kecepatan gulir dan melambat saat berhenti. Render berhenti ketika keluar dari tur atau tab disembunyikan.
- **Akses alternatif** tersedia melalui gambar statis jika WebGL 2 tidak tersedia, browser memberi sinyal hemat data, atau pengunjung memilih pengurangan gerak. Menu, formulir, dan tautan kontak tetap dapat digunakan.
- **Kontak** menampilkan [pratinjau peta di ponsel](docs/screenshots/hp-lokasi.jpg) yang bisa diketuk untuk membuka lokasi di Google Maps. Pada layar lebar dengan tetikus, peta interaktif dimuat saat mendekati bagian lokasi.

## Menjalankan secara lokal

Website memakai HTML, CSS, dan JavaScript tanpa framework aplikasi. Font, audio, gambar, dan kode tur sudah tersedia di repositori. Dengan Python 3, jalankan perintah berikut dari direktori utama.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Buka [localhost](http://127.0.0.1:4173/). Gunakan HTTP atau HTTPS agar tekstur 3D bisa dimuat. Google Maps dan WhatsApp memerlukan akses internet.

### Pengujian dan publikasi

Gunakan Node.js 22 atau 24 untuk pemeriksaan dan build statis. Perintah ini tidak memerlukan instalasi paket.

```sh
node tests/site.cjs
node tests/journey.cjs
node scripts/build.cjs
python -m http.server 4174 --bind 127.0.0.1 --directory dist
```

- [Pemeriksaan situs](tests/site.cjs) meliputi batas ukuran aset, jeda render tampah, navigasi internal, lima menu, tujuan kontak, dan isi draf WhatsApp. Pengujian menyimulasikan pembukaan WhatsApp tanpa mengirim pesan.
- [Pemeriksaan tur](tests/journey.cjs) menyimulasikan perpindahan adegan, jeda, pemilihan produk, akhir tur, dan mode hemat data serta pengurangan gerak. Periksa juga hasil visual melalui [pratinjau build](http://127.0.0.1:4174/).
- [Konfigurasi Vercel](vercel.json) menjalankan pengujian sebelum menyalin berkas publik ke `dist/`. Hanya berkas yang tercantum di [skrip build](scripts/build.cjs) yang disajikan. Tambahkan aset baru ke daftar tersebut.

### Mengubah adegan 3D

Sunting [sumber tur](tour/world.js) atau [pembentuk geometri](tour/mesh.js), lalu buat ulang bundel lokal. Simpan perubahan sumber bersama `assets/tour/world.js` dan `assets/tour/mesh-worker.js` agar pratinjau statis tetap dapat dijalankan dari klon baru.

```sh
npm ci --prefix tour
npm run build --prefix tour
npm audit --prefix tour
```

## Panduan pemeliharaan

| Bagian | Berkas |
| --- | --- |
| Informasi usaha, menu, tautan WhatsApp, dan lokasi | [index.html](index.html) |
| Tata letak dan gerak tampah | [style.css](style.css) · [tray.js](tray.js) · [tray-worker.js](tray-worker.js) |
| Karusel, pilihan produk, dan draf pesan | [script.js](script.js) |
| Teks, kontrol, dan transisi tur | [journey.js](journey.js) · [journey.css](journey.css) |
| Kamera, pencahayaan, bentuk camilan, dan partikel | [tour/world.js](tour/world.js) |
| Gambar dan suara | [Menu](assets/menu/) · [Suasana dapur](assets/scene/) · [Tur](assets/tour/) |

Jika kontak berubah, cocokkan semua tautan `wa.me` dengan nomor yang ditampilkan. Formulir mengambil tujuan dari tautan WhatsApp di navigasi. Perbarui pula pengujian kontak dan titik peta jika ada perubahan. `CNAME` berasal dari konfigurasi situs awal. Saat berganti domain, periksa juga alamat absolut `og:image`.

## Visual dan lisensi

Pratinjau peta Pelamunan digambar dari data jalan, bangunan, dan aliran air [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) dengan lisensi ODbL. Penanda di tengah mengikuti koordinat tempat usaha di Google Maps. Untuk petunjuk perjalanan terbaru, buka tautan Google Maps di kartu lokasi.

Gambar detail diolah dari aset menu pada versi awal proyek. Tampah, latar meja dan dapur, adegan tangan, tekstur tur, serta musik dibuat dengan bantuan AI. Visual artistik ini tidak dimaksudkan sebagai dokumentasi foto kondisi dapur atau jaminan tampilan setiap pesanan.

Three.js menggunakan [lisensi MIT](assets/tour/THREE-LICENSE.txt). Font [Newsreader](assets/fonts/newsreader-LICENSE.txt), [DM Sans](assets/fonts/dm-sans-LICENSE.txt), dan [Caveat](assets/fonts/caveat-LICENSE.txt) disertakan dengan lisensi SIL Open Font License.
