# KLINI.CC

KLINI.CC ialah app web untuk klinik Malaysia. Pengguna boleh:

- bina dan terbitkan laman klinik di `https://klini.cc/nama-klinik`;
- cari atau iklankan kerja locum;
- urus permohonan janji temu;
- simpan imej laman klinik;
- lindungi akaun dengan OTP e-mel dan TOTP.

Panduan ini bermula dari kosong. Ikut bahagian **Jalankan di komputer sendiri** dahulu.

---

## 1. Gambaran mudah

App ini mempunyai lima bahagian:

| Bahagian | Tugas |
|---|---|
| React | Paparan yang pengguna lihat dalam browser |
| Vite | Menjalankan React semasa development dan membina fail production |
| Express | Server dan API |
| MongoDB | Menyimpan pengguna, sesi, klinik, locum, appointment, dan laman |
| S3-compatible storage | Menyimpan imej; production menggunakan Garage, development boleh menggunakan MinIO |

Aliran request:

```text
Browser
  ├── halaman React ───────────────┐
  └── /api/* ──> Express ──> MongoDB
                         └──> Garage / MinIO
```

Dalam production, dua domain berkongsi server yang sama:

- `klini.cc` — laman awam dan direktori klinik;
- `app.klini.cc` — login, dashboard, admin, editor, locum, dan appointment.

Pada komputer sendiri, `localhost` dianggap sebagai domain app.

---

## 2. Istilah penting

| Istilah | Maksud |
|---|---|
| Terminal | Tempat menaip arahan seperti `npm install` |
| Repository atau repo | Folder projek ini |
| Dependency | Pakej kod yang app perlukan |
| Environment variable | Tetapan rahsia atau khusus mesin dalam fail `.env` |
| API | Laluan yang frontend gunakan untuk bercakap dengan server |
| Database | Tempat data berstruktur disimpan |
| Object storage | Tempat fail imej disimpan |
| Development | Cara menjalankan app semasa menulis kod |
| Production | App sebenar yang digunakan orang ramai |
| Build | Proses menukar kod React kepada fail browser dalam `dist/` |
| OTP | Kod keselamatan sekali guna melalui e-mel |
| TOTP | Kod 6 digit daripada authenticator app |
| CSRF | Perlindungan supaya laman lain tidak boleh menghantar arahan sebagai pengguna |

---

## 3. Apa perlu dipasang

Untuk development, sediakan:

1. **Git** — mengambil dan mengurus kod.
2. **Node.js 22 atau lebih baru** — menjalankan JavaScript.
3. **npm** — dipasang bersama Node.js.
4. **Docker** — cara paling mudah menjalankan MongoDB dan MinIO.

Semak pemasangan:

```bash
git --version
node --version
npm --version
docker --version
```

Versi Node mesti memaparkan `v22` atau lebih baru.

Jika arahan tidak dijumpai, pasang aplikasi tersebut dahulu melalui dokumentasi rasmi OS anda.

---

## 4. Jalankan di komputer sendiri

### Langkah 1 — masuk ke folder projek

Jika repo sudah ada:

```bash
cd /home/dvachini/workspace/klini
```

Jika belum ada, clone dahulu dan masuk ke foldernya:

```bash
git clone https://github.com/Dvachini/klinicc.git klini
cd klini
```

### Langkah 2 — pasang dependency

```bash
npm install
```

Perintah ini membaca `package.json` dan mengisi folder `node_modules/`. Jangan edit `node_modules/`.

Untuk pemasangan yang mesti tepat mengikut `package-lock.json`, guna:

```bash
npm ci
```

### Langkah 3 — jalankan MongoDB

```bash
docker run -d \
  --name klini-mongo \
  -p 127.0.0.1:27017:27017 \
  -v klini-mongo-data:/data/db \
  mongo:8
```

Semak container:

```bash
docker ps --filter name=klini-mongo
```

Status perlu menunjukkan `Up`.

### Langkah 4 — jalankan MinIO untuk imej

MinIO digunakan sebagai pengganti Garage semasa development.

