# eTempah Bilik Khas Sekolah — Spark

Projek sasaran: etempah-1742a. Google Sign-In, Firestore Standard dan Firebase Hosting.
Tiada Cloud Functions. Kod sekolah rintis ialah sk-kuala-ketil.

## Buka folder baharu

Ekstrak ZIP dan buka folder eTempah-Spark dalam VS Code. Guna folder berasingan
daripada pakej Firebase lama supaya konfigurasi Cloud Functions lama tidak terbawa.
Fail firebase.json dan konfigurasi Web App sudah disediakan.

## Laman utama dan demo guru

Buka halaman utama dan pilih **Cuba Demo** untuk menyemak slot, menempah dan membatalkan tempahan latihan tanpa akaun. Rekod demo terpadam apabila halaman dimuat semula. Pilih **Log Masuk Guru** untuk akses sekolah sebenar.

## Ujian tempatan

Keperluan: Firebase CLI, JDK 25+ untuk Firebase CLI 15.22.2, serta Internet untuk
Firebase Web SDK. Jalankan arahan ini dalam folder eTempah-Spark.

```powershell
firebase emulators:start --project demo-etempah-spark
```

Buka http://127.0.0.1:5000. Isi e-mel rekaan (contohnya guru2@example.test) dan kata laluan ujian (sekurang-kurangnya 6 aksara). Pilih Cipta Akaun Ujian sekali, kemudian Log Masuk Ujian untuk penggunaan berikutnya. Log masuk Google digunakan pada Firebase Hosting.
Log masuk kali pertama mungkin memaparkan mesej akses sekolah belum diaktifkan.
Di Emulator UI http://localhost:4000, pergi ke Firestore dan tambah dokumen
seperti berikut. Guna UID akaun contoh daripada tab Authentication.

| Laluan dokumen | Medan dan jenis |
| --- | --- |
| schools/sk-kuala-ketil | active: boolean true |
| schools/sk-kuala-ketil/members/UID_GURU | active: boolean true, role: string teacher |
| schools/sk-kuala-ketil/members/UID_PENYELARAS | active: boolean true, role: string coordinator, rooms: array dengan string hall |

Klik Buka Sekolah selepas dokumen ditambah. Buka profil pelayar kedua untuk
pengguna penyelaras atau guru kedua.

1. Dua guru memilih slot makmal yang sama. Hanya satu tempahan berjaya.
2. Guru yang membuat tempahan membatalkannya. Slot boleh ditempah semula.
3. Slot NILAM Isnin 10:00–11:00 disekat.
4. Dewan dipaparkan Dalam Semakan sehingga penyelaras membuat keputusan.
5. Pengguna tanpa dokumen keahlian gagal membuka jadual.
6. Guru sekolah lain gagal membaca jadual dan seorang guru gagal membaca butiran
   tempahan guru lain. Dalam jadual, guru hanya melihat status slot.
7. Muat semula jadual untuk melihat tindakan daripada profil pelayar kedua.

## Deployment selepas ujian tempatan

Dalam Firebase Console projek etempah-1742a, pastikan Google Sign-In aktif,
Cloud Firestore Standard tersedia dan penyediaan Hosting sudah dimulakan.
Dari folder eTempah-Spark jalankan:

```powershell
firebase deploy --only firestore,hosting --project etempah-1742a
```

Tunggu indeks Firestore siap dan buka URL yang tertera dalam terminal.
Tambah dokumen sekolah dan keahlian yang sama di Firestore Console dengan
UID daripada Authentication projek sebenar. Jangan guna UID emulator.
Pakej ini memaparkan sehingga 100 tempahan guru dan 100 permohonan dewan
untuk semakan dari hari semasa. Pengurusan pengguna dan sekolah dibuat di Console.
Tetapan bilik dan NILAM ditetapkan untuk rintis dalam kod dan Firestore Rules.



## Permohonan akses guru

