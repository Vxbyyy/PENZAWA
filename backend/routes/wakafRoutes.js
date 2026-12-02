
const express = require('express');
const { requirePetugas } = require('./authRoutes');
const publicController = require('../controllers/publicController');

const router = express.Router();

// HALAMAN DETAIL OBJEK WAKAF (PUBLIK)
router.get(
    '/wakaf/:id',
    publicController.detail
);

// HALAMAN TAMBAH OBJEK WAKAF
router.get(
    '/admin/wakaf/tambah',
    requirePetugas,
    (req, res) => {
        res.render('tambah-wakaf', {
            title: 'Tambah Objek Wakaf | SIPERA'
        });
    }
);

// HALAMAN EDIT OBJEK WAKAF
router.get(
    '/admin/wakaf/edit/:id',
    requirePetugas,
    (req, res) => {
        res.render('edit-wakaf', {
            title: 'Edit Objek Wakaf | SIPERA',

            objek: {
                id: req.params.id,
                namaObjek: '',
                jenisObjek: '',
                deskripsi: '',
                provinsi: 'Sulawesi Selatan',
                kota: 'Kota Parepare',
                kecamatan: '',
                kelurahan: '',
                lokasi: '',
                luasTanah: '',
                peruntukan: [],
                statusSertifikat: ''
            }
        });
    }
);

// HALAMAN PROFIL PENGELOLA
router.get(
    '/admin/profil',
    requirePetugas,
    (req, res) => {
        res.render('profil-pengelola', {
            title: 'Profil Pengelola | SIPERA',
            user: req.user
        });
    }
);

module.exports = router;