```bash
docker run -d \
  --name klini-minio \
  -p 127.0.0.1:9000:9000 \
  -p 127.0.0.1:9001:9001 \
  -v klini-minio-data:/data \
  -e MINIO_ROOT_USER=klini \
  -e MINIO_ROOT_PASSWORD='change-this-local-password' \
  quay.io/minio/minio server /data --console-address ':9001'
```

Buka `http://localhost:9001`, kemudian:

1. log masuk dengan pengguna `klini`;
2. guna kata laluan `change-this-local-password`;
3. buka **Buckets**;
4. cipta bucket bernama `klini-images`.

Bucket mesti wujud sebelum server KLINI.CC boleh bermula.

> Nilai di atas hanya untuk komputer development. Jangan guna kata laluan contoh dalam production.

### Langkah 5 — cipta fail `.env`

Salin template:

```bash
cp .env.example .env
```

Hasilkan dua rahsia rawak:

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Salin setiap output ke pemboleh ubah berbeza. Edit `.env` supaya menyerupai ini:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/klini
SESSION_SECRET=PASTE_OUTPUT_PERTAMA_DI_SINI
OTP_PEPPER=PASTE_OUTPUT_KEDUA_DI_SINI

EMAIL_API_URL=https://email-provider.example/v1/send
EMAIL_API_TOKEN=token-provider-email

GARAGE_ENDPOINT=http://127.0.0.1:9000
GARAGE_REGION=us-east-1
GARAGE_BUCKET=klini-images
GARAGE_ACCESS_KEY=klini
GARAGE_SECRET_KEY=change-this-local-password

PUBLIC_URL=http://localhost:3000
APP_URL=http://localhost:3000
PORT=3000
```

Jangan commit `.env`. Fail ini sudah disenaraikan dalam `.gitignore`.

#### Tentang provider e-mel

Jika ketiga-tiga `EMAIL_API_URL`, `EMAIL_API_TOKEN`, dan `OTP_PEPPER` belum lengkap, app kekal dalam mode password + approval admin. Pendaftaran dan login masih berfungsi tanpa OTP e-mel. TOTP yang sudah aktif tetap diperlukan.

Sebelum mengaktifkan provider pada production lama, tandakan e-mel akaun sedia ada sebagai verified atau minta mereka melalui proses pengesahan. Jika tidak, login mereka akan ditolak selepas MFA e-mel aktif.

Apabila MFA e-mel diaktifkan, pendaftaran dan login tanpa TOTP menggunakan provider e-mel. Server menghantar request berikut:

```http
POST <EMAIL_API_URL>
Authorization: Bearer <EMAIL_API_TOKEN>
Content-Type: application/json
```

Body:

```json
{
  "to": "user@example.com",
  "subject": "Kod keselamatan KLINI.CC",
  "text": "Kod anda: 123456. Kod luput dalam 10 minit."
}
```

Provider mesti menerima format tersebut dan memulangkan status HTTP berjaya. Jangan letak token e-mel dalam kod frontend.

### Langkah 6 — jalankan app

```bash
npm run dev
```

Perintah ini menjalankan dua proses serentak:

- Express di `http://localhost:3000`;
- Vite development server, biasanya di `http://localhost:5173`.

Buka URL yang Vite paparkan dalam terminal. Vite menghantar request `/api` ke Express mengikut konfigurasi projek.

Hentikan kedua-dua proses dengan `Ctrl+C`.

### Langkah 7 — cipta admin pertama

Pastikan MongoDB sedang hidup. Dalam terminal baru:

```bash
npm run admin -- "Nama Admin" admin@example.com "kata-laluan-panjang"
```

Perintah ini mencipta atau mengemas kini akaun admin dengan:

- status `approved`;
- e-mel sudah disahkan;
- peranan `admin`.

Login masih memerlukan kod OTP e-mel, kecuali TOTP sudah diaktifkan.

### Langkah 8 — semak app

Buka:

```text
http://localhost:5173
```

Semakan asas:

1. halaman utama muncul;
2. login admin boleh dimulakan;
3. kod OTP sampai melalui provider e-mel;
4. dashboard muncul selepas kod disahkan;
5. imej boleh dimuat naik selepas bucket tersedia.

---

