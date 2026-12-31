# Dayflow — Tahap 1: Audit & Rencana Implementasi

_Tanggal audit: 31 Desember 2026_
_Acuan: Master Product Development Instructions + prototype UI (6 layar)_

> **Your schedule, in one place.** Dayflow adalah personal schedule & activity planner, bukan aplikasi to-do atau habit tracker.

---

## 1. Kondisi project saat ini

| Aspek | Temuan |
|---|---|
| Repository | Kosong. Hanya `git init`, belum ada commit, belum ada kode aplikasi. |
| Stack | Belum ada. Tidak ada stack lama yang perlu dipertahankan, jadi kita pakai rekomendasi master prompt: **Expo + React Native + TypeScript**. |
| Prototype | Ada 6 layar interaktif (Beranda, Kalender, Buat aktivitas, Detail, Insight, Pengaturan) di canvas desain. Arahnya sudah sesuai: tanpa ceklis manual, status otomatis berdasarkan jam. |
| Tooling di laptop | Node 24.15, npm 11.12, Expo CLI 58 tersedia. **JDK 25** terpasang (build Android lokal butuh JDK 17). **Android SDK belum terpasang.** OS Windows, jadi iOS hanya bisa di-build lewat **EAS Build (cloud)** dan dites di iPhone fisik. |

Kesimpulan: audit "kode" tidak bisa dilakukan karena kodenya belum ada. Yang diaudit di bawah adalah **prototype** terhadap master prompt.

---

## 2. Audit prototype terhadap master prompt

### Yang sudah sesuai
- Navigasi 5 tujuan dengan tombol Create di tengah yang menonjol.
- Status otomatis: Selesai / Berlangsung / Akan datang, tanpa ceklis manual.
- Beranda menampilkan aktivitas yang sedang berlangsung, berikutnya, dan pengingatnya.
- Kalender punya mode Bulan / Minggu / Hari dengan Minggu sebagai default. Acara dari kalender HP dibedakan dengan garis putus-putus.
- Status sinkron per aktivitas (Tersinkron / Menunggu / Gagal).
- Akun opsional, sinkron satu arah, dan pilihan kalender yang ditampilkan.

### Masalah & kekurangan

**Beranda**
1. Label "Selesai" bisa terbaca seolah aktivitas benar-benar dilakukan. Master prompt meminta status *Elapsed*. → Ganti jadi **"Lewat"** dengan ikon centang tipis.
2. Belum ada empty state (hari tanpa jadwal) dan belum ada state saat izin kalender ditolak.
3. Status sinkron di header hanya satu titik hijau. Perlu 3 kondisi: tersinkron, ada yang tertunda, izin dicabut.

**Kalender**
4. Belum ada **garis waktu sekarang** di tampilan Minggu dan Hari.
5. Belum ada navigasi minggu/bulan sebelumnya dan berikutnya (swipe atau panah).
6. Jadwal yang **bentrok** belum ditangani. Blok yang bertumpuk akan saling menutupi.
7. Blok 30 menit di tampilan Minggu terlalu kecil untuk teks (10px). Perlu tinggi minimum dan teks yang bisa terpotong rapi.
8. Belum ada aksi reschedule (geser blok atau ubah jam).

**Buat aktivitas**
9. Input jam "Mulai" tidak bisa diubah (read-only). Jam default belum otomatis ke slot terdekat.
10. Field opsional dari master prompt belum ada: **catatan, lokasi, pengulangan**.
11. Belum ada **peringatan bentrok** saat jadwal menabrak aktivitas lain.
12. Pilihan pengingat belum lengkap: 30 menit dan custom belum ada.
13. Tombol "Simpan" langsung kembali ke Beranda. Belum ada umpan balik sinkron (sedang menyimpan → tersinkron / gagal + coba lagi).
14. "Pilih tanggal" belum berfungsi.

