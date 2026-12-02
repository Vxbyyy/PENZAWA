
// Data awal dashboard.
// Sementara masih menggunakan data statis.
// Nantinya data akan diambil dari tabel objek_wakaf.

const objekAwal = [
    {
        id: 1,
        nama: 'Masjid Darul Jannah Munawwir',
        kecamatan: 'Ujung',
        kelurahan: 'Lapadde',
        lokasi: 'Jl. Abbanuangnge, Kel. Lapadde',
        peruntukan: 'Masjid',
        luas: 1051,
        nomorAiw: '590/18/2007',
        nomorSertifikat: 'EA097944',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi',
        catatan:
            'Nomor berasal dari rekap awal. Cocokkan kembali dengan dokumen asli.'
    },
    {
        id: 2,
        nama: 'Masjid Tamirul Ummah',
        kecamatan: 'Ujung',
        kelurahan: 'Lapadde',
        lokasi: 'Jl. Lagaligo Timur, Kel. Lapadde',
        peruntukan: 'Masjid',
        luas: 192,
        nomorAiw: 'WT.1/00001/7372021/2025',
        nomorSertifikat: '',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi',
        catatan:
            'Kolom sertifikat pada data awal kosong. Ini tidak otomatis berarti sertifikat belum ada.'
    },
    {
        id: 3,
        nama: 'Masjid Rahmatullah',
        kecamatan: 'Ujung',
        kelurahan: 'Lapadde',
        lokasi: 'Jl. Lasangga, Kel. Lapadde',
        peruntukan: 'Masjid',
        luas: null,
        nomorAiw: '03 Tahun 2026',
        nomorSertifikat: '',
        statusAiw: 'Perlu Verifikasi',
        statusSertifikat: 'Perlu Verifikasi',
        catatan:
            'Luas dan pencatatan sertifikat perlu dikonfirmasi kepada petugas.'
    }
];

function dashboard(req, res, csrfToken) {
    const statistik = {
        // Total seluruh objek wakaf yang terdaftar.
        semua: objekAwal.length,

        // Total objek yang status AIW-nya sudah ada.
        aiwAda: objekAwal.filter(objek =>
            objek.statusAiw === 'Sudah Ada'
        ).length,

        // Total objek yang masih memerlukan verifikasi.
        perluVerifikasi: objekAwal.filter(objek =>
            objek.statusAiw === 'Perlu Verifikasi' ||
            objek.statusSertifikat === 'Perlu Verifikasi'
        ).length
    };

    res.render('dashboard', {
        title: 'Dashboard Pengelola | PENZAWA',
        user: req.user,
        csrfToken,
        objekWakaf: objekAwal,
        statistik,

        formatAngka: nilai =>
            new Intl.NumberFormat('id-ID').format(nilai)
    });
}

module.exports = {
    dashboard
};
