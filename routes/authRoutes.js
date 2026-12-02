const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');

const db = require('../config/database');
const adminController = require('../controllers/adminController');

const router = express.Router();

const ALLOWED_ROLES = ['pengelola', 'petugas'];

// Hash pengganti untuk pemeriksaan saat username tidak ditemukan.
const dummyHash = bcrypt.hashSync(
    crypto.randomBytes(32).toString('hex'),
    12
);

// Meneruskan kesalahan ke error handler di app.js.
const asyncHandler = handler => (req, res, next) => {
    Promise.resolve()
        .then(() => handler(req, res, next))
        .catch(next);
};

/* =====================================
   PENGATURAN CACHE
===================================== */

router.use((req, res, next) => {
    if (
        req.path === '/login' ||
        req.path === '/logout' ||
        req.path === '/admin' ||
        req.path.startsWith('/admin/')
    ) {
        res.set('Cache-Control', 'no-store');
    }

    next();
});

/* =====================================
   TOKEN CSRF
===================================== */

function csrfToken(req) {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto
            .randomBytes(32)
            .toString('hex');
    }

    return req.session.csrfToken;
}

function verifyCsrf(req, res, next) {
    const submitted = req.body?._csrf;
    const saved = req.session.csrfToken;

    if (
        typeof submitted !== 'string' ||
        typeof saved !== 'string' ||
        !/^[a-f0-9]{64}$/.test(submitted) ||
        !/^[a-f0-9]{64}$/.test(saved)
    ) {
        return res.status(403).send(
            'Sesi formulir tidak valid. Muat ulang halaman lalu coba kembali.'
        );
    }

    const submittedBuffer = Buffer.from(submitted, 'hex');
    const savedBuffer = Buffer.from(saved, 'hex');

    if (
        !crypto.timingSafeEqual(
            submittedBuffer,
            savedBuffer
        )
    ) {
        return res.status(403).send(
            'Sesi formulir tidak valid. Muat ulang halaman lalu coba kembali.'
        );
    }

    next();
}

/* =====================================
   PEMBATASAN PERCOBAAN LOGIN
===================================== */

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message:
        'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.'
});

/* =====================================
   PEMERIKSAAN AKSES PETUGAS
===================================== */


const requirePetugas = asyncHandler(async (req, res, next) => {

    // FRONTEND DEVELOPMENT MODE
    // Tidak perlu login dan tidak perlu memeriksa database.
    if (
        process.env.DISABLE_LOGIN === 'true' &&
        process.env.NODE_ENV !== 'production'
    ) {
        req.user = {
            id: 0,
            nama: 'Petugas Pratinjau',
            username: 'pratinjau',
            role: 'petugas'
        };

        return next();
    }

    // LOGIN NORMAL
    if (!req.session.userId) {
        return res.redirect('/login');
    }

    const [rows] = await db.execute(
        `SELECT id, nama, username, role
         FROM penzawa_users
         WHERE id = ? AND aktif = 1
         LIMIT 1`,
        [req.session.userId]
    );

    const user = rows[0];

    if (
        !user ||
        !ALLOWED_ROLES.includes(user.role)
    ) {
        return req.session.destroy(error => {
            if (error) return next(error);

            res.clearCookie('sipera.sid', {
                path: '/'
            });

            return res.redirect('/login');
        });
    }

    req.user = user;

    next();
});


/* =====================================
   HALAMAN LOGIN
===================================== */
/* =====================================
   PRATINJAU UI (SEMENTARA)
   Hanya aktif jika NODE_ENV bukan production.
   HAPUS blok ini sebelum aplikasi dipublikasikan.
===================================== */

if (process.env.NODE_ENV !== 'production') {
    router.get('/preview-admin', (req, res) => {
        req.user = {
            id: 0,
            nama: 'Petugas Pratinjau',
            username: 'pratinjau',
            role: 'petugas'
        };

        return adminController.dashboard(
            req,
            res,
            csrfToken(req)
        );
    });
}


router.get('/login', (req, res) => {

    if (
        process.env.DISABLE_LOGIN === 'true' &&
        process.env.NODE_ENV !== 'production'
    ) {
        return res.redirect('/admin');
    }

    if (req.session.userId) {
        return res.redirect('/admin');
    }

    return res.render('login', {
        title: 'Login Petugas Penzawa | SIPERA',
        error: '',
        username: '',
        csrfToken: csrfToken(req)
    });
});


/* =====================================
   PROSES LOGIN
===================================== */

router.post(
    '/login',
    loginLimiter,
    verifyCsrf,
    asyncHandler(async (req, res, next) => {
        const username =
            typeof req.body.username === 'string'
                ? req.body.username.trim()
                : '';

        const password =
            typeof req.body.password === 'string'
                ? req.body.password
                : '';

        const renderFailed = () => {
            return res.status(401).render('login', {
                title: 'Login Petugas Penzawa | SIPERA',
                error:
                    'Username atau kata sandi tidak sesuai, atau akun tidak aktif.',
                username: username.slice(0, 80),
                csrfToken: csrfToken(req)
            });
        };

        if (
            !username ||
            username.length > 80 ||
            !password ||
            password.length > 200
        ) {
            return renderFailed();
        }

        const [rows] = await db.execute(
            `SELECT id, password_hash, role, aktif
             FROM penzawa_users
             WHERE username = ?
             LIMIT 1`,
            [username]
        );

        const user = rows[0];

        const validPassword = await bcrypt.compare(
            password,
            user ? user.password_hash : dummyHash
        );

        if (
            !user ||
            !validPassword ||
            !user.aktif ||
            !ALLOWED_ROLES.includes(user.role)
        ) {
            return renderFailed();
        }

        // Buat ID session baru setelah login berhasil.
        req.session.regenerate(error => {
            if (error) {
                return next(error);
            }

            req.session.userId = user.id;

            // Simpan session sebelum berpindah halaman.
            req.session.save(error => {
                if (error) {
                    return next(error);
                }

                return res.redirect('/admin');
            });
        });
    })
);

/* =====================================
   DASHBOARD ADMIN
===================================== */

router.get(
    '/admin',
    requirePetugas,
    asyncHandler(async (req, res) => {
        return adminController.dashboard(
            req,
            res,
            csrfToken(req)
        );
    })
);

/* =====================================
   LOGOUT
===================================== */

router.post(
    '/logout',
    verifyCsrf,
    (req, res, next) => {
        req.session.destroy(error => {
            if (error) {
                return next(error);
            }

            res.clearCookie('sipera.sid', {
                path: '/'
            });

            return res.redirect('/login');
        });
    }
);

/* =====================================
   EXPORT
===================================== */

module.exports = {
    authRoutes: router,
    requirePetugas
};