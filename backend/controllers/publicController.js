
const { db } = require('../config/firebase');

// Mengolah data array dari Firestore.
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

// HALAMAN UTAMA
async function home(req, res) {
    try {
        // Mengambil seluruh objek wakaf dari Firestore.
        const snapshot = await db.collection('objek_wakaf')
            .get();

        const objekWakaf = snapshot.docs
            .map(doc => {
                const objek = doc.data();

                return {
                    id: doc.id,
                    nama: objek.nama_objek || '',
                    foto: objek.foto_utama || null,
                    lokasi: objek.lokasi || '',
                    kecamatan: objek.kecamatan || '',
                    kelurahan: objek.kelurahan || '',
                    luas: objek.luas_tanah ?? 0,
                    peruntukan: parseList(objek.peruntukan).join(', '),
                    statusAiw: objek.status_aiw || 'Perlu Verifikasi',
                    statusSertifikat: objek.status_sertifikat || 'Perlu Verifikasi'
                };
            })
            .sort((a, b) => b.id.localeCompare(a.id));

        // Mengambil daftar kecamatan dari data objek wakaf.
        const daftarKecamatan = [
            ...new Set(
                objekWakaf
                    .map(objek => objek.kecamatan)
                    .filter(
                        kecamatan =>
                            typeof kecamatan === 'string' &&
                            kecamatan.trim() !== ''
                    )
            )
        ].sort((a, b) => a.localeCompare(b, 'id'));

        // Menghitung statistik berdasarkan data Firestore.
        const statistik = {
            total: objekWakaf.length,

            aiw: objekWakaf.filter(
                objek => objek.statusAiw === 'Sudah Ada'
            ).length,

            belumAiw: objekWakaf.filter(
                objek => objek.statusAiw === 'Belum Ada'
            ).length,

            perluVerifikasi: objekWakaf.filter(
                objek =>
                    objek.statusAiw === 'Perlu Verifikasi' ||
                    objek.statusSertifikat === 'Perlu Verifikasi'
            ).length
        };

        return res.render('home', {
            title: 'PENZAWA | Informasi Wakaf Kota Parepare',
            objekWakaf,
            statistik,
            daftarKecamatan,
            formatAngka: angka =>
                new Intl.NumberFormat('id-ID').format(angka)
        });

    } catch (error) {
        console.error('Kesalahan membuka halaman utama:', error);

        return res.status(500).send(
            'Terjadi kesalahan saat menampilkan halaman utama.'
        );
    }
}

// HALAMAN DETAIL OBJEK WAKAF
async function detail(req, res) {
    try {
        const id = req.params.id;

        if (!id || typeof id !== 'string') {
            return res.status(404).send('Objek wakaf tidak ditemukan.');
        }

        const doc = await db.collection('objek_wakaf')
            .doc(id)
            .get();

        if (!doc.exists) {
            return res.status(404).send('Objek wakaf tidak ditemukan.');
        }

        const objek = doc.data();

        const peruntukan = parseList(objek.peruntukan);
        const galeri = parseList(objek.galeri_foto);

        let jenisAkta = 'Perlu Verifikasi';

        if (objek.status_aiw === 'Sudah Ada') {
            jenisAkta = 'Sudah AIW';
        } else if (objek.status_aiw === 'Belum Ada') {
            jenisAkta = 'Belum Ada';
        }

        const data = {
            id: doc.id,
            namaObjek: objek.nama_objek || '',
            foto: objek.foto_utama || null,
            status: objek.status_penggunaan || 'Objek Wakaf',
            lokasi: objek.lokasi || '',
            kelurahan: objek.kelurahan || '',
            kecamatan: objek.kecamatan || '',
            kota: objek.kota || '',
            luasTanah: objek.luas_tanah ?? 0,
            peruntukan,

            nomorSertifikat: objek.nomor_sertifikat || '',
            statusSertifikat: objek.status_sertifikat || '',

            jenisAkta,
            nomorAkta: objek.nomor_aiw || '',
            galeri
        };

        return res.render('detail-wakaf', {
            title: 'Detail Objek Wakaf | PENZAWA',
            data
        });

    } catch (error) {
        console.error('Kesalahan membuka detail wakaf:', error);

        return res.status(500).send(
            'Terjadi kesalahan saat menampilkan detail objek wakaf.'
        );
    }
}

module.exports = { home, detail };
