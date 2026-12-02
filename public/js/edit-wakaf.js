
document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('formEditWakaf');
    const fotoUtama = document.getElementById('fotoUtama');
    const galeri = document.getElementById('galeri');

    const previewUtama = document.getElementById('previewUtama');
    const previewGaleri = document.getElementById('previewGaleri');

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

        if (file && !file.type.startsWith('image/')) {
            alert('Foto utama harus berupa gambar.');
            this.value = '';
            previewUtama.innerHTML = '';
            return;
        }

        tampilkanPreview(file, previewUtama);
    });

    galeri.addEventListener('change', function () {
        previewGaleri.innerHTML = '';

        Array.from(this.files).forEach(file => {
            if (!file.type.startsWith('image/')) {
                alert('Semua file galeri harus berupa gambar.');
                return;
            }

            tampilkanPreviewGaleri(file);
        });
    });

    function tampilkanPreviewGaleri(file) {
        const image = document.createElement('img');
        const objectUrl = URL.createObjectURL(file);

        image.src = objectUrl;
        image.alt = 'Pratinjau galeri';

        image.onload = function () {
            URL.revokeObjectURL(objectUrl);
        };

        previewGaleri.appendChild(image);
    }

    form.addEventListener('reset', function () {
        setTimeout(function () {
            previewUtama.innerHTML = '';
            previewGaleri.innerHTML = '';
        }, 0);
    });

    form.addEventListener('submit', function (event) {
        event.preventDefault();

        alert(
            'Tampilan Edit Objek Wakaf sudah siap. ' +
            'Fitur penyimpanan perubahan akan dihubungkan pada tahap backend.'
        );
    });
});
