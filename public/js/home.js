const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');

const objectCards = document.querySelectorAll('[data-object]');
const resultCount = document.getElementById('result-count');
const emptyState = document.getElementById('empty-state');

function normalizeText(value) {
    return (value || '')
        .toLocaleLowerCase('id-ID')
        .trim();
}

function filterObjects() {
    const keyword = normalizeText(searchInput?.value);
    let visibleCount = 0;

    objectCards.forEach(card => {
        const nama = normalizeText(card.dataset.search);
        const kelurahan = normalizeText(card.dataset.kelurahan);
        const kecamatan = normalizeText(card.dataset.kecamatan);
        const peruntukan = normalizeText(card.dataset.type);

        const isVisible =
            nama.includes(keyword) ||
            kelurahan.includes(keyword) ||
            kecamatan.includes(keyword) ||
            peruntukan.includes(keyword);

        card.hidden = !isVisible;

        if (isVisible) {
            visibleCount++;
        }
    });

    if (resultCount) {
        resultCount.textContent =
            `Menampilkan ${visibleCount} dari ${objectCards.length} objek.`;
    }

    if (emptyState) {
        emptyState.hidden = visibleCount > 0;
    }
}

if (searchForm && searchInput) {
    searchForm.addEventListener('submit', event => {
        event.preventDefault();

        filterObjects();

        document.getElementById('data-wakaf')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    });

    searchInput.addEventListener('input', filterObjects);
}

filterObjects();