## 5. Cara guna app

### Pengguna biasa

1. Buka halaman login.
2. Pilih daftar.
3. Masukkan nama, e-mel, dan kata laluan.
4. Masukkan OTP yang dihantar melalui e-mel.
5. Tunggu admin meluluskan akaun.
6. Login menggunakan kata laluan dan OTP.

### Admin

Selepas login, admin melihat halaman pengurusan pengguna. Admin boleh meluluskan atau menolak akaun.

### TOTP

Dalam dashboard, pengguna boleh mengaktifkan TOTP:

1. buka panel keselamatan;
2. hasilkan secret TOTP;
3. tambah secret atau URI ke authenticator app;
4. masukkan kod 6 digit untuk mengesahkan;
5. login seterusnya menggunakan authenticator, bukan OTP e-mel.

Simpan secret TOTP seperti kata laluan. Jangan tampal dalam issue, log, atau chat awam.

### Website klinik

Modul **Make Your Website** menerima:

- dokumen HTML lengkap;
- HTML yang dihasilkan Gemini;
- iframe Canva yang disokong.

Pengguna boleh preview sebelum terbit. Laman diterbitkan pada:

```text
https://klini.cc/<slug>
```

### Locum

Pengguna boleh:

- cipta klinik;
- iklankan kekosongan locum;
- cari locum terbuka;
- memohon kekosongan.

Hanya owner atau admin klinik aktif boleh mengurus iklan klinik tersebut.

### Appointment

Ahli klinik boleh mencipta, melihat, dan mengemas kini appointment. Status tersedia:

- `requested`;
- `confirmed`;
- `completed`;
- `cancelled`.

### EMR pilot

Buka `/dashboard/emr` selepas login. Pilih klinik, kemudian:

1. Daftar pesakit.
2. Cari pesakit menggunakan nama, telefon, atau MRN.
3. Buka rekod pesakit.
4. Tetapkan status gigi kekal FDI dan simpan carta.
5. Tambah nota klinikal dengan penilaian dan pelan rawatan.
6. Rekod bayaran dan lihat jumlah serta sejarah.

API EMR kekal dalam skop klinik dan memerlukan sesi login. Nota klinikal dan bayaran bersifat append-only dalam slice pertama ini. Carta gigi menyimpan snapshot terkini.

Ini masih EMR development pilot. Guna pesakit palsu dahulu. Sebelum guna data klinikal sebenar, tambah audit log, kunci nota dan amendment, role permissions, encrypted backups, restore testing, retention rules, consent/privacy workflow, dan semakan PDPA Malaysia. Borang bayaran hanya merekod bayaran; ia tidak menyimpan nombor kad atau memproses payment gateway.

### AI Ops (pembantu kaunter)

Idea asal: "klinik dijalankan oleh AI agents" (SkillTree). Di sini setiap "agent" ialah satu **skill** kecil. AI **hanya sediakan draf**; staf kaunter semak, ubah jika perlu, luluskan, kemudian hantar sendiri melalui WhatsApp. Tiada mesej dihantar secara automatik.

Buka `/dashboard/ops` selepas login. Ada 4 tab:

1. **Konteks** (owner/admin sahaja ubah): fakta yang AI dibenarkan guna, iaitu nada, penutup mesej, waktu operasi, senarai harga (`Scaling = 80`), slot temujanji (`09:00, 10:00`), hari bekerja, kata kunci rujuk doktor, nota lawatan pertama, pautan cerita bergambar untuk kanak-kanak, dan 3 contoh mesej sebenar staf. Isi ini dahulu.
2. **Jana**:
   - **Balas WhatsApp**: tampal mesej pesakit. Draf akan sebut harga dari senarai sahaja dan cadangkan 3 slot kosong terdekat.
   - **Panggilan tak berjawab**: masukkan nombor telefon. Draf susulan WhatsApp disediakan.
   - **Recall 6 bulan**: cari pesakit EMR yang appointment terakhir berstatus `completed` lebih 6 bulan lalu dan tiada temujanji akan datang. Adik-beradik (nombor telefon sama) digabung dalam satu mesej dengan slot berturut.
   - **Lawatan pertama**: temujanji 7 hari akan datang untuk pesakit baharu. Termasuk pautan cerita bergambar untuk kanak-kanak bawah 12 tahun.
