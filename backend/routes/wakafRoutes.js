
const express = require('express');
const fs = require('fs');
const path = require('path');

const { db } = require('../config/firebase');
const cloudinary = require('../config/cloudinary');
const adminController = require('../controllers/adminController');

const {
    requirePetugas,
    requirePengelola,
    verifyCsrf,
    csrfToken
} = require('./authRoutes');

const uploadWakaf = require('../middleware/uploadWakaf');
const uploadProfil = require('../middleware/uploadProfil');

const router = express.Router();

// =========================================
// FUNGSI BANTU
// =========================================

function parseList(value) {
    if (Array.isArray(value)) {
        return value;
    }

    if (!value) {
        return [];
    }

    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
        return [value];
    }
}

// =========================================
// MEMASTIKAN AKUN ASLI SUDAH LOGIN
// =========================================

function requireRealUser(req, res, next) {
    const userId = req.user?.id;

    if (
        typeof userId !== 'string' ||
        !userId.trim() ||
        userId === 'preview'
    ) {
        return res.status(403).json({
            success: false,
            message: 'Penyimpanan membutuhkan akun pengelola atau petugas yang sudah login. Mode pratinjau tidak dapat menyimpan data.'
        });
    }

    next();
}

// =========================================
// MIDDLEWARE UPLOAD FOTO WAKAF
// =========================================

const uploadFields = uploadWakaf.fields([
    {
        name: 'fotoUtama',
        maxCount: 1
    },
    {
        name: 'galeri[]',
        maxCount: 3
    }
]);

function handleUpload(req, res, next) {
    uploadFields(req, res, err => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || 'Gagal mengunggah foto.'
            });
        }

        next();
    });
}

// =========================================
// UPLOAD FOTO KE CLOUDINARY
// =========================================

function uploadFotoCloudinary(file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.buffer) {
            return reject(
                new Error('File foto tidak valid.')
            );
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: 'penzawa/wakaf',
                resource_type: 'image'
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                if (!result?.secure_url || !result?.public_id) {
                    return reject(
                        new Error('Cloudinary tidak mengembalikan informasi foto.')
                    );
                }

                resolve({
                    url: result.secure_url,
                    public_id: result.public_id
                });
            }
        );

        stream.end(file.buffer);
    });
}

// =========================================
// MENGHAPUS FOTO DARI CLOUDINARY
// =========================================

async function hapusAsetCloudinary(publicIds) {
    const daftarId = [
        ...new Set(
            (publicIds || []).filter(
                id => typeof id === 'string' && id.trim()
            )
        )
    ];

    if (daftarId.length === 0) {
        return;
    }

    const hasil = await Promise.allSettled(
        daftarId.map(publicId =>
            cloudinary.uploader.destroy(publicId, {
                resource_type: 'image',
                invalidate: true
            })
        )
    );

    hasil.forEach((item, index) => {
        if (item.status === 'rejected') {
            console.error(
                `Gagal menghapus foto Cloudinary (${daftarId[index]}):`,
                item.reason
            );
        }
    });
}

// =========================================
// PENGELOLAAN FOTO PROFIL
// =========================================

async function hapusFotoProfil(file) {
    if (!file) return;

    await fs.promises.unlink(file.path).catch(() => {});
}

async function hapusFotoProfilLama(fotoUrl) {
    if (
        typeof fotoUrl !== 'string' ||
        !fotoUrl.startsWith('/uploads/profil/')
    ) {
        return;
    }

    const namaFile = path.basename(fotoUrl);

    if (
        !namaFile ||
        namaFile !== fotoUrl.slice('/uploads/profil/'.length)
    ) {
        return;
    }

    const lokasiFile = path.join(
        __dirname,
        '..',
        '..',
        'frontend',
        'public',
        'uploads',
        'profil',
        namaFile
    );

    await fs.promises.unlink(lokasiFile).catch(() => {});
}

function handleUploadProfil(req, res, next) {
    uploadProfil.single('fotoProfil')(req, res, async error => {
        if (error) {
            return res.status(400).render('profil-pengelola', {
                title: 'Profil Pengelola | PENZAWA',
                user: req.user,
                csrfToken: csrfToken(req),
                success: '',
                error: error.message || 'Gagal mengunggah foto profil.'
            });
        }

        verifyCsrf(req, res, async () => {
            next();
        });
    });
}

