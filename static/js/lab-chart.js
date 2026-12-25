'use strict';


const MAX_TERMS = 1000;

const SERIES_EXP = {
    label: 'e^x',
    formula: 'eˣ = Σ xⁿ / n! = 1 + x + x²/2 + x³/6 + …',
    defaults: { from: -3, to: 3, step: 0.25 },
    math: x => Math.exp(x),
    *terms(x) { let t = 1; for (let n = 1; ; n++) { yield t; t *= x / n; } },
};

function seriesSum(fn, x, eps) {
    let sum = 0, n = 0;
    for (const t of fn.terms(x)) {
        if (n > 0 && Math.abs(t) < eps) break;   
        sum += t;
        n++;
        if (n >= MAX_TERMS) break;
    }
    return { value: sum, n };
}

const backgroundPlugin = {
    id: 'canvasBackground',
    beforeDraw(chart, args, opts) {
        const { ctx } = chart;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = opts.color || '#fff';
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
    },
};

function progressiveAnimation(totalMs) {
    const delayOf = (ctx) => {
        const ds = ctx.type === 'data' && ctx.chart.data.datasets[ctx.datasetIndex];
        return ds ? totalMs / ds.data.length : 0;
    };
    const previousY = (ctx) => {
        const zero = ctx.chart.scales.y ? ctx.chart.scales.y.getPixelForValue(0) : 0;
        if (ctx.type !== 'data' || !ctx.index) return zero;
        const prev = ctx.chart.getDatasetMeta(ctx.datasetIndex).data[ctx.index - 1];
        return prev ? prev.getProps(['y'], true).y : zero;
    };
    return {
        x: {
            type: 'number', easing: 'linear', from: NaN,
            duration: ctx => delayOf(ctx),
            delay(ctx) {
                if (ctx.type !== 'data' || ctx.xStarted) return 0;
                ctx.xStarted = true;
                return ctx.index * delayOf(ctx);
            },
        },
        y: {
            type: 'number', easing: 'linear', from: previousY,
            duration: ctx => delayOf(ctx),
            delay(ctx) {
                if (ctx.type !== 'data' || ctx.yStarted) return 0;
                ctx.yStarted = true;
                return ctx.index * delayOf(ctx);
            },
        },
    };
}

function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
}

class SeriesChart {
    constructor() {
        this.form = document.getElementById('chart-form');
        this.canvas = document.getElementById('series-chart');
        this.tbody = document.querySelector('#chart-table tbody');
        this.formulaEl = document.getElementById('chart-formula');
        this.chart = null;

        this.#setDefaults();

        this.form.addEventListener('submit', (e) => { e.preventDefault(); this.build(); });
        document.getElementById('chart-save').addEventListener('click', () => this.save());
        document.addEventListener('themechange', () => this.build(false));

        this.build();
    }

