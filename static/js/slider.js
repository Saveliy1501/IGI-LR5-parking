'use strict';


class Slider {
    static DEFAULTS = {
        loop: true,            
        navs: true,            
        pags: true,            
        auto: true,           
        stopMouseHover: true,  
        delay: 5,        
    };

    #root;
    #track;
    #slides;
    #index = 0;
    #timer = null;
    #hovered = false;
    #ui = {};

    /**
     * @param {HTMLElement|string} root — контейнер слайдера или селектор
     * @param {object} options — параметры (см. DEFAULTS)
     */
    constructor(root, options = {}) {
        this.#root = typeof root === 'string' ? document.querySelector(root) : root;
        if (!this.#root) throw new Error('Slider: контейнер не найден');

        this.#slides = Array.from(this.#root.querySelectorAll('.slider__slide'));
        this.options = Slider.normalize({ ...Slider.DEFAULTS, ...options });

        this.#build();
        this.#bindEvents();
        this.#render();
        this.#restartAuto();
    }

    static normalize(opts) {
        const delay = Number(opts.delay);
        return {
            loop: Boolean(opts.loop),
            navs: Boolean(opts.navs),
            pags: Boolean(opts.pags),
            auto: Boolean(opts.auto),
            stopMouseHover: Boolean(opts.stopMouseHover),
            delay: Number.isFinite(delay) && delay > 0 ? delay : Slider.DEFAULTS.delay,
        };
    }

    get index() { return this.#index; }
    get count() { return this.#slides.length; }

    #build() {
        this.#root.classList.add('slider');

        this.#track = document.createElement('div');
        this.#track.className = 'slider__track';
        this.#slides.forEach(slide => this.#track.append(slide));
        const viewport = document.createElement('div');
        viewport.className = 'slider__viewport';
        viewport.append(this.#track);
        this.#root.prepend(viewport);

        this.#ui.prev = this.#makeButton('slider__nav slider__nav--prev', '‹', 'Предыдущий слайд');
        this.#ui.next = this.#makeButton('slider__nav slider__nav--next', '›', 'Следующий слайд');
        this.#root.append(this.#ui.prev, this.#ui.next);

        this.#ui.counter = document.createElement('div');
        this.#ui.counter.className = 'slider__counter';
        this.#ui.counter.setAttribute('aria-live', 'polite');
        this.#root.append(this.#ui.counter);

        this.#ui.pags = document.createElement('div');
        this.#ui.pags.className = 'slider__pags';
        this.#ui.dots = this.#slides.map((_, i) => {
            const dot = this.#makeButton('slider__dot', '', `Слайд ${i + 1}`);
            dot.dataset.index = i;
            this.#ui.pags.append(dot);
            return dot;
        });
        this.#root.append(this.#ui.pags);
    }

    #makeButton(className, text, label) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.textContent = text;
        btn.setAttribute('aria-label', label);
        return btn;
    }

    #bindEvents() {
        this.#ui.prev.addEventListener('click', () => { this.prev(); this.#restartAuto(); });
        this.#ui.next.addEventListener('click', () => { this.next(); this.#restartAuto(); });

