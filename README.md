# Website Agenda & Jadwal Pimpinan (Google Apps Script)

Aplikasi web untuk mencatat, mengatur, dan memantau jadwal pimpinan berbasis **Google Apps Script** dengan database **Google Sheets** otomatis serta fitur **Notifikasi Desktop Browser + Alarm Suara**.

## Fitur Utama
- **Database Google Sheets Otomatis**: Membuat sheet `Jadwal` dan `Pengaturan` secara otomatis saat pertama kali dijalankan.
- **Dashboard & Ringkasan**: Jumlah agenda hari ini, 7 hari mendatang, prioritas tinggi, selesai, serta banner *countdown* **Agenda Berikutnya**.
- **Multi-Tampilan**: Tab *Hari Ini*, *Mendatang*, *Semua Agenda*, dan *Kalender Bulanan* interaktif.
- **Filter & Pencarian**: Cari berdasarkan judul/lokasi/catatan serta filter kategori, prioritas, dan status.
- **Notifikasi Desktop & Alarm Suara**:
  - Pengingat otomatis sebelum jadwal dimulai (bisa diatur per jadwal: tepat waktu, 5, 10, 15, 30, 60, atau 120 menit sebelumnya) dan saat jadwal tepat dimulai.
  - 3 pilihan nada alarm (*Executive Chime*, *Classic Bell*, *Urgent Pulse*) menggunakan Web Audio API tanpa file audio eksternal.
  - Fitur **Tunda 5 Menit (Snooze)** pada pop-up pengingat.
- **Sinkronisasi Otomatis**: Data disinkronkan secara berkala dengan Google Sheets.

## Cara Deploy ke Google Apps Script

### Opsi 1: Copy-Paste Manual di Google Apps Script
1. Buka [script.google.com](https://script.google.com) dan buat proyek baru (**New Project**), atau buka **Extensions > Apps Script** dari sebuah Google Sheet.
2. Salin isi `Code.gs` ke file `Code.gs` di editor Apps Script.
3. Buat 3 file HTML baru (`+` > **HTML**) dengan nama persis berikut (huruf besar/kecil harus sama):
   - `Index` (salin isi `Index.html`)
   - `Stylesheet` (salin isi `Stylesheet.html`)
   - `JavaScript` (salin isi `JavaScript.html`)
4. *(Opsional)* Aktifkan tampilan `appsscript.json` di **Project Settings** lalu sesuaikan dengan isi `appsscript.json`.
5. Klik **Deploy > New deployment** > pilih **Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` (atau `Anyone within your organization` sesuai kebutuhan)
6. Klik **Deploy**, berikan izin akses Google Sheets saat diminta, lalu buka URL Web App yang dihasilkan.

### Opsi 2: Menggunakan `clasp` (CLI)
Jika sudah menginstal `@google/clasp`:
```bash
clasp login
clasp create --type webapp --title "Jadwal Pimpinan"
clasp push
clasp deploy
```

## Tips Penggunaan Notifikasi
- Saat pertama kali membuka Web App, klik tombol **Aktifkan Notifikasi** di kanan atas (atau di banner kuning) lalu pilih **Allow / Izinkan** pada browser.
- Gunakan tombol **Tes Suara & Notifikasi** di menu **Pengaturan** untuk memastikan suara dan pop-up desktop berjalan lancar di perangkat Anda.
- Biarkan tab Web App tetap terbuka (boleh diminimalkan) agar pengecekan jadwal dan alarm suara berjalan otomatis.
