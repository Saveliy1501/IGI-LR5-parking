'use strict';



const PER_PAGE = 3;
const SEARCH_FIELDS = ['full_name', 'position', 'description', 'phone', 'email', 'url'];
const COLUMN_TITLES = {
    full_name: 'ФИО', position: 'Должность', description: 'Описание работ', phone: 'Телефон', email: 'Почта',
};

function loadJSON(url) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url);
        xhr.responseType = 'json';
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.onload = () => (xhr.status === 200 ? resolve(xhr.response) : reject(new Error(`Ошибка ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('Сервер недоступен'));
        xhr.send();
    });
}


class EmployeeTable {
    constructor(root, apiUrl) {
        this.root = root;
        this.apiUrl = apiUrl;

        this.data = [];              
        this.view = [];              
        this.filterText = '';
        this.sort = { key: null, dir: 1 };   
        this.page = 1;
        this.selected = new Set();   
        this.activeId = null;       
        this.nextLocalId = -1;      

        this.el = {
            tbody: root.querySelector('#emp-tbody'),
            table: root.querySelector('#emp-table'),
            sortInfo: root.querySelector('#emp-sort-info'),
            checkAll: root.querySelector('#emp-check-all'),
            details: root.querySelector('#emp-details'),
            bonusText: root.querySelector('#emp-bonus-text'),
            selectedCount: root.querySelector('#emp-selected-count'),
            filter: root.querySelector('#emp-filter'),
        };
        this.pagination = new Pagination(root.querySelector('#emp-pager'), (p) => this.goToPage(p));

        this.#bindEvents();
        new EmployeeForm(root.querySelector('#emp-add-form'), root.querySelector('#emp-add-toggle'),
            (emp) => this.add(emp));
    }

    load() {
        return Preloader.run(() =>
            loadJSON(this.apiUrl)
                .then(json => {
                    this.data = json.contacts.map(c => ({ ...c, url: '' }));
                    this.refresh();
                })
                .catch(err => {
                    this.el.tbody.innerHTML = `<tr><td colspan="7" class="emp-empty">Не удалось загрузить данные: ${escapeHtml(err.message)}</td></tr>`;
                }), 600);
    }

    #bindEvents() {
        this.el.table.querySelector('thead').addEventListener('click', (e) => {
            const th = e.target.closest('th.sortable');
            if (th) this.sortBy(th.dataset.key);
        });
        this.el.table.querySelector('thead').addEventListener('keydown', (e) => {
            const th = e.target.closest('th.sortable');
            if (th && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.sortBy(th.dataset.key); }
        });

        this.root.querySelector('#emp-search').addEventListener('submit', (e) => {
            e.preventDefault();
            this.applyFilter(this.el.filter.value);
        });
        this.root.querySelector('#emp-filter-reset').addEventListener('click', () => {
            this.el.filter.value = '';
            this.applyFilter('');
        });

        this.el.tbody.addEventListener('change', (e) => {
            if (!e.target.matches('.emp-check')) return;
            const id = Number(e.target.dataset.id);
            e.target.checked ? this.selected.add(id) : this.selected.delete(id);
            this.#updateSelectionUi();
        });
        this.el.tbody.addEventListener('click', (e) => {
            if (e.target.closest('input, a, label')) return;   
            const tr = e.target.closest('tr[data-id]');
            if (tr) this.showDetails(Number(tr.dataset.id));
        });

        this.el.checkAll.addEventListener('change', () => {
            this.#pageItems().forEach(emp =>
                this.el.checkAll.checked ? this.selected.add(emp.id) : this.selected.delete(emp.id));
            this.renderBody();
        });

        this.root.querySelector('#emp-bonus').addEventListener('click', () => this.reward());
    }

    sortBy(key) {
        Preloader.run(() => {
            if (this.sort.key === key) this.sort.dir *= -1;  
            else this.sort = { key, dir: 1 };
            this.refresh(false);
        }, 250);
    }

    applyFilter(text) {
        Preloader.run(() => {
            this.filterText = text.trim().toLowerCase();
            this.refresh();
        }, 300);
    }

    add(emp) {
        return Preloader.run(() => {
            emp.id = this.nextLocalId--;
            this.data.push(emp);
            this.refresh(false);
            const pos = this.view.findIndex(e => e.id === emp.id);
            if (pos >= 0) this.goToPage(Math.floor(pos / PER_PAGE) + 1);
            this.showDetails(emp.id);
        }, 400);
    }

    reward() {
        const box = this.el.bonusText;
        box.hidden = false;
        const chosen = this.data.filter(e => this.selected.has(e.id));
        if (!chosen.length) {
            box.className = 'emp-bonus-text is-error';
            box.textContent = 'Отметьте сотрудников с помощью чекбоксов, чтобы премировать их.';
            return;
        }
        Preloader.run(() => {
            const surnames = chosen.map(e => e.full_name.trim().split(/\s+/)[0]);
            const list = surnames.length > 1
                ? surnames.slice(0, -1).join(', ') + ' и ' + surnames[surnames.length - 1]
                : surnames[0];
            const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
            box.className = 'emp-bonus-text';
            box.innerHTML =
                `<h3>Приказ о премировании</h3>` +
                `<p>За добросовестный труд и высокие показатели в работе автостоянки AutoCar ` +
                `премировать ${surnames.length > 1 ? 'сотрудников' : 'сотрудника'} <strong>${escapeHtml(list)}</strong> ` +
                `в размере месячного оклада.</p>` +
                `<p class="emp-bonus-text__date">Директор AutoCar · ${date}</p>`;
        }, 400);
    }

    refresh(resetPage = true) {
        const q = this.filterText;
        this.view = this.data.filter(emp =>
            !q || SEARCH_FIELDS.some(f => String(emp[f] || '').toLowerCase().includes(q)));

        const { key, dir } = this.sort;
        if (key) {
            this.view.sort((a, b) => dir * String(a[key]).localeCompare(String(b[key]), 'ru', { numeric: true }));
        }
        if (resetPage) this.page = 1;
        this.goToPage(this.page);
    }

    get pages() { return Math.max(1, Math.ceil(this.view.length / PER_PAGE)); }

    #pageItems() {
        const from = (this.page - 1) * PER_PAGE;
        return this.view.slice(from, from + PER_PAGE);
    }

    goToPage(page) {
        this.page = Math.min(Math.max(1, page), this.pages);
        this.renderBody();
        this.pagination.render(this.page, this.pages);
    }

    renderBody() {
        const items = this.#pageItems();
        if (!items.length) {
            this.el.tbody.innerHTML = `<tr><td colspan="7" class="emp-empty">Ничего не найдено по запросу «${escapeHtml(this.filterText)}»</td></tr>`;
        } else {
            this.el.tbody.innerHTML = items.map(emp => `
                <tr data-id="${emp.id}" class="${emp.id === this.activeId ? 'is-active' : ''}" tabindex="0">
                    <td class="emp-col-check">
                        <input type="checkbox" class="emp-check" data-id="${emp.id}" aria-label="Выбрать ${escapeHtml(emp.full_name)}"
                            ${this.selected.has(emp.id) ? 'checked' : ''}>
                    </td>
                    <td><img class="emp-photo" src="${escapeHtml(emp.photo)}" alt="${escapeHtml(emp.full_name)}" loading="lazy"></td>
                    <td>${this.#highlight(emp.full_name)}</td>
                    <td>${this.#highlight(emp.position)}</td>
                    <td class="emp-col-descr">${this.#highlight(emp.description)}</td>
                    <td class="emp-col-phone"><a href="tel:${escapeHtml(emp.phone.replace(/[^\d+]/g, ''))}">${this.#highlight(emp.phone)}</a></td>
                    <td><a href="mailto:${escapeHtml(emp.email)}">${this.#highlight(emp.email)}</a></td>
                </tr>`).join('');
        }
        this.el.tbody.querySelectorAll('tr[data-id]').forEach(tr =>
            tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.showDetails(Number(tr.dataset.id)); }));

        this.#renderSortState();
        this.#updateSelectionUi();
    }

    #highlight(text) {
        const safe = escapeHtml(text || '');
        if (!this.filterText) return safe;
        const q = escapeHtml(this.filterText).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return safe.replace(new RegExp(q, 'gi'), m => `<mark>${m}</mark>`);
    }

    #renderSortState() {
        const { key, dir } = this.sort;
        this.el.table.querySelectorAll('th.sortable').forEach(th => {
            const active = th.dataset.key === key;
            th.classList.toggle('is-sorted', active);
            th.setAttribute('aria-sort', active ? (dir === 1 ? 'ascending' : 'descending') : 'none');
            th.querySelector('.sort-arrow').textContent = active ? (dir === 1 ? '▲' : '▼') : '⇅';
        });
        this.el.sortInfo.textContent = key
            ? `(сортировка: «${COLUMN_TITLES[key]}» ${dir === 1 ? 'по возрастанию ▲' : 'по убыванию ▼'})`
            : '';
    }

    #updateSelectionUi() {
        this.el.selectedCount.textContent = `Выбрано: ${this.selected.size}`;
        const items = this.#pageItems();
        const checked = items.filter(e => this.selected.has(e.id)).length;
        this.el.checkAll.checked = items.length > 0 && checked === items.length;
        this.el.checkAll.indeterminate = checked > 0 && checked < items.length;
    }

    showDetails(id) {
        const emp = this.data.find(e => e.id === id);
        if (!emp) return;
        this.activeId = id;
        this.el.tbody.querySelectorAll('tr[data-id]').forEach(tr =>
            tr.classList.toggle('is-active', Number(tr.dataset.id) === id));

        const rows = [
            ['ФИО', escapeHtml(emp.full_name)],
            ['Должность', escapeHtml(emp.position)],
            ['Описание работ', escapeHtml(emp.description)],
            ['Телефон', escapeHtml(emp.phone)],
            ['Почта', `<a href="mailto:${escapeHtml(emp.email)}">${escapeHtml(emp.email)}</a>`],
        ];
        if (emp.url) rows.push(['Страница', `<a href="${escapeHtml(emp.url)}" target="_blank" rel="noopener">${escapeHtml(emp.url)}</a>`]);

        const d = this.el.details;
        d.hidden = false;
        d.innerHTML = `
            <img class="emp-details__photo" src="${escapeHtml(emp.photo)}" alt="${escapeHtml(emp.full_name)}">
            <dl class="emp-details__list">
                ${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}
            </dl>`;
        d.classList.remove('emp-details--flash');
        void d.offsetWidth;
        d.classList.add('emp-details--flash');
    }
}


class EmployeeForm {
    constructor(form, toggleBtn, onAdd) {
        this.form = form;
        this.toggleBtn = toggleBtn;
        this.onAdd = onAdd;
        this.submit = form.querySelector('#emp-add-submit');
        this.result = form.querySelector('#emp-form-result');
        this.photoData = null;

        toggleBtn.addEventListener('click', () => this.toggle());
        form.addEventListener('input', (e) => this.onInput(e));
        form.addEventListener('change', (e) => { if (e.target.name === 'photo') this.readPhoto(e.target); });
        form.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
    }

    toggle(force) {
        const open = force ?? this.form.hidden;
        this.form.hidden = !open;
        this.toggleBtn.setAttribute('aria-expanded', String(open));
        this.toggleBtn.textContent = open ? '✖ Скрыть форму' : '➕ Добавить';
        if (open) {
            this.form.classList.remove('emp-form--open');
            void this.form.offsetWidth;
            this.form.classList.add('emp-form--open');
            this.form.elements.full_name.focus();
        }
    }

    readPhoto(input) {
        const file = input.files[0];
        this.photoData = null;
        if (!file) { this.updateButton(); return; }
        if (!file.type.startsWith('image/')) {
            this.mark(input, false);
            this.showResults([{ valid: false, message: 'Фото должно быть изображением' }]);
            this.updateButton();
            return;
        }
        const reader = new FileReader();
        reader.onload = () => { this.photoData = reader.result; this.mark(input, true); this.updateButton(); };
        reader.readAsDataURL(file);
    }

    mark(input, valid) {
        input.classList.toggle('is-invalid', !valid);
        input.classList.toggle('is-valid', valid);
    }

    validate() {
        const els = this.form.elements;
        const checks = [];
        const pairs = [[els.url, validateUrl], [els.phone, validatePhone], [els.email, validateEmail]];
        for (const [input, fn] of pairs) {
            if (!input.value.trim()) { input.classList.remove('is-invalid', 'is-valid'); continue; }
            const res = fn(input.value);
            this.mark(input, res.valid);
            checks.push(res);
        }
        return checks;
    }

    onInput(e) {
        if (['url', 'phone', 'email'].includes(e.target.name)) this.showResults(this.validate());
        this.updateButton();
    }

    showResults(checks) {
        this.result.innerHTML = checks.map(c =>
            `<p class="${c.valid ? 'is-ok' : 'is-error'}">${c.valid ? '✔' : '✖'} ${escapeHtml(c.message)}</p>`).join('');
    }

    allFilled() {
        const els = this.form.elements;
        return ['full_name', 'position', 'description', 'phone', 'email', 'url']
            .every(name => els[name].value.trim() !== '') && this.photoData !== null;
    }

    updateButton() {
        const els = this.form.elements;
        const valid = validateUrl(els.url.value).valid && validatePhone(els.phone.value).valid &&
            validateEmail(els.email.value).valid;
        this.submit.disabled = !(this.allFilled() && valid);
    }

    send() {
        const checks = this.validate();
        this.showResults(checks);
        if (!this.allFilled() || checks.some(c => !c.valid)) return;

        const els = this.form.elements;
        const emp = {
            full_name: els.full_name.value.trim().replace(/\s+/g, ' '),
            position: els.position.value.trim(),
            description: els.description.value.trim(),
            phone: els.phone.value.trim(),
            email: els.email.value.trim(),
            url: els.url.value.trim(),
            photo: this.photoData,
        };
        this.onAdd(emp).then(() => {
            this.form.reset();
            this.photoData = null;
            this.form.querySelectorAll('.is-valid, .is-invalid').forEach(i => i.classList.remove('is-valid', 'is-invalid'));
            this.result.innerHTML = `<p class="is-ok">✔ Сотрудник «${escapeHtml(emp.full_name)}» добавлен в таблицу</p>`;
            this.updateButton();
        });
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('employees');
    if (!root) return;
    const table = new EmployeeTable(root, '/api/contacts/');
    table.load();
});
