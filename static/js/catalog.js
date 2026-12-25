'use strict';

class CatalogPager {
    STORAGE_KEY = 'catalogPerPage';

    constructor(grid, pagerEl, perPageSelect) {
        this.items = Array.from(grid.querySelectorAll('.catalog-item'));
        this.grid = grid;
        this.select = perPageSelect;
        this.page = 1;

        let saved = null;
        try { saved = localStorage.getItem(this.STORAGE_KEY); } catch (e) { /* ignore */ }
        if (saved && [...this.select.options].some(o => o.value === saved)) this.select.value = saved;

        this.pagination = new Pagination(pagerEl, (p) => this.show(p, true));
        this.select.addEventListener('change', () => {
            try { localStorage.setItem(this.STORAGE_KEY, this.select.value); } catch (e) { /* ignore */ }
            this.show(1);
        });
        this.show(1);
    }

    get perPage() {
        const v = this.select.value;
        return v === 'all' ? this.items.length || 1 : Number(v);
    }

    show(page, scroll = false) {
        const pages = Math.ceil(this.items.length / this.perPage) || 1;
        this.page = Math.min(Math.max(1, page), pages);
        const from = (this.page - 1) * this.perPage;
        const to = from + this.perPage;

        this.items.forEach((item, i) => {
            const visible = i >= from && i < to;
            item.hidden = !visible;
            if (visible) {
                // перезапуск анимации появления
                item.classList.remove('catalog-item--appear');
                void item.offsetWidth;
                item.classList.add('catalog-item--appear');
            }
        });
        this.pagination.render(this.page, pages);
        if (scroll) this.grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}


class TiltCard {
    static MAX_ANGLE = 12;   // градусов

    constructor(el) {
        this.el = el;
        this.glare = document.createElement('span');
        this.glare.className = 'tilt-glare';
        el.append(this.glare);
        this.layers = el.querySelectorAll('[data-depth]');

        el.addEventListener('mousemove', (e) => this.move(e));
        el.addEventListener('mouseleave', () => this.reset());
    }

    move(e) {
        const r = this.el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;    // 0..1
        const y = (e.clientY - r.top) / r.height;    // 0..1
        const rx = (0.5 - y) * 2 * TiltCard.MAX_ANGLE;
        const ry = (x - 0.5) * 2 * TiltCard.MAX_ANGLE;

        this.el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.03, 1.03, 1.03)`;
        this.el.classList.add('is-tilting');
        this.glare.style.background =
            `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.45), transparent 60%)`;

        // параллакс: слои сдвигаются тем сильнее, чем больше data-depth
        this.layers.forEach(layer => {
            const d = Number(layer.dataset.depth);
            layer.style.transform = `translate3d(${(x - 0.5) * d}px, ${(y - 0.5) * d}px, ${d}px)`;
        });
    }

    reset() {
        this.el.style.transform = '';
        this.el.classList.remove('is-tilting');
        this.glare.style.background = '';
        this.layers.forEach(layer => { layer.style.transform = ''; });
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('catalog-grid');
    if (grid) {
        new CatalogPager(grid, document.getElementById('catalog-pager'), document.getElementById('catalog-per-page'));
    }
    // на устройствах без мыши эффект не нужен
    if (window.matchMedia('(hover: hover)').matches) {
        document.querySelectorAll('.tilt').forEach(el => new TiltCard(el));
    }
});
