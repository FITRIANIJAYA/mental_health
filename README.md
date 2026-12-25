# MentalCare — Sistem Screening Kesehatan Mental Mahasiswa (DASS-21)

Aplikasi web full-stack untuk screening dini kesehatan mental mahasiswa Universitas Hasanuddin menggunakan instrumen **DASS-21** (*Depression Anxiety Stress Scales - 21*), dilengkapi manajemen tindak lanjut oleh **Unit Kemahasiswaan** serta pengelolaan sistem oleh **Admin**.

---

## Fitur Utama

### 1. Mahasiswa (`/mahasiswa/*`)
- Registrasi akun (dengan validasi fakultas dari database, nomor WhatsApp, dan persetujuan *Informed Consent*) serta login menggunakan email atau NIM.
- Pengisian kuesioner **DASS-21** dengan perhitungan otomatis skor subskala **Depresi**, **Kecemasan**, dan **Stres** (dikali 2 sesuai standar DASS-21).
- Halaman hasil screening lengkap dengan interpretasi tingkat keparahan dan rekomendasi tindak lanjut.
- Riwayat screening pribadi serta fitur ubah profil dan ubah kata sandi.

### 2. Unit Kemahasiswaan (`/kemahasiswaan/*`)
- Pemantauan hasil screening mahasiswa dan pencatatan status tindak lanjut (*belum dihubungi*, *sudah dihubungi*, *dalam pendampingan*, *selesai*) beserta catatan konselor.
- Analitik agregat (distribusi tingkat keparahan dan fakultas) menggunakan grafik `Chart.js` serta ekspor CSV.
- Pengelolaan bank pertanyaan DASS-21, pilihan jawaban/skor, aturan cutoff, dan teks rekomendasi.

### 3. Admin Sistem (`/admin/*`)
- Manajemen akun pengguna (Mahasiswa, Unit Kemahasiswaan, dan Admin).
- Manajemen master data fakultas.
- Pemantauan log aktivitas & keamanan (`audit_logs`) dengan filter aksi dan paginasi server.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios, Chart.js (`react-chartjs-2`).
- **Backend:** Node.js, Express 5, Sequelize 6, MySQL (`mysql2`), JWT, `bcrypt`, `helmet`, `cors`, `express-rate-limit`.
- **Database:** MySQL (lokal via Laragon/XAMPP atau cloud seperti Aiven/TiDB Cloud/Railway).
- **Testing:** Built-in `node:test` + `node:assert/strict`.
- **Deployment:** Siap deploy ke Vercel melalui konfigurasi `vercel.json`.

---

## Struktur Proyek

```text
mental-health-unhas/
├── backend/
│   ├── api/            # Entrypoint Vercel Serverless
│   ├── config/         # Konfigurasi database & autentikasi JWT
│   ├── controllers/    # Logika bisnis API
│   ├── middleware/     # Autentikasi JWT & otorisasi berbasis peran (RBAC)
│   ├── models/         # Model Sequelize (MySQL)
│   ├── routes/         # Definisi rute REST API
│   ├── tests/          # Pengujian unit & middleware
│   ├── utils/          # Kalkulator DASS-21 & audit logger
│   ├── .env.example    # Contoh konfigurasi environment backend
│   ├── seed.js         # Seeder data awal (fakultas, DASS-21, akun default)
│   └── server.js       # Entrypoint Express server
├── frontend/
│   ├── src/
│   │   ├── components/ # Komponen reusable (Navbar, Sidebar, Modal, dll.)
│   │   ├── context/    # AuthContext
│   │   ├── pages/      # Halaman publik, mahasiswa, kemahasiswaan, admin
│   │   ├── services/   # Layanan komunikasi HTTP (Axios)
│   │   └── utils/      # Helper skor, ekspor CSV, tautan kontak, peran
│   └── index.html
├── .gitignore
├── README.md
└── vercel.json
```

---

## Cara Menjalankan di Lokal

### Prasyarat
- **Node.js** v18+ (disarankan v20+ / v22+)
- **MySQL** aktif (mis. melalui Laragon atau XAMPP)

### 1. Clone Repository
```bash
git clone https://github.com/FITRIANIJAYA/mental_health.git
cd mental_health
```

### 2. Setup Backend
```bash
cd backend
npm install
cp .env.example .env
```
Sesuaikan konfigurasi di `backend/.env`:
- Koneksi database (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, atau gunakan `DATABASE_URL` untuk MySQL Cloud).
- `JWT_SECRET` dengan string acak minimal 32 karakter.
- `CORS_ORIGIN=http://localhost:5173`.
- Kredensial akun default (`DEFAULT_ADMIN_*` dan `DEFAULT_KEMAHASISWAAN_*`).

Jalankan server backend (tabel dan data awal akan dibuat otomatis saat pertama kali terhubung):
```bash
npm run dev
```
Backend berjalan di `http://localhost:5000` (cek kesehatan server di `http://localhost:5000/api/health`).

### 3. Setup Frontend
Buka terminal baru:
```bash
cd frontend
npm install
```
Buat file `frontend/.env` berisi:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```
Jalankan server development frontend:
```bash
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

---

## Daftar Perintah

### Backend (`backend/`)
- `npm run dev` — Menjalankan server dengan mode watch (`node --watch server.js`)
- `npm start` — Menjalankan server produksi (`node server.js`)
- `npm run seed` — Menjalankan seeder data awal secara manual
- `npm test` — Menjalankan pengujian otomatis (`node --test tests/*.test.js`)

### Frontend (`frontend/`)
- `npm run dev` — Menjalankan dev server Vite
- `npm run build` — Build produksi ke `frontend/dist/`
- `npm run lint` — Pemeriksaan kode dengan ESLint
- `npm run preview` — Pratinjau hasil build produksi

---

## Ringkasan Endpoint API

| Prefix | Fungsi |
| :--- | :--- |
| `GET /api/health` | Pemeriksaan status server dan koneksi database |
| `/api/public` | Data publik (daftar fakultas aktif) |
| `/api/auth` | Registrasi, login, logout, profil aktif, ubah profil, ubah kata sandi |
| `/api/screening` | Pengambilan instrumen DASS-21, submit screening, dan riwayat mahasiswa |
| `/api/kemahasiswaan` | Pemantauan hasil screening, tindak lanjut, analitik agregat, kelola DASS-21 |
| `/api/admin` | Manajemen pengguna, master fakultas, dan audit logs |

---

## Keamanan & Catatan Penggunaan
- Jangan pernah meng-commit file `.env` atau kredensial asli ke repository Git (sudah dikecualikan melalui `.gitignore`).
- Fitur keamanan meliputi hashing kata sandi dengan `bcrypt`, pencabutan sesi di server melalui `tokenVersion`, HTTP security headers via `helmet`, pembatasan CORS, rate limiting, dan pencatatan `audit_logs`.
- Untuk autentikasi di lingkungan produksi (Vercel), atur seluruh variabel dari `backend/.env.example` di dashboard Environment Variables Vercel.
- Hasil screening DASS-21 merupakan langkah **deteksi dini mandiri**, bukan diagnosis klinis resmi.
