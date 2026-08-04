# PPN di aplikasi ini

Catatan untuk dipelajari, bukan spesifikasi. Isinya: bagaimana PPN dihitung di
`packages/shared/src/tax.ts`, kenapa rumusnya begitu, dan kesalahan apa yang
pernah terjadi di sini supaya tidak terulang.

> **Peringatan.** Saya bukan konsultan pajak, dan tulisan ini disusun dari
> pemahaman umum regulasi per pertengahan 2026. Aturan pajak berubah. Sebelum
> angka dari aplikasi ini dipakai untuk pelaporan resmi, konfirmasikan ke
> akuntan Anda atau ke teks peraturannya langsung di djp.go.id. Bagian
> [Yang masih perlu dikonfirmasi](#yang-masih-perlu-dikonfirmasi) mendaftar hal
> yang saya sendiri tidak yakin.

---

## 1. Satu ide yang harus dipegang duluan

Kalau cuma satu hal yang diingat dari dokumen ini, ini saja:

> **Tarif PPN-nya 12%. Yang dikecilkan bukan tarifnya, tapi dasar pengenaannya.**

Banyak orang bilang "PPN sekarang 11%". Secara hasil, benar. Secara hukum,
salah — dan perbedaan itu penting justru waktu mengisi faktur dan laporan.

Yang terjadi:

```
DPP Nilai Lain = 11/12 × Harga Jual
PPN            = 12% × DPP Nilai Lain
```

Gabungkan keduanya:

```
PPN = 12% × 11/12 × Harga Jual = 11% × Harga Jual
```

Jadi uang yang dipungut memang 11% dari harga jual. Tapi yang ditulis di faktur
adalah **tarif 12%** dan **DPP yang sudah dikecilkan**, bukan tarif 11% atas
harga jual penuh. Dua-duanya menghasilkan rupiah yang sama; hanya satu yang
sesuai formulir.

Inilah kenapa di kode ada dua kolom terpisah:

```ts
type TaxCategory = {
  rate: number            // 0.12  — tarifnya, tetap 12%
  dpp_multiplier: number  // 11/12 — pengecil basisnya
}
```

Kalau `dpp_multiplier` dihapus dan `rate` diganti jadi `0.11`, uangnya tetap
benar tapi angka yang dilaporkan jadi tidak cocok dengan faktur.

### Dasar hukumnya

- **UU No. 7/2021 (UU HPP)** — menaikkan tarif PPN ke 11% (April 2022) lalu 12%
  (1 Januari 2025).
- **PMK No. 131/2024** — terbit 31 Desember 2024, memperkenalkan DPP Nilai Lain
  11/12 supaya barang non-mewah tetap dipungut efektif 11% walau tarifnya sudah
  12%.
- Untuk **barang mewah** (yang kena PPnBM), DPP-nya harga jual penuh — jadi 12%
  betulan. Ada masa transisi di Januari 2025 yang ikut memakai 11/12.

Di aplikasi ini, perbedaan mewah/non-mewah diwakili oleh baris di
`tax_categories`: barang mewah cukup diberi `dpp_multiplier: 1`. Tidak ada kode
yang perlu diubah.

---

## 2. Tiga angka yang gampang tertukar

Sumber kebingungan terbesar. Untuk satu barang non-mewah seharga Rp10.000:

| Istilah | Nilai | Artinya |
|---|---|---|
| **Harga Jual** | Rp10.000 | Nilai barangnya. Ini omzet Anda. |
| **DPP Nilai Lain** | Rp9.167 | 11/12 dari harga jual. Angka yang dikalikan tarif. |
| **PPN** | Rp1.100 | 12% dari DPP. |
| **Dibayar pelanggan** | Rp11.100 | Harga Jual + PPN. |

Perhatikan: **DPP bukan yang dibayar pelanggan, dan bukan juga omzet.** Ia angka
antara yang hanya ada untuk keperluan perhitungan pajak. Rp9.167 tidak muncul di
mana pun selain di faktur dan laporan.

Rekonsiliasi yang harus selalu cocok:

```
Harga Jual + PPN = Dibayar pelanggan
10.000     + 1.100 = 11.100   ✓
```

Kalau tiga angka ini tidak berjumlah pas, ada yang salah. Ini alat cek paling
cepat yang Anda punya, dan di bagian 4 kita pakai untuk membongkar bug.

---

## 3. Dua cara harga dipajang

Toko bisa memasang harga dengan dua konvensi, dan ini menentukan rumus mana yang
dipakai. Di kode, ini satu setelan per outlet: `TaxProfile.price_includes_tax`.

### a. Exclusive — harga belum termasuk PPN

Umum di B2B dan faktur. Label bilang Rp10.000, di kasir jadi Rp11.100.

```
harga jual = 10.000                    (input langsung)
DPP        = 10.000 × 11/12 = 9.166,67 → 9.167
PPN        = 9.166,67 × 12% = 1.100
total      = 10.000 + 1.100 = 11.100
```

### b. Inclusive — harga sudah termasuk PPN

Umum di ritel Indonesia, dan **ini yang dipakai aplikasi Anda**. Label bilang
Rp11.100, dan pelanggan bayar Rp11.100. Pajaknya sudah di dalam.

Karena harga jualnya tidak diketahui langsung, ia harus dikeluarkan dulu:

```
harga jual = 11.100 / 1,11 = 10.000    ← langkah tambahan
DPP        = 10.000 × 11/12 = 9.166,67 → 9.167
PPN        = 9.166,67 × 12% = 1.100
total      = 11.100                     (tidak berubah)
```

**Dari mana angka 1,11?** Dari `1 + tarif × pengecil`:

```
1 + 12% × 11/12 = 1 + 0,11 = 1,11
```

Secara matematis pas 1,11 — karena tarif efektifnya memang 11%. Jadi untuk harga
inclusive non-mewah, **bagi 1,11 untuk dapat harga jual.**

Tapi di kode, "pas" itu ada syaratnya. Lihat bagian 5d — `11/12` yang ditulis di
TypeScript **bukan** 11/12, dan itu punya konsekuensi rupiah.

### Yang harus disadari

Kedua jalur itu **tiga langkah yang sama**. Inclusive cuma punya satu langkah
persiapan di depan. Setelah harga jual didapat, sisanya identik:

```
                    ┌─────────────┐
exclusive ─────────►│ harga jual  │──► × 11/12 ──► DPP ──► × 12% ──► PPN
                    └─────────────┘
inclusive ─ ÷1,11 ─►      ↑
```

Kalau dua jalur ini menghasilkan DPP atau PPN berbeda untuk transaksi yang sama,
salah satunya bugged. Itu persis yang terjadi di sini.

---

## 4. Bug yang pernah ada di kode ini

Ditemukan saat menulis tes, sesudah engine dipindah ke `packages/shared`. Bug-nya
sendiri sudah ada sejak sebelum itu.

### Apa yang salah

Cabang inclusive melakukan pembagian, lalu **langsung mengalikan tarif** —
melewatkan langkah `× 11/12`:

```ts
// SALAH — yang keluar dari pembagian itu harga jual, bukan DPP
const taxable = base.dividedBy(divisor)
tax_amount = taxable × rate

// BENAR
const hargaJual = base.dividedBy(divisor)
const taxable = hargaJual.times(dpp_multiplier)
tax_amount = taxable × rate
```

### Akibatnya

Dari harga rak Rp11.100:

| | DPP dilaporkan | PPN dilaporkan | efektif |
|---|---|---|---|
| seharusnya | Rp9.167 | Rp1.100 | 11,00% |
| kode lama | Rp10.000 | Rp1.200 | 12,12% |

Dua kesalahan sekaligus:

1. **PPN kelebihan.** Memungut 12% — justru hal yang PMK 131/2024 dibuat untuk
   dihindari.
2. **Kolom DPP salah isi.** Yang tersimpan Rp10.000 itu harga jual, bukan DPP.
   Padahal `taxable_amount` adalah kolom untuk DPP.

Yang dibayar pelanggan **tidak berubah** — Rp11.100 tetap Rp11.100. Yang bergeser
pembagian internalnya:

| | omzet tercatat | PPN keluaran |
|---|---|---|
| seharusnya | Rp10.000 | Rp1.100 |
| kode lama | Rp9.900 | Rp1.200 |

Toko melaporkan PPN keluaran ~9% lebih tinggi dan omzet lebih rendah. Selisihnya
ditanggung sendiri.

### Cara mendeteksinya tanpa buka regulasi

Pakai rekonsiliasi dari bagian 2:

```
kode lama : DPP 10.000 + PPN 1.200 = 11.200 ≠ 11.100   ✗ ada Rp100 tak berasal
perbaikan : 10.000     +     1.100 = 11.100            ✓
```

Angka yang tidak berjumlah pas itu sinyal paling murah yang ada. Biasakan
mengeceknya.

### Kenapa lolos begitu lama

Kalau `dpp_multiplier = 1` — PPN 12% biasa tanpa skema DPP nilai lain — langkah
yang terlewat itu **tidak berpengaruh sama sekali** (mengalikan 1). Kedua cabang
cocok sempurna. Bug-nya hanya muncul ketika `dpp_multiplier ≠ 1`, yaitu persis
konfigurasi yang dipakai aplikasi ini.

Pelajarannya: nilai netral seperti `1` menyembunyikan langkah yang hilang. Tes
yang hanya memakai kasus sederhana tidak akan menemukannya.

---

## 5. Pembulatan

Bagian yang paling sering bikin bingung. Ada dua hal berbeda yang keduanya
disebut "pembulatan".

### a. Kuantisasi ke rupiah bulat

Rupiah tidak punya sen dalam praktik, jadi setiap nilai yang **disimpan atau
ditampilkan** harus bilangan bulat. Di kode ini itu tugas `toRupiah()`, dan itu
satu-satunya tempat uang dibulatkan.

Aturannya di `money.ts`:

> Uang menyeberangi batas fungsi sebagai bilangan bulat rupiah. Operasi yang
> tidak eksak di floating point — kali, bagi, persen, tarif — dikerjakan dengan
> `Decimal` di antaranya.

Kenapa penting: `0,12`, `11/12`, dan `1/1,11` tidak bisa disimpan persis di
floating point biner. Kalau dihitung pakai `number` biasa, hasilnya bisa meleset
serupiah. Contoh nyata dari repo ini:

```
33,3% dari Rp7.500 = tepat 2.497,50
  float  : 2497.4999999999995 → Math.round → 2.497   ✗
  Decimal: 2497.5             → toRupiah   → 2.498   ✓
```

Selisih serupiah itu cukup untuk membuat backend menolak pembayaran yang
sebetulnya benar.

### b. Pembulatan kas (`rounding_to`)

Hal yang sama sekali berbeda: membulatkan **total akhir** ke kelipatan tertentu
karena kasir tidak punya pecahan kecil. Setelan `rounding_to: 100` membuat
Rp97.447 jadi Rp97.400.

Ini dilakukan paling akhir, sesudah pajak dan ongkir, supaya mendarat di angka
yang benar-benar diserahkan pelanggan.

### c. Kenapa round-trip meleset 1 rupiah — dan kenapa itu bukan bug

Tes membandingkan kedua cabang dengan menyuapkan output exclusive ke input
inclusive. Hasilnya: **PPN selalu cocok persis**, tapi **DPP bisa beda 1 rupiah
di ~20% harga**. Ini penjelasannya, dengan harga jual Rp785:

```
EXCLUSIVE, dari harga jual 785:
  DPP   = 785 × 11/12  = 719,583333  → 720
  PPN   = 719,58 × 12% =  86,35      →  86
  total = 785 + 86,35  = 871,35      → 871   ← 0,35 rupiah hilang di sini

INCLUSIVE, diberi angka 871 tadi:
  harga jual = 871 / 1,11 = 784,684685    ← bukan 785! meleset 0,32
  DPP        = 784,68 × 11/12 = 719,294294 → 719
  PPN        = 719,29 × 12%   =  86,315    →  86
```

Jalur inclusive tidak punya cara tahu bahwa total aslinya 871,35. Ia hanya
melihat 871. Selisih 0,32 di harga jual merambat ke DPP, dan **719,29 vs 719,58
jatuh di sisi berbeda dari batas 0,5** — maka 719 vs 720.

**Ini bukan pembulatan di awal, dan bukan di akhir. Ini output yang sudah
dibulatkan dari satu fungsi dijadikan input fungsi lain** — satu nilai
menyeberangi batas kuantisasi dua kali.

Dan itu **tidak terjadi di aplikasi**. `price_includes_tax` satu setelan per
outlet; sebuah order hanya lewat satu cabang, sekali:

- Outlet exclusive: input Rp785 (harga katalog) → output total Rp871. Satu
  pembulatan, di akhir.
- Outlet inclusive: input Rp871 (harga rak, memang bilangan bulat) → output DPP
  Rp719, PPN Rp86. Satu pembulatan, di akhir. Rekonsiliasi: 785 + 86 = 871. ✓

Rangkaian dua cabang itu hanya konstruksi tes, dibuat untuk membuktikan kedua
rumus menggambarkan pajak yang sama — dan pembuktian itulah yang menemukan bug
di bagian 4.

Jadi toleransi 1 rupiah di tes itu **mengukur berapa banyak informasi yang hilang
ketika total dipaksa jadi rupiah bulat**, bukan mengukur akurasi engine. Kalau
toleransinya dihapus, yang dipaksa bukan engine jadi lebih akurat, melainkan
`line_total` harus menyimpan pecahan sen — yang justru salah untuk rupiah.

### d. Decimal tidak bisa memperbaiki input yang sudah rusak

Ini jebakan yang paling halus, dan saya sendiri tertipu waktu menulis dokumen
ini. Saya kira `1 + 12% × 11/12` menghasilkan 1,11 persis di kode. Ternyata
tidak:

```
11/12 sebagai float JS  : 0.9166666666666666        ← sudah meleset di sini
0,12 × float(11/12)     : 0.109999999999999992      ← bukan 0,11
0,12 × Decimal(11/12)   : 0.11                      ← baru pas
```

Penyebabnya: `11 / 12` di TypeScript dihitung sebagai **float biasa dulu**, baru
hasilnya diserahkan ke Decimal. Decimal menerima angka yang sudah kehilangan
presisi, lalu mempertahankannya dengan setia.

> Decimal melindungi aritmetika **sejak nilai masuk ke Decimal**. Ia tidak bisa
> memulihkan presisi yang hilang sebelum itu.

**Dan ini mengubah rupiah.** Bandingkan dua cara menulis pengecil yang sama —
`11/12` (yang dipakai `src/data/tax.ts` sekarang) versus `0.91666667` (yang akan
tersimpan di kolom `NUMERIC(10,8)`):

| profil | harga Rp1.000–200.000 | DPP beda | PPN beda |
|---|---|---|---|
| **inclusive** (profil produksi) | 199.001 harga | 0,00% | 0,00% |
| **exclusive** | 199.001 harga | 8,33% | 1,00% |

Contoh konkret di jalur exclusive: harga jual Rp1.050 menghasilkan PPN **Rp115**
dengan `11/12`, tapi **Rp116** dengan `0.91666667`.

Artinya untuk sekarang aman — profil Anda inclusive, dan di rentang harga ritel
kedua representasi sepakat. Tapi itu keberuntungan, bukan desain. Dua hal yang
harus diwaspadai:

1. **Kalau ada outlet yang memakai harga exclusive**, 1% baris akan beda PPN-nya
   tergantung representasi mana yang dipakai.
2. **Backend dan aplikasi harus memakai nilai yang identik.** Kalau aplikasi
   menulis `11/12` sementara backend membaca `0.91666667` dari database, keduanya
   akan berbeda pendapat — dan itu persis skenario backend menolak pembayaran
   yang sebetulnya benar.

Perbaikan yang paling aman: **satu representasi kanonik, dan sumbernya database.**
`src/data/tax.ts` adalah tiruan respons API, jadi ia seharusnya memakai nilai
yang sama persis dengan yang akan dikirim API — bukan `11/12` hasil pembagian di
kode. Kalau presisi 8 desimal dirasa kurang, yang perlu diubah tipe kolomnya,
bukan angkanya di aplikasi.

---

## 6. Barang yang tidak kena PPN

Beda dengan tarif 0%, dan bedanya nyata.

```ts
taxCategory: null   // bukan objek PPN — tidak ada baris pajak sama sekali
taxCategory: { rate: 0, ... }  // objek PPN, tarifnya nol — tetap ada barisnya
```

Di katalog aplikasi, **Sembako** dan **Sayur & Bumbu** diberi `null`. Barang
kebutuhan pokok memang dikecualikan.

Yang perlu Anda dalami lebih jauh: ada dua mekanisme pengecualian yang berbeda —
**bukan Barang Kena Pajak** (UU PPN Pasal 4A) dan **dibebaskan dari PPN**
(mis. PP 49/2022). Keduanya sama-sama membuat pelanggan tidak membayar PPN, tapi
**berbeda perlakuannya untuk pengkreditan pajak masukan**. Aplikasi belum
membedakan keduanya karena belum perlu; kalau nanti Anda mengkreditkan pajak
masukan, ini yang pertama harus dipelajari.

Satu hal lagi: outlet non-PKP (`collects_vat: false`) **tidak menampilkan baris
PPN sama sekali** — bukan "PPN: Rp 0". Menampilkan Rp0 memberi kesan memungut
pajak sebesar nol, padahal yang benar adalah tidak memungut.

---

## 7. Peta ke kode

```
packages/shared/src/
  money.ts        toRupiah, percentOf, roundToMultiple — satu-satunya tempat
                  uang dibulatkan
  tax.ts          calculateLineTax, calculateOrderTax, allocateOrderDiscount
  sales-order.ts  pipeline lengkap: diskon → pajak → ongkir → pembulatan kas
  tax.test.ts     termasuk round-trip kedua cabang yang menjaga bug bagian 4
```

Fungsi yang paling sering dibaca:

| Fungsi | Isinya |
|---|---|
| `calculateLineTax` | satu baris, dua cabang inclusive/exclusive |
| `allocateOrderDiscount` | membagi diskon order ke tiap baris, proporsional |
| `toOrderItemTaxSnapshot` | lima kolom yang dibekukan ke `order_items` |

### Kenapa diskon selalu dikurangi sebelum DPP

Pajak tidak boleh dikenakan atas uang yang tidak dibayar pelanggan. Diskon baris
dikurangi lebih dulu; diskon order dibagikan proporsional ke tiap baris oleh
`allocateOrderDiscount`, **baru** DPP diambil per baris.

Kenapa dibagikan per baris, bukan dipotong dari total? Karena tiap baris bisa
beda kategori pajak. Beras tidak kena PPN, kopi kena. Diskon order 10% harus
mengurangi DPP kopi saja secara proporsional — kalau dipotong dari grand total,
tidak ada cara membaginya dengan benar.

Pembagiannya dijaga tidak menciptakan atau menghilangkan rupiah: sisa pembulatan
diberikan ke baris dengan pecahan terbesar, dan jumlah share selalu persis sama
dengan diskonnya. Diuji atas 20.000 order acak.

### Menjalankan tesnya

```bash
bun --filter '@backsite/shared' test
```

---

## Yang masih perlu dikonfirmasi

Daftar hal yang saya sendiri tidak bisa pastikan dari kode. Bawa ini ke akuntan
Anda:

1. **Status PKP toko.** Kalau belum PKP, seluruh bab ini belum berlaku —
   `collects_vat: false` dan selesai.
2. **Presisi pelaporan.** Engine membulatkan DPP dan PPN per baris ke rupiah
   bulat. Apakah e-Faktur atau SPT Masa Anda menuntut desimal?
3. **PKP Pedagang Eceran.** Ritel biasanya boleh memakai faktur digunggung
   (agregat, tanpa identitas pembeli). Kalau ya, snapshot per baris di
   `order_items` gunanya untuk internal, bukan untuk faktur per transaksi.
4. **Presisi `dpp_multiplier`.** Berapa desimal yang dianggap cukup oleh DJP
   untuk pengecil DPP? Kolomnya sekarang `NUMERIC(10,8)` → `0.91666667`,
   sementara `src/data/tax.ts` memakai `11/12`. Keduanya **tidak menghasilkan
   angka yang sama** di jalur exclusive (lihat bagian 5d). Ini yang paling
   mendesak dari daftar ini, karena menyangkut kecocokan aplikasi dengan
   backend.
5. **Klasifikasi barang.** Mana yang bukan BKP, mana yang dibebaskan, dan mana
   yang mewah — itu keputusan yang harus benar per produk, dan aplikasi hanya
   menjalankan apa yang ada di data.
6. **Apakah skema 11/12 masih berlaku.** Ini yang paling mungkin berubah.

---

## Istilah

| Istilah | Arti |
|---|---|
| **PPN** | Pajak Pertambahan Nilai |
| **PPnBM** | Pajak Penjualan atas Barang Mewah |
| **DPP** | Dasar Pengenaan Pajak — angka yang dikalikan tarif |
| **DPP Nilai Lain** | DPP yang dikecilkan; di sini 11/12 × harga jual |
| **Harga Jual** | nilai barang sebelum PPN; ini omzet |
| **PKP** | Pengusaha Kena Pajak — wajib memungut PPN |
| **PKP Pedagang Eceran** | PKP ritel, boleh faktur sederhana/digunggung |
| **Pajak Keluaran** | PPN yang Anda pungut dari pelanggan |
| **Pajak Masukan** | PPN yang Anda bayar ke pemasok, bisa dikreditkan |
| **Faktur Digunggung** | faktur agregat tanpa identitas pembeli |
| **BKP / JKP** | Barang / Jasa Kena Pajak |