**Detail aktivitas**
15. Tombol Hapus belum ada konfirmasi. Untuk jadwal berulang perlu pilihan *hanya ini / ini & berikutnya / semua*.
16. Durasi, lokasi, dan aksi **Reschedule** belum ada.

**Insight**
17. Belum ada *hari tersibuk* dan *waktu luang*.
18. Bar "sudah lewat" vs "terjadwal" sudah ada. Perlu tetap dijaga agar tidak terbaca sebagai skor produktivitas.

**Pengaturan**
19. Kalender **readable vs writable** belum dibedakan, dan belum ada pilihan **kalender tujuan default**.
20. Belum ada pengaturan notifikasi, format jam (24j/12j), backup data, dan privasi.
21. Tombol "Masuk untuk backup" belum berfungsi (melanggar aturan "no non-functional buttons" kalau masuk produksi).

**Design system**
22. Warna aksen. `#5267E8` (spec) dengan teks putih memiliki kontras 4.7:1, jadi lolos untuk tombol. Tapi teks kecil `#5267E8` di atas latar `#F8FAFC` hanya ±4.4:1 dan gagal. → **Pakai `#5267E8` untuk isian/tombol, dan `#3F52D6` untuk teks/link aksen.**
23. Dark mode baru berupa saklar dan belum punya palet.
24. Belum ada komponen loading dan error yang seragam.

---

## 3. Usulan perbaikan UI/UX (Tahap 2)

1. **Status waktu**: `Akan datang` (ikon lonceng + jam pengingat) → `Berlangsung` (garis aksen + sisa waktu) → `Lewat` (abu-abu + centang tipis). Teks bantuan: _"Ditandai otomatis saat jadwal berakhir."_
2. **Create sebagai bottom sheet**. Hanya nama + waktu yang wajib terlihat. Kategori, pengingat, pengulangan, lokasi, dan catatan ada di baris ringkas yang bisa dibuka. Jam default = kelipatan 30 menit berikutnya, durasi default 1 jam.
3. **Peringatan bentrok** inline di form: _"Bentrok dengan Kuliah IMK 13.00–15.00"_ + saran slot kosong terdekat. Dayflow tidak pernah mengubah aktivitas lain tanpa persetujuan.
4. **Kalender**: garis "sekarang", swipe antar minggu, blok bentrok ditampilkan berdampingan (kolom dibagi), dan tinggi minimum blok.
5. **Status sinkron yang jujur**: status "Tersinkron" hanya muncul setelah provider kalender mengonfirmasi dan memberi ID event.
6. **State lengkap** untuk setiap layar: kosong, loading, izin ditolak, sinkron gagal.
7. **Dark mode** dengan token warna yang sama strukturnya dengan light mode.

---

## 4. Arsitektur produk

```
app/                      ← layar (Expo Router, file-based)
  (tabs)/index.tsx        Beranda
  (tabs)/calendar.tsx     Kalender
  (tabs)/insights.tsx     Insight
  (tabs)/settings.tsx     Profil & pengaturan
  activity/new.tsx        Buat aktivitas (modal/sheet)
  activity/[id].tsx       Detail aktivitas
src/
  ui/                     komponen & design tokens (light/dark)
  domain/
    activity.ts           tipe Activity, kategori
    status.ts             status otomatis berdasarkan waktu (fungsi murni, dites)
    conflicts.ts          deteksi bentrok
    recurrence.ts         aturan pengulangan (RRULE sederhana)
  data/
    db.ts                 SQLite (expo-sqlite) + migrasi
    activityRepository.ts CRUD lokal
  calendar/
    calendarAdapter.ts    expo-calendar: izin, daftar kalender, CRUD event
    syncManager.ts        antrean sinkron, retry, anti-duplikat
  notifications/
    notificationService.ts expo-notifications: jadwal/batal/ulang
  time/                   util tanggal & zona waktu (date-fns)
```

