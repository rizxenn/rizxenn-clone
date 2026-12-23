# HiMuse — Kantor Virtual AI-mu (Windows)

Aplikasi Windows Electron dengan desain gradasi ungu-teal: header logo + HiMuse,
tombol Broadcast / Muse Talk / Agent Talk / Fitur, kartu Total Slot, tab
Akun Muse / Media Sosial / Agent AI, daftar kartu akun, dan navigasi bawah
Akun / Kantor / Monitor / Sesi / Pengaturan.

## Fitur

- **Slot akun (maks 50):** tambah, edit, hapus, cari akun per kategori.
- **Sesi terpisah per akun:** tiap akun dibuka di jendela Electron dengan
  partition `persist:himuse-<id>` sendiri, jadi login tiap slot tidak tercampur.
- **Broadcast:** pilih akun tujuan, prompt disalin ke clipboard, jendela tiap
  akun dibuka — tempel prompt di tiap jendela.
- **Muse Talk / Agent Talk:** ruang bersama sederhana, pesan tersimpan lokal,
  bisa sekalian di-broadcast ke akun terpilih.
- **Monitor:** statistik slot per kategori dan sesi aktif.
- **Sesi:** daftar jendela sesi yang sedang terbuka, fokus/tutup sesi.
- **Pengaturan:** nama aplikasi dan warna aksen.
- **VPN VLESS (menu Fitur):** impor link `vless://`, tampilkan server/port
  dengan UUID tersamar, simpan konfigurasi, hasilkan dan unduh file config
  Xray JSON, tombol salin config.

## Catatan VPN VLESS

Aplikasi ini **belum menyambungkan VPN sendiri**. Untuk benar-benar tersambung
diperlukan core **Xray** eksternal:

1. Impor link VLESS di menu Fitur, unduh `himuse-vless.json`.
2. Jalankan Xray: `xray run -c himuse-vless.json`
3. Arahkan aplikasi/sistem ke proxy lokal `127.0.0.1:10808` (SOCKS) atau
   `127.0.0.1:10809` (HTTP).

File config berisi UUID lengkap — simpan baik-baik, jangan dibagikan.

## Menjalankan & build

```bash
npm install
npm start          # jalankan aplikasi
npm run dist       # build EXE portable (Windows) ke dist/HiMuse-Windows.exe
```

Build otomatis lewat GitHub Actions: workflow
`.github/workflows/build-windows-himuse.yml` (folder project ini ditaruh di
root repo sebagai `HiMuseWindows/`), hasil EXE diterbitkan ke Release `latest`.
