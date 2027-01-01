# Dayflow — Laporan Implementasi (Tahap 2–3)

_31 Desember 2026 · Expo SDK 58 · React Native 0.88 · TypeScript_

## Cara menjalankan

> `expo-calendar` **tidak tersedia di Expo Go** (SDK 58), jadi aplikasi perlu dijalankan sebagai **development build**.

```bash
npm install
npm test               # unit test
npm run typecheck      # TypeScript
npm run lint           # ESLint (eslint-config-expo)
# Android (butuh Android SDK + JDK 17):
npx expo run:android
# atau build cloud (Android & iOS, tanpa Android Studio/Xcode).
# Sekali saja: login akun Expo + buat eas.json
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
npm start              # lalu buka di dev build
```

## Status kriteria penerimaan

Arti "Dites" di tabel:
- ✅ **Unit test**: logikanya diuji otomatis lewat `npm test`.
- 🟡 **Kode ada, belum dites di HP**: kode sudah ada, typecheck lolos, dan bundle Android/iOS berhasil di-build, tapi belum dicoba di perangkat sungguhan.

| # | Kriteria | Status | Dites |
|---|---|---|---|
| 1 | Status otomatis "Lewat" | Status *Akan datang / Berlangsung / Lewat* dihitung ulang tiap menit dan saat aplikasi kembali aktif. Tidak ada ceklis manual. | ✅ unit test |
| 2 | Navigasi kalender mingguan & harian | Tombol sebelumnya/berikutnya, tombol "Hari ini", dan mode Bulan/Minggu/Hari. Tanggal yang dipilih tetap terjaga saat ganti mode. | 🟡 |
| 3 | Indikator waktu sekarang | Garis merah di tampilan Hari & Minggu. Kalender otomatis menggulir ke jam sekarang. | 🟡 |
| 4 | Jam mulai & selesai bisa diubah | Android memakai dialog native, iOS memakai spinner + Batal/Pilih. Mengubah jam mulai mempertahankan durasi. Jam selesai yang lebih awal dari jam mulai dianggap melewati tengah malam. | ✅ validasi / 🟡 UI |
| 5 | Date picker | Kalender bulan buatan sendiri: navigasi bulan, Pilih, Batal (nilai form tidak berubah kalau batal). | 🟡 |
| 6 | Catatan, lokasi, pengulangan | Pengulangan: harian, hari kerja, akhir pekan, mingguan, bulanan, pilih hari. | ✅ pengulangan / 🟡 UI |
| 7 | Deteksi bentrok | Dicek terhadap aktivitas Dayflow dan event kalender HP. Menampilkan jadwal yang bentrok + 3 saran slot kosong. Jadwal lain tidak pernah diubah. | ✅ unit test |
| 8 | Kalender baca vs tulis | Setiap kalender diberi label Baca / Tulis / Hanya baca, plus saklar tampilkan. | 🟡 |
| 9 | Kalender tujuan default | Hanya kalender yang bisa ditulis. Pilihan diingat, dan tetap bisa diganti per aktivitas. | 🟡 |
| 10 | Umpan balik sinkron yang jujur | Status "Tersinkron" hanya muncul setelah provider memberi ID event. Ada modal hasil simpan + "Coba lagi". Anti-duplikat. | ✅ unit test (gateway palsu) |
| 11 | Hapus & backup | Hapus: konfirmasi → hapus lokal → hapus event HP (ditunda kalau gagal) → pengingat dibatalkan. Backup: label "Segera" + penjelasan. | ✅ hapus (unit) / 🟡 UI |
| 12 | Kosong / loading / error | Komponen `StateView` dan `Banner` dipakai di semua layar (lihat daftar di bawah). | 🟡 |
| 13 | Warna & aksesibilitas | `#5267E8` untuk tombol dan latar, `#3F52D6` untuk teks aksen. Teks kecil ≥4.5:1, target sentuh ≥44px, label aksesibilitas. | ✅ dihitung manual |

