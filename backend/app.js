const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '.env')
});

const express = require('express');
const session = require('express-session');
const FirestoreSessionStore = require('./config/sessionStore');
const publicController = require('./controllers/publicController');

const {
    authRoutes
} = require('./routes/authRoutes');

const wakafRoutes = require('./routes/wakafRoutes');

const app = express();
app.set('trust proxy', 1);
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
// Session persisten menggunakan Firestore.
app.use(session({
    name: 'sipera.sid',
    store: new FirestoreSessionStore(),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 2 * 60 * 60 * 1000
    }
}));

// Beranda publik.
app.get('/', publicController.home);

// Halaman detail objek wakaf.
app.get('/wakaf/:id', publicController.detail);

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
// Menjalankan server PENZAWA secara lokal.
function startServer() {
    const server = app.listen(PORT, () => {
        console.log(`Server berjalan di http://localhost:${PORT}`);
        console.log('Firebase Firestore siap digunakan.');
    });

    server.on('error', (error) => {
        console.error(
            'Server gagal dijalankan:',
            error.message
        );

        process.exitCode = 1;
    });
}

// Server hanya dijalankan ketika aplikasi dibuka secara langsung.
// Pada Vercel, Express app akan diekspor sebagai handler.
if (require.main === module) {
    startServer();
}

module.exports = app;