**Model data `activities`**: `id, title, startAt, endAt, timezone, categoryId, reminderMinutes, notes, location, recurrenceRule, calendarId, externalEventId, syncStatus (pending|synced|failed), syncError, createdAt, updatedAt, deletedAt`.

**Keputusan teknis penting**
- **Local-first**: SQLite adalah sumber kebenaran, dan aplikasi tetap jalan tanpa internet maupun izin kalender.
- **Anti-duplikat**: sebelum membuat event, cek `externalEventId`. Retry selalu *update*, bukan *create*. Dihapus di Dayflow berarti event juga dihapus di kalender HP.
- **Status otomatis** dihitung dari `now` setiap render. Pemicunya timer per menit, `AppState` kembali aktif, dan perubahan tanggal/zona waktu. Tidak ada status yang disimpan.
- **Pengingat**: _keputusan terbuka_ (lihat §7). Opsi A: alarm di event kalender HP. Opsi B: notifikasi lokal Dayflow.
- **Pengulangan**: disimpan sebagai satu seri di Dayflow dan satu event berulang (`recurrenceRule`) di kalender HP. Tidak dibuat satu event per tanggal.

**Batasan teknis yang perlu diketahui**
- Akses kalender dan notifikasi yang andal sebaiknya dites dengan **development build** (`expo-dev-client`), bukan hanya Expo Go.
- Di Android, Google Calendar hanya bisa diakses jika akun Google sudah tersinkron di HP (lewat Calendar Provider). Tidak perlu Google API terpisah.
- iOS 17+ punya izin kalender "full access" vs "write-only". Untuk menampilkan kalender HP di Dayflow, dibutuhkan full access.
- Dari Windows, build iOS harus lewat EAS Build (akun Expo gratis) dan dites di iPhone fisik.

---

## 5. Rencana implementasi (Tahap 3)

| # | Langkah | Hasil yang bisa dicek |
|---|---|---|
| 1 | Scaffold Expo + TypeScript + Expo Router, design tokens, navigasi 5 tab | Aplikasi jalan di HP via Expo Go |
| 2 | Domain murni + unit test: status otomatis, bentrok, durasi | `npm test` hijau |
| 3 | SQLite + repository aktivitas (CRUD) | Data tetap ada setelah app ditutup |
| 4 | Layar Beranda, Buat, Detail, Edit, Hapus (data lokal) | Alur buat → lihat → ubah → hapus |
| 5 | Kalender: Minggu/Hari/Bulan, garis sekarang, navigasi tanggal | |
| 6 | Integrasi kalender: izin, daftar kalender (readable/writable), kalender tujuan default, create/update/delete event, status sinkron + retry | Event muncul di Google/Apple Calendar |
| 7 | Pengingat (sesuai keputusan §7) | Notifikasi muncul di HP |
| 8 | Tampilkan kalender HP terpilih di Dayflow (garis putus-putus) | |
| 9 | P1: pengulangan, reschedule, catatan/lokasi, peringatan bentrok | |
| 10 | Insight + Pengaturan lengkap + dark mode | |

## 6. Daftar tugas berprioritas

- **P0**: langkah 1–8 (Beranda, Kalender, Buat/Edit/Hapus, status otomatis, integrasi & pemilihan kalender, notifikasi, detail).
- **P1**: langkah 9 (pengulangan, reschedule, catatan & lokasi, deteksi bentrok, manajemen sinkron, filter kalender).
- **P2** (nanti): sinkron dua arah, widget, cloud backup (Supabase), multi-perangkat, asisten AI.

## 7. Keputusan yang dibutuhkan sebelum langkah 6–7

1. **Pengingat** dikirim oleh kalender HP (alarm event) atau notifikasi Dayflow? Rekomendasi: kalender HP sebagai utama, karena tetap berfungsi walau Dayflow ditutup dan tidak menimbulkan notifikasi ganda.
2. **Perangkat uji**: HP Android apa yang tersedia? Apakah ada iPhone untuk tes iOS?