3. **Draf**: semak, edit, **Luluskan** atau **Tolak**. Selepas lulus, tekan **Buka WhatsApp** (pautan `wa.me` siap berisi mesej), kemudian **Tanda dihantar**.
4. **Log**: setiap run direkod (berapa draf, berapa perlu perhatian, berapa dilangkau).

Peraturan keselamatan dalam kod:

- Status draf hanya bergerak ke depan: `draft → approved → sent`, atau `rejected`. Isi draf dikunci selepas lulus.
- Mesej yang sebut `bengkak`, `berdarah`, `demam`, `aduan` dan kata kunci klinik ditanda **Rujuk doktor**.
- Soalan harga yang tiada dalam senarai ditanda supaya staf sahkan. AI tidak boleh reka harga.
- Recall dan lawatan pertama tidak menjana draf berganda (index unik `sourceKey`).
- Recall memadankan pesakit EMR dengan appointment melalui **nama + telefon** kerana model `Appointment` belum ada rujukan `patient`.

LLM adalah pilihan. Tanpa `OPS_LLM_URL` dan `OPS_LLM_MODEL`, draf dibina dari templat (tiada data keluar dari server). Jika diset (mana-mana gateway OpenAI-compatible, cth self-host), hanya mesej pesakit dan konteks klinik dihantar. Tiada rekod EMR dihantar. Output LLM ditolak dan diganti templat jika ia menyebut amaun RM yang tiada dalam senarai harga.

Pengesahan sebelum guna data sebenar adalah sama seperti EMR: PDPA, notis privasi kepada pesakit, dan semakan garis panduan iklan Majlis Pergigian Malaysia untuk mesej promosi.

---

## 6. Struktur folder

```text
klini/
├── src/                  # React frontend
├── controllers/          # Logik bagi setiap API
├── routes/               # URL API dan middleware yang digunakan
├── middlewares/          # Login, role, CSRF, clinic access, rate limit
├── models/               # Schema MongoDB melalui Mongoose
├── scripts/              # Arahan pentadbiran
├── *.test.js             # Ujian Node.js
├── server.js             # Express entry point
├── storage.js            # Sambungan S3/Garage/MinIO
├── email.js              # Penghantaran OTP
├── security.js           # OTP, TOTP, token sesi, CSRF
├── domain.js             # Pemisahan klini.cc dan app.klini.cc
├── package.json          # Dependency dan npm scripts
├── Dockerfile            # Image production
└── .env.example          # Template konfigurasi
```

### Cara request bergerak

Contoh login:

```text
src/LoginPage.jsx
  → POST /api/auth/login
  → routes/auth.js
  → controllers/auth.js
  → models/User.js
  → email.js
```

Contoh membuka senarai appointment:

```text
React
  → GET /api/clinics/:clinicId/appointments
  → routes/clinics.js
  → middlewares/auth.js
  → middlewares/clinic.js
  → controllers/appointments.js
  → models/Appointment.js
```

Cari route dahulu, kemudian controller, kemudian model apabila mahu memahami sesuatu fungsi.

---

## 7. Perintah harian

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Jalankan frontend dan backend untuk development |
| `npm run dev:server` | Jalankan Express sahaja dengan auto-reload |
| `npm run dev:client` | Jalankan Vite sahaja |
| `npm test` | Jalankan ujian unit Node.js |
| `npm run test:e2e` | Jalankan E2E dengan MongoDB dan object storage ujian |
| `npm run verify` | Gate release: unit, E2E, lint, dan build |
| `npm run lint` | Cari masalah gaya dan kesilapan JavaScript/React |
| `npm run build` | Bina frontend production ke `dist/` |
| `npm start` | Jalankan server production menggunakan `dist/` |
| `npm run admin -- "Name" email password` | Cipta atau kemas kini admin |

Sebelum commit atau deploy, sediakan dependency E2E kemudian jalankan:

```bash
npm run verify
git status --short
```

