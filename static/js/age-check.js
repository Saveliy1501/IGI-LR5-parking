'use strict';


const AgeCheck = {
    STORAGE_KEY: 'birthdate',
    WEEKDAYS: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
    WEEKDAYS_ON: ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'],

    calcAge(birth, today = new Date()) {
        let age = today.getFullYear() - birth.getFullYear();
        const notYet = today.getMonth() < birth.getMonth() ||
            (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
        if (notYet) age--;
        return age;
    },

    yearsWord(n) {
        const n10 = n % 10, n100 = n % 100;
        if (n10 === 1 && n100 !== 11) return 'год';
        if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return 'года';
        return 'лет';
    },

    parse(value) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
        if (!m) return null;
        const d = new Date(+m[1], +m[2] - 1, +m[3]);
        return d.getMonth() === +m[2] - 1 ? d : null;
    },

   
    check(value) {
        const birth = this.parse(value);
        const today = new Date();
        if (!birth) return { ok: false, message: 'Введите корректную дату рождения.' };
        if (birth > today) return { ok: false, message: 'Дата рождения не может быть в будущем.' };
        const age = this.calcAge(birth, today);
        if (age > 120) return { ok: false, message: 'Проверьте год рождения.' };

        const weekday = this.WEEKDAYS[birth.getDay()];
        const adult = age >= 18;
        const message = adult
            ? `Вам ${age} ${this.yearsWord(age)}. Вы родились ${this.WEEKDAYS_ON[birth.getDay()]}. Добро пожаловать!`
            : `Вам ${age} ${this.yearsWord(age)}. Для использования сайта необходимо разрешение родителей.`;
        return { ok: true, adult, age, weekday, message };
    },

    open() {
        const dialog = document.getElementById('age-dialog');
        if (!dialog) return;
        document.getElementById('age-result').textContent = '';
        try {
            const saved = localStorage.getItem(this.STORAGE_KEY);
            if (saved) document.getElementById('age-birthdate').value = saved;
        } catch (e) { /* ignore */ }
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
    },

    close() {
        const dialog = document.getElementById('age-dialog');
        if (dialog.close) dialog.close(); else dialog.removeAttribute('open');
    },

    init() {
        const form = document.getElementById('age-form');
        if (!form) return;
        const input = document.getElementById('age-birthdate');
        const result = document.getElementById('age-result');

        // ограничение: нельзя выбрать дату из будущего
        input.max = new Date().toISOString().slice(0, 10);

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const res = this.check(input.value);
            result.textContent = res.message;
            result.className = 'age-result ' + (res.ok ? (res.adult ? 'age-result--ok' : 'age-result--warn') : 'age-result--error');
            if (!res.ok) return;
            try { localStorage.setItem(this.STORAGE_KEY, input.value); } catch (err) { /* ignore */ }
            if (!res.adult) {
                alert('Вы несовершеннолетний пользователь. Для использования сайта AutoCar необходимо разрешение родителей!');
            }
        });

        document.getElementById('age-close').addEventListener('click', () => {
            try { sessionStorage.setItem('ageDialogSkipped', '1'); } catch (err) { /* ignore */ }
            this.close();
        });

        let known = false;
        try {
            known = !!localStorage.getItem(this.STORAGE_KEY) || !!sessionStorage.getItem('ageDialogSkipped');
        } catch (err) { known = true; }
        if (!known) setTimeout(() => this.open(), 600);

        document.querySelectorAll('[data-open-age-check]').forEach(btn =>
            btn.addEventListener('click', () => this.open()));
    },
};

document.addEventListener('DOMContentLoaded', () => AgeCheck.init());
