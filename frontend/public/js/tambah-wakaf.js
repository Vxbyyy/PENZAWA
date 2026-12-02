
document.addEventListener('DOMContentLoaded', function () {

    const fotoUtama = document.getElementById('fotoUtama');
    const galeri = document.getElementById('galeri');

    const previewUtama = document.getElementById('previewUtama');
    const previewGaleri = document.getElementById('previewGaleri');

    // PREVIEW FOTO UTAMA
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


    // PREVIEW GALERI
    galeri.addEventListener('change', function () {

        previewGaleri.innerHTML = '';

        Array.from(this.files).forEach(file => {

            if (!file.type.startsWith('image/')) {
                return;
            }

            const image = document.createElement('img');

            image.src = URL.createObjectURL(file);

            previewGaleri.appendChild(image);

        });

    });


    // TOMBOL SIMPAN SEMENTARA
    document.getElementById('btnSimpan').addEventListener('click', function () {

        alert(
            'Tampilan formulir sudah siap. ' +
            'Fitur penyimpanan akan dihubungkan ke database pada tahap backend.'
        );

    });

});
