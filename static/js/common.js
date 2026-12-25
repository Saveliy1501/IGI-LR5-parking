'use strict';


const Preloader = {
    el: null,
    counter: 0,         

    init() {
        this.el = document.getElementById('preloader');
    },

    show() {
        this.counter++;
        if (this.el) this.el.classList.add('preloader--active');
    },

    hide() {
        this.counter = Math.max(0, this.counter - 1);
        if (this.counter === 0 && this.el) this.el.classList.remove('preloader--active');
    },

    run(operation, minTime = 400) {
        this.show();
        const started = performance.now();
        return Promise.resolve()
            .then(operation)
            .finally(() => {
                const rest = Math.max(0, minTime - (performance.now() - started));
                return new Promise(resolve => setTimeout(() => { this.hide(); resolve(); }, rest));
            });
    },
};

/* ---------- Переключатель темы ---------- */
const ThemeSwitcher = {
    STORAGE_KEY: 'theme',

    current() {
        const attr = document.documentElement.getAttribute('data-theme');
        if (attr) return attr;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },

    apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        try {
            localStorage.setItem(this.STORAGE_KEY, theme);
        } catch (e) {}
        document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
    },

    init() {
        const toggle = document.getElementById('theme-toggle');
        if (!toggle) return;
        // выставляем атрибут явно, чтобы CSS работал от одного источника
        document.documentElement.setAttribute('data-theme', this.current());
        toggle.checked = this.current() === 'dark';
        toggle.addEventListener('change', () => this.apply(toggle.checked ? 'dark' : 'light'));
    },
};

class Pagination {
    /**
     * @param {HTMLElement} container — куда рисовать кнопки
     * @param {(page:number) => void} onChange — вызывается при выборе страницы
     */
    constructor(container, onChange) {
        this.container = container;
        this.onChange = onChange;
        this.page = 1;
        this.pages = 1;
        container.classList.add('pagination');
        container.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-page]');
            if (!btn || btn.disabled) return;
            this.onChange(Number(btn.dataset.page));
        });
    }

    render(page, pages) {
        this.page = page;
        this.pages = Math.max(1, pages);
        const btn = (p, text, label, extra = '') =>
            `<button type="button" class="pagination__btn ${extra}" data-page="${p}" aria-label="${label}"` +
            `${p < 1 || p > this.pages || p === page ? ' disabled' : ''}>${text}</button>`;

        let html = btn(1, '«', 'Первая страница') + btn(page - 1, '‹', 'Предыдущая страница');
        for (let p = 1; p <= this.pages; p++) {
            html += btn(p, p, `Страница ${p}`, p === page ? 'is-active' : '');
        }
        html += btn(page + 1, '›', 'Следующая страница') + btn(this.pages, '»', 'Последняя страница');
        html += `<span class="pagination__info">Стр. ${page} из ${this.pages}</span>`;
        this.container.innerHTML = html;
        this.container.hidden = false;
    }
}

function getCookie(name) {
    const match = document.cookie.split('; ').find(row => row.startsWith(name + '='));
    return match ? decodeURIComponent(match.split('=')[1]) : null;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', () => {
    Preloader.init();
    ThemeSwitcher.init();
});

window.addEventListener('load', () => {
    const el = document.getElementById('preloader');
    if (el) el.classList.add('preloader--loaded');
});