// =========================================
// HALAMAN EDIT OBJEK WAKAF
// =========================================

router.get(
    '/admin/wakaf/edit/:id',
    requirePetugas,
    async (req, res) => {
        try {
            const id = req.params.id;

            if (!id || id.includes('/')) {
                return res.status(400).send(
                    'ID objek wakaf tidak valid.'
                );
            }

            const doc = await db
                .collection('objek_wakaf')
                .doc(id)
                .get();

            if (!doc.exists) {
                return res.status(404).send(
                    'Data objek wakaf tidak ditemukan.'
                );
            }

            const data = doc.data();

            const peruntukan = parseList(data.peruntukan);
            const galeri = parseList(data.galeri_foto);

            let statusSertifikat = '';

            if (data.status_sertifikat === 'Sudah Ada') {
                statusSertifikat = 'Sudah Bersertifikat';
            } else if (data.status_sertifikat === 'Dalam Proses') {
                statusSertifikat = 'Dalam Proses';
            } else if (data.status_sertifikat === 'Belum Ada') {
                statusSertifikat = 'Belum Bersertifikat';
            }

            const tanggalAkta = data.tanggal_aiw
                ? (
                    data.tanggal_aiw.toDate
                        ? data.tanggal_aiw.toDate()
                        : new Date(data.tanggal_aiw)
                )
                : null;

            const objek = {
                id: doc.id,
                namaObjek: data.nama_objek || '',
                jenisObjek: data.jenis_objek || '',
                deskripsi: data.deskripsi || '',
                provinsi: data.provinsi || '',
                kota: data.kota || '',
                kecamatan: data.kecamatan || '',
                kelurahan: data.kelurahan || '',
                lokasi: data.lokasi || '',
                linkMaps: data.link_maps || '',
                luasTanah: data.luas_tanah ?? '',
                statusPenggunaan: data.status_penggunaan || '',
                peruntukan,
                jenisAkta: ['Sudah Ada', 'Sudah AIW'].includes(data.status_aiw)
                    ? 'Sudah AIW'
                    : 'Belum Ada',
                nomorAkta: data.nomor_aiw || '',
                tanggalAkta: tanggalAkta &&
                    !Number.isNaN(tanggalAkta.getTime())
                    ? tanggalAkta.toISOString().slice(0, 10)
                    : '',
                statusSertifikat,
                nomorSertifikat: data.nomor_sertifikat || '',
                namaWakif: data.nama_wakif || '',
                namaNazhir: data.nama_nazhir || '',
                fotoUtama: data.foto_utama || '',
                galeri
            };

            return res.render('edit-wakaf', {
                title: 'Edit Objek Wakaf | PENZAWA',
                objek
            });

        } catch (error) {
            console.error('Gagal mengambil data edit wakaf:', error);

            return res.status(500).send(
                'Terjadi kesalahan saat mengambil data objek wakaf.'
            );
        }
    }
);

// =========================================
// PROSES EDIT / UPDATE OBJEK WAKAF
// =========================================

