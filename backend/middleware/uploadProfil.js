
const multer = require('multer');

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

// Menggunakan penyimpanan sementara di memori.
const storage = multer.memoryStorage();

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