**State yang sudah ditangani**
- **Kosong:** tidak ada jadwal hari ini, tanggal tanpa jadwal, tidak ada kalender di HP, minggu tanpa insight.
- **Loading:** memuat aktivitas, memuat kalender, memeriksa izin, sinkron (tombol dengan spinner).
- **Error:** izin kalender ditolak, izin notifikasi ditolak, sinkron gagal, kalender gagal dimuat, data lokal gagal dibaca, input tidak valid.

**Sengaja tidak dibuat**
- **"Tidak ada hasil pencarian":** aplikasi belum punya fitur pencarian. Menambahkannya akan melanggar aturan "jangan menambah fitur yang tidak diminta".
- **"Jaringan tidak tersedia":** Dayflow sepenuhnya lokal dan kalender HP tidak butuh internet, jadi kondisi ini tidak pernah terjadi. State ini baru relevan setelah backup cloud dibuat.

## Keputusan teknis
- **Pengingat lewat notifikasi lokal Dayflow.** Event kalender dibuat **tanpa alarm** supaya tidak ada notifikasi ganda. Semua pengingat dijadwalkan ulang setiap ada perubahan dan setiap aplikasi kembali aktif, sehingga perubahan zona waktu ikut terbawa. Jumlahnya dibatasi 60 karena iOS maksimal 64.
- **API kalender baru SDK 58** (`ExpoCalendar`, `ExpoCalendarEvent`). API legacy sudah deprecated.
- **Pengulangan di Android:** `daysOfTheWeek` hanya didukung iOS. Karena itu pola seperti "hari kerja" di Android dipecah menjadi satu event mingguan per hari. ID-nya disimpan sebagai `externalEventIds[]`.
- **Local-first:** SQLite (`expo-sqlite`) adalah sumber data utama. Event HP yang gagal dihapus dicatat di `pending_deletes` dan dicoba lagi nanti.

## Keterbatasan yang diketahui
1. **Belum dites di perangkat.** Laptop ini belum punya Android SDK, dan iOS butuh EAS Build + iPhone. Semua fitur yang bergantung ke native (izin, event kalender, notifikasi, picker) perlu dicoba di HP.
2. Mengedit atau menghapus aktivitas berulang **berlaku untuk seluruh seri**. Opsi "hanya kejadian ini" dan "ini & berikutnya" belum ada.
3. Reschedule dilakukan lewat form Ubah. Geser blok di kalender (drag) belum ada.
4. Deteksi bentrok untuk aktivitas berulang hanya mengecek tanggal pertamanya.
5. Event "sepanjang hari" dari kalender HP ditampilkan, tapi tidak ikut dicek bentrok.
6. Di Android 12+, notifikasi bisa terlambat beberapa menit kalau izin *alarm tepat waktu* tidak diberikan.
7. Lint sudah disiapkan (`eslint.config.js`, `npm run lint`) dan lolos tanpa error/warning. Belum ada build native (APK/IPA) yang dibuat.

## Checklist uji di HP (Tahap 4)
- [ ] Izin kalender: izinkan / tolak / cabut lewat Pengaturan lalu kembali ke app
- [ ] Buat aktivitas → muncul di Google Calendar / Apple Calendar
- [ ] Ubah jam → event di HP ikut berubah (tidak dobel)
- [ ] Hapus → event di HP hilang
- [ ] Mode pesawat / izin dicabut → status "Gagal sinkron" → Coba lagi
- [ ] Pengulangan hari kerja → 5 hari benar di kalender HP (Android & iOS)
- [ ] Notifikasi muncul tepat waktu, tidak dobel, hilang setelah aktivitas dihapus
- [ ] Ganti zona waktu HP → jam & status tetap benar
- [ ] Mode gelap, format 12 jam, minggu mulai Minggu
- [ ] TalkBack / VoiceOver bisa menjangkau semua tombol
