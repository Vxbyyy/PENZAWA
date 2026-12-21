
document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('formEditWakaf');
    const fotoUtama = document.getElementById('fotoUtama');
    const galeri = document.getElementById('galeri');

    const previewUtama = document.getElementById('previewUtama');
    const previewGaleri = document.getElementById('previewGaleri');

    const btnSimpan = document.getElementById('btnSimpan');

    if (!form || !fotoUtama || !galeri) {
        return;
    }

    // =========================================
    // PREVIEW FOTO UTAMA
    // =========================================

    function tampilkanPreview(file, container) {
        container.innerHTML = '';

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('File harus berupa gambar.');
            return;
        }

        const image = document.createElement('img');
        const objectUrl = URL.createObjectURL(file);

        image.src = objectUrl;
        image.alt = 'Pratinjau foto';

        image.onload = function () {
            URL.revokeObjectURL(objectUrl);
        };

        container.appendChild(image);
    }

    fotoUtama.addEventListener('change', function () {
        const file = this.files[0];

        if (
            file &&
            !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
        ) {
            alert('Foto utama harus berformat JPG, PNG, atau WEBP.');
            this.value = '';
            previewUtama.innerHTML = '';
            return;
        }

        tampilkanPreview(file, previewUtama);
    });


    // =========================================
    // PREVIEW GALERI
    // =========================================

    galeri.addEventListener('change', function () {
        previewGaleri.innerHTML = '';

        if (this.files.length > 3) {
            alert('Maksimal hanya boleh memilih 3 foto galeri.');

            this.value = '';
            return;
        }

        const daftarFile = Array.from(this.files);

        for (const file of daftarFile) {
            if (
                !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
            ) {
                alert('Semua foto galeri harus berformat JPG, PNG, atau WEBP.');

                this.value = '';
                previewGaleri.innerHTML = '';
                return;
            }
        }

        daftarFile.forEach(file => {
            const image = document.createElement('img');
            const objectUrl = URL.createObjectURL(file);

            image.src = objectUrl;
            image.alt = 'Pratinjau foto galeri';

            image.onload = function () {
                URL.revokeObjectURL(objectUrl);
            };

            previewGaleri.appendChild(image);
        });
    });


    // =========================================
    // RESET FORM
    // =========================================

    form.addEventListener('reset', function () {
        setTimeout(function () {
            previewUtama.innerHTML = '';
            previewGaleri.innerHTML = '';
        }, 0);
    });


    // =========================================
    // SIMPAN PERUBAHAN
    // =========================================

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        // Validasi HTML
        if (!form.reportValidity()) {
            return;
        }

        // Validasi peruntukan
        const peruntukanDipilih = form.querySelectorAll(
            'input[name="peruntukan[]"]:checked'
        );

        if (peruntukanDipilih.length === 0) {
            alert('Pilih minimal satu peruntukan wakaf.');
            return;
        }

        // Validasi jumlah galeri
        if (galeri.files.length > 3) {
            alert('Maksimal hanya boleh memilih 3 foto galeri.');
            return;
        }

        const id = form.querySelector('input[name="id"]').value;

        if (!id) {
            alert('ID objek wakaf tidak ditemukan.');
            return;
        }

        // Nonaktifkan tombol selama proses
        btnSimpan.disabled = true;
        const teksAwal = btnSimpan.textContent;
        btnSimpan.textContent = 'Menyimpan Perubahan...';

        try {
            const formData = new FormData(form);

            const response = await fetch(
                `/admin/wakaf/edit/${encodeURIComponent(id)}`,
                {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json'
                    },
                    body: formData
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || 'Gagal memperbarui data objek wakaf.'
                );
            }

            alert(result.message || 'Perubahan berhasil disimpan.');

            window.location.href = result.redirect || `/wakaf/${id}`;

        } catch (error) {
            console.error('Gagal menyimpan perubahan:', error);

            alert(
                error.message ||
                'Terjadi kesalahan saat menyimpan perubahan.'
            );

            btnSimpan.disabled = false;
            btnSimpan.textContent = teksAwal;
        }
    });
});
