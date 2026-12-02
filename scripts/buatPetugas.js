const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '..', '.env')
});

const bcrypt = require('bcryptjs');
const db = require('../config/database');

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
            throw new Error(
                'Username 3–80 karakter: huruf, angka, titik, _ atau -.'
            );
        }

        if (password.length < 12 || password.startsWith('GANTI')) {
            throw new Error(
                'Ganti password awal dengan password unik minimal 12 karakter.'
            );
        }

        await db.query(`
            CREATE TABLE IF NOT EXISTS penzawa_users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nama VARCHAR(150) NOT NULL,
                username VARCHAR(80) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                role ENUM('pengelola', 'petugas')
                    NOT NULL DEFAULT 'petugas',
                aktif TINYINT(1) NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        const [existing] = await db.execute(
            'SELECT id FROM penzawa_users WHERE username = ?',
            [username]
        );

        if (existing.length) {
            throw new Error(
                'Username sudah tersedia. Akun lama tidak diubah.'
            );
        }

        const hash = await bcrypt.hash(password, 12);

        await db.execute(
            `INSERT INTO penzawa_users
                (nama, username, password_hash, role)
             VALUES (?, ?, ?, ?)`,
            [nama, username, hash, 'pengelola']
        );

        console.log('Akun pengelola Penzawa berhasil dibuat.');
        console.log('Username:', username);
        console.log('Password tidak ditampilkan.');
    } catch (error) {
        console.error('Pembuatan akun gagal:', error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

buatPetugas();