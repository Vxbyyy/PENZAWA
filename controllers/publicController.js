// Data awal untuk membangun dan menguji tampilan.
// Sumber: contoh baris dari Excel yang diberikan.
// Belum merupakan daftar lengkap objek wakaf Kota Parepare.
// Berikutnya, sumber data ini dapat diganti dengan query MySQL.

const objekAwal = [
    {
        id: 1,
        nama: 'Masjid Darul Jannah Munawwir',
        lokasi: 'Jl. Abbanuangnge, Kel. Lapadde',
        kecamatan: 'Ujung',
            kelurahan: 'Lapadde',
        luas: 1051,
        peruntukan: 'Masjid',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi'
    },
    {
        id: 2,
        nama: 'Masjid Tamirul Ummah',
        lokasi: 'Jl. Lagaligo Timur, Kel. Lapadde',
        kecamatan: 'Ujung',
            kelurahan: 'Lapadde',
        luas: 192,
        peruntukan: 'Masjid',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi'
    },
    {
        id: 3,
        nama: 'Masjid Rahmatullah',
        lokasi: 'Jl. Lasangga, Kel. Lapadde',
        kecamatan: 'Ujung',
            kelurahan: 'Lapadde',
        luas: null,
        peruntukan: 'Masjid',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi'
    }
];

function home(req, res) {
const statistik = {
    total: objekAwal.length,

    aiw: objekAwal.filter(
        objek => objek.statusAiw === 'Sudah Ada'
    ).length,

    belumAiw: objekAwal.filter(
        objek => objek.statusAiw === 'Belum Ada'
    ).length,

    perluVerifikasi: objekAwal.filter(
        objek =>
            objek.statusAiw === 'Perlu Verifikasi' ||
            objek.statusSertifikat === 'Perlu Verifikasi'
    ).length
};

    res.render('home', {
        title: 'PENZAWA | Informasi Wakaf Kota Parepare',
        objekWakaf: objekAwal,
        statistik,
        formatAngka: angka =>
            new Intl.NumberFormat('id-ID').format(angka)
    });
}


function detail(req, res) {
    const objek = objekAwal.find(
        item => item.id === Number(req.params.id)
    );

    if (!objek) {
        return res.status(404).send('Objek wakaf tidak ditemukan.');
    }

    const data = {
        namaObjek: objek.nama,
        foto: null,
        status: 'Data Awal',
        lokasi: objek.lokasi,
        kelurahan: '',
        kecamatan: objek.kecamatan,
        kota: 'Kota Parepare',
        luasTanah: objek.luas,
        peruntukan: Array.isArray(objek.peruntukan)
            ? objek.peruntukan
            : [objek.peruntukan].filter(Boolean),
        nomorSertifikat: objek.nomorSertifikat || '',
        statusSertifikat: objek.statusSertifikat || '',
        jenisAkta: '',
        nomorAkta: objek.nomorAiw || '',
        galeri: []
    };

    res.render('detail-wakaf', {
        title: 'Detail Objek Wakaf | SIPERA',
        data
    });
}


module.exports = { home, detail };