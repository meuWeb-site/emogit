// ============================================
// READING PROGRESS BAR
// ============================================

document.addEventListener('scroll', () => {
    const progressEl = document.getElementById('readingProgress');
    if (!progressEl) return;

    const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const scrollPercent = scrollHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100)) : 0;
    progressEl.style.width = `${scrollPercent}%`;
}, { passive: true });


// ============================================
// THEME MANAGEMENT
// ============================================

/**
 * Toggle between light and dark theme
 */
function toggleTheme() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    html.setAttribute('data-theme', newTheme);
    try {
        localStorage.setItem('theme', newTheme);
    } catch (_) {
        // Ignore storage errors in restricted environments
    }

    updateThemeButton(newTheme);
}

/**
 * Update theme button text and icon
 */
function updateThemeButton(theme) {
    const themeIcon = document.getElementById('theme-icon');
    const themeText = document.getElementById('theme-text');

    if (themeIcon) {
        themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    }

    if (themeText) {
        themeText.textContent = theme === 'dark' ? 'Light' : 'Dark';
    }
}

/**
 * Load saved theme from localStorage
 */
function loadTheme() {
    let savedTheme = 'dark';
    try {
        savedTheme = localStorage.getItem('theme') || 'dark';
    } catch (_) {
        savedTheme = 'dark';
    }
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);
}


// ============================================
// CLIPBOARD OPERATIONS
// ============================================

/**
 * Copy text to clipboard and show notification
 */
function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text)
            .then(() => {
                showToast(`Copiado: ${text}`, 'success', text);
                trackCopy(text);
            })
            .catch(() => {
                fallbackCopyToClipboard(text);
            });
        return;
    }

    fallbackCopyToClipboard(text);
}

/**
 * Fallback method for copying to clipboard
 */
function fallbackCopyToClipboard(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.setAttribute('readonly', '');
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '0';
    document.body.appendChild(textArea);
    textArea.select();

    let successful = false;
    try {
        successful = document.execCommand('copy');
    } catch (err) {
        console.error('Fallback: Erro ao copiar', err);
    }

    document.body.removeChild(textArea);

    if (successful) {
        showToast(`Copiado: ${text}`, 'success', text);
        trackCopy(text);
    } else {
        showToast('Erro ao copiar para a área de transferência', 'error');
    }
}


// ============================================
// TOAST NOTIFICATIONS
// ============================================

let toastHideTimeout = null;
let toastRemoveTimeout = null;

/**
 * Show toast notification safely (no innerHTML injection)
 */
function showToast(message, type = 'success', highlightText = '') {
    clearTimeout(toastHideTimeout);
    clearTimeout(toastRemoveTimeout);

    const existingToast = document.querySelector('.toast');
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const iconSpan = document.createElement('span');
    iconSpan.textContent = type === 'error' ? '❌' : type === 'info' ? 'ℹ️' : '✅';

    const textSpan = document.createElement('span');
    if (highlightText && message.includes(highlightText)) {
        const [before, after] = message.split(highlightText);
        textSpan.appendChild(document.createTextNode(before));
        const strong = document.createElement('strong');
        strong.textContent = highlightText;
        textSpan.appendChild(strong);
        if (after) {
            textSpan.appendChild(document.createTextNode(after));
        }
    } else {
        textSpan.textContent = message;
    }

    toast.appendChild(iconSpan);
    toast.appendChild(textSpan);
    document.body.appendChild(toast);

    toastHideTimeout = setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        toastRemoveTimeout = setTimeout(() => toast.remove(), 300);
    }, 2500);
}


// ============================================
// SEARCH & FILTER
// ============================================

let emojiCardsIndex = [];
let activeCategory = 'all';
let currentEmojiSearch = '';

/**
 * Normalize text for accent-insensitive and case-insensitive search
 */
