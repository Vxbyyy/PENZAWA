
const { db } = require('../config/firebase');
const bcrypt = require('bcryptjs');

// Mengolah data peruntukan dari Firestore.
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

// Mengubah waktu Firestore menjadi tanggal JavaScript.
function formatTanggal(value) {
    if (!value) return null;

    if (value.toDate) {
        return value.toDate();
    }

    const tanggal = new Date(value);

    return Number.isNaN(tanggal.getTime())
        ? null
        : tanggal;
}

// =========================================
// DASHBOARD
// =========================================

async function dashboard(req, res, csrfToken) {
    try {
        const snapshot = await db
            .collection('objek_wakaf')
            .get();

        const dokumen = snapshot.docs.sort((a, b) => {
            const waktuA = formatTanggal(a.data().created_at)?.getTime() || 0;
            const waktuB = formatTanggal(b.data().created_at)?.getTime() || 0;

            return waktuB - waktuA;
        });

        const objekWakaf = dokumen.map(doc => {
            const objek = doc.data();
            const peruntukan = parseList(objek.peruntukan);

            const aiwSudahAda = [
                'Sudah Ada',
                'Sudah AIW'
            ].includes(objek.status_aiw);

            return {
                id: doc.id,
                nama: objek.nama_objek || '',
                foto: objek.foto_utama || null,
                kecamatan: objek.kecamatan || '',
                kelurahan: objek.kelurahan || '',
                lokasi: objek.lokasi || '',
                peruntukan: peruntukan.join(', '),
                luas: objek.luas_tanah || 0,
                nomorAiw: objek.nomor_aiw || '',
                nomorSertifikat: objek.nomor_sertifikat || '',
                statusAiw: aiwSudahAda
                    ? 'Sudah Ada'
                    : 'Perlu Verifikasi',
                statusSertifikat: objek.status_sertifikat === 'Sudah Ada'
                    ? 'Sudah Bersertifikat'
                    : objek.status_sertifikat === 'Dalam Proses'
                        ? 'Dalam Proses'
                        : 'Perlu Verifikasi',
                catatan: ''
            };
        });

        const statistik = {
            semua: objekWakaf.length,

            aiwAda: objekWakaf.filter(objek =>
                objek.statusAiw === 'Sudah Ada'
            ).length,

            perluVerifikasi: objekWakaf.filter(objek =>
                objek.statusAiw === 'Perlu Verifikasi' ||
                objek.statusSertifikat === 'Perlu Verifikasi'
            ).length
        };

        return res.render('dashboard', {
            title: 'Dashboard Pengelola | PENZAWA',
            user: req.user,
            csrfToken,
            objekWakaf,
            statistik,
            formatAngka: nilai =>
                new Intl.NumberFormat('id-ID').format(nilai)
        });

    } catch (error) {
        console.error('Gagal mengambil data dashboard:', error);

        return res.status(500).send(
            'Terjadi kesalahan saat mengambil data dashboard.'
        );
    }
}

// =========================================
// DAFTAR PETUGAS
// =========================================

async function daftarPetugas(req, res, csrfToken) {
    try {
        const snapshot = await db
            .collection('penzawa_users')
            .where('role', '==', 'petugas')
            .get();

        const petugas = snapshot.docs
            .map(doc => {
                const data = doc.data();

                return {
                    id: doc.id,
                    nama: data.nama || '',
                    username: data.username || '',
                    aktif: data.aktif === true || data.aktif === 1,
                    created_at: formatTanggal(data.created_at)
                };
            })
            .sort((a, b) => {
                return (b.created_at?.getTime() || 0) -
                    (a.created_at?.getTime() || 0);
            });

        return res.render('manajemen-petugas', {
            title: 'Manajemen Petugas | PENZAWA',
            user: req.user,
            csrfToken,
            petugas,
            pesan: req.query.status === 'berhasil'
                ? 'Akun petugas berhasil ditambahkan.'
                : req.query.status === 'dihapus'
                    ? 'Akun petugas berhasil dihapus.'
                    : ''
        });

    } catch (error) {
        console.error('Gagal mengambil daftar petugas:', error);

        return res.status(500).send(
            'Terjadi kesalahan saat mengambil daftar petugas.'
        );
    }
}

