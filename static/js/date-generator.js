'use strict';

class DateFieldGenerator {
    STORAGE_KEY = 'generatedDateFields';

    constructor(root) {
        this.root = root;
        this.list = root.querySelector('#gen-list');
        this.trigger = root.querySelector('#gen-trigger');
        this.form = root.querySelector('#gen-form');
        this.status = root.querySelector('#gen-status');
        this.fields = this.#restore();
        this.counter = this.fields.reduce((m, f) => Math.max(m, f.id), 0);

        this.trigger.addEventListener('change', () => {
            if (!this.trigger.checked) return;
            this.add();
            setTimeout(() => { this.trigger.checked = false; }, 300);
        });

        this.list.addEventListener('input', (e) => this.#onSettingChange(e));
        this.list.addEventListener('change', (e) => this.#onSettingChange(e));
        this.list.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action="remove"]');
            if (btn) this.remove([Number(btn.dataset.id)]);
        });

        root.querySelector('#gen-remove-selected').addEventListener('click', () => {
            const ids = [...this.list.querySelectorAll('.gen-select:checked')].map(c => Number(c.dataset.id));
            if (!ids.length) { this.#say('Отметьте элементы для удаления', true); return; }
            this.remove(ids);
        });

        root.querySelector('#gen-clear').addEventListener('click', () => {
            if (this.fields.length && confirm('Удалить все сгенерированные элементы?')) {
                this.remove(this.fields.map(f => f.id));
            }
        });

        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!this.fields.length) { this.#say('Сначала сгенерируйте поле даты', true); return; }
            if (this.form.reportValidity()) {
                const data = [...new FormData(this.form).entries()]
                    .map(([k, v]) => `${k} = ${v || '(пусто)'}`).join('; ');
                const note = this.fields.some(f => f.readonly)
                    ? ' (поля с readonly браузер не проверяет на min/max/required)' : '';
                this.#say(`Форма валидна. Данные: ${data || 'нет полей с name'}${note}`);
            } else {
                this.#say('Форма содержит ошибки — см. подсказку браузера', true);
            }
        });

        this.render();
    }

    #restore() {
        try {
            const raw = JSON.parse(localStorage.getItem(this.STORAGE_KEY));
            return Array.isArray(raw) ? raw : [];
        } catch (e) {
            return [];
        }
    }

    #save() {
        try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.fields)); } catch (e) { /* ignore */ }
    }

    add() {
        const id = ++this.counter;
        const today = new Date();
        const iso = d => d.toISOString().slice(0, 10);
        const nextYear = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
        const field = {
            id,
            name: `date_${id}`,
            min: iso(today),
            max: iso(nextYear),
            value: iso(today),
            required: false,
            readonly: false,
        };
        this.fields.push(field);
        this.#save();
        this.list.append(this.#createBlock(field));
        this.#updateEmpty();
        this.#say(`Создано поле «${field.name}»`);
    }

    remove(ids) {
        const set = new Set(ids);
        this.fields = this.fields.filter(f => !set.has(f.id));
        this.#save();
        ids.forEach(id => {
            const block = this.list.querySelector(`.gen-item[data-id="${id}"]`);
            if (!block) return;
            block.classList.add('gen-item--removing');
            block.addEventListener('animationend', () => { block.remove(); this.#updateEmpty(); }, { once: true });
        });
        this.#say(`Удалено элементов: ${ids.length}`);
    }

    #onSettingChange(e) {
        const input = e.target;
        const attr = input.dataset.attr;
        if (!attr) return;
        const block = input.closest('.gen-item');
        const field = this.fields.find(f => f.id === Number(block.dataset.id));
        field[attr] = input.type === 'checkbox' ? input.checked : input.value;
        this.#save();
        this.#apply(block, field);
    }

    render() {
        this.list.innerHTML = '';
        this.fields.forEach(f => this.list.append(this.#createBlock(f)));
        this.#updateEmpty();
    }

    #createBlock(field) {
        const block = document.createElement('div');
        block.className = 'gen-item';
        block.dataset.id = field.id;
        const uid = `gen-${field.id}`;

        block.innerHTML = `
            <div class="gen-item__head">
                <label class="gen-item__select">
                    <input type="checkbox" class="gen-select" data-id="${field.id}"> Выбрать
                </label>
                <span class="gen-item__title">Элемент №${field.id}</span>
                <button type="button" class="btn btn-danger gen-item__remove" data-action="remove" data-id="${field.id}"
                    aria-label="Удалить элемент ${field.id}">✖ Удалить</button>
            </div>
            <div class="gen-item__preview">
                <label for="${uid}-el" class="gen-item__preview-label"></label>
                <input type="date" id="${uid}-el" class="gen-item__element">
            </div>
            <fieldset class="gen-item__settings">
                <legend>Атрибуты</legend>
                <label>name <input type="text" data-attr="name" maxlength="40"></label>
                <label>min <input type="date" data-attr="min"></label>
                <label>max <input type="date" data-attr="max"></label>
                <label>value <input type="date" data-attr="value"></label>
                <label class="gen-flag"><input type="checkbox" data-attr="required"> required</label>
                <label class="gen-flag"><input type="checkbox" data-attr="readonly"> readonly</label>
            </fieldset>
            <code class="gen-item__code"></code>
            <p class="gen-item__warning" hidden></p>`;

        block.querySelectorAll('[data-attr]').forEach(inp => {
            const v = field[inp.dataset.attr];
            if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v ?? '';
        });
        this.#apply(block, field);
        return block;
    }

    #apply(block, field) {
        const el = block.querySelector('.gen-item__element');
        const setOrRemove = (name, value) => (value ? el.setAttribute(name, value) : el.removeAttribute(name));

        setOrRemove('name', field.name.trim());
        setOrRemove('min', field.min);
        setOrRemove('max', field.max);
        el.value = field.value || '';
        setOrRemove('value', field.value);
        el.required = !!field.required;
        el.readOnly = !!field.readonly;

        block.querySelector('.gen-item__preview-label').textContent =
            `${field.name || '(без имени)'}${field.required ? ' *' : ''}`;

        const attrs = [`type="date"`];
        if (field.name) attrs.push(`name="${field.name}"`);
        if (field.min) attrs.push(`min="${field.min}"`);
        if (field.max) attrs.push(`max="${field.max}"`);
        if (field.value) attrs.push(`value="${field.value}"`);
        if (field.required) attrs.push('required');
        if (field.readonly) attrs.push('readonly');
        block.querySelector('.gen-item__code').textContent = `<input ${attrs.join(' ')}>`;

        const warn = block.querySelector('.gen-item__warning');
        const problems = [];
        if (field.min && field.max && field.min > field.max) problems.push('min больше max');
        if (field.value && field.min && field.value < field.min) problems.push('value меньше min');
        if (field.value && field.max && field.value > field.max) problems.push('value больше max');
        warn.hidden = !problems.length;
        warn.textContent = problems.length ? '⚠ ' + problems.join(', ') : '';
    }

    #updateEmpty() {
        this.root.querySelector('#gen-empty').hidden = this.list.children.length > 0;
        this.root.querySelector('#gen-count').textContent = this.fields.length;
    }

    #say(text, isError = false) {
        this.status.textContent = text;
        this.status.classList.toggle('is-error', isError);
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('date-generator');
    if (root) new DateFieldGenerator(root);
});