        this.#ui.pags.addEventListener('click', (e) => {
            const dot = e.target.closest('.slider__dot');
            if (!dot) return;
            this.goTo(Number(dot.dataset.index));
            this.#restartAuto();
        });

        this.#root.addEventListener('mouseenter', () => {
            this.#hovered = true;
            if (this.options.auto && this.options.stopMouseHover) this.#stopAuto();
        });
        this.#root.addEventListener('mouseleave', () => {
            this.#hovered = false;
            this.#restartAuto();
        });

        // клавиатура
        this.#root.tabIndex = 0;
        this.#root.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') { this.prev(); this.#restartAuto(); }
            if (e.key === 'ArrowRight') { this.next(); this.#restartAuto(); }
        });

        // свайпы на телефоне
        let startX = null;
        this.#root.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
        this.#root.addEventListener('touchend', (e) => {
            if (startX === null) return;
            const dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 40) { dx < 0 ? this.next() : this.prev(); this.#restartAuto(); }
            startX = null;
        });

        document.addEventListener('visibilitychange', () => {
            document.hidden ? this.#stopAuto() : this.#restartAuto();
        });
    }

    goTo(index) {
        const last = this.count - 1;
        if (index > last) index = this.options.loop ? 0 : last;
        if (index < 0) index = this.options.loop ? last : 0;
        this.#index = index;
        this.#render();
    }

    next() {
        if (!this.options.loop && this.#index === this.count - 1) return false;
        this.goTo(this.#index + 1);
        return true;
    }

    prev() {
        if (!this.options.loop && this.#index === 0) return false;
        this.goTo(this.#index - 1);
        return true;
    }

    #stopAuto() {
        clearTimeout(this.#timer);
        this.#timer = null;
    }

    #restartAuto() {
        this.#stopAuto();
        if (!this.options.auto || document.hidden) return;
        if (this.#hovered && this.options.stopMouseHover) return;
        this.#timer = setTimeout(() => {
            if (this.next()) this.#restartAuto();
        }, this.options.delay * 1000);
    }

    setOptions(options) {
        this.options = Slider.normalize({ ...this.options, ...options });
        this.#render();
        this.#restartAuto();
    }

    #render() {
        const { navs, pags, loop } = this.options;
        this.#track.style.transform = `translateX(-${this.#index * 100}%)`;

        this.#slides.forEach((slide, i) => {
            const active = i === this.#index;
            slide.classList.toggle('is-active', active);
            slide.setAttribute('aria-hidden', String(!active));
            slide.tabIndex = active ? 0 : -1;
        });

        this.#ui.counter.textContent = `${this.#index + 1}/${this.count}`;

        this.#ui.prev.hidden = !navs;
        this.#ui.next.hidden = !navs;
        this.#ui.prev.disabled = !loop && this.#index === 0;
        this.#ui.next.disabled = !loop && this.#index === this.count - 1;

        this.#ui.pags.hidden = !pags;
        this.#ui.dots.forEach((dot, i) => {
            dot.classList.toggle('is-active', i === this.#index);
            dot.setAttribute('aria-current', i === this.#index ? 'true' : 'false');
        });
    }
}


class SliderSettingsForm {
    constructor(form, slider) {
        this.form = form;
        this.slider = slider;
        this.status = form.querySelector('.slider-admin__status');
        this.fill(slider.options);

        form.addEventListener('input', () => this.slider.setOptions(this.read()));
        form.addEventListener('submit', (e) => { e.preventDefault(); this.save(); });
    }

    fill(opts) {
        const els = this.form.elements;
        els.delay.value = opts.delay;
        ['loop', 'navs', 'pags', 'auto', 'stopMouseHover'].forEach(k => { els[k].checked = opts[k]; });
    }

    read() {
        const els = this.form.elements;
        return {
            delay: Number(els.delay.value),
            loop: els.loop.checked,
            navs: els.navs.checked,
            pags: els.pags.checked,
            auto: els.auto.checked,
            stopMouseHover: els.stopMouseHover.checked,
        };
    }

    save() {
        const data = this.read();
        if (!(data.delay >= 1 && data.delay <= 60)) {
            this.showStatus('Задержка должна быть от 1 до 60 секунд', true);
            return;
        }
        Preloader.run(() =>
            fetch(this.form.action, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': this.form.elements.csrfmiddlewaretoken?.value || getCookie('csrftoken'),
                },
                body: JSON.stringify(data),
            })
                .then(r => r.json().then(body => ({ ok: r.ok, body })))
                .then(({ ok, body }) => {
                    if (!ok) throw new Error(body.error || 'Ошибка сохранения');
                    this.slider.setOptions(body);
                    this.showStatus(`Сохранено: смена слайда каждые ${body.delay} с`);
                })
                .catch(err => this.showStatus(err.message, true))
        );
    }

    showStatus(text, isError = false) {
        this.status.textContent = text;
        this.status.classList.toggle('is-error', isError);
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('main-slider');
    if (!root) return;

    let options = {};
    const settingsEl = document.getElementById('slider-settings-data');
    if (settingsEl) options = JSON.parse(settingsEl.textContent);

    const slider = new Slider(root, options);
    window.mainSlider = slider;   

    const form = document.getElementById('slider-admin-form');
    if (form) new SliderSettingsForm(form, slider);
});
