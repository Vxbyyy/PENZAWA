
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
const uploadExcel = require('../middleware/uploadExcel');
const ExcelJS = require('exceljs');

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
// FUNGSI BANTU IMPORT EXCEL
// =========================================

function getExcelCellText(cell) {
    const value = cell.value;

    if (value === null || value === undefined) {
        return '';
    }

    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }

    if (typeof value === 'object') {
        if (value.text) {
            return String(value.text).trim();
        }

        if (Array.isArray(value.richText)) {
            return value.richText.map(item => item.text || '').join('').trim();
        }

        if (value.result !== undefined) {
            return String(value.result).trim();
        }

        return '';
    }

    return String(value).trim();
}

function normalizeExcelDate(value) {
    if (!value) {
        return null;
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, '0');
        const day = String(value.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    const text = String(value).trim();

    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return text;
    }

    const match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

    if (match) {
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        const year = match[3];

        return `${year}-${month}-${day}`;
    }

    return null;
}

const EXCEL_HEADERS = [
    'Nama Objek Wakaf',
    'Jenis Objek',
    'Deskripsi',
    'Provinsi',
    'Kabupaten/Kota',
    'Kecamatan',
    'Kelurahan',
    'Alamat/Lokasi',
    'Link Google Maps',
    'Luas Tanah (m²)',
    'Status Penggunaan',
    'Peruntukan',
    'Nama Wakif',
    'Nama Nazhir',
    'Status AIW',
    'Nomor AIW',
    'Tanggal AIW',
    'Nomor Sertifikat',
    'Status Sertifikat'
];

const EXCEL_OPTIONS = {
    jenisObjek: [
        'Masjid',
        'Musala',
        'Sekolah',
        'Pesantren',
        'Tanah Kosong',
        'Pemakaman',
        'Fasilitas Sosial',
        'Lainnya'
    ],
    statusPenggunaan: [
        'Sudah Digunakan',
        'Belum Digunakan',
        'Dalam Pembangunan'
    ],
    peruntukan: [
        'Ibadah',
        'Pendidikan',
        'Kesehatan',
        'Sosial',
        'Ekonomi',
        'Pemakaman',
        'Produktif',
        'Lainnya'
    ],
    statusAIW: [
        'Sudah AIW',
        'Belum Ada'
    ],
    statusSertifikat: [
        'Sudah Bersertifikat',
        'Dalam Proses',
        'Belum Bersertifikat'
    ]
};

// =========================================
// MEMBACA DAN MEMVALIDASI DATA EXCEL
// =========================================

function validateExcelRow(row, rowNumber) {
    const getValue = column => getExcelCellText(
        row.getCell(column)
    );

    const data = {
        nama_objek: getValue(1),
        jenis_objek: getValue(2),
        deskripsi: getValue(3),
        provinsi: getValue(4),
        kota: getValue(5),
        kecamatan: getValue(6),
        kelurahan: getValue(7),
        lokasi: getValue(8),
        link_maps: getValue(9),
        luas_tanah: getValue(10),
        status_penggunaan: getValue(11),
        peruntukan: getValue(12),
        nama_wakif: getValue(13),
        nama_nazhir: getValue(14),
        status_aiw: getValue(15),
        nomor_aiw: getValue(16),
        tanggal_aiw: normalizeExcelDate(
            row.getCell(17).value
        ),
        nomor_sertifikat: getValue(18),
        status_sertifikat: getValue(19)
    };

    const errors = [];

    if (!data.nama_objek) {
        errors.push('Nama objek wakaf wajib diisi.');
    }

    if (!data.lokasi) {
        errors.push('Alamat/lokasi wajib diisi.');
    }

const luasText = String(data.luas_tanah)
    .trim()
    .replace(/\s/g, '');

let luas = NaN;

if (/^\d+(?:\.\d+)?$/.test(luasText)) {
    luas = Number(luasText);
} else if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(luasText)) {
    luas = Number(
        luasText.replace(/\./g, '').replace(',', '.')
    );
} else if (/^\d+(?:,\d+)?$/.test(luasText)) {
    luas = Number(luasText.replace(',', '.'));
} else if (/^\d+,$/.test(luasText)) {
    luas = Number(luasText.slice(0, -1));
} else if (/^\d+\.\s+\d+$/.test(String(data.luas_tanah).trim())) {
    luas = Number(
        String(data.luas_tanah).replace(/\.\s+/g, '')
    );
}

