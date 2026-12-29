# Camilan Bu Salmah · v2.0.0

## Jelajah Rasa

Pengembangan lanjutan website KKN untuk UMKM Camilan Bu Salmah di Pelamunan, Serang. Pengunjung bisa menjelajahi lima camilan dalam tur 3D, langsung membuka menu, atau mengajukan permintaan khusus untuk acara.

### Pengalaman pelanggan

- Tampah interaktif di beranda, transisi mengikuti guliran, dan tur dengan kontrol putar, jeda, serta musik opsional.
- Satu daftar pesanan untuk tur, menu, dan detail produk. Jumlah, catatan, serta tanggal opsional disusun menjadi draf WhatsApp. Harga dan ketersediaan dikonfirmasi langsung oleh Bu Salmah.
- Kartu [Google Maps Camilan Bu Salmah](https://maps.app.goo.gl/jPxMKCNa1mhjT5ff6), akses WhatsApp, dan navigasi bawah yang disesuaikan untuk layar kecil.
- Informasi usaha berfokus pada menu, cerita dapur rumahan, dan kontak. Testimoni, galeri, dan FAQ lama yang belum terverifikasi telah dikeluarkan.

### Teknis

- Beranda dengan WebGL dan tur Three.js yang dimuat bertahap. Tersedia versi gambar statis untuk pengurangan gerak, sinyal hemat data, atau perangkat tanpa WebGL 2.
- Gambar WebP untuk ponsel, font lokal, pembatasan resolusi render, dan penghentian render saat adegan tidak terlihat.
- Pengujian otomatis alur pemesanan dan tur. Build statis memisahkan berkas publik dari dokumentasi serta perkakas pengembangan.
- Sumber adegan, dependensi terkunci, bundel siap pakai, lisensi, dan tangkapan layar desktop serta ponsel disertakan dalam repositori.
