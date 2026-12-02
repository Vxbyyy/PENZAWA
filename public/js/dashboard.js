const searchForm = document.getElementById('admin-search-form');
const searchInput = document.getElementById('admin-search');
const filterButtons = document.querySelectorAll('[data-filter]');
const objectCards = document.querySelectorAll('[data-object]');
const resetButton = document.getElementById('reset-search');
const resultText = document.getElementById('search-result');
const emptyState = document.getElementById('empty-state');

let activeFilter = 'semua';

function normalize(value) {
    return value
        .toLocaleLowerCase('id-ID')
        .trim();
}

function applyFilters() {
    const keyword = normalize(searchInput.value);
    let visibleCount = 0;

    objectCards.forEach(card => {
        const matchesKeyword = normalize(
            card.dataset.search
        ).includes(keyword);

        const matchesStatus =
            activeFilter === 'semua' ||
            card.dataset[activeFilter] === 'ya';

        const visible = matchesKeyword && matchesStatus;

        card.hidden = !visible;

        if (visible) {
            visibleCount += 1;
        }
    });

    resultText.textContent =
        `Menampilkan ${visibleCount} dari ${objectCards.length} objek awal.`;

    emptyState.hidden = visibleCount > 0;
}

function setFilter(filter) {
    activeFilter = filter;

    filterButtons.forEach(button => {
        const active = button.dataset.filter === filter;

        button.classList.toggle('active', active);

        button.setAttribute(
            'aria-pressed',
            String(active)
        );
    });

    applyFilters();
}

searchForm.addEventListener('submit', event => {
    event.preventDefault();
    applyFilters();
});

searchInput.addEventListener('input', applyFilters);

filterButtons.forEach(button => {
    button.addEventListener('click', () => {
        setFilter(button.dataset.filter);
    });
});

resetButton.addEventListener('click', () => {
    searchInput.value = '';
    setFilter('semua');
});

applyFilters();