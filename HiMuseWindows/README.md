# HiMuse — Kantor Virtual AI-mu (Windows)

Aplikasi Windows Electron, jendela potret ±450x900, desain gradasi
ungu/teal/biru gelap dengan kartu kaca dan ikon garis SVG: header logo +
HiMuse serif, tombol kapsul Broadcast / Muse Talk / Agent Talk / Fitur,
kartu Total Slot (donut), tab Akun Muse / Media Sosial / Agent AI, kartu
akun, navigasi bawah Akun / Kantor / Monitor (bulat menonjol) / Sesi /
Pengaturan.

Data lama tidak dihapus saat update: akun tersimpan di localStorage kunci
`himuse`, sesi login per akun di partition `persist:himuse-<id>`.

## Fitur

- **Slot akun (maks 50):** tambah, edit, hapus, cari per kategori. Klik kartu
  membuka sesi; tombol titik tiga berisi Buka/Edit/Hapus.
- **Profil:** nama dan foto diganti tanpa login ulang. Foto dari file
  JPG/PNG (pratinjau, dikecilkan maks 256px, tersimpan persisten) atau URL.
  Tanpa foto tampil huruf depan nama.
- **Sesi terpisah per akun:** jendela Electron dengan partition
  `persist:himuse-<id>` sendiri, login tiap slot tidak tercampur.
- **Kantor visual:** denah meja per akun (foto, nama, status). Kerja = sesi
  difokuskan, Santai = terbuka tidak difokuskan, Offline = tertutup; status
  diperbarui otomatis dari event focus/blur/closed. Klik meja membuka sesi,
  meja kosong menambah akun.
- **Layar terbagi:** pilih 2–4 akun di menu Sesi, tampil berdampingan dalam
  panel webview dengan partition yang sama seperti jendela biasa. Panel bisa
  diperbesar, dimuat ulang, ditutup. Jendela melebar saat aktif dan kembali
  ke ukuran semula saat ditutup.
- **Broadcast:** pilih akun, pesan disalin, jendela sesi dibuka (tempel manual).
- **Muse Talk / Agent Talk:** ruang catatan pesan lokal.
- **Monitor:** jumlah akun per kategori, sesi aktif, status VPN.
- **Sesi:** daftar sesi terbuka, fokus, tutup, layar terbagi.
- **Pengaturan:** nama aplikasi, warna aksen, hapus data dengan konfirmasi.
- **VPN VLESS (menu Fitur):** impor link `vless://` (UUID disamarkan),
  Connect/Disconnect. Xray core disertakan saat build (diunduh workflow dari
  rilis resmi XTLS/Xray-core, masuk `extraResources`). Saat Connect, aplikasi
  menjalankan Xray dengan config hasil parse, mengetes koneksi nyata lewat
  proxy SOCKS lokal (request HTTPS, IP keluar ditampilkan), lalu memasang
  proxy ke semua sesi akun. Disconnect melepas proxy dan menghentikan Xray.
  Error ditampilkan apa adanya bila gagal.

## Menjalankan & build

```bash
npm install
npm start          # jalankan aplikasi (VPN butuh xray/xray.exe di folder project)
npm run dist       # build EXE portable (Windows) ke dist/HiMuse-Windows.exe
```

Build otomatis lewat GitHub Actions: workflow
`.github/workflows/build-windows-himuse.yml` (folder project ini ditaruh di
root repo sebagai `HiMuseWindows/`, file workflow disalin ke
`.github/workflows/` root repo). Workflow mengunduh Xray windows-64 resmi,
membangun EXE, dan menerbitkannya ke Release `latest` sebagai
`HiMuse-Windows.exe`.