Selepas log masuk, portal menyemak dokumen schoolAssignments/{uid}. Jika tiada
pemetaan, portal menyemak keahlian sedia ada di sekolah rintis SK Kuala Ketil
(KBA0030). Pendaftaran demo kekal berasingan daripada Firebase.

Permohonan guru baharu disimpan dalam schoolAccessRequests/{uid}. Dalam
Firestore Console, pentadbir menyemak kod, nama sekolah dan identiti guru
sebelum mengaktifkan akses.

- Kekalkan ID dalaman sk-kuala-ketil untuk sekolah rintis supaya rekod lama boleh dibuka.
- Aktifkan dokumen schools/{schoolId} dengan active: true dan dokumen
  schools/{schoolId}/members/{uid} dengan active: true dan role: teacher.
- Untuk memadankan guru dengan sekolah lain selepas log masuk, tambah
  schoolAssignments/{uid} dengan medan string schoolId, schoolCode dan schoolName.
  Gunakan ID dalaman yang sama dengan dokumen schools/{schoolId}.
- Guru boleh log masuk semula atau muat semula portal selepas akses diaktifkan.
- Deploy Hosting dan Firestore Rules bersama untuk mengaktifkan aliran baharu.

## Pentadbiran akses

1. Salin UID akaun Google pentadbir daripada Firebase Authentication.
2. Cipta dokumen Firestore accessAdmins/{UID_PENTADBIR}. Medan name boleh
   digunakan sebagai rujukan. Kewujudan dokumen memberi akses pentadbiran.
3. Deploy Hosting dan Firestore Rules, buka /admin.html dan log masuk.
4. Semak identiti pemohon dan sahkan ID sekolah sebelum meluluskan. Bagi
   sekolah lain, dokumen schools/{schoolId} perlu aktif dahulu.
5. Untuk guru SK Kuala Ketil, masukkan alamat Google yang disahkan sekolah
   dalam senarai akses terus. Guru memperoleh keahlian ketika log masuk.
   Pembuangan daripada senarai mencegah pengaktifan baharu. Untuk menyahaktifkan
   keahlian sedia ada, tetapkan active kepada false pada dokumen members/{uid}.
6. Penggunaan direkod ketika jadual berjaya dibuka. Pengguna lama akan muncul
   selepas membuka jadual menggunakan versi ini.

Untuk memberi akses melalui Console kepada guru SK Kuala Ketil, cipta
schools/sk-kuala-ketil/members/{UID_GURU} dengan active (boolean) true dan role
(string) teacher. Gunakan UID daripada Firebase Authentication. Kemudian
kemas kini schoolAccessRequests/{UID_GURU} kepada status approved.


## Kod jemputan pada paparan asal

Dalam Firestore projek `etempah-1742a`, tambah medan string `adminUid` pada
`schools/sk-kuala-ketil` dengan UID Admin Sekolah yang sudah mempunyai
keahlian aktif berperanan `admin`. Pada halaman portal sekolah, akaun itu
boleh menjana, menyalin, mengganti dan menyahaktifkan kod.

Guru baharu log masuk dengan Google, taip kod sekolah `KBA0030`, klik
**Semak Sekolah**, lalu masukkan kod jemputan. Pengaktifan menyimpan keahlian
dan padanan sekolah serentak. Log masuk seterusnya membuka sekolah terus.
Senarai pengguna baharu muncul di halaman Admin Sistem menerusi rekod padanan
sekolah sedia ada. Peranan Admin Sistem menggunakan koleksi `accessAdmins`
seperti versi asal.

Untuk sekolah lain, cipta dokumen `schoolCodes/KOD_SEKOLAH` dengan medan
string `schoolId` (ID dokumen sekolah) dan `name` (nama paparan). Tetapkan
`adminUid` pada dokumen sekolah. Akaun admin bukan sekolah rintis juga
memerlukan dokumen `schoolAssignments/UID_ADMIN` dengan `schoolId`,
`schoolCode` dan `schoolName` untuk membuka portal sekolah yang betul.