if (!Number.isFinite(luas) || luas <= 0) {
    errors.push('Luas tanah wajib berupa angka lebih dari 0.');
}

    if (
        data.jenis_objek &&
        !EXCEL_OPTIONS.jenisObjek.includes(data.jenis_objek)
    ) {
        errors.push('Jenis objek tidak sesuai pilihan PENZAWA.');
    }

    if (
        data.status_penggunaan &&
        !EXCEL_OPTIONS.statusPenggunaan.includes(
            data.status_penggunaan
        )
    ) {
        errors.push('Status penggunaan tidak valid.');
    }

    if (
        data.status_aiw &&
        !EXCEL_OPTIONS.statusAIW.includes(data.status_aiw)
    ) {
        errors.push('Status AIW tidak valid.');
    }

    if (
        data.status_sertifikat &&
        !EXCEL_OPTIONS.statusSertifikat.includes(
            data.status_sertifikat
        )
    ) {
        errors.push('Status sertifikat tidak valid.');
    }

    return {
        rowNumber,
        data: {
            ...data,
            luas_tanah: luas
        },
        errors
    };
}

function normalizeDuplicateKey(namaObjek, lokasi) {
    return `${String(namaObjek || '').trim().toLowerCase()}|${String(lokasi || '').trim().toLowerCase()}`;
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


function uploadFotoCloudinary(file, folder = 'penzawa/wakaf') {
    return new Promise((resolve, reject) => {
        if (!file || !file.buffer) {
            return reject(
                new Error('File foto tidak valid.')
            );
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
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
    if (!file?.public_id) return;

    await hapusAsetCloudinary([file.public_id]);
}

async function hapusFotoProfilLama(fotoPublicId) {
    if (
        typeof fotoPublicId !== 'string' ||
        !fotoPublicId.startsWith('penzawa/profil/')
    ) {
        return;
    }

    await hapusAsetCloudinary([fotoPublicId]);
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
        let fotoProfilUpload = null;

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

            // Upload foto profil baru ke Cloudinary.
            if (req.file) {
                fotoProfilUpload = await uploadFotoCloudinary(
                    req.file,
                    'penzawa/profil'
                );
            }

            const fotoProfilBaru = fotoProfilUpload?.url
                || dataLama.foto_profil
                || null;

            const fotoProfilPublicIdBaru = fotoProfilUpload?.public_id
                || dataLama.foto_profil_public_id
                || null;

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
                    foto_profil_public_id: fotoProfilPublicIdBaru,
                    updated_at: new Date()
                });
            });

            // Hapus foto lama setelah data baru berhasil disimpan.
            if (
                fotoProfilUpload &&
                dataLama.foto_profil_public_id &&
                dataLama.foto_profil_public_id !== fotoProfilUpload.public_id
            ) {
                await hapusFotoProfilLama(
                    dataLama.foto_profil_public_id
                );
            }

            return res.redirect('/admin/profil?updated=1');

        } catch (error) {
            console.error(
                'Gagal memperbarui profil pengelola:',
                error
            );

            // Hapus foto baru jika proses penyimpanan gagal.
            await hapusFotoProfil(fotoProfilUpload);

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
// HALAMAN IMPOR DATA WAKAF EXCEL
// =========================================

router.get(
    '/admin/wakaf/impor',
    requirePetugas,
    (req, res) => {
        return res.render('impor-wakaf', {
            title: 'Impor Data Wakaf | PENZAWA',
            user: req.user,
            csrfToken: csrfToken(req),
            preview: null,
            error: '',
            success: ''
        });
    }
);


// =========================================
// PREVIEW IMPOR DATA WAKAF EXCEL
// =========================================

router.post(
    '/admin/wakaf/impor/preview',
    requirePetugas,
    requireRealUser,
    (req, res, next) => {
        uploadExcel.single('fileExcel')(req, res, (err) => {
            if (err) {
                return res.status(400).render('impor-wakaf', {
                    title: 'Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: null,
                    error: err.message,
                    success: ''
                });
            }

            next();
        });
    },
    verifyCsrf,
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).render('impor-wakaf', {
                    title: 'Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: null,
                    error: 'Silakan pilih file Excel terlebih dahulu.',
                    success: ''
                });
            }

            const workbook = new ExcelJS.Workbook();

            await workbook.xlsx.load(req.file.buffer);

            const worksheet =
                workbook.getWorksheet('Data Objek Wakaf') ||
                workbook.worksheets[0];

            if (!worksheet) {
                throw new Error('File Excel tidak memiliki lembar kerja.');
            }

            // Periksa nama dan urutan kolom
            const uploadedHeaders = EXCEL_HEADERS.map((_, index) =>
                getExcelCellText(
                    worksheet.getRow(1).getCell(index + 1)
                )
            );

            const headerValid = EXCEL_HEADERS.every(
                (header, index) => uploadedHeaders[index] === header
            );

            if (!headerValid) {
                throw new Error(
                    'Format kolom Excel tidak sesuai template PENZAWA. Gunakan template resmi tanpa mengubah nama atau urutan kolom.'
                );
            }

            const rows = [];
            const duplicateKeys = new Set();

            for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
                const row = worksheet.getRow(rowNumber);

                const isEmpty = EXCEL_HEADERS.every((_, index) =>
                    !getExcelCellText(row.getCell(index + 1))
                );

                if (isEmpty) {
                    continue;
                }

                if (rows.length >= 100) {
                    throw new Error(
                        'Maksimal 100 baris data dapat diimpor dalam satu file.'
                    );
                }

                const result = validateExcelRow(row, rowNumber);
                const data = result.data;
                const errors = result.errors;