Ujian unit, E2E, lint, dan build mesti berjaya sebelum deploy.

---

## 8. API ringkas

Semua API bermula dengan `/api`.

### Auth

| Method | Laluan | Fungsi |
|---|---|---|
| `POST` | `/api/auth/register` | Daftar akaun |
| `POST` | `/api/auth/verify-email` | Sahkan e-mel |
| `POST` | `/api/auth/login` | Semak kata laluan dan mula cabaran OTP/TOTP |
| `POST` | `/api/auth/verify-login` | Sahkan kod dan cipta sesi |
| `GET` | `/api/auth/session` | Baca pengguna semasa dan token CSRF |
| `POST` | `/api/auth/totp/setup` | Hasilkan secret TOTP |
| `POST` | `/api/auth/totp/enable` | Aktifkan TOTP |
| `POST` | `/api/auth/logout` | Tamatkan sesi |

### Admin

| Method | Laluan | Fungsi |
|---|---|---|
| `GET` | `/api/admin/users` | Senarai pengguna |
| `PATCH` | `/api/admin/users/:id` | Ubah status atau peranan pengguna |

### Klinik, locum, dan appointment

| Method | Laluan | Fungsi |
|---|---|---|
| `GET` | `/api/clinics` | Senarai klinik pengguna |
| `POST` | `/api/clinics` | Cipta klinik |
| `GET` | `/api/clinics/:clinicId/locums` | Senarai locum klinik |
| `POST` | `/api/clinics/:clinicId/locums` | Cipta locum |
| `GET` | `/api/locums` | Cari locum terbuka |
| `POST` | `/api/locums/:id/apply` | Mohon locum |
| `GET` | `/api/clinics/:clinicId/appointments` | Senarai appointment |
| `POST` | `/api/clinics/:clinicId/appointments` | Cipta appointment |
| `PATCH` | `/api/clinics/:clinicId/appointments/:id` | Kemas kini appointment |

### EMR

| Method | Laluan | Fungsi |
|---|---|---|
| `GET` | `/api/clinics/:clinicId/emr/patients?q=` | Cari pesakit |
| `POST` | `/api/clinics/:clinicId/emr/patients` | Daftar pesakit |
| `GET` | `/api/clinics/:clinicId/emr/patients/:patientId` | Baca rekod lengkap |
| `PUT` | `/api/clinics/:clinicId/emr/patients/:patientId/chart` | Simpan carta gigi |
| `POST` | `/api/clinics/:clinicId/emr/patients/:patientId/notes` | Tambah nota klinikal |
| `POST` | `/api/clinics/:clinicId/emr/patients/:patientId/payments` | Rekod bayaran |

### AI Ops

| Method | Laluan | Fungsi |
|---|---|---|
| `GET` | `/api/clinics/:clinicId/ops/context` | Baca konteks klinik |
| `PUT` | `/api/clinics/:clinicId/ops/context` | Simpan konteks (owner/admin) |
| `GET` | `/api/clinics/:clinicId/ops/drafts?status=draft` | Senarai draf ikut status |
| `POST` | `/api/clinics/:clinicId/ops/drafts/reply` | Draf balas WhatsApp / panggilan tak berjawab |
| `PATCH` | `/api/clinics/:clinicId/ops/drafts/:draftId` | Edit, lulus, tolak, tanda dihantar |
| `POST` | `/api/clinics/:clinicId/ops/runs/recall` | Jana draf recall 6 bulan |
| `POST` | `/api/clinics/:clinicId/ops/runs/first-visit` | Jana draf lawatan pertama |
| `GET` | `/api/clinics/:clinicId/ops/runs` | Log run |

### Laman dan imej

| Method | Laluan | Fungsi |
|---|---|---|
| `GET` | `/api/sites/search` | Cari laman klinik awam |
| `GET` | `/api/sites/mine` | Baca laman milik pengguna |
| `POST` | `/api/sites/preview` | Sahkan dan preview HTML |
| `PUT` | `/api/sites/:slug` | Simpan atau terbitkan laman |
| `GET` | `/api/images` | Senarai imej pengguna |
| `POST` | `/api/images` | Muat naik imej |
| `DELETE` | `/api/images/:id` | Padam imej |
| `GET` | `/media/:id` | Paparkan imej |