Dari folder pakej ini, gunakan sasaran Hosting sedia ada:

```powershell
firebase target:apply hosting etempah etempah --project etempah-1742a
firebase deploy --only firestore:rules,hosting:etempah --project etempah-1742a
```

Uji laman utama, demo tanpa log masuk, log masuk admin, satu pengaktifan
guru baharu dan senarai penggunaan di halaman Admin Sistem.

## Lantik Admin Sekolah melalui Admin Sistem

Selepas deploy, buka https://etempah.web.app/admin.html dan log masuk dengan
akaun yang sudah mempunyai dokumen `accessAdmins/UID_ADMIN_SISTEM`.
Dalam **Permohonan dan pelantikan**, cari permohonan akaun yang hendak dilantik.
Untuk SK Kuala Ketil, gunakan ID dalaman `sk-kuala-ketil` dan klik
**Lantik Admin Sekolah**. Semak akaun dalam dialog dan sahkan.

Pelantikan mengaktifkan keahlian, padanan sekolah dan kuasa mengurus kod jemputan
dalam satu transaksi. Jika bertukar admin, akses pengurusan kod berpindah kepada
admin baharu. Peranan tempahan admin lama perlu disemak secara berasingan.

Jika tiada akaun Admin Sistem, pemilik projek boleh menambah dokumen
`accessAdmins/UID_ADMIN_SISTEM` melalui Firestore Console sekali sahaja.
Gunakan UID daripada Authentication → Users sebagai ID dokumen.

## Paparan mengikut peranan

- **Admin Sistem** membuka `admin.html`. Kad navigasi memaparkan jumlah
  permohonan belum selesai, pengguna yang direkodkan dan senarai akses terus.
- **Admin Sekolah** membuka portal sekolah dengan akaun yang dilantik.
  Panel Jemput guru memaparkan status kod serta tindakan Jana, Ganti, Salin,
  Lihat dan Nyahaktifkan. Kod aktif disembunyikan sehingga Lihat Kod dipilih.
- **Guru** membuka Portal Guru. Jadual Bilik dan Tempahan Saya menjadi menu utama.
  Akses Semakan Tempahan masih bergantung pada peranan dan bilik yang diselia.
- **Demo** kekal pada `portal.html?demo=1`.

Kemas kini paparan ini menggunakan dokumen peranan sedia ada. Jika versi pelantikan
Admin Sekolah sudah berfungsi pada laman sebenar, deploy Hosting sahaja:

```powershell
firebase deploy --only hosting:etempah --project etempah-1742a
```

## Mulakan semula permohonan sekolah

Deploy pakej ini bersama Rules baharu:

```powershell
firebase deploy --only firestore:rules,hosting:etempah --project etempah-1742a
```

Pada Admin Sistem, buka **Pengguna dan Penggunaan** atau **Permohonan dan
Pelantikan**, cari rekod akaun ujian dan tekan **Reset Akses**. Semak e-mel
atau UID dalam dialog sebelum mengesahkan. Reset menanggalkan permohonan,
keahlian sekolah, padanan sekolah, rekod pembukaan jadual dan pelantikan
Admin Sekolah bagi akaun itu. Senarai akses terus dibersihkan apabila e-mel
akaun tersedia dalam rekod permohonan atau penggunaan. Akaun Authentication,
dokumen sekolah, kod jemputan dan semua tempahan dikekalkan.

Gunakan semula akaun Google tersebut pada Portal Guru, masukkan kod sekolah
dan uji permohonan biasa atau kod jemputan. Untuk menguji pelantikan semula,
hantar permohonan biasa, kemudian gunakan **Lantik Admin Sekolah** pada Admin Sistem.
Portal Admin Sekolah dibuka pada **Pengurusan Jemputan**.

## Maklumat guru untuk dihubungi

