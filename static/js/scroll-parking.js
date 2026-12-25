'use strict';


const CAR_KEYFRAMES = [
    { p: 0.00, x: -120, y: 478, a: 0 },
    { p: 0.15, x: 130, y: 478, a: 0 },     
    { p: 0.27, x: 130, y: 478, a: 0 },     
    { p: 0.50, x: 850, y: 478, a: 0 },     
    { p: 0.62, x: 800, y: 450, a: 28 },    
    { p: 0.72, x: 760, y: 395, a: 70 },
    { p: 0.80, x: 750, y: 335, a: 90 },
    { p: 0.92, x: 750, y: 186, a: 90 },    
    { p: 1.00, x: 750, y: 186, a: 90 },
];

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);                       // плавный старт и остановка
const range = (p, from, to) => clamp((p - from) / (to - from)); // локальный прогресс отрезка

function carStateAt(p) {
    for (let i = 1; i < CAR_KEYFRAMES.length; i++) {
        const k0 = CAR_KEYFRAMES[i - 1], k1 = CAR_KEYFRAMES[i];
        if (p <= k1.p) {
            const t = smooth(range(p, k0.p, k1.p));
            return { x: lerp(k0.x, k1.x, t), y: lerp(k0.y, k1.y, t), a: lerp(k0.a, k1.a, t) };
        }
    }
    const last = CAR_KEYFRAMES[CAR_KEYFRAMES.length - 1];
    return { x: last.x, y: last.y, a: last.a };
}

class ScrollParking {
    constructor(section) {
        this.section = section;
        this.$ = id => document.getElementById(id);
        this.car = this.$('my-car');
        this.arm = this.$('barrier-arm');
        this.steps = [...section.querySelectorAll('#park-steps li')];

        const onScroll = () => this.update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        this.update();
    }

    // Прогресс прокрутки секции: 0 — верх секции у верха экрана, 1 — секция прокручена
    progress() {
        const rect = this.section.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        return total > 0 ? clamp(-rect.top / total) : 0;
    }

    update() {
        const p = this.progress();
        const s = carStateAt(p);
        this.car.setAttribute('transform', `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.a.toFixed(1)})`);

        const open = range(p, 0.15, 0.25) - range(p, 0.40, 0.48);
        this.arm.setAttribute('transform', `rotate(${(smooth(clamp(open)) * 90).toFixed(1)})`);

        const reversing = p > 0.5 && p < 0.92;
        const braking = (p > 0.13 && p < 0.27) || (p >= 0.9);
        const blinking = p > 0.4 && p < 0.62;
        this.car.classList.toggle('is-reversing', reversing);
        this.car.classList.toggle('is-braking', braking && !reversing);
        this.car.classList.toggle('is-blinking', blinking);

        const parked = p >= 0.92;
        this.$('target-spot').classList.toggle('is-taken', parked);
        this.$('spot-lamp').classList.toggle('is-taken', p >= 0.8);
        this.$('park-done').classList.toggle('is-visible', parked);
        this.$('park-sign').setAttribute('transform',
            `translate(190 330) scale(${(1 + 0.25 * Math.sin(range(p, 0, 0.15) * Math.PI)).toFixed(3)})`);

        this.steps.forEach(li => {
            const active = p >= Number(li.dataset.from) && p < Number(li.dataset.to);
            li.classList.toggle('is-active', active);
            li.classList.toggle('is-done', p >= Number(li.dataset.to));
        });
        this.$('park-progress').style.width = (p * 100).toFixed(1) + '%';
    }
}


function initReveal() {
    const rows = document.querySelectorAll('.reveal-row');
    if (!('IntersectionObserver' in window)) {
        rows.forEach(r => r.classList.add('is-visible'));
        return;
    }
    const io = new IntersectionObserver((entries) => {
        entries.forEach(e => e.target.classList.toggle('is-visible', e.isIntersecting));
    }, { threshold: 0.25 });
    rows.forEach(r => io.observe(r));
}


function initMeter() {
    const btn = document.getElementById('meter-pay');
    if (!btn) return;
    const coin = document.getElementById('meter-coin');
    const out = document.getElementById('meter-minutes');
    let minutes = 0;

    function animateNumber(from, to, duration) {
        const start = performance.now();
        requestAnimationFrame(function frame(now) {
            const t = clamp((now - start) / duration);
            out.textContent = Math.round(lerp(from, to, smooth(t)));
            if (t < 1) requestAnimationFrame(frame);
        });
    }

    btn.addEventListener('click', () => {
        btn.disabled = true;
        const flight = coin.animate([
            { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
            { transform: 'translate(90px, -90px) rotate(360deg) scale(1.1)', opacity: 1, offset: 0.5 },
            { transform: 'translate(190px, -10px) rotate(720deg) scale(0.6)', opacity: 1, offset: 0.85 },
            { transform: 'translate(200px, 20px) rotate(810deg) scale(0.2)', opacity: 0 },
        ], { duration: 1100, easing: 'cubic-bezier(.4,.1,.3,1)' });

        flight.finished.then(() => {
            const from = minutes;
            minutes += 30;
            animateNumber(from, minutes, 700);
            document.querySelector('.meter__box').animate(
                [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
                { duration: 300 });
            btn.disabled = false;
        });
    });
}


document.addEventListener('DOMContentLoaded', () => {
    const section = document.getElementById('park-scroll');
    if (section) new ScrollParking(section);
    initReveal();
    initMeter();
});
