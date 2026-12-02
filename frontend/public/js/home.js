
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');

const filterKelurahan = document.getElementById('filter-kelurahan');
const filterKecamatan = document.getElementById('filter-kecamatan');
const filterPeruntukan = document.getElementById('filter-peruntukan');

const objectCards = document.querySelectorAll('[data-object]');
const resultCount = document.getElementById('result-count');
const emptyState = document.getElementById('empty-state');
const resetButton = document.getElementById('reset-filter');

function normalizeText(value) {
    return (value || '')
        .toLocaleLowerCase('id-ID')
        .trim();
}

function filterObjects() {
    const keyword = normalizeText(searchInput.value);
    const kelurahan = normalizeText(filterKelurahan.value);
    const kecamatan = normalizeText(filterKecamatan.value);
    const peruntukan = normalizeText(filterPeruntukan.value);

    let visibleCount = 0;

    objectCards.forEach(card => {
        const nama = normalizeText(card.dataset.search);
        const cardKelurahan = normalizeText(card.dataset.kelurahan);
        const cardKecamatan = normalizeText(card.dataset.kecamatan);
        const cardPeruntukan = normalizeText(card.dataset.type);

        const matchesKeyword = nama.includes(keyword);

        const matchesKelurahan =
            !kelurahan || cardKelurahan === kelurahan;

        const matchesKecamatan =
            !kecamatan || cardKecamatan === kecamatan;

        const matchesPeruntukan =
            !peruntukan || cardPeruntukan === peruntukan;

        const isVisible =
            matchesKeyword &&
            matchesKelurahan &&
            matchesKecamatan &&
            matchesPeruntukan;

        card.hidden = !isVisible;

        if (isVisible) {
            visibleCount++;
        }
    });

    resultCount.textContent =
        `Menampilkan ${visibleCount} dari ${objectCards.length} objek.`;

    emptyState.hidden = visibleCount > 0;
}

searchForm.addEventListener('submit', event => {
    event.preventDefault();

    filterObjects();

    document.getElementById('data-wakaf').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
});

searchInput.addEventListener('input', filterObjects);

filterKelurahan.addEventListener('change', filterObjects);
filterKecamatan.addEventListener('change', filterObjects);
filterPeruntukan.addEventListener('change', filterObjects);

resetButton.addEventListener('click', () => {
    searchInput.value = '';
    filterKelurahan.value = '';
    filterKecamatan.value = '';
    filterPeruntukan.value = '';

    filterObjects();
});

filterObjects();
