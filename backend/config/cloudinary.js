
const { v2: cloudinary } = require('cloudinary');

// Memastikan seluruh konfigurasi Cloudinary tersedia.
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
        'Konfigurasi Cloudinary belum lengkap. Periksa environment variables.'
    );
}

// Menghubungkan aplikasi dengan Cloudinary.
cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true
});

module.exports = cloudinary;
