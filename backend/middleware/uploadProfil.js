
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Lokasi penyimpanan foto profil.
const uploadDir = path.join(
    __dirname,
    '..',
    '..',
    'frontend',
    'public',
    'uploads',
    'profil'
);

// Pastikan folder tersedia.
fs.mkdirSync(uploadDir, { recursive: true });

// Pengaturan penyimpanan.
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const namaFile =
            'profil-' +
            Date.now() +
            '-' +
            Math.round(Math.random() * 1E9) +
            extension;

        cb(null, namaFile);
    }
});

// Validasi jenis file.
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp'
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Format foto harus JPG, PNG, atau WEBP.'));
    }
};

// Konfigurasi upload.
const uploadProfil = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1
    }
});

module.exports = uploadProfil;