router.post(
    '/admin/wakaf/edit/:id',
    requirePetugas,
    requireRealUser,
    handleUpload,
    async (req, res) => {
        const files = req.files || {};
        const asetBaru = [];

        try {
            const id = req.params.id;

            if (!id || id.includes('/')) {
                return res.status(400).json({
                    success: false,
                    message: 'ID objek wakaf tidak valid.'
                });
            }

            const docRef = db.collection('objek_wakaf').doc(id);
            const doc = await docRef.get();

            if (!doc.exists) {
                return res.status(404).json({
                    success: false,
                    message: 'Data objek wakaf tidak ditemukan.'
                });
            }

            const dataLama = doc.data();

            const {
                namaObjek,
                jenisObjek,
                deskripsi,
                provinsi,
                kota,
                kecamatan,
                kelurahan,
                lokasi,
                linkMaps,
                luasTanah,
                statusPenggunaan,
                jenisAkta,
                nomorAkta,
                tanggalAkta,
                nomorSertifikat,
                statusSertifikat,
                namaWakif,
                namaNazhir
            } = req.body;

            // NORMALISASI PERUNTUKAN

            const rawPeruntukan =
                req.body['peruntukan[]'] ?? req.body.peruntukan;

            let peruntukan = [];

            if (Array.isArray(rawPeruntukan)) {
                peruntukan = rawPeruntukan;
            } else if (
                typeof rawPeruntukan === 'string' &&
                rawPeruntukan.trim()
            ) {
                peruntukan = [rawPeruntukan.trim()];
            }

            const daftarPeruntukanValid = [
                'Ibadah',
                'Pendidikan',
                'Kesehatan',
                'Sosial',
                'Ekonomi',
                'Pemakaman',
                'Produktif',
                'Lainnya'
            ];

            peruntukan = [
                ...new Set(
                    peruntukan.filter(item =>
                        daftarPeruntukanValid.includes(item)
                    )
                )
            ];

            // VALIDASI DATA WAJIB

            const dataWajib = [
                namaObjek,
                jenisObjek,
                lokasi,
                luasTanah,
                jenisAkta
            ];

            if (
                dataWajib.some(value =>
                    !String(value || '').trim()
                ) ||
                peruntukan.length === 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Lengkapi nama objek, jenis objek, alamat lengkap, luas tanah, jenis akta, dan minimal satu peruntukan wakaf.'
                });
            }

            // VALIDASI JENIS AKTA

            if (!['Sudah AIW', 'Belum Ada'].includes(jenisAkta)) {
                return res.status(400).json({
                    success: false,
                    message: 'Jenis akta wakaf tidak valid.'
                });
            }

            // VALIDASI LUAS TANAH

            const luas = Number(luasTanah);

            if (!Number.isFinite(luas) || luas <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Luas tanah harus berupa angka lebih dari 0.'
                });
            }

            // STATUS AIW

            const statusAIW = jenisAkta === 'Sudah AIW'
                ? 'Sudah Ada'
                : 'Belum Ada';

            // STATUS SERTIFIKAT

            let statusSertifikatDB = null;

            if (statusSertifikat === 'Sudah Bersertifikat') {
                statusSertifikatDB = 'Sudah Ada';
            } else if (statusSertifikat === 'Dalam Proses') {
                statusSertifikatDB = 'Dalam Proses';
            } else if (statusSertifikat === 'Belum Bersertifikat') {
                statusSertifikatDB = 'Belum Ada';
            }

            // FOTO UTAMA

            let fotoUtama = dataLama.foto_utama || null;
            let fotoUtamaPublicId =
                dataLama.foto_utama_public_id || null;

            const fileFotoUtama = files.fotoUtama?.[0];

            if (fileFotoUtama) {
                const hasilUpload = await uploadFotoCloudinary(
                    fileFotoUtama
                );

                asetBaru.push(hasilUpload);

                fotoUtama = hasilUpload.url;
                fotoUtamaPublicId = hasilUpload.public_id;
            }

            // FOTO GALERI

            const galeriLama = parseList(dataLama.galeri_foto);

            const galeriPublicIdsLama = parseList(
                dataLama.galeri_foto_public_ids
            );

            const galeriFoto = [...galeriLama];
            const galeriPublicIds = [...galeriPublicIdsLama];

            const fileGaleri = files['galeri[]'] || [];

            for (const file of fileGaleri) {
                const hasilUpload = await uploadFotoCloudinary(file);

                asetBaru.push(hasilUpload);

                galeriFoto.push(hasilUpload.url);
                galeriPublicIds.push(hasilUpload.public_id);
            }

            // UPDATE FIRESTORE

            await docRef.update({
                nama_objek: namaObjek.trim(),
                jenis_objek: jenisObjek,
                deskripsi: deskripsi?.trim() || null,
                provinsi: provinsi?.trim() || null,
                kota: kota?.trim() || null,
                kecamatan: kecamatan?.trim() || null,
                kelurahan: kelurahan?.trim() || null,
                lokasi: lokasi.trim(),
                link_maps: linkMaps?.trim() || null,
                luas_tanah: luas,
                status_penggunaan: statusPenggunaan || null,
                peruntukan,
                nomor_aiw: nomorAkta?.trim() || null,
                tanggal_aiw: tanggalAkta || null,
                status_aiw: statusAIW,
                nomor_sertifikat: nomorSertifikat?.trim() || null,
                status_sertifikat: statusSertifikatDB,
                nama_wakif: namaWakif?.trim() || null,
                nama_nazhir: namaNazhir?.trim() || null,
                foto_utama: fotoUtama,
                foto_utama_public_id: fotoUtamaPublicId,
                galeri_foto: galeriFoto,
                galeri_foto_public_ids: galeriPublicIds,
                updated_at: new Date()
            });

            // HAPUS FOTO UTAMA LAMA SETELAH UPDATE BERHASIL

            if (
                fileFotoUtama &&
                dataLama.foto_utama_public_id
            ) {
                await hapusAsetCloudinary([
                    dataLama.foto_utama_public_id
                ]);
            }

            return res.json({
                success: true,
                message: 'Perubahan data objek wakaf berhasil disimpan.',
                redirect: `/wakaf/${id}`
            });

        } catch (error) {
            console.error('Gagal memperbarui objek wakaf:', error);

            // HAPUS FOTO BARU JIKA UPDATE GAGAL

            await hapusAsetCloudinary(
                asetBaru.map(aset => aset.public_id)
            );

            return res.status(500).json({
                success: false,
                message: 'Terjadi kesalahan saat memperbarui data objek wakaf.'
            });
        }
    }
);