// Validasi peruntukan hanya jika diisi
const daftarPeruntukan = data.peruntukan
    .split(/[;,]/)
    .map(item => item.trim())
    .filter(Boolean);

// Periksa pilihan peruntukan jika tersedia
if (
    daftarPeruntukan.some(
        item => !EXCEL_OPTIONS.peruntukan.includes(item)
    )
) {
    errors.push(
        'Peruntukan harus sesuai pilihan PENZAWA.'
    );
}

data.peruntukan = daftarPeruntukan;

                // Periksa duplikasi dalam file yang sama
                const duplicateKey = normalizeDuplicateKey(
                    data.nama_objek,
                    data.lokasi
                );

                if (duplicateKeys.has(duplicateKey)) {
                    errors.push(
                        'Data memiliki nama objek dan lokasi yang sama dengan baris lain dalam file.'
                    );
                } else {
                    duplicateKeys.add(duplicateKey);
                }

                rows.push({
                    rowNumber,
                    data,
                    errors
                });
            }

            if (rows.length === 0) {
                throw new Error(
                    'Tidak ditemukan data untuk diimpor. Pastikan data dimulai dari baris kedua.'
                );
            }

            const preview = {
                rows,
                totalRows: rows.length,
                validRows: rows.filter(row => row.errors.length === 0).length,
                invalidRows: rows.filter(row => row.errors.length > 0).length
            };

            // Simpan sementara di session, belum ke Firestore
            req.session.excelImportPreview = {
                createdAt: Date.now(),
                rows
            };

            return res.render('impor-wakaf', {
                title: 'Pratinjau Impor Data Wakaf | PENZAWA',
                user: req.user,
                csrfToken: csrfToken(req),
                preview,
                error: '',
                success: ''
            });

        } catch (error) {
            console.error('Kesalahan preview Excel:', error);

            return res.status(400).render('impor-wakaf', {
                title: 'Impor Data Wakaf | PENZAWA',
                user: req.user,
                csrfToken: csrfToken(req),
                preview: null,
                error: error.message || 'Gagal membaca file Excel.',
                success: ''
            });
        }
    }
);