function normalizeText(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

/**
 * Filter table rows based on search value
 */
function filterTable(tableId, searchValue) {
    const table = document.getElementById(tableId);
    if (!table) return;

    const tbody = table.getElementsByTagName('tbody')[0];
    if (!tbody) return;

    const rows = tbody.getElementsByTagName('tr');
    const search = normalizeText(searchValue);
    let visibleCount = 0;

    for (let row of rows) {
        if (!row.dataset.searchText) {
            row.dataset.searchText = normalizeText(row.textContent);
        }
        const isVisible = !search || row.dataset.searchText.includes(search);
        row.style.display = isVisible ? '' : 'none';
        if (isVisible) visibleCount++;
    }

    showNoResults(tableId, visibleCount === 0, searchValue.trim());
}

/**
 * Filter emoji cards based on search value and active category
 */
function filterEmojis(searchValue) {
    currentEmojiSearch = searchValue !== undefined ? String(searchValue) : currentEmojiSearch;
    const grid = document.getElementById('emojiGrid');
    if (!grid) return;

    const query = normalizeText(currentEmojiSearch);
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];
    let visibleCount = 0;

    for (let i = 0; i < emojiCardsIndex.length; i++) {
        const entry = emojiCardsIndex[i];
        const matchesCategory = activeCategory === 'all' || entry.category === activeCategory;
        let matchesQuery = true;

        if (terms.length > 0) {
            for (let t = 0; t < terms.length; t++) {
                if (!entry.searchText.includes(terms[t])) {
                    matchesQuery = false;
                    break;
                }
            }
        }

        const isVisible = matchesCategory && matchesQuery;
        entry.el.style.display = isVisible ? '' : 'none';
        if (isVisible) visibleCount++;
    }

    updateEmojiCount(visibleCount, emojiCardsIndex.length);
    showNoResults('emojiGrid', visibleCount === 0, currentEmojiSearch.trim() || activeCategory);
}

/**
 * Update visible emoji count badge
 */
function updateEmojiCount(visible, total) {
    const badge = document.getElementById('emojiCount');
    if (!badge) return;

    if (visible === total) {
        badge.textContent = `${total} emojis`;
    } else if (visible === 1) {
        badge.textContent = `1 de ${total} emojis`;
    } else {
        badge.textContent = `${visible} de ${total} emojis`;
    }
}

/**
 * Set active category filter
 */
function setActiveCategory(category) {
    activeCategory = category || 'all';

    const tags = document.querySelectorAll('#categoryTags .category-tag');
    tags.forEach(tag => {
        const isActive = tag.dataset.category === activeCategory;
        tag.classList.toggle('active', isActive);
        tag.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    filterEmojis(currentEmojiSearch);
}

/**
 * Show, update or hide "no results" message safely
 */
function showNoResults(containerId, show, searchTerm) {
    const messageId = `no-results-${containerId}`;
    let existingMessage = document.getElementById(messageId);

    if (show) {
        if (!existingMessage) {
            const container = document.getElementById(containerId);
            if (!container || !container.parentElement) return;

            existingMessage = document.createElement('div');
            existingMessage.id = messageId;
            existingMessage.className = 'no-results';

            const icon = document.createElement('div');
            icon.className = 'no-results-icon';
            icon.textContent = '🔍';

            const text = document.createElement('div');
            text.className = 'no-results-text';
            text.appendChild(document.createTextNode('Nenhum resultado encontrado para "'));

            const termEl = document.createElement('strong');
            termEl.className = 'no-results-term';
            text.appendChild(termEl);
            text.appendChild(document.createTextNode('"'));

            existingMessage.appendChild(icon);
            existingMessage.appendChild(text);
            container.parentElement.appendChild(existingMessage);
        }

        const termEl = existingMessage.querySelector('.no-results-term');
        if (termEl) {
            termEl.textContent = searchTerm || '';
        }
    } else if (existingMessage) {
        existingMessage.remove();
    }
}


// ============================================
// COMPLETE EMOJI LIST RENDERING (100% LOCAL)
// ============================================

/**
 * Build a single emoji card element
 */
function createEmojiCard(item) {
    const shortcodeText = `:${item.c}:`;
    const card = document.createElement('div');
    card.className = 'emoji-card';
    card.dataset.shortcode = shortcodeText;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', item.k ? `Copiar ${shortcodeText} (${item.k})` : `Copiar ${shortcodeText}`);

    const icon = document.createElement('div');
    icon.className = 'emoji-icon';

    if (item.u) {
        const img = document.createElement('img');
        img.src = item.u;
        img.alt = shortcodeText;
        img.width = 32;
        img.height = 32;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => {
            icon.textContent = item.e || '✨';
        }, { once: true });
        icon.appendChild(img);
    } else {
        icon.textContent = item.e;
    }

    const info = document.createElement('div');
    info.className = 'emoji-info';

    const codeDiv = document.createElement('div');
    codeDiv.className = 'emoji-code';
    codeDiv.textContent = shortcodeText;
    info.appendChild(codeDiv);

    if (item.k) {
        const labelDiv = document.createElement('div');
        labelDiv.className = 'emoji-label';
        labelDiv.textContent = item.k;
        info.appendChild(labelDiv);
    }

    const btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', `Copiar ${shortcodeText}`);
    btn.textContent = '📋';

    card.appendChild(icon);
    card.appendChild(info);
    card.appendChild(btn);

    return card;
}

/**
 * Render the complete emoji grid instantly from local dataset
 */
function renderCompleteEmojiList() {
    const grid = document.getElementById('emojiGrid');
    if (!grid) return;

    const list = Array.isArray(window.EMOGIT_ALL_EMOJIS) ? window.EMOGIT_ALL_EMOJIS : [];
    const frag = document.createDocumentFragment();
    emojiCardsIndex = [];

    for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const card = createEmojiCard(item);
        const searchText = normalizeText(`:${item.c}: ${item.c.replace(/[_-]/g, ' ')} ${item.k || ''} ${item.e || ''} ${item.g || ''}`);

        emojiCardsIndex.push({
            el: card,
            category: item.g || 'Other',
            searchText
        });
        frag.appendChild(card);
    }

    grid.innerHTML = '';
    grid.appendChild(frag);

    // Single delegated click & keyboard handler for all cards
    if (!grid.dataset.bound) {
        grid.addEventListener('click', (event) => {
            const card = event.target.closest('.emoji-card');
            if (!card) return;
            const code = card.dataset.shortcode;
            if (code) {
                copyToClipboard(code);
            }
        });

        grid.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            const card = event.target.closest('.emoji-card');
            if (!card) return;
            event.preventDefault();
            const code = card.dataset.shortcode;
            if (code) {
                copyToClipboard(code);
            }
        });

        grid.dataset.bound = 'true';
    }

    // Apply any search value already typed before render completed
    const searchInput = document.getElementById('searchEmojis');
    if (searchInput && searchInput.value) {
        filterEmojis(searchInput.value);
    } else {
        updateEmojiCount(emojiCardsIndex.length, emojiCardsIndex.length);
    }
}