Request yang mengubah data selepas login mesti menghantar:

```http
X-CSRF-Token: <nilai csrfToken daripada /api/auth/session>
```

Frontend helper dalam `src/api.js` mengurus header ini.

---

## 9. Data utama

MongoDB menyimpan koleksi berdasarkan model berikut:

| Model | Kandungan |
|---|---|
| `User` | Akaun, role, status approval, OTP, TOTP |
| `Session` | Sesi login 12 jam dan token CSRF |
| `Clinic` | Nama, negeri, bandar, pencipta |
| `Membership` | Hubungan user dengan clinic dan role clinic |
| `Locum` | Masa, kadar, nota, status, pemohon |
| `Appointment` | Pesakit, telefon, masa, sebab, status |
| `OpsContext` | Fakta klinik untuk AI Ops: harga, slot, nada, contoh mesej |
| `OpsDraft` | Draf mesej, flag, status semakan, siapa luluskan |
| `OpsRun` | Log setiap run skill |
| Laman/site | Slug dan HTML laman klinik |
| Imej | Metadata imej; fail sebenar berada dalam object storage |

Jangan ubah data production terus dalam MongoDB kecuali anda faham schema dan mempunyai backup yang sudah diuji.

---

## 10. Ujian dan kualiti

Jalankan ujian unit:

```bash
npm test
```

Jalankan E2E selepas menyediakan `E2E_MONGODB_URI` dan object storage ujian:

```bash
npm run test:e2e
```

Ujian menggunakan test runner terbina dalam Node.js. Tiada framework ujian tambahan.

Jalankan lint:

```bash
npm run lint
```

Bina production bundle:

```bash
npm run build
```

Output berjaya berada dalam `dist/`. Folder ini dijana semula dan tidak perlu di-commit.

Untuk menambah ujian, cipta atau kemas kini fail bernama `*.test.js`, kemudian guna API berikut:

```js
import test from 'node:test';
import assert from 'node:assert/strict';

test('contoh', () => {
  assert.equal(1 + 1, 2);
});
```

---

## 11. Menulis perubahan pertama

Ikut urutan kecil ini:

1. Baca route berkaitan.
2. Baca controller berkaitan.
3. Baca model berkaitan.
4. Tulis satu ujian yang gagal jika perubahan mempunyai logik.
5. Buat perubahan paling kecil.
6. Jalankan `npm test`.
7. Jalankan `npm run lint`.
8. Jalankan `npm run build`.
9. Semak diff.

```bash
git diff
git status --short
```

Commit kecil:

```bash
git add <fail-yang-diubah>
git commit -m "fix: ringkasan perubahan"
```

Guna `feat:` untuk fungsi baru dan `fix:` untuk pembetulan bug. Jangan masukkan `.env`, password, token, backup, atau data pesakit ke Git.

---

## 12. Jalankan production tanpa Docker

Bina dan sahkan dahulu:

```bash
npm ci
npm run verify
```

Pastikan `.env` production lengkap, MongoDB boleh dicapai, dan bucket Garage wujud. Kemudian:

```bash
npm start
```

Server mendengar port `3000` secara default. Letakkan reverse proxy seperti Traefik atau Caddy di hadapannya untuk:

- TLS/HTTPS;
- domain `klini.cc`;
- domain `app.klini.cc`;
- forwarding ke port app.

Tetapan production tambahan:

```dotenv
NODE_ENV=production
PUBLIC_URL=https://klini.cc
APP_URL=https://app.klini.cc
PORT=3000
```

Cookie sesi hanya dihantar melalui HTTPS apabila `NODE_ENV=production`.

---

## 13. Jalankan dengan Docker

Bina image:

```bash
docker build -t klini:latest .
```

Jalankan selepas MongoDB dan Garage tersedia pada network yang sama:

```bash
docker run --rm \
  --name klini \
  --env-file .env \
  -p 127.0.0.1:3000:3000 \
  klini:latest
```

Image tidak mengandungi MongoDB atau Garage. Kedua-duanya perkhidmatan berasingan.