router.post(
    '/admin/wakaf/impor/konfirmasi',
    requirePetugas,
    requireRealUser,
    verifyCsrf,
    async (req, res) => {
        try {
            const importPreview = req.session.excelImportPreview;

            if (!importPreview || !Array.isArray(importPreview.rows)) {
                return res.status(400).render('impor-wakaf', {
                    title: 'Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: null,
                    error: 'Pratinjau impor tidak ditemukan. Silakan unggah ulang file Excel.',
                    success: ''
                });
            }

            // Pratinjau hanya berlaku selama 30 menit
            const previewAge = Date.now() - importPreview.createdAt;

            if (previewAge > 30 * 60 * 1000) {
                delete req.session.excelImportPreview;

                return res.status(400).render('impor-wakaf', {
                    title: 'Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: null,
                    error: 'Waktu pratinjau telah berakhir. Silakan unggah ulang file Excel.',
                    success: ''
                });
            }

            const rows = importPreview.rows;

            if (rows.length === 0 || rows.length > 100) {
                throw new Error('Jumlah data impor tidak valid.');
            }

            // Pastikan seluruh baris lolos validasi
            const invalidRows = rows.filter(row => row.errors.length > 0);

            if (invalidRows.length > 0) {
                return res.status(400).render('impor-wakaf', {
                    title: 'Pratinjau Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: {
                        rows,
                        totalRows: rows.length,
                        validRows: rows.length - invalidRows.length,
                        invalidRows: invalidRows.length
                    },
                    error: 'Data belum dapat disimpan karena masih terdapat baris yang tidak valid.',
                    success: ''
                });
            }

            // Periksa duplikasi dengan data yang sudah ada di Firestore
            const existingSnapshot = await db
                .collection('objek_wakaf')
                .get();

            const existingKeys = new Set();

            existingSnapshot.forEach(doc => {
                const data = doc.data();

                existingKeys.add(
                    normalizeDuplicateKey(data.nama_objek, data.lokasi)
                );
            });

            let duplicateFound = false;

            for (const row of rows) {
                const key = normalizeDuplicateKey(
                    row.data.nama_objek,
                    row.data.lokasi
                );

                if (existingKeys.has(key)) {
                    row.errors.push(
                        'Objek dengan nama dan lokasi yang sama sudah terdaftar di PENZAWA.'
                    );

                    duplicateFound = true;
                }

                existingKeys.add(key);
            }

            if (duplicateFound) {
                return res.status(409).render('impor-wakaf', {
                    title: 'Pratinjau Impor Data Wakaf | PENZAWA',
                    user: req.user,
                    csrfToken: csrfToken(req),
                    preview: {
                        rows,
                        totalRows: rows.length,
                        validRows: rows.filter(row => row.errors.length === 0).length,
                        invalidRows: rows.filter(row => row.errors.length > 0).length
                    },
                    error: 'Impor dibatalkan karena terdapat data yang sudah terdaftar. Periksa baris yang ditandai.',
                    success: ''
                });
            }

            // Siapkan batch penyimpanan Firestore
            const batch = db.batch();
            const collectionRef = db.collection('objek_wakaf');

            for (const row of rows) {
                const data = row.data;

                const docRef = collectionRef.doc();

let statusAIWDB = null;

if (data.status_aiw === 'Sudah AIW') {
    statusAIWDB = 'Sudah Ada';
} else if (data.status_aiw === 'Belum Ada') {
    statusAIWDB = 'Belum Ada';
}
                let statusSertifikatDB = null;

                if (data.status_sertifikat === 'Sudah Bersertifikat') {
                    statusSertifikatDB = 'Sudah Ada';
                } else if (data.status_sertifikat === 'Dalam Proses') {
                    statusSertifikatDB = 'Dalam Proses';
                } else if (data.status_sertifikat === 'Belum Bersertifikat') {
                    statusSertifikatDB = 'Belum Ada';
                }

                batch.set(docRef, {
                    pengelola_id: req.user.id,
                    nama_objek: data.nama_objek.trim(),
                    jenis_objek: data.jenis_objek || null,
                    deskripsi: data.deskripsi || null,
                    provinsi: data.provinsi || null,
                    kota: data.kota || null,
                    kecamatan: data.kecamatan || null,
                    kelurahan: data.kelurahan || null,
                    lokasi: data.lokasi.trim(),
                    link_maps: data.link_maps || null,
                    luas_tanah: Number(data.luas_tanah),
                    status_penggunaan: data.status_penggunaan || null,
                    peruntukan: data.peruntukan || [],
                    nomor_aiw: data.nomor_aiw || null,
                    tanggal_aiw: data.tanggal_aiw || null,
                    status_aiw: statusAIWDB,
                    nomor_sertifikat: data.nomor_sertifikat || null,
                    status_sertifikat: statusSertifikatDB,
                    nama_wakif: data.nama_wakif || null,
                    nama_nazhir: data.nama_nazhir || null,
                    nama_ppaiw: null,
                    foto_utama: null,
                    foto_utama_public_id: null,
                    galeri_foto: [],
                    galeri_foto_public_ids: [],
                    created_at: new Date(),
                    updated_at: new Date()
                });
            }

            await batch.commit();

            const totalImported = rows.length;

            delete req.session.excelImportPreview;

            return res.render('impor-wakaf', {
                title: 'Impor Data Wakaf | PENZAWA',
                user: req.user,
                csrfToken: csrfToken(req),
                preview: null,
                error: '',
                success: `${totalImported} data objek wakaf berhasil diimpor ke PENZAWA.`
            });

        } catch (error) {
            console.error('Kesalahan konfirmasi impor Excel:', error);

            return res.status(500).render('impor-wakaf', {
                title: 'Impor Data Wakaf | PENZAWA',
                user: req.user,
                csrfToken: csrfToken(req),
                preview: null,
                error: 'Terjadi kesalahan saat menyimpan data impor. Silakan periksa kembali dan coba lagi.',
                success: ''
            });
        }
    }
);

// =========================================
// EXPORT ROUTER
// =========================================

module.exports = router;
