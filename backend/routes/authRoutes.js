
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');

const { db } = require('../config/firebase');
const adminController = require('../controllers/adminController');

const router = express.Router();

const ALLOWED_ROLES = ['pengelola', 'petugas'];

const dummyHash = bcrypt.hashSync(
    crypto.randomBytes(32).toString('hex'),
    12
);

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

    if (
        process.env.DISABLE_LOGIN === 'true' &&
        process.env.NODE_ENV !== 'production'
    ) {
        req.user = {
            id: 'preview',
            nama: 'Petugas Pratinjau',
            username: 'pratinjau',
            role: 'petugas'
        };

        return next();
    }

    if (!req.session.userId) {
        return res.redirect('/login');
    }

    const userDoc = await db
        .collection('penzawa_users')
        .doc(String(req.session.userId))
        .get();

    const userData = userDoc.exists ? userDoc.data() : null;

    if (
        !userData ||
        (userData.aktif !== true && userData.aktif !== 1) ||
        !ALLOWED_ROLES.includes(userData.role)
    ) {
        return req.session.destroy(error => {
            if (error) return next(error);

            res.clearCookie('sipera.sid', {
                path: '/'
            });

            return res.redirect('/login');
        });
    }

req.user = {
    id: userDoc.id,
    nama: userData.nama || '',
    username: userData.username || '',
    role: userData.role,
    fotoProfil: userData.foto_profil || ''
};

    next();
});

/* =====================================
   PEMBATASAN AKSES KHUSUS PENGELOLA
===================================== */

const requirePengelola = (req, res, next) => {
    if (!req.user || req.user.role !== 'pengelola') {
        return res.status(403).send(
            'Akses ditolak. Halaman ini hanya dapat diakses oleh pengelola.'
        );
    }

    next();
};

/* =====================================
   PRATINJAU UI (SEMENTARA)
===================================== */

if (process.env.NODE_ENV !== 'production') {
    router.get('/preview-admin', (req, res) => {
        req.user = {
            id: 'preview',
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

/* =====================================
   HALAMAN LOGIN
===================================== */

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
        title: 'Login Petugas PENZAWA',
        error: '',
        username: '',
        csrfToken: csrfToken(req)
    });
});

/* =====================================
   PROSES LOGIN FIRESTORE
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
                title: 'Login Petugas PENZAWA',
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

        const snapshot = await db
            .collection('penzawa_users')
            .where('username', '==', username)
            .limit(1)
            .get();

        const userDoc = snapshot.empty
            ? null
            : snapshot.docs[0];

        const user = userDoc ? userDoc.data() : null;

        const validPassword = await bcrypt.compare(
            password,
            user ? user.password_hash : dummyHash
        );

        if (
            !user ||
            !validPassword ||
            (user.aktif !== true && user.aktif !== 1) ||
            !ALLOWED_ROLES.includes(user.role)
        ) {
            return renderFailed();
        }

        req.session.regenerate(error => {
            if (error) {
                return next(error);
            }

            req.session.userId = userDoc.id;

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
    requirePetugas,
    requirePengelola,
    verifyCsrf,
    csrfToken
};
