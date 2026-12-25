'use strict';



// URL начинается с http:// или https:// и заканчивается на .php или .html
const URL_RE = /^https?:\/\/[^\s\/?#.]+(\.[^\s\/?#.]+)+(:\d{1,5})?\/([^\s?#]*\/)?[^\s\/?#]+\.(php|html)$/i;

// Телефон: 80291112233, 8 (029) 1112233, +375 (29) 111-22-33, +375 (29) 111 22 33
const PHONE_RE = /^(\+375\s?(\(\d{2}\)|\d{2})|8\s?(\(0\d{2}\)|0\d{2}))\s?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateUrl(url) {
    const value = String(url).trim();
    const valid = URL_RE.test(value);
    return {
        valid,
        message: valid
            ? `URL «${value}» — валидный`
            : `URL «${value}» — не валидный (должен начинаться с http:// или https:// и заканчиваться на .php или .html)`,
    };
}

function validatePhone(phone) {
    const value = String(phone).trim();
    const valid = PHONE_RE.test(value);
    return {
        valid,
        message: valid
            ? `Телефон «${value}» — валидный`
            : `Телефон «${value}» — не валидный (примеры: 80291112233, 8 (029) 1112233, +375 (29) 111-22-33)`,
    };
}

function validateEmail(email) {
    const value = String(email).trim();
    const valid = EMAIL_RE.test(value);
    return { valid, message: valid ? `Почта «${value}» — валидная` : `Почта «${value}» — не валидная` };
}

if (typeof module !== 'undefined') module.exports = { validateUrl, validatePhone, validateEmail };
