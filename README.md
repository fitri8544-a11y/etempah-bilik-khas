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