// ============================================
// SCROLL FUNCTIONALITY
// ============================================

/**
 * Scroll to top of page smoothly
 */
function scrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

/**
 * Handle scroll events for back-to-top button
 */
function handleScroll() {
    const backToTop = document.getElementById('backToTop');
    if (!backToTop) return;

    if (window.scrollY > 300) {
        backToTop.classList.add('visible');
    } else {
        backToTop.classList.remove('visible');
    }
}


// ============================================
// FOCUS & KEYBOARD SHORTCUTS
// ============================================

/**
 * Focus the primary search input immediately on page entry
 */
function focusPrimarySearch() {
    const targetId = window.location.hash === '#commits-git' ? 'searchCommits' : 'searchEmojis';
    const searchInput = document.getElementById(targetId) || document.getElementById('searchEmojis');
    if (!searchInput) return;

    try {
        searchInput.focus({ preventScroll: true });
    } catch (_) {
        searchInput.focus();
    }
}

/**
 * Check whether an element is editable
 */
function isEditableElement(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Handle keyboard shortcuts and type-anywhere search
 */
function handleKeyboardShortcuts(event) {
    const key = event.key;

    // Ctrl/Cmd + K: Focus main search
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'k') {
        event.preventDefault();
        const searchInput = document.getElementById('searchEmojis');
        if (searchInput) {
            searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            searchInput.focus({ preventScroll: true });
            searchInput.select();
        }
        return;
    }

    // Ctrl/Cmd + /: Toggle theme
    if ((event.ctrlKey || event.metaKey) && key === '/') {
        event.preventDefault();
        toggleTheme();
        return;
    }

    // Escape: Clear search and keep primary search ready
    if (key === 'Escape') {
        const active = document.activeElement;
        if (active && active.classList && active.classList.contains('search-input')) {
            active.value = '';
            active.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
            document.querySelectorAll('.search-input').forEach(input => {
                if (input.value) {
                    input.value = '';
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
            });
            focusPrimarySearch();
        }
        return;
    }

    // Ignore modified shortcuts or typing already inside an input
    if (event.ctrlKey || event.metaKey || event.altKey || isEditableElement(event.target)) {
        return;
    }

    // "/" focuses primary search without inserting "/"
    if (key === '/') {
        event.preventDefault();
        const searchInput = document.getElementById('searchEmojis');
        if (searchInput) {
            searchInput.focus();
            searchInput.select();
        }
        return;
    }

    // Type-anywhere: pressing a printable character outside inputs focuses search directly
    if (key.length === 1 && key !== ' ') {
        const commitsSection = document.getElementById('commits-git');
        const inCommits = commitsSection && commitsSection.contains(event.target);
        const searchInput = document.getElementById(inCommits ? 'searchCommits' : 'searchEmojis');
        if (searchInput) {
            searchInput.focus({ preventScroll: true });
        }
    }
}


// ============================================
// ANALYTICS (OPTIONAL)
// ============================================

function trackCopy(emoji) {
    console.log('Emoji copiado:', emoji);
}

function trackPageView() {
    console.log('Página carregada');
}


// ============================================
// UTILITY FUNCTIONS
// ============================================

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function getEmojiStats() {
    const commitsTable = document.getElementById('commitsTable');
    const commitsCount = commitsTable && commitsTable.tBodies[0]
        ? commitsTable.tBodies[0].rows.length
        : 0;
    const emojisCount = emojiCardsIndex.length;

    return {
        commits: commitsCount,
        emojis: emojisCount,
        total: commitsCount + emojisCount
    };
}

function displayStats() {
    const stats = getEmojiStats();
    console.log('Estatísticas:', stats);
}


// ============================================
// FAVORITES (LOCAL STORAGE)
// ============================================

function addToFavorites(emoji) {
    const favorites = getFavorites();

    if (!favorites.includes(emoji)) {
        favorites.push(emoji);
        try {
            localStorage.setItem('favorites', JSON.stringify(favorites));
        } catch (_) {}
        showToast(`${emoji} adicionado aos favoritos`, 'success', emoji);
    } else {
        showToast(`${emoji} já está nos favoritos`, 'info', emoji);
    }
}

function removeFromFavorites(emoji) {
    const favorites = getFavorites().filter(fav => fav !== emoji);
    try {
        localStorage.setItem('favorites', JSON.stringify(favorites));
    } catch (_) {}
    showToast(`${emoji} removido dos favoritos`, 'success', emoji);
}

function getFavorites() {
    try {
        return JSON.parse(localStorage.getItem('favorites') || '[]');
    } catch (_) {
        return [];
    }
}


// ============================================
// EXPORT FUNCTIONALITY
// ============================================

function exportAsJSON() {
    const data = {
        exportDate: new Date().toISOString(),
        stats: getEmojiStats(),
        favorites: getFavorites()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'emojis-git.json';
    a.click();
    URL.revokeObjectURL(url);

    showToast('Arquivo JSON exportado com sucesso!');
}

function printPage() {
    window.print();
}


// ============================================
// INITIALIZATION
// ============================================

function init() {
    // Load theme
    loadTheme();

    // Render complete emoji list immediately (100% local, no external API dependency)
    renderCompleteEmojiList();

    // Bind primary search input
    const searchEmojisInput = document.getElementById('searchEmojis');
    if (searchEmojisInput) {
        searchEmojisInput.addEventListener('input', (event) => {
            filterEmojis(event.target.value);
        });
    }

    // Bind category filter buttons
    const categoryTags = document.getElementById('categoryTags');
    if (categoryTags) {
        categoryTags.addEventListener('click', (event) => {
            const btn = event.target.closest('.category-tag');
            if (!btn) return;
            setActiveCategory(btn.dataset.category);
        });
    }

    // Focus search input immediately so the user can start typing on page load
    focusPrimarySearch();

    // Track page view & stats
    trackPageView();
    displayStats();

    // Setup scroll listener with debounce
    window.addEventListener('scroll', debounce(handleScroll, 100), { passive: true });

    // Setup keyboard shortcuts & type-anywhere search
    document.addEventListener('keydown', handleKeyboardShortcuts);

    // Prevent button clicks inside commits table from bubbling
    document.querySelectorAll('#commitsTable .copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    });

    // Smooth scroll for internal anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (!href || href === '#') return;
            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth' });
                if (href === '#commits-git') {
                    const commitsSearch = document.getElementById('searchCommits');
                    if (commitsSearch) commitsSearch.focus({ preventScroll: true });
                } else if (href === '#lista-completa') {
                    const emojisSearch = document.getElementById('searchEmojis');
                    if (emojisSearch) emojisSearch.focus({ preventScroll: true });
                }
            }
        });
    });

    console.log('🎉 Emojis para Git - Inicializado com sucesso!');
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Handle online/offline status
window.addEventListener('online', () => {
    showToast('Conexão restaurada');
});

window.addEventListener('offline', () => {
    showToast('Você está offline (a lista de emojis continua funcionando!)', 'info');
});

// ============================================
// EXPORT FUNCTIONS FOR GLOBAL USE
// ============================================

window.emojiGit = {
    toggleTheme,
    copyToClipboard,
    filterTable,
    filterEmojis,
    setActiveCategory,
    scrollToTop,
    addToFavorites,
    removeFromFavorites,
    getFavorites,
    exportAsJSON,
    printPage,
    getEmojiStats
};