Kedua-dua borang akses meminta nama penuh dan nombor telefon. Nama daripada
akaun Google diisi awal jika tersedia dan boleh disunting. Admin Sistem boleh
melihat kedua-duanya di **Permohonan dan Pelantikan** serta **Pengguna dan
Penggunaan**. Klik nombor telefon untuk membuka aplikasi panggilan.

Rekod lama menggunakan maklumat yang tersedia. Nombor telefon muncul selepas
guru menghantarnya melalui borang. Deploy versi ini bersama Firestore Rules:

```powershell
firebase deploy --only firestore:rules,hosting:etempah --project etempah-1742a
```

## Senarai guru dalam Pengurusan Jemputan

Admin Sekolah boleh melihat nama guru aktif di **Pengurusan Jemputan →
Guru berdaftar**. Gunakan **Muat Semula Senarai** selepas guru mengaktifkan
akses. Senarai mengira akaun yang sudah aktif, termasuk guru yang diluluskan
secara manual. Ia tidak mengira orang yang baru menerima kod.

Kod jemputan sekolah yang sama boleh digunakan oleh beberapa guru dengan
akaun Google masing-masing. Setiap guru mengaktifkan akses sekali. Ganti atau
nyahaktifkan kod untuk menutup pendaftaran menggunakan kod itu. Guru yang
sudah aktif boleh terus mengakses portal.

Nama lama dibawa masuk apabila guru membuka portal semula. Jika perlu,
Admin Sistem boleh memilih **Selaraskan Nama Guru** pada rekod yang sudah
mempunyai nama di **Pengguna dan Penggunaan**. Nombor telefon dan e-mel
kekal di rekod pentadbiran dan tidak dimasukkan dalam senarai ini.

Deploy Hosting dan Rules bersama untuk mengaktifkan senarai:

```powershell
firebase deploy --only firestore:rules,hosting:etempah --project etempah-1742a
```

Jika guru aktif mempunyai rekod tanpa nama, Admin Sekolah akan melihat baris
untuk mengisi nama penuh di **Guru berdaftar**. Semak identiti guru sebelum
menyimpan. Hanya nama yang belum direkodkan boleh diisi dengan tindakan ini.
Deploy Firestore Rules dan Hosting bersama menggunakan arahan yang sama.

## Tambah bilik khas

Buka **Admin Sekolah → Urus Bilik Khas**, masukkan nama bilik dan klik
**Tambah Bilik**. Admin Sekolah yang dilantik boleh menambah bilik untuk
sekolah sendiri. Penambahan terus muncul dalam senarai bilik portal guru
selepas disimpan, tanpa kelulusan atau makluman kepada Admin Sistem.

Bilik tambahan menggunakan pengesahan automatik, dengan slot 30 minit
antara 08:00 dan 17:00. Laman utama menerangkan fungsi ini dalam bahagian
**Contoh Bilik Khas**.

Deploy Firestore Rules dan Hosting bersama:

```powershell
firebase deploy --only firestore:rules,hosting:etempah --project etempah-1742a
```

## Pemasangan pada iPhone dan Android

Buka https://etempah.web.app selepas deploy Hosting.

- **iPhone (Safari)** — ketik Kongsi, pilih Tambah ke Skrin Utama, pastikan
  pilihan Buka sebagai Apl Web dihidupkan jika muncul, kemudian ketik Tambah.
- **Android (Chrome)** — buka Pasang eTempah pada laman utama jika tersedia,
  atau buka menu Chrome dan pilih Pasang Apl atau Tambah pada Skrin Utama.

Tekan ikon eTempah di skrin utama untuk membuka aplikasi. Log masuk,
semakan jadual dan tempahan memerlukan internet. Service worker menyimpan
halaman makluman luar talian. Permintaan Firebase Authentication dan data
tempahan tidak disimpan oleh service worker.

```powershell
firebase deploy --only hosting:etempah --project etempah-1742a
```

Selepas deploy, uji pemasangan pada kedua-dua peranti dan cuba Google Sign-In
dari ikon skrin utama. Semak jadual dan cuba satu tempahan ujian.