    #setDefaults() {
        const d = SERIES_EXP.defaults;
        this.form.elements.from.value = d.from;
        this.form.elements.to.value = d.to;
        this.form.elements.step.value = d.step;
    }

    #compute() {
        const els = this.form.elements;
        const fn = SERIES_EXP;
        let from = Number(els.from.value), to = Number(els.to.value);
        const step = Number(els.step.value), eps = Number(els.eps.value);
        if (!(step > 0) || !(eps > 0) || !Number.isFinite(from) || !Number.isFinite(to)) {
            throw new Error('Проверьте параметры: шаг и eps должны быть положительными');
        }
        if (from > to) [from, to] = [to, from];
        if ((to - from) / step > 2000) throw new Error('Слишком много точек: увеличьте шаг');

        const rows = [];
        for (let i = 0; ; i++) {
            const x = +(from + i * step).toFixed(10);
            if (x > to + 1e-9) break;
            const { value, n } = seriesSum(fn, x, eps);
            rows.push({ x, n, f: value, m: fn.math(x) });
        }

        const smooth = [];
        const N = 200;
        for (let i = 0; i <= N; i++) {
            const x = from + (to - from) * i / N;
            smooth.push({ x, y: fn.math(x) });
        }
        return { fn, rows, smooth, eps, from, to };
    }

    build(animate = this.form.elements.animate.checked) {
        let data;
        try {
            data = this.#compute();
        } catch (err) {
            this.formulaEl.textContent = '⚠ ' + err.message;
            this.formulaEl.classList.add('is-error');
            return;
        }
        this.formulaEl.classList.remove('is-error');
        this.formulaEl.textContent = data.fn.formula;
        this.#renderTable(data);
        this.#renderChart(data, animate);
    }

    #renderTable({ rows, eps }) {
        this.tbody.innerHTML = rows.map(r => `
            <tr>
                <td>${r.x}</td>
                <td>${r.n}</td>
                <td>${r.f.toFixed(6)}</td>
                <td>${r.m.toFixed(6)}</td>
                <td>${eps}</td>
            </tr>`).join('');
    }

    #renderChart({ fn, rows, smooth, eps }, animate) {
        if (typeof Chart === 'undefined') {
            this.formulaEl.textContent += ' — библиотека Chart.js не загрузилась (нет интернета?)';
            return;
        }
        const text = cssVar('--text', '#333');
        const grid = cssVar('--border', '#e0e4e8');
        const bg = cssVar('--surface', '#fff');

        const worst = rows.reduce((a, r) => (Math.abs(r.f - r.m) > Math.abs(a.f - a.m) ? r : a), rows[0]);
        const ys = smooth.map(p => p.y).concat(rows.map(r => r.f)).filter(Number.isFinite);
        const yMin = Math.min(...ys), yMax = Math.max(...ys);

        const config = {
            type: 'line',
            data: {
                datasets: [
                    {
                        label: `F(x) — сумма ряда (eps = ${eps})`,
                        data: rows.map(r => ({ x: r.x, y: r.f })),
                        borderColor: '#1e88e5',
                        backgroundColor: '#1e88e5',
                        borderDash: [6, 4],
                        borderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 7,
                    },
                    {
                        label: `Math F(x) — ${fn.label}`,
                        data: smooth,
                        borderColor: '#e53935',
                        backgroundColor: '#e53935',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.2,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: animate ? progressiveAnimation(2000) : false,
                interaction: { mode: 'nearest', intersect: false },
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: 'x', color: text, font: { size: 14, weight: 'bold' } },
                        ticks: { color: text },
                        grid: { color: grid },
                    },
                    y: {
                        title: { display: true, text: 'F(x)', color: text, font: { size: 14, weight: 'bold' } },
                        ticks: { color: text },
                        grid: { color: grid },
                    },
                },
                plugins: {
                    canvasBackground: { color: bg },
                    title: { display: true, text: `Разложение ${fn.label} в ряд`, color: text, font: { size: 18 } },
                    subtitle: { display: true, text: fn.formula, color: text, font: { size: 12, style: 'italic' } },
                    legend: { position: 'bottom', labels: { color: text, usePointStyle: true } },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(6)}`,
                            afterLabel: (ctx) => {
                                if (ctx.datasetIndex !== 0) return '';
                                return `n = ${rows[ctx.dataIndex].n}`;
                            },
                        },
                    },
                    annotation: {
                        annotations: {
                            axisX: { type: 'line', yMin: 0, yMax: 0, borderColor: text, borderWidth: 1.5,
                                display: yMin <= 0 && yMax >= 0 },
                            axisY: { type: 'line', xMin: 0, xMax: 0, borderColor: text, borderWidth: 1.5,
                                display: rows[0].x <= 0 && rows[rows.length - 1].x >= 0 },
                            worstPoint: {
                                type: 'point', xValue: worst.x, yValue: worst.f,
                                radius: 8, backgroundColor: 'rgba(255, 152, 0, 0.35)', borderColor: '#ff9800', borderWidth: 2,
                            },
                            worstLabel: {
                                type: 'label', xValue: worst.x, yValue: worst.f,
                                yAdjust: -34,
                                content: [`max |F − Math F| = ${Math.abs(worst.f - worst.m).toExponential(2)}`, `при x = ${worst.x}, n = ${worst.n}`],
                                backgroundColor: 'rgba(255, 152, 0, 0.9)', color: '#000',
                                font: { size: 11 }, padding: 6, borderRadius: 4,
                            },
                        },
                    },
                },
            },
            plugins: [backgroundPlugin],
        };

        const old = Chart.getChart(this.canvas);
        if (old) old.destroy();
        this.chart = new Chart(this.canvas, config);
    }

    save() {
        if (!this.chart) return;
        const link = document.createElement('a');
        link.href = this.chart.toBase64Image('image/png', 1);
        link.download = 'series_exp.png';
        document.body.append(link);
        link.click();
        link.remove();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('series-chart')) return;
    if (window.Chart && window['chartjs-plugin-annotation']) Chart.register(window['chartjs-plugin-annotation']);
    new SeriesChart();
});

if (typeof module !== 'undefined') module.exports = { SERIES_EXP, seriesSum };
