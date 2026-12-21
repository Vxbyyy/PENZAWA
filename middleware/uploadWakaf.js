
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Lokasi penyimpanan foto wakaf.
const uploadDir = path.join(
    __dirname,
    '..',
    '..',
    'frontend',
    'public',
    'uploads',
    'wakaf'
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
            'wakaf-' +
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
const uploadWakaf = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 11
    }
});

module.exports = uploadWakaf;
