
document.addEventListener('DOMContentLoaded', function () {

    const form = document.getElementById('formTambahWakaf');
    const fotoUtama = document.getElementById('fotoUtama');
    const galeri = document.getElementById('galeri');
    const previewUtama = document.getElementById('previewUtama');
    const previewGaleri = document.getElementById('previewGaleri');
    const btnSimpan = document.getElementById('btnSimpan');

    // =========================================
    // PREVIEW FOTO UTAMA
    // =========================================

    fotoUtama.addEventListener('change', function () {

        previewUtama.innerHTML = '';

        const file = this.files[0];

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('File harus berupa gambar.');
            this.value = '';
            return;
        }

        const image = document.createElement('img');
        image.src = URL.createObjectURL(file);

        previewUtama.appendChild(image);
    });


    // =========================================
    // PREVIEW FOTO GALERI
    // =========================================

galeri.addEventListener('change', function () {
    previewGaleri.innerHTML = '';

    if (this.files.length > 3) {
        alert('Maksimal hanya boleh memilih 3 foto galeri.');

        this.value = '';
        return;
    }

    Array.from(this.files).forEach(file => {
        if (!file.type.startsWith('image/')) {
            return;
        }

        const image = document.createElement('img');

        image.src = URL.createObjectURL(file);
        image.alt = 'Preview foto galeri';

        previewGaleri.appendChild(image);
    });
});


    // =========================================
    // RESET PREVIEW
    // =========================================

    form.addEventListener('reset', function () {

        previewUtama.innerHTML = '';
        previewGaleri.innerHTML = '';

    });


    // =========================================
    // SIMPAN DATA WAKAF
    // =========================================

    btnSimpan.addEventListener('click', async function () {

        // VALIDASI FORMULIR
        if (!form.reportValidity()) {
            return;
        }

        // VALIDASI PERUNTUKAN
        const peruntukanTerpilih = form.querySelectorAll(
            'input[name="peruntukan[]"]:checked'
        );

        if (peruntukanTerpilih.length === 0) {
            alert('Pilih minimal satu peruntukan wakaf.');
            return;
        }

        // CEGAH KLIK BERULANG
        btnSimpan.disabled = true;
        btnSimpan.textContent = 'Menyimpan Data...';

        try {

            // AMBIL SEMUA DATA FORMULIR
            const formData = new FormData(form);

            // KIRIM DATA KE BACKEND
            const response = await fetch('/admin/wakaf/tambah', {
                method: 'POST',
                body: formData,
                headers: {
                    Accept: 'application/json'
                }
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || 'Gagal menyimpan data wakaf.'
                );
            }

            alert(result.message);

            // ALIHKAN KE HALAMAN DETAIL
            window.location.href = result.redirect;

        } catch (error) {

            console.error('Kesalahan penyimpanan:', error);

            alert(error.message || 'Terjadi kesalahan saat menyimpan data.');

            btnSimpan.disabled = false;
            btnSimpan.textContent = 'Simpan Data Wakaf →';

        }

    });

});