// =========================================
// HALAMAN TAMBAH OBJEK WAKAF
// =========================================

router.get(
    '/admin/wakaf/tambah',
    requirePetugas,
    (req, res) => {
        res.render('tambah-wakaf', {
            title: 'Tambah Objek Wakaf | PENZAWA'
        });
    }
);

// =========================================
// PROSES SIMPAN OBJEK WAKAF
// =========================================

router.post(
    '/admin/wakaf/tambah',
    requirePetugas,
    requireRealUser,
    handleUpload,
    async (req, res) => {
        const files = req.files || {};
        const asetBaru = [];

        try {
            const {
                namaObjek,
                jenisObjek,
                deskripsi,
                provinsi,
                kota,
                kecamatan,
                kelurahan,
                lokasi,
                linkMaps,
                luasTanah,
                statusPenggunaan,
                jenisAkta,
                nomorAkta,
                tanggalAkta,
                nomorSertifikat,
                statusSertifikat,
                namaWakif,
                namaNazhir
            } = req.body;

            // NORMALISASI PERUNTUKAN

            const rawPeruntukan =
                req.body['peruntukan[]'] ?? req.body.peruntukan;

            let peruntukan = [];

            if (Array.isArray(rawPeruntukan)) {
                peruntukan = rawPeruntukan;
            } else if (
                typeof rawPeruntukan === 'string' &&
                rawPeruntukan.trim()
            ) {
                peruntukan = [rawPeruntukan.trim()];
            }

            const daftarPeruntukanValid = [
                'Ibadah',
                'Pendidikan',
                'Kesehatan',
                'Sosial',
                'Ekonomi',
                'Pemakaman',
                'Produktif',
                'Lainnya'
            ];

            peruntukan = [
                ...new Set(
                    peruntukan.filter(item =>
                        daftarPeruntukanValid.includes(item)
                    )
                )
            ];

            // VALIDASI DATA WAJIB

            const dataWajib = [
                namaObjek,
                jenisObjek,
                lokasi,
                luasTanah,
                jenisAkta
            ];

            if (
                dataWajib.some(value =>
                    !String(value || '').trim()
                ) ||
                peruntukan.length === 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Pastikan nama objek, jenis objek, alamat lengkap, luas tanah, jenis akta, dan minimal satu peruntukan sudah diisi.'
                });
            }

            // VALIDASI JENIS AKTA

            if (!['Sudah AIW', 'Belum Ada'].includes(jenisAkta)) {
                return res.status(400).json({
                    success: false,
                    message: 'Silakan pilih jenis akta wakaf yang valid.'
                });
            }

            // VALIDASI LUAS TANAH

            const luas = Number(luasTanah);

            if (!Number.isFinite(luas) || luas <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Luas tanah harus berupa angka lebih dari 0.'
                });
            }

            // STATUS AIW

            const statusAIW = jenisAkta === 'Sudah AIW'
                ? 'Sudah Ada'
                : 'Belum Ada';

            // STATUS SERTIFIKAT

            let statusSertifikatDB = null;

            if (statusSertifikat === 'Sudah Bersertifikat') {
                statusSertifikatDB = 'Sudah Ada';
            } else if (statusSertifikat === 'Dalam Proses') {
                statusSertifikatDB = 'Dalam Proses';
            } else if (statusSertifikat === 'Belum Bersertifikat') {
                statusSertifikatDB = 'Belum Ada';
            }

            // UPLOAD FOTO UTAMA

            let fotoUtama = null;
            let fotoUtamaPublicId = null;

            const fileFotoUtama = files.fotoUtama?.[0];

            if (fileFotoUtama) {
                const hasilUpload = await uploadFotoCloudinary(
                    fileFotoUtama
                );

                asetBaru.push(hasilUpload);

                fotoUtama = hasilUpload.url;
                fotoUtamaPublicId = hasilUpload.public_id;
            }

            // UPLOAD FOTO GALERI

            const galeriFoto = [];
            const galeriPublicIds = [];

            const fileGaleri = files['galeri[]'] || [];

            for (const file of fileGaleri) {
                const hasilUpload = await uploadFotoCloudinary(file);

                asetBaru.push(hasilUpload);

                galeriFoto.push(hasilUpload.url);
                galeriPublicIds.push(hasilUpload.public_id);
            }

            // DATA OBJEK WAKAF

            const dataBaru = {
                pengelola_id: req.user.id,
                nama_objek: namaObjek.trim(),
                jenis_objek: jenisObjek,
                deskripsi: deskripsi?.trim() || null,
                provinsi: provinsi?.trim() || null,
                kota: kota?.trim() || null,
                kecamatan: kecamatan?.trim() || null,
                kelurahan: kelurahan?.trim() || null,
                lokasi: lokasi.trim(),
                link_maps: linkMaps?.trim() || null,
                luas_tanah: luas,
                status_penggunaan: statusPenggunaan || null,
                peruntukan,
                nomor_aiw: nomorAkta?.trim() || null,
                tanggal_aiw: tanggalAkta || null,
                status_aiw: statusAIW,
                status_sertifikat: statusSertifikatDB,
                nomor_sertifikat: nomorSertifikat?.trim() || null,
                nama_wakif: namaWakif?.trim() || null,
                nama_nazhir: namaNazhir?.trim() || null,
                nama_ppaiw: null,
                foto_utama: fotoUtama,
                foto_utama_public_id: fotoUtamaPublicId,
                galeri_foto: galeriFoto,
                galeri_foto_public_ids: galeriPublicIds,
                created_at: new Date(),
                updated_at: new Date()
            };

            // SIMPAN KE FIRESTORE

            const docRef = await db
                .collection('objek_wakaf')
                .add(dataBaru);

            return res.status(201).json({
                success: true,
                message: 'Data objek wakaf berhasil disimpan.',
                id: docRef.id,
                redirect: `/wakaf/${docRef.id}`
            });

        } catch (error) {
            console.error('Gagal menyimpan objek wakaf:', error);

            // HAPUS FOTO BARU JIKA PENYIMPANAN GAGAL

            await hapusAsetCloudinary(
                asetBaru.map(aset => aset.public_id)
            );

            return res.status(500).json({
                success: false,
                message: 'Terjadi kesalahan saat menyimpan data objek wakaf.'
            });
        }
    }
);