// =========================================
// HALAMAN TAMBAH PETUGAS
// =========================================

function halamanTambahPetugas(req, res, csrfToken) {
    return res.render('tambah-petugas', {
        title: 'Tambah Petugas | PENZAWA',
        user: req.user,
        csrfToken,
        error: '',
        data: {
            nama: '',
            username: ''
        }
    });
}

// =========================================
// PROSES TAMBAH PETUGAS
// =========================================

async function tambahPetugas(req, res, csrfToken) {
    const nama = typeof req.body.nama === 'string'
        ? req.body.nama.trim()
        : '';

    const username = typeof req.body.username === 'string'
        ? req.body.username.trim()
        : '';

    const password = typeof req.body.password === 'string'
        ? req.body.password
        : '';

    const konfirmasiPassword =
        typeof req.body.konfirmasiPassword === 'string'
            ? req.body.konfirmasiPassword
            : '';

    const tampilkanError = (pesan, status = 400) => {
        return res.status(status).render('tambah-petugas', {
            title: 'Tambah Petugas | PENZAWA',
            user: req.user,
            csrfToken,
            error: pesan,
            data: {
                nama,
                username
            }
        });
    };

    try {
        if (!nama || !username || !password || !konfirmasiPassword) {
            return tampilkanError('Semua kolom wajib diisi.');
        }

        if (nama.length > 150) {
            return tampilkanError('Nama maksimal 150 karakter.');
        }

        if (
            username.length > 80 ||
            !/^[a-zA-Z0-9._-]+$/.test(username)
        ) {
            return tampilkanError(
                'Username maksimal 80 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.'
            );
        }

        if (password.length < 8 || password.length > 200) {
            return tampilkanError(
                'Password harus terdiri dari minimal 8 karakter.'
            );
        }

        if (password !== konfirmasiPassword) {
            return tampilkanError(
                'Konfirmasi password tidak sesuai.'
            );
        }

        // Periksa apakah username sudah digunakan.
        const existing = await db
            .collection('penzawa_users')
            .where('username', '==', username)
            .limit(1)
            .get();

        if (!existing.empty) {
            return tampilkanError('Username sudah digunakan.');
        }

        // Hash password.
        const passwordHash = await bcrypt.hash(password, 12);

        // Gunakan username sebagai ID dokumen untuk mencegah
        // dua akun baru memakai ID dokumen yang sama.
        const userRef = db
            .collection('penzawa_users')
            .doc(username);

        await userRef.create({
            nama,
            username,
            password_hash: passwordHash,
            role: 'petugas',
            aktif: true,
            created_at: new Date()
        });

        return res.redirect('/admin/petugas?status=berhasil');

    } catch (error) {
        console.error('Gagal menambahkan petugas:', error);

        if (error.code === 6 || error.code === 'already-exists') {
            return tampilkanError('Username sudah digunakan.');
        }

        return res.status(500).send(
            'Terjadi kesalahan saat menambahkan akun petugas.'
        );
    }
}

// =========================================
// PROSES HAPUS PETUGAS
// =========================================

async function hapusPetugas(req, res) {
    try {
        const id = req.params.id;

        if (!id || id.includes('/')) {
            return res.status(400).send(
                'ID petugas tidak valid.'
            );
        }

        const userRef = db
            .collection('penzawa_users')
            .doc(id);

        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).send(
                'Akun petugas tidak ditemukan.'
            );
        }

        const data = userDoc.data();

        // Pastikan yang dihapus hanya akun Petugas.
        if (data.role !== 'petugas') {
            return res.status(403).send(
                'Akun ini tidak dapat dihapus.'
            );
        }

        await userRef.delete();

        return res.redirect('/admin/petugas?status=dihapus');

    } catch (error) {
        console.error('Gagal menghapus petugas:', error);

        return res.status(500).send(
            'Terjadi kesalahan saat menghapus akun petugas.'
        );
    }
}
module.exports = {
    dashboard,
    daftarPetugas,
    halamanTambahPetugas,
    tambahPetugas,
    hapusPetugas
};
