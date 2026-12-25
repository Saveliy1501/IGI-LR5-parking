'use strict';


const SafePreloader = {
    show() {
        if (typeof Preloader !== 'undefined' && Preloader && typeof Preloader.show === 'function') {
            Preloader.show();
        }
    },
    hide() {
        if (typeof Preloader !== 'undefined' && Preloader && typeof Preloader.hide === 'function') {
            Preloader.hide();
        }
    }
};


function safeEscapeHtml(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const AUTOCAR_COORDS = { lat: 53.9045, lon: 27.5615 };   

function haversine(a, b) {
    const R = 6371;
    const rad = d => d * Math.PI / 180;
    const dLat = rad(b.lat - a.lat);
    const dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

function initGeolocation() {
    const btn = document.getElementById('geo-btn');
    const out = document.getElementById('geo-out');
    if (!btn || !out) return;

    btn.addEventListener('click', () => {
        if (!('geolocation' in navigator)) {
            out.textContent = 'Геолокация не поддерживается браузером.';
            return;
        }

        if (!window.isSecureContext) {
            out.textContent = 'Геолокация работает только на HTTPS или localhost. Откройте сайт через http://localhost:8000 (не по IP).';
            return;
        }

        out.textContent = 'Определяем местоположение…';
        SafePreloader.show();

        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            SafePreloader.hide();
        };

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                finish();
                const me = { lat: pos.coords.latitude, lon: pos.coords.longitude };
                const km = haversine(me, AUTOCAR_COORDS);
                const map = `https://www.openstreetmap.org/directions?route=${me.lat}%2C${me.lon}%3B${AUTOCAR_COORDS.lat}%2C${AUTOCAR_COORDS.lon}`;
                out.innerHTML = `
                    <p>Широта: <strong>${me.lat.toFixed(5)}</strong>, долгота: <strong>${me.lon.toFixed(5)}</strong>
                        (точность ±${Math.round(pos.coords.accuracy)} м)</p>
                    <p>До автостоянки AutoCar: <strong>${km < 1 ? Math.round(km * 1000) + ' м' : km.toFixed(1) + ' км'}</strong></p>
                    <p><a href="${map}" target="_blank" rel="noopener">Построить маршрут на карте</a></p>`;
            },
            (err) => {
                finish();
                const reasons = {
                    1: 'доступ запрещён пользователем (разрешите геолокацию в настройках сайта)',
                    2: 'позиция недоступна (обычно: небезопасный контекст, нет GPS/Wi-Fi или исчерпана квота провайдера геолокации)',
                    3: 'превышено время ожидания'
                };
                let msg = `Ошибка: ${reasons[err.code] || err.message}`;
                if (err.code === 2) {
                    msg += ' Попробуйте: открыть через localhost, включить Wi-Fi/GPS или использовать Firefox.';
                }
                out.textContent = msg;
            },
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
        );
    });
}

