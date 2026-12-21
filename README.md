# RIZXENN Clone

Aplikasi Android untuk memakai banyak akun satu layanan (Muse AI, ChatGPT, Claude, Instagram, TikTok, dll.) dalam satu aplikasi.

## Fitur
- Beranda bergaya modern: pencarian, tab Semua / AI / Sosial / Favorit.
- Kartu layanan dengan daftar akun (Akun 1, Akun 2, Akun 3, ...), tombol **BUKA**, favorit, ganti nama, hapus.
- Tiap akun punya sesi login sendiri (WebView multi-profile, androidx.webkit 1.9+).
- Layar sesi: ganti akun cepat lewat chip di atas, tombol **+ Akun**.
- **Kirim ke semua akun**: ketik sekali, kirim ke semua akun yang terbuka.
- Tambah layanan sendiri (nama, URL, kategori).

## Batasan
- Butuh Android System WebView versi baru agar sesi benar-benar terpisah. Jika tidak didukung, muncul peringatan dan sesi dipakai bersama.
- Login Google sering diblokir di WebView; pakai login email/password bila ada.

## Build
GitHub Actions (`.github/workflows/build-apk.yml`) membuat artifact `RizxennClone-APK`.
