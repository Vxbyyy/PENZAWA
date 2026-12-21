const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '..', '.env')
});

const bcrypt = require('bcryptjs');
const { db } = require('../config/firebase');

async function buatPetugas() {
    try {
        const nama = (process.env.INITIAL_STAFF_NAME || '').trim();
        const username = (
            process.env.INITIAL_STAFF_USERNAME || ''
        ).trim();

        const password = process.env.INITIAL_STAFF_PASSWORD || '';

        if (!nama || nama.length > 150) {
            throw new Error('Nama wajib diisi, maksimal 150 karakter.');
        }

        if (!/^[a-zA-Z0-9._-]{3,80}$/.test(username)) {
            throw new Error('Format username tidak valid.');
        }

        if (password.length < 12 || password.startsWith('GANTI')) {
            throw new Error(
                'Password harus minimal 12 karakter dan bukan password contoh.'
            );
        }

        // Periksa apakah username sudah digunakan.
        const existing = await db.collection('penzawa_users')
            .where('username', '==', username)
            .limit(1)
            .get();

        if (!existing.empty) {
            throw new Error(
                'Username sudah terdaftar. Akun tidak diubah.'
            );
        }

        // Buat password hash.
        const hash = await bcrypt.hash(password, 12);

        // Simpan akun Pengelola ke Firestore.
        await db.collection('penzawa_users')
            .doc(username)
            .create({
                nama,
                username,
                password_hash: hash,
                role: 'pengelola',
                aktif: true,
                created_at: new Date()
            });

        console.log('Akun Pengelola PENZAWA berhasil dibuat.');
        console.log('Username:', username);
        console.log('Password tidak ditampilkan.');

    } catch (error) {
        console.error('Pembuatan akun gagal:', error.message);
        process.exitCode = 1;
    }
}

buatPetugas();