/* ---------- Синтез речи ---------- */
function initSpeech() {
    const play = document.getElementById('speech-play');
    const stop = document.getElementById('speech-stop');
    if (!play || !stop) return;

    const out = document.getElementById('speech-out');
    const select = document.getElementById('speech-voice');
    const rate = document.getElementById('speech-rate');
    const rateVal = document.getElementById('speech-rate-val');
    const textArea = document.getElementById('speech-text');

    if (!('speechSynthesis' in window)) {
        out.textContent = 'Синтез речи не поддерживается браузером.';
        play.disabled = true;
        stop.disabled = true;
        return;
    }

    let voices = [];

    const fillVoices = () => {
        voices = speechSynthesis.getVoices() || [];
        voices.sort((a, b) =>
            (Number(b.lang.startsWith('ru')) - Number(a.lang.startsWith('ru'))) ||
            a.name.localeCompare(b.name)
        );

        if (!voices.length) {
            select.innerHTML = '<option value="">Голос по умолчанию</option>';
            return;
        }

        select.innerHTML = voices.map((v, i) =>
            `<option value="${i}">${safeEscapeHtml(v.name)} (${v.lang})</option>`
        ).join('');

        const ruIndex = voices.findIndex(v => v.lang.startsWith('ru'));
        if (ruIndex >= 0) select.value = String(ruIndex);
    };

    fillVoices();
    if (typeof speechSynthesis.addEventListener === 'function') {
        speechSynthesis.addEventListener('voiceschanged', fillVoices);
    } else {
        speechSynthesis.onvoiceschanged = fillVoices;
    }

    if (rate && rateVal) {
        rate.addEventListener('input', () => { rateVal.textContent = rate.value; });
    }

    play.addEventListener('click', () => {
        const text = (textArea?.value || '').trim();
        if (!text) {
            out.textContent = 'Введите текст.';
            return;
        }

        speechSynthesis.cancel();

        if (!voices.length) fillVoices();

        const u = new SpeechSynthesisUtterance(text);

      
        const selectedIndex = select.value !== '' ? Number(select.value) : -1;
        const selectedVoice = voices[selectedIndex];

        if (selectedVoice) {
            u.voice = selectedVoice;
            u.lang = selectedVoice.lang;
        } else {
            const ruVoice = voices.find(v => v.lang.startsWith('ru'));
            if (ruVoice) {
                u.voice = ruVoice;
                u.lang = ruVoice.lang;
            } else if (voices.length) {
                u.voice = voices[0];
                u.lang = voices[0].lang;
                out.textContent = 'Русский голос не найден — используется голос по умолчанию.';
            } else {
                u.lang = navigator.language || 'en-US';
            }
        }

        u.rate = Number(rate?.value) || 1;
        u.pitch = 1;
        u.volume = 1;

        u.onstart = () => { out.textContent = '🔊 Говорю…'; };
        u.onend = () => { out.textContent = '✔ Готово'; };
        u.onerror = (e) => {
            const reason = e.error || 'unknown';
            if (reason === 'canceled' || reason === 'interrupted') {
                out.textContent = 'Остановлено.';
            } else if (reason === 'synthesis-failed') {
                out.textContent = 'Ошибка синтеза: для выбранного языка нет голоса. Выберите другой голос в списке или установите голосовой пакет в системе.';
            } else {
                out.textContent = 'Ошибка синтеза: ' + reason;
            }
        };

        u.onboundary = (e) => {
            if (e.name !== 'word') return;
            const rest = text.slice(e.charIndex);
            const word = rest.split(/\s/)[0];
            if (word) out.textContent = '🔊 ' + word;
        };

        speechSynthesis.speak(u);
    });

    stop.addEventListener('click', () => {
        speechSynthesis.cancel();
        out.textContent = 'Остановлено';
    });
}

function initBattery() {
    const out = document.getElementById('battery-out');
    const level = document.getElementById('battery-level');
    if (!out) return;

    if (!('getBattery' in navigator)) {
        out.textContent = 'Battery Status API не поддерживается этим браузером (работает в Chrome, Edge, Opera).';
        if (level) level.style.width = '0';
        return;
    }

    const fmtTime = (sec) => {
        if (!Number.isFinite(sec) || sec <= 0) return '—';
        const h = Math.floor(sec / 3600);
        const m = Math.round((sec % 3600) / 60);
        return `${h} ч ${m} мин`;
    };

    navigator.getBattery().then((battery) => {
        const update = () => {
            const pct = Math.round(battery.level * 100);
            if (level) {
                level.style.width = pct + '%';
                level.classList.toggle('is-low', pct <= 20);
                level.classList.toggle('is-charging', battery.charging);
            }
            out.innerHTML = `
                <p>Заряд: <strong>${pct}%</strong></p>
                <p>Состояние: <strong>${battery.charging ? '⚡ заряжается' : 'от батареи'}</strong></p>
                <p>${battery.charging ? 'До полной зарядки' : 'До разрядки'}:
                    <strong>${fmtTime(battery.charging ? battery.chargingTime : battery.dischargingTime)}</strong></p>`;
        };
        update();
        ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange']
            .forEach(ev => battery.addEventListener(ev, update));
    }).catch((err) => {
        out.textContent = 'Не удалось получить данные: ' + err.message;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initGeolocation();
    initSpeech();
    initBattery();
});