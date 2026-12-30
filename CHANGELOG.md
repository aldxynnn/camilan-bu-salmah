# Camilan Bu Salmah

## v2.0.1 · Beranda lebih ringan

- Tampah dan rempeyek masuk dengan animasi 3D CSS. WebGL aktif saat pengunjung mulai menggunakan karusel di perangkat yang mendukungnya.
- Web Worker menangani bentuk, tekstur, dan gerak tampah. Render berhenti saat posisi sudah stabil atau tampah berada di luar layar.
- Dua gambar utama berkurang dari 127 KB ke 107 KB di ponsel dan dari 388 KB ke 213 KB di desktop. Empat font lokal berkurang dari 190 KB ke 67 KB.
- Posisi awal tampah ditetapkan langsung di HTML dan CSS. Pengujian otomatis memeriksa ukuran berkas, jeda render, dan kembalinya tampilan CSS jika konteks WebGL hilang.

## v2.0.0 · Jelajah Rasa

Pengembangan lanjutan website KKN untuk UMKM Camilan Bu Salmah di Pelamunan, Serang. Pengunjung bisa menjelajahi lima camilan dalam tur 3D, langsung membuka menu, atau mengajukan permintaan khusus untuk acara.

### Pengalaman pelanggan

- Tampah interaktif di beranda, transisi mengikuti guliran, dan tur dengan kontrol putar, jeda, serta musik opsional.
- Satu daftar pesanan untuk tur, menu, dan detail produk. Jumlah, catatan, serta tanggal opsional disusun menjadi draf WhatsApp. Harga dan ketersediaan dikonfirmasi langsung oleh Bu Salmah.
- Peta Pelamunan memenuhi kartu di HP dan bisa diketuk untuk membuka [Google Maps Camilan Bu Salmah](https://maps.app.goo.gl/jPxMKCNa1mhjT5ff6). Peta interaktif tersedia di desktop. Data pratinjau peta berasal dari [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- Informasi usaha berfokus pada menu, cerita dapur rumahan, dan kontak. Testimoni, galeri, dan FAQ lama yang belum terverifikasi telah dikeluarkan.

### Teknis

- Beranda dengan WebGL dan tur Three.js yang dimuat bertahap. Tersedia versi gambar statis untuk pengurangan gerak, sinyal hemat data, atau perangkat tanpa WebGL 2.
- Gambar WebP untuk ponsel, font lokal, pembatasan resolusi render, dan penghentian render saat adegan tidak terlihat.
- Gerakan kamera mengikuti waktu antarframe. Web Worker menghitung geometri agar guliran tetap responsif ketika adegan baru dimuat.
- Pengujian otomatis alur pemesanan dan tur. Build statis memisahkan berkas publik dari dokumentasi serta perkakas pengembangan.
- Sumber adegan, dependensi terkunci, bundel siap pakai, lisensi, dan tangkapan layar desktop serta ponsel disertakan dalam repositori.