Semak app dari host:

```bash
curl -I http://127.0.0.1:3000
```

Status HTTP perlu diterima. Semak log jika container berhenti:

```bash
docker logs klini
```

---

## 14. Checklist deployment

Sebelum deploy:

- [ ] `npm ci` berjaya.
- [ ] `npm run verify` lulus termasuk unit, E2E, lint, dan build.
- [ ] `.env` production mempunyai rahsia rawak unik.
- [ ] MongoDB mempunyai authentication dan tidak terbuka ke internet.
- [ ] Bucket Garage sudah wujud dan credential hanya mempunyai akses perlu.
- [ ] Provider e-mel sudah diuji.
- [ ] `PUBLIC_URL` dan `APP_URL` betul.
- [ ] HTTPS aktif untuk kedua-dua domain.
- [ ] Reverse proxy menghantar `Host` asal.
- [ ] Backup MongoDB terenkripsi berjalan.
- [ ] Prosedur restore sudah diuji.
- [ ] Log tidak mengandungi password, token, OTP, TOTP secret, atau data pesakit berlebihan.

Selepas deploy:

```bash
curl -I https://klini.cc
curl -I https://app.klini.cc
```

Kemudian uji secara manual:

1. halaman awam;
2. carian klinik;
3. login;
4. OTP atau TOTP;
5. dashboard;
6. upload dan paparan imej;
7. satu aliran locum;
8. satu aliran appointment.

---

## 15. Backup dan restore MongoDB

### Backup manual

Contoh jika MongoDB berjalan dalam container bernama `klini-mongo` tanpa authentication:

```bash
docker exec klini-mongo \
  mongodump --db klini --archive --gzip \
  > "klini-$(date -u +%Y%m%dT%H%M%SZ).archive.gz"
```

Pastikan fail tidak kosong:

```bash
ls -lh klini-*.archive.gz
```

Simpan backup di lokasi berasingan dan enkripsi sebelum dihantar melalui network.

### Restore ke database ujian

Jangan uji restore terus ke production. Restore ke nama database lain:

```bash
cat klini-TIMESTAMP.archive.gz | docker exec -i klini-mongo \
  mongorestore --archive --gzip --nsFrom='klini.*' --nsTo='klini_restore_test.*'
```

Semak koleksi:

```bash
docker exec klini-mongo \
  mongosh klini_restore_test --quiet --eval 'db.getCollectionNames()'
```

Padam database ujian selepas semakan:

```bash
docker exec klini-mongo \
  mongosh klini_restore_test --quiet --eval 'db.dropDatabase()'
```

Backup MongoDB tidak mengandungi fail imej dalam Garage/MinIO. Object storage memerlukan backup atau replication sendiri.

---

## 16. Security yang sudah digunakan

App mempunyai:

- password hashing menggunakan `scrypt` Node.js;
- OTP yang disimpan sebagai hash, bukan kod asal;
- TOTP RFC 6238;
- session token dengan verifier yang disimpan sebagai hash;
- cookie `HttpOnly`, `SameSite=Strict`, dan `Secure` dalam production;
- sesi luput selepas 12 jam;
- CSRF token untuk request yang mengubah data;
- rate limit bagi pendaftaran dan login;
- approval admin sebelum akaun biasa boleh login;
- role admin dan role clinic;
- security headers melalui Helmet;
- Content Security Policy;
- had body request;
- pemprosesan semula imej ke WebP dengan saiz terhad.

Security tetap memerlukan operasi yang betul:

- jangan dedahkan MongoDB, Garage, atau MinIO terus ke internet;
- jangan kongsi `.env`;
- putar credential selepas kebocoran;
- gunakan HTTPS production;
- kemas kini dependency dengan diff dan ujian, bukan secara buta;
- simpan backup terenkripsi;
- hadkan akses log dan backup;
- jangan guna data pesakit sebenar dalam development.

---

## 17. Troubleshooting

### `MongoDB connection failed`

Semak container:

```bash
docker ps --filter name=klini-mongo
docker logs klini-mongo
```