// =========================================
// PROSES HAPUS OBJEK WAKAF
// =========================================

router.post(
    '/admin/wakaf/:id/hapus',
    requirePetugas,
    async (req, res) => {
        try {
            const id = req.params.id;

            if (!id || id.includes('/')) {
                return res.status(400).send(
                    'ID objek wakaf tidak valid.'
                );
            }

            const docRef = db
                .collection('objek_wakaf')
                .doc(id);

            const doc = await docRef.get();

            if (!doc.exists) {
                return res.status(404).send(
                    'Data objek wakaf tidak ditemukan.'
                );
            }

            const data = doc.data();

            const daftarPublicId = [
                data.foto_utama_public_id,
                ...parseList(data.galeri_foto_public_ids)
            ].filter(Boolean);

            // HAPUS DATA FIRESTORE TERLEBIH DAHULU

            await docRef.delete();

            // HAPUS FOTO CLOUDINARY

            await hapusAsetCloudinary(daftarPublicId);

            return res.redirect('/admin');

        } catch (error) {
            console.error('Gagal menghapus objek wakaf:', error);

            return res.status(500).send(
                'Terjadi kesalahan saat menghapus data objek wakaf.'
            );
        }
    }
);

// =========================================
// MANAJEMEN PETUGAS - KHUSUS PENGELOLA
// =========================================

// HALAMAN DAFTAR PETUGAS

router.get(
    '/admin/petugas',
    requirePetugas,
    requirePengelola,
    (req, res) => {
        const token = csrfToken(req);

        return adminController.daftarPetugas(
            req,
            res,
            token
        );
    }
);

