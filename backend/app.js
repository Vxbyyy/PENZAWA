
const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '.env')
});

const express = require('express');
const session = require('express-session');

const db = require('./config/database');
const publicController = require('./controllers/publicController');

const {
    authRoutes
} = require('./routes/authRoutes');

const wakafRoutes = require('./routes/wakafRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Lokasi frontend sejajar dengan folder backend.
const frontendPath = path.join(__dirname, '..', 'frontend');

// Pengaturan template EJS.
app.set('view engine', 'ejs');
app.set('views', path.join(frontendPath, 'views'));

// Membaca data formulir dan JSON.
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Mengakses file statis backend dan frontend.
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(frontendPath, 'public')));

// Validasi SESSION_SECRET.
const sessionSecret = process.env.SESSION_SECRET || '';

if (
    sessionSecret.length < 32 ||
    sessionSecret.startsWith('GANTI')
) {
    throw new Error(
        'Isi SESSION_SECRET dengan string acak minimal 32 karakter.'
    );
}

// Session harus dipasang sebelum route yang membutuhkannya.
app.use(session({
    name: 'sipera.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 2 * 60 * 60 * 1000
    }
}));

// Beranda publik.
app.get('/', publicController.home);

// Route login, dashboard, dan logout.
app.use(authRoutes);

// Route pengelolaan objek wakaf.
// Dipasang setelah session agar dapat memeriksa autentikasi.
app.use(wakafRoutes);

// Penanganan 404 harus berada setelah seluruh route.
app.use((req, res) => {
    res.status(404).send('Halaman tidak ditemukan.');
});

// Menangani kesalahan aplikasi.
app.use((error, req, res, next) => {
    console.error('Kesalahan aplikasi:', error);

    res.status(500).send(
        'Terjadi kesalahan. Periksa pesan di terminal.'
    );
});

// Uji database, kemudian jalankan server.
async function startServer() {
    try {
        await db.query('SELECT 1');

        console.log('Database MySQL berhasil terhubung!');

        const server = app.listen(PORT, () => {
            console.log(
                `Server berjalan di http://localhost:${PORT}`
            );
        });

        server.on('error', async (error) => {
            console.error(
                'Server gagal dijalankan:',
                error.message
            );

            await db.end();
            process.exitCode = 1;
        });
    } catch (error) {
        console.error(
            'Koneksi database gagal:',
            error.message
        );

        await db.end();
        process.exitCode = 1;
    }
}

startServer();
