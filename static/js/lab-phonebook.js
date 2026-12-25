'use strict';



const PhonebookUtils = {
    capitalize(s) {
        s = String(s).trim().toLowerCase();
        return s.replace(/(^|-)([a-zа-яё])/g, (m, d, ch) => d + ch.toUpperCase());
    },
    normalizeInitials(s) {
        const letters = String(s).replace(/[^A-Za-zА-Яа-яЁё]/g, '').toUpperCase();
        return letters.split('').map(ch => ch + '.').join('');
    },
    PHONE_RE: /^(\+375\s?(\(\d{2}\)|\d{2})|8\s?(\(0\d{2}\)|0\d{2}))\s?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/,
    esc(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
};

const SAMPLE_EMPLOYEES = [
    ['Иванов', 'И.И.', '+375 (29) 101-20-30', 'Администрация'],
    ['Иванов', 'П.С.', '+375 (33) 111-22-33', 'Охрана'],
    ['Кузнецова', 'А.В.', '+375 (44) 202-30-40', 'Бухгалтерия'],
    ['Петров', 'Д.О.', '+375 (29) 303-40-50', 'Администрация'],
    ['Соколова', 'М.А.', '+375 (25) 404-50-60', 'Клиентский отдел'],
    ['Новиков', 'А.И.', '+375 (33) 505-60-70', 'Охрана'],
    ['Волков', 'Н.А.', '+375 (44) 707-80-90', 'Техническая служба'],
    ['Иванов', 'И.И.', '+375 (29) 999-88-77', 'Мойка'],
];



function PersonProto(surname, initials) {
    this.surname = surname;
    this.initials = initials;
}

Object.defineProperty(PersonProto.prototype, 'surname', {
    get: function () { return this._surname; },
    set: function (value) {
        const v = PhonebookUtils.capitalize(value);
        if (!/^[A-Za-zА-Яа-яЁё-]{2,30}$/.test(v)) throw new Error('Фамилия должна содержать только буквы (2–30)');
        this._surname = v;
    },
    enumerable: true,
});
Object.defineProperty(PersonProto.prototype, 'initials', {
    get: function () { return this._initials; },
    set: function (value) {
        const v = PhonebookUtils.normalizeInitials(value);
        if (v.length < 2 || v.length > 6) throw new Error('Инициалы: 1–3 буквы, например И.И.');
        this._initials = v;
    },
    enumerable: true,
});

PersonProto.prototype.getFullName = function () {
    return this.surname + ' ' + this.initials;
};

PersonProto.prototype.matches = function (surname, initials) {
    return this.surname.toLowerCase() === PhonebookUtils.capitalize(surname).toLowerCase() &&
        this.initials === PhonebookUtils.normalizeInitials(initials);
};

PersonProto.prototype.toHTML = function () {
    return '<td>' + PhonebookUtils.esc(this.surname) + '</td><td>' + PhonebookUtils.esc(this.initials) + '</td>';
};

PersonProto.prototype.toString = function () {
    return this.getFullName();
};

PersonProto.addFromForm = function (form, list) {
    const obj = new this(form.elements.surname.value, form.elements.initials.value);
    list.push(obj);
    return obj;
};

PersonProto.renderAll = function (list, container) {
    const head = '<tr><th>№</th><th>Фамилия</th><th>Инициалы</th></tr>';
    const rows = list.map((p, i) => '<tr><td>' + (i + 1) + '</td>' + p.toHTML() + '</tr>').join('');
    container.innerHTML = '<table class="phonebook__table"><caption>Все записи (' + list.length + ')</caption>' +
        '<thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
};

PersonProto.renderResult = function (container, html, isError) {
    container.innerHTML = html;
    container.classList.toggle('is-error', !!isError);
};


function EmployeeProto(surname, initials, phone, department) {
    PersonProto.call(this, surname, initials);   
    this.phone = phone;
    this.department = department;
}

// наследование
EmployeeProto.prototype = Object.create(PersonProto.prototype);
EmployeeProto.prototype.constructor = EmployeeProto;   // восстанавливаем constructor
Object.setPrototypeOf(EmployeeProto, PersonProto);     // наследуем «статические» методы

Object.defineProperty(EmployeeProto.prototype, 'phone', {
    get: function () { return this._phone; },
    set: function (value) {
        const v = String(value).trim();
        if (!PhonebookUtils.PHONE_RE.test(v)) throw new Error('Телефон в формате +375 (29) 111-22-33 или 80291112233');
        this._phone = v;
    },
    enumerable: true,
});
Object.defineProperty(EmployeeProto.prototype, 'department', {
    get: function () { return this._department; },
    set: function (value) {
        const v = String(value).trim();
        if (!v) throw new Error('Укажите отдел');
        this._department = v;
    },
    enumerable: true,
});

EmployeeProto.prototype.getFullName = function () {
    return PersonProto.prototype.getFullName.call(this) + ' (' + this.department + ')';
};

EmployeeProto.prototype.toHTML = function () {
    return PersonProto.prototype.toHTML.call(this) +
        '<td>' + PhonebookUtils.esc(this.phone) + '</td><td>' + PhonebookUtils.esc(this.department) + '</td>';
};

EmployeeProto.addFromForm = function (form, list) {
    const els = form.elements;
    const obj = new EmployeeProto(els.surname.value, els.initials.value, els.phone.value, els.department.value);
    list.push(obj);
    return obj;
};

EmployeeProto.renderAll = function (list, container) {
    const head = '<tr><th>№</th><th>Фамилия</th><th>Инициалы</th><th>Телефон</th><th>Отдел</th></tr>';
    const rows = list.map((e, i) => '<tr><td>' + (i + 1) + '</td>' + e.toHTML() + '</tr>').join('');
    container.innerHTML = '<table class="phonebook__table"><caption>Справочник (' + list.length + ' записей)</caption>' +
        '<thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
};

EmployeeProto.findPhone = function (list, surname, initials) {
    return list.filter(e => e.matches(surname, initials));
};

EmployeeProto.renderResult = function (container, list, surname, initials) {
    const found = EmployeeProto.findPhone(list, surname, initials);
    const who = PhonebookUtils.esc(PhonebookUtils.capitalize(surname) + ' ' + PhonebookUtils.normalizeInitials(initials));
    if (!found.length) {
        PersonProto.renderResult.call(this, container, 'Сотрудник <strong>' + who + '</strong> не найден', true);
        return found;
    }
    const items = found.map(e => '<li>📞 <strong>' + PhonebookUtils.esc(e.phone) + '</strong> — ' +
        PhonebookUtils.esc(e.department) + '</li>').join('');
    PersonProto.renderResult.call(this, container,
        'Телефон' + (found.length > 1 ? 'ы' : '') + ' сотрудника <strong>' + who + '</strong>:<ul>' + items + '</ul>');
    return found;
};




class Person {
    #surname;
    #initials;

    constructor(surname, initials) {
        this.surname = surname;
        this.initials = initials;
    }

    get surname() { return this.#surname; }
    set surname(value) {
        const v = PhonebookUtils.capitalize(value);
        if (!/^[A-Za-zА-Яа-яЁё-]{2,30}$/.test(v)) throw new Error('Фамилия должна содержать только буквы (2–30)');
        this.#surname = v;
    }

    get initials() { return this.#initials; }
    set initials(value) {
        const v = PhonebookUtils.normalizeInitials(value);
        if (v.length < 2 || v.length > 6) throw new Error('Инициалы: 1–3 буквы, например И.И.');
        this.#initials = v;
    }

    getFullName() {
        return `${this.surname} ${this.initials}`;
    }

    matches(surname, initials) {
        return this.surname.toLowerCase() === PhonebookUtils.capitalize(surname).toLowerCase() &&
            this.initials === PhonebookUtils.normalizeInitials(initials);
    }

    toHTML() {
        return `<td>${PhonebookUtils.esc(this.surname)}</td><td>${PhonebookUtils.esc(this.initials)}</td>`;
    }

    toString() {
        return this.getFullName();
    }

    static addFromForm(form, list) {
        const obj = new this(form.elements.surname.value, form.elements.initials.value);
        list.push(obj);
        return obj;
    }

    static renderAll(list, container) {
        const rows = list.map((p, i) => `<tr><td>${i + 1}</td>${p.toHTML()}</tr>`).join('');
        container.innerHTML = `<table class="phonebook__table"><caption>Все записи (${list.length})</caption>
            <thead><tr><th>№</th><th>Фамилия</th><th>Инициалы</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    static renderResult(container, html, isError = false) {
        container.innerHTML = html;
        container.classList.toggle('is-error', isError);
    }
}


class Employee extends Person {
    #phone;
    #department;

    constructor(surname, initials, phone, department) {
        super(surname, initials);
        this.phone = phone;
        this.department = department;
    }

    get phone() { return this.#phone; }
    set phone(value) {
        const v = String(value).trim();
        if (!PhonebookUtils.PHONE_RE.test(v)) throw new Error('Телефон в формате +375 (29) 111-22-33 или 80291112233');
        this.#phone = v;
    }

    get department() { return this.#department; }
    set department(value) {
        const v = String(value).trim();
        if (!v) throw new Error('Укажите отдел');
        this.#department = v;
    }

    getFullName() {
        return `${super.getFullName()} (${this.department})`;
    }

    toHTML() {
        return `${super.toHTML()}<td>${PhonebookUtils.esc(this.phone)}</td><td>${PhonebookUtils.esc(this.department)}</td>`;
    }

    static addFromForm(form, list) {
        const { surname, initials, phone, department } = form.elements;
        const obj = new Employee(surname.value, initials.value, phone.value, department.value);
        list.push(obj);
        return obj;
    }

    static renderAll(list, container) {
        const rows = list.map((e, i) => `<tr><td>${i + 1}</td>${e.toHTML()}</tr>`).join('');
        container.innerHTML = `<table class="phonebook__table"><caption>Справочник (${list.length} записей)</caption>
            <thead><tr><th>№</th><th>Фамилия</th><th>Инициалы</th><th>Телефон</th><th>Отдел</th></tr></thead>
            <tbody>${rows}</tbody></table>`;
    }

    static findPhone(list, surname, initials) {
        return list.filter(e => e.matches(surname, initials));
    }

    static renderResult(container, list, surname, initials) {
        const found = Employee.findPhone(list, surname, initials);
        const who = PhonebookUtils.esc(`${PhonebookUtils.capitalize(surname)} ${PhonebookUtils.normalizeInitials(initials)}`);
        if (!found.length) {
            super.renderResult(container, `Сотрудник <strong>${who}</strong> не найден`, true);
            return found;
        }
        const items = found.map(e =>
            `<li>📞 <strong>${PhonebookUtils.esc(e.phone)}</strong> — ${PhonebookUtils.esc(e.department)}</li>`).join('');
        super.renderResult(container,
            `Телефон${found.length > 1 ? 'ы' : ''} сотрудника <strong>${who}</strong>:<ul>${items}</ul>`);
        return found;
    }
}



function initPhonebook(panel, EmployeeType) {
    const list = SAMPLE_EMPLOYEES.map(args => new EmployeeType(...args));
    const listBox = panel.querySelector('[data-role="list"]');
    const addForm = panel.querySelector('[data-role="add"]');
    const addMsg = panel.querySelector('[data-role="add-msg"]');
    const searchForm = panel.querySelector('[data-role="search"]');
    const resultBox = panel.querySelector('[data-role="result"]');

    EmployeeType.renderAll(list, listBox);

    addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        try {
            const emp = EmployeeType.addFromForm(addForm, list);
            EmployeeType.renderAll(list, listBox);
            addMsg.textContent = `Добавлен: ${emp.getFullName()}`;
            addMsg.classList.remove('is-error');
            addForm.reset();
        } catch (err) {
            addMsg.textContent = err.message;
            addMsg.classList.add('is-error');
        }
    });

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const { surname, initials } = searchForm.elements;
        EmployeeType.renderResult(resultBox, list, surname.value, initials.value);
    });
}


document.addEventListener('DOMContentLoaded', () => {
    const proto = document.querySelector('.phonebook[data-impl="proto"]');
    const cls = document.querySelector('.phonebook[data-impl="class"]');
    if (proto) initPhonebook(proto, EmployeeProto);
    if (cls) initPhonebook(cls, Employee);

    const tabs = document.querySelectorAll('.lab-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
        tabs.forEach(t => {
            const active = t === tab;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', String(active));
            document.querySelector(`.phonebook[data-impl="${t.dataset.tab}"]`).hidden = !active;
        });
    }));
});

if (typeof module !== 'undefined') module.exports = { PersonProto, EmployeeProto, Person, Employee };