// HALAMAN TAMBAH PETUGAS

router.get(
    '/admin/petugas/tambah',
    requirePetugas,
    requirePengelola,
    (req, res) => {
        const token = csrfToken(req);

        return adminController.halamanTambahPetugas(
            req,
            res,
            token
        );
    }
);

// PROSES SIMPAN PETUGAS

router.post(
    '/admin/petugas/tambah',
    requirePetugas,
    requirePengelola,
    verifyCsrf,
    async (req, res, next) => {
        try {
            const token = csrfToken(req);

            return await adminController.tambahPetugas(
                req,
                res,
                token
            );

        } catch (error) {
            next(error);
        }
    }
);

// =========================================
// PROSES HAPUS PETUGAS
// =========================================

router.post(
    '/admin/petugas/:id/hapus',
    requirePetugas,
    requirePengelola,
    verifyCsrf,
    adminController.hapusPetugas
);

// =========================================
// HALAMAN PROFIL PENGELOLA
// =========================================

router.get(
    '/admin/profil',
    requirePetugas,
    (req, res) => {
        return res.render('profil-pengelola', {
            title: 'Profil Pengelola | PENZAWA',
            user: req.user,
            csrfToken: csrfToken(req),
            success: req.query.updated === '1'
                ? 'Profil berhasil diperbarui.'
                : '',
            error: ''
        });
    }
);

// =========================================
// PROSES UPDATE PROFIL PENGELOLA
// =========================================

router.post(
    '/admin/profil',
    requirePetugas,
    requireRealUser,
    handleUploadProfil,
    async (req, res) => {
        try {
            const nama = typeof req.body.nama === 'string'
                ? req.body.nama.trim()
                : '';

            const username = typeof req.body.username === 'string'
                ? req.body.username.trim()
                : '';

            if (!nama || nama.length > 150) {
                throw new Error(
                    'Nama pengelola wajib diisi dan maksimal 150 karakter.'
                );
            }

            if (!/^[a-zA-Z0-9._-]{3,80}$/.test(username)) {
                throw new Error(
                    'Username harus terdiri dari 3–80 karakter dan hanya menggunakan huruf, angka, titik, garis bawah, atau tanda hubung.'
                );
            }

            const userRef = db
                .collection('penzawa_users')
                .doc(req.user.id);

            const userDoc = await userRef.get();

            if (!userDoc.exists) {
                throw new Error('Data akun tidak ditemukan.');
            }

            const dataLama = userDoc.data();

            const fotoProfilBaru = req.file
                ? `/uploads/profil/${req.file.filename}`
                : dataLama.foto_profil || null;

            await db.runTransaction(async transaction => {
                const hasilUsername = await transaction.get(
                    db.collection('penzawa_users')
                        .where('username', '==', username)
                        .limit(1)
                );

                const usernameDipakai = hasilUsername.docs.some(
                    doc => doc.id !== req.user.id
                );

                if (usernameDipakai) {
                    const error = new Error(
                        'Username sudah digunakan oleh akun lain.'
                    );

                    error.code = 'USERNAME_TAKEN';
                    throw error;
                }

                transaction.update(userRef, {
                    nama,
                    username,
                    foto_profil: fotoProfilBaru,
                    updated_at: new Date()
                });
            });

            if (
                req.file &&
                dataLama.foto_profil &&
                dataLama.foto_profil !== fotoProfilBaru
            ) {
                await hapusFotoProfilLama(dataLama.foto_profil);
            }

            return res.redirect('/admin/profil?updated=1');

        } catch (error) {
            console.error(
                'Gagal memperbarui profil pengelola:',
                error
            );

            await hapusFotoProfil(req.file);

            const pesanError = error.code === 'USERNAME_TAKEN'
                ? error.message
                : error.message || 'Terjadi kesalahan saat menyimpan profil.';

            return res.status(
                error.code === 'USERNAME_TAKEN' ? 409 : 400
            ).render('profil-pengelola', {
                title: 'Profil Pengelola | PENZAWA',
                user: {
                    ...req.user,
                    nama: req.body.nama || req.user.nama,
                    username: req.body.username || req.user.username
                },
                csrfToken: csrfToken(req),
                success: '',
                error: pesanError
            });
        }
    }
);

// =========================================
// EXPORT ROUTER
// =========================================

module.exports = router;