Semak `MONGODB_URI`. Untuk app yang berjalan pada host:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/klini
```

`mongo` sebagai hostname hanya berfungsi apabila app dan MongoDB berada dalam Docker network yang sama dan service bernama `mongo`.

### Server berhenti semasa startup walaupun MongoDB hidup

`server.js` menunggu MongoDB dan object storage. Semak MinIO/Garage:

```bash
docker ps --filter name=klini-minio
docker logs klini-minio
```

Pastikan:

- endpoint betul;
- access key dan secret key betul;
- bucket `klini-images` sudah dicipta;
- app boleh mencapai endpoint.

### `Perkhidmatan e-mel belum dikonfigurasi.`

`EMAIL_API_URL` atau `EMAIL_API_TOKEN` tiada. Isi kedua-duanya dalam `.env`, kemudian mula semula server.

### OTP tidak sampai

Semak:

1. provider menerima request;
2. token provider masih sah;
3. alamat e-mel betul;
4. folder spam;
5. log provider e-mel;
6. status HTTP provider.

Jangan cetak OTP atau token ke log production sebagai jalan pintas.

### Login berkata akaun belum diluluskan

Admin perlu menukar status pengguna kepada `approved`. Akaun juga mesti mempunyai `emailVerified: true`.

### Upload imej gagal

Semak bucket dan credential. Format upload disokong termasuk JPEG, PNG, dan WebP yang sah. Fail diproses semula dan tertakluk kepada had saiz.

### Perubahan React tidak muncul

Untuk development, buka URL Vite, bukan terus port Express lama. Untuk production:

```bash
npm run build
npm start
```

Mulakan semula server selepas build.

### Port sudah digunakan

Cari proses:

```bash
ss -ltnp | grep ':3000'
```

Hentikan proses lama atau gunakan port lain dalam `.env`:

```dotenv
PORT=3100
```

### `npm install` bermasalah

Pastikan Node 22 atau lebih baru:

```bash
node --version
```

Cuba pemasangan bersih yang dikunci:

```bash
rm -rf node_modules
npm ci
```

Jangan padam `package-lock.json` untuk menyelesaikan konflik secara rawak.

### Domain awam menunjukkan dashboard atau sebaliknya

Semak:

```dotenv
PUBLIC_URL=https://klini.cc
APP_URL=https://app.klini.cc
```

Pastikan reverse proxy mengekalkan header `Host` asal.

---

## 18. Hentikan atau mulakan semula perkhidmatan development

Hentikan:

```bash
docker stop klini-mongo klini-minio
```

Mulakan semula tanpa kehilangan data volume:

```bash
docker start klini-mongo klini-minio
```

Padam container tetapi kekalkan volume:

```bash
docker rm -f klini-mongo klini-minio
```

Jangan padam volume kecuali anda mahu memadam semua data development. Arahan berikut bersifat merosakkan:

```bash
docker volume rm klini-mongo-data klini-minio-data
```

---

## 19. Di mana mula belajar kod

Urutan disyorkan:

1. `package.json` — lihat semua perintah dan dependency.
2. `server.js` — lihat bagaimana server dipasang.
3. `src/App.jsx` — lihat routing frontend ringkas.
4. `routes/auth.js` — lihat endpoint auth.
5. `controllers/auth.js` — lihat aliran daftar dan login.
6. `middlewares/auth.js` — lihat sesi, CSRF, dan admin access.
7. `models/User.js` — lihat bentuk data pengguna.
8. `security.test.js` — lihat contoh tingkah laku security yang diuji.
9. `routes/clinics.js` — lihat API clinic, locum, dan appointment.
10. `storage.js` — lihat sambungan object storage.

Baca satu aliran penuh pada satu masa. Jangan cuba memahami semua fail serentak.

---

## 20. Ringkasan mula cepat

```bash
cd /home/dvachini/workspace/klini
npm install

docker start klini-mongo klini-minio 2>/dev/null || true
cp .env.example .env   # buat sekali sahaja, kemudian isi nilai sebenar
npm run dev
```

Terminal kedua:

```bash
cd /home/dvachini/workspace/klini
npm test
npm run lint
npm run build
```

Jika ketiga-tiga semakan lulus, asas repo sihat.
