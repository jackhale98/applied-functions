/* ==========================================================================
   Bessel Y_ν: an explorer (J_ν and Y_ν together, with the evaluation and the
   method used) and an annulus / coaxial-line widget built on the cross
   products of DLMF 10.21(x).
   Numerics: src/numerics/besselY.ts
   ========================================================================== */
import { besselYFns as Y } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, onTheme, readColours, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const XS: CtlSpec = { key: 'x', label: 'x', unit: '', min: 0.001, max: 10000, log: true };
const NUS: CtlSpec = { key: 'nu', label: 'Order ν', unit: '', min: 0, max: 50, step: 0.05 };

export const mountBesselYExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XS.max, Math.max(XS.min, P.num('yx', 2.5))), nu = Math.min(50, Math.max(0, P.num('ynu', 0)));
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>J<sub>ν</sub> and Y<sub>ν</sub></b> · tap to evaluate</span>${legend([['s1', 'J<sub>ν</sub>'], ['sr', 'Y<sub>ν</sub>'], ['sm dash', '±√(2/πx)']])}</figcaption><div style="position:relative"><svg class="chart jy" role="img" aria-label="Bessel functions of the first and second kind for the chosen order"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">${ctlHtml(NUS, 'by')}${ctlHtml(XS, 'by')}
        <div class="quick" role="group" aria-label="Examples">${[[0, 2.5], [0, 1e-3], [0.5, 9], [1, 2.19714133], [10, 3], [3.7, 1000]].map(([n, v]) => `<button type="button" data-n="${n}" data-x="${v}">ν = ${n}, x = ${v}</button>`).join('')}</div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = finder(el);
  const save = () => P.set({ yx: x, ynu: nu });
  const syncX = bindCtl(el, XS, 'by', () => x, (v) => { x = v; save(); draw(); });
  const syncN = bindCtl(el, NUS, 'by', () => nu, (v) => { nu = v; save(); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; nu = +b.dataset.n!; x = +b.dataset.x!; syncX(); syncN(); save(); draw(); });
  const span = () => Math.max(20, nu + 18);
  const jy = new Chart(q('.jy'), {
    h: 270,
    pick: (v) => { if (v <= 0) return; x = Math.max(XS.min, +v.toPrecision(4)); syncX(); save(); draw(); },
    hover: (v) => { if (v <= 0) return null; const r = Y.besselJY(nu, v); return { x: v, pts: [{ y: r.J, cls: 'dot1' }, { y: Math.max(-9, r.Y), cls: 'dotr' }], rows: [`x = ${sig(v, 4)}`, `<i>J</i> ${sig(r.J, 5)}`, `<i>Y</i> ${sig(r.Y, 5)}`] }; },
  }, q('.jy').nextElementSibling as HTMLElement);
  function draw() {
    const X = span(), xs = Array.from({ length: 400 }, (_, i) => (X * (i + 0.5)) / 400);
    const v = xs.map((t) => Y.besselJY(nu, t));
    const A = Math.max(0.25, ...v.map((r) => Math.abs(r.J))) * 1.25;
    jy.set({
      xd: [0, X], yd: [-A, A], xl: 'x',
      series: [
        { pts: xs.map((t) => [t, Math.sqrt(2 / (Math.PI * t))] as [number, number]), cls: 'sm dash' },
        { pts: xs.map((t) => [t, -Math.sqrt(2 / (Math.PI * t))] as [number, number]), cls: 'sm dash' },
        { pts: xs.map((t, i) => [t, v[i].J] as [number, number]), cls: 's1' },
        { pts: xs.map((t, i) => [t, Math.max(-50 * A, v[i].Y)] as [number, number]), cls: 'sr' },
      ],
      vlines: x <= X ? [{ x, cls: 'cross' }] : [],
    });
    const d = digitsNow(), r = Y.besselJY(nu, x), W = (r.J * r.Yp - r.Jp * r.Y) * (Math.PI * x) / 2;
    const nuS = sig(nu, 4);
    q('.big').innerHTML = `Y<sub>${nuS}</sub>(${+x.toPrecision(12)}) = ${Number.isFinite(r.Y) ? sig(r.Y, d) : '−∞ (below −1.8 × 10³⁰⁸)'}`;
    q('dl').innerHTML = `<dt>J<sub>${nuS}</sub>(x)</dt><dd>${sig(r.J, d)}</dd>`
      + `<dt>Y′<sub>${nuS}</sub>(x)</dt><dd>${Number.isFinite(r.Yp) ? sig(r.Yp, d) : '∞'}</dd>`
      + `<dt>Method</dt><dd>${r.method}</dd>`
      + `<dt>(πx/2)(J Y′ − J′ Y)</dt><dd>${Number.isFinite(W) ? sig(W, 16) : '—'} <small>(= 1, DLMF 10.5.2)</small></dd>`
      + `<dt>Accuracy</dt><dd>${x <= 100 ? '≈ 10<sup>−14</sup> of √(J² + Y²) (tested)' : `≈ x × 4 × 10<sup>−16</sup> = ${sig(x * 4e-16, 1)} of √(J² + Y²): the phase of a cosine at large x`}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); jy.destroy(); };
};

/* ---------------- annulus and coaxial line ---------------- */
const CS: CtlSpec = { key: 'c', label: 'Ratio of radii b/a', unit: '', min: 1.05, max: 20, log: true };
const NS: CtlSpec = { key: 'n', label: 'Angular order n', unit: '', min: 0, max: 4, step: 1 };
const AS: CtlSpec = { key: 'a', label: 'Inner radius a', unit: 'mm', min: 0.05, max: 100, log: true };
const ES: CtlSpec = { key: 'er', label: 'Dielectric constant ε<sub>r</sub>', unit: '', min: 1, max: 12, step: 0.01 };
const KIND: Record<Y.CrossKind, string> = {
  value: 'Zero on both edges (TM modes)',
  slope: 'Zero slope on both edges (TE)',
};
const C0 = 299792458;

export const mountAnnulusModes: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { c: P.num('c', 2.3026), n: Math.round(P.num('n', 1)), a: P.num('a', 1.52), er: P.num('er', 1) };
  let kind: Y.CrossKind = P.str('k', 'slope') === 'value' ? 'value' : 'slope', sel = 0;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>Cross-section</b> · the chosen mode across the gap, blue and red opposite signs; grey: the inner conductor or core</span></figcaption><canvas class="xs" role="img" aria-label="The chosen mode drawn across the ring-shaped cross-section" style="width:min(100%,320px);display:block;margin:0 auto"></canvas></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Cross product</b> · scaled by πx√c/2 so it swings about ±1; its zeros are the modes</span>${legend([['s1', 'cross product'], ['dotr', 'zeros x<sub>m</sub> = k a']])}</figcaption><div style="position:relative"><svg class="chart xp" role="img" aria-label="The annulus cross product and its zeros"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Radial shape of mode <span class="mname"></span></b> across the wall, a ≤ r ≤ b</span>${legend([['s1', 'R(r)'], ['sm dash', 'flat-slab sine, for comparison']])}</figcaption><svg class="chart rp" role="img" aria-label="Radial shape of the chosen mode"></svg></figure>
      <div class="scroll" style="margin-top:12px"><table class="wtable modes"><thead><tr><th>m</th><th>x<sub>m</sub> = k a</th><th>DLMF 10.21.50</th><th>Coax cut-off</th></tr></thead><tbody></tbody></table></div>
      <dl class="readouts key4"></dl>
    </div>
    <div class="ctl">
      <div class="c"><label for="an-kind"><span>Edge condition</span></label><select id="an-kind">${Object.entries(KIND).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      ${ctlHtml(CS, 'an')}${ctlHtml(NS, 'an')}
      <div class="quick" role="group" aria-label="Examples"><button type="button" data-p="te11">Coax TE₁₁ (APC-7 air line)</button><button type="button" data-p="thin">Thin wall, b/a = 1.1</button><button type="button" data-p="pipe">Pipe wall, b/a = 1.5, n = 0</button></div>
      <details class="more" open><summary>Coaxial line <span class="mute small">turns x<sub>m</sub> into frequencies</span></summary>${ctlHtml(AS, 'an')}${ctlHtml(ES, 'an')}</details>
      <p class="note">Zero on both edges is also a membrane clamped on both rims, or a wall with both faces held at one temperature; zero slope is a wall insulated on both faces.</p>
      <p class="note">Tap a row to draw that mode. The table numbers the zeros found; DLMF's index m in 10.21.52 (zero slope) is one higher when n = 0, where its m = 1 is the uniform mode with k = 0. The cut-off is f = c₀ x<sub>m</sub> / (2π a √ε<sub>r</sub>); below the lowest TE or TM cut-off only the plain TEM wave travels.</p></div></div>`;
  const q = finder(el);
  const ks = q<HTMLSelectElement>('#an-kind'); ks.value = kind;
  const save = () => P.set({ ...S, k: kind });
  clampTo(S, [CS, NS, AS, ES]);
  const syncs = [CS, NS, AS, ES].map((sp) => bindCtl(el, sp, 'an', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = sp.key === 'n' ? Math.round(v) : v; if (sp.key !== 'a' && sp.key !== 'er') sel = 0; save(); update(); }));
  ks.addEventListener('change', () => { kind = ks.value as Y.CrossKind; sel = 0; save(); update(); });
  const PRE: Record<string, [Y.CrossKind, number, number, number, number]> = { te11: ['slope', 2.3026, 1, 1.52, 1], thin: ['value', 1.1, 0, 10, 1], pipe: ['value', 1.5, 0, 10, 1] };
  q('.quick').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    const [k, c, n, a, er] = PRE[b.dataset.p!]; kind = k; ks.value = k; Object.assign(S, { c, n, a, er }); sel = 0; syncs.forEach((f) => f()); save(); update();
  });
  q('tbody').addEventListener('click', (e) => { const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-i]'); if (!tr) return; sel = +tr.dataset.i!; update(); });
  const xp = new Chart(q('.xp'), { h: 240, hover: (v) => (v > 0 ? { x: v, rows: [`x = ${sig(v, 4)}`, sig(scaled(v), 4)] } : null) }, q('.xp').nextElementSibling as HTMLElement);
  const rp = new Chart(q('.rp'), { h: 200 });
  const scaled = (v: number) => Y.crossProduct(S.n, S.c, v, kind) * (Math.PI * v * Math.sqrt(S.c)) / 2;
  const cv = q<HTMLCanvasElement>('.xs');
  let C = readColours(), shape: ((r: number) => number) | null = null;
  /** Mode pattern R(r) cos nφ over the ring a ≤ r ≤ b, drawn to scale; the inside of r = a is the inner conductor. */
  function paint() {
    if (!shape) return;
    const w = cv.clientWidth || 300, dpr = Math.min(2, window.devicePixelRatio || 1), N = Math.round(w * dpr);
    cv.width = N; cv.height = N; cv.style.height = `${w}px`;
    const g = cv.getContext('2d')!, img = g.createImageData(N, N), rIn = 1 / S.c; // outer radius = 1 on the canvas
    const vals = new Float32Array(N * N); let mx = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (2 * (i + 0.5)) / N - 1, y = 1 - (2 * (j + 0.5)) / N, r = Math.hypot(x, y);
      const v = r > 1 || r < rIn ? NaN : shape(r * S.c) * Math.cos(S.n * Math.atan2(y, x));
      vals[j * N + i] = v; if (Math.abs(v) > mx) mx = Math.abs(v);
    }
    for (let p = 0; p < N * N; p++) {
      const v = vals[p] / (mx || 1), o = p * 4, x = (2 * ((p % N) + 0.5)) / N - 1, y = 1 - (2 * (Math.floor(p / N) + 0.5)) / N, r = Math.hypot(x, y);
      if (Number.isNaN(v)) { if (r < rIn) { for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(0.55 * C.mute[k] + 0.45 * C.bg[k]); img.data[o + 3] = 255; } else img.data[o + 3] = 0; continue; }
      const c = v >= 0 ? C.blue : C.red, f = Math.min(1, Math.abs(v));
      for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(C.bg[k] + (c[k] - C.bg[k]) * f);
      img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = css(C.ink); g.lineWidth = 2 * dpr;
    for (const rr of [1, rIn]) { g.beginPath(); g.arc(N / 2, N / 2, (N / 2) * rr - dpr, 0, 2 * Math.PI); g.stroke(); }
  }
  const offTheme = onTheme(() => { C = readColours(); paint(); });
  const ro = new ResizeObserver(() => requestAnimationFrame(paint)); ro.observe(cv);
  function update() {
    const zs = Y.crossZeros(S.n, S.c, 5, kind), fc = (z: number) => (C0 * z) / (2 * Math.PI * (S.a / 1000) * Math.sqrt(S.er));
    const fmtF = (f: number) => (f >= 1e9 ? `${sig(f / 1e9, 4)} GHz` : f >= 1e6 ? `${sig(f / 1e6, 4)} MHz` : `${sig(f / 1e3, 4)} kHz`);
    const X = (zs[zs.length - 1] ?? 10) * 1.12, xs = Array.from({ length: 500 }, (_, i) => (X * (i + 0.5)) / 500);
    xp.set({ xd: [0, X], yd: [-2.2, 2.2], xl: 'x = k a', series: [{ pts: xs.map((v) => [v, Math.max(-3, Math.min(3, scaled(v)))] as [number, number]), cls: 's1' }],
      dots: zs.map((z, i) => ({ x: z, y: 0, cls: i === sel ? 'dotr' : 'dotm', r: i === sel ? 6 : 4.5 })) });
    // radial shape: R(ρ) = Y_n(x) J_n(xρ) − J_n(x) Y_n(xρ) (or with derivatives at the inner edge), ρ = r/a
    const z = zs[Math.min(sel, zs.length - 1)], A = Y.besselJY(S.n, z);
    const [cy, cj] = kind === 'value' ? [A.Y, A.J] : [A.Yp, A.Jp];
    const rs = Array.from({ length: 201 }, (_, i) => 1 + ((S.c - 1) * i) / 200), R = rs.map((r) => { const B = Y.besselJY(S.n, z * r); return cy * B.J - cj * B.Y; });
    const mx = Math.max(...R.map(Math.abs)) || 1, sg = Math.sign(R[kind === 'value' ? 1 : 0]) || 1;
    // DLMF's index m for the i-th zero (10.21.51–52): for zero slope, m = 1 is the uniform mode k = 0 when n = 0 (not a zero
    // of the cross product, so not counted here) and the small first zero when n ≥ 1, where the expansion does not apply.
    const dm = (i: number) => (kind === 'value' ? i + 1 : S.n === 0 ? i + 2 : i + 1);
    // A thin wall is a flat slab of thickness b − a: sin(kπs) for zero value, cos(kπs) for zero slope, s = (r − a)/(b − a)
    const kk = kind === 'value' ? dm(sel) : dm(sel) - 1;
    const slab = rs.map((r) => { const t = ((r - 1) / (S.c - 1)) * Math.PI * kk; return kind === 'value' ? Math.sin(t) : Math.cos(t); });
    rp.set({ xd: [1, S.c], yd: [-1.15, 1.15], xl: 'r / a', series: [{ pts: rs.map((r, i) => [r, slab[i]] as [number, number]), cls: 'sm dash' }, { pts: rs.map((r, i) => [r, (sg * R[i]) / mx] as [number, number]), cls: 's1' }] });
    q('.mname').textContent = `m = ${sel + 1}, n = ${S.n}`;
    shape = (rho: number) => { const B = Y.besselJY(S.n, z * rho); return cy * B.J - cj * B.Y; };
    paint();
    q('tbody').innerHTML = zs.map((v, i) => {
      const as = kind === 'slope' && i === 0 && S.n > 0 ? NaN : Y.crossZeroAsymptotic(S.n, S.c, dm(i), kind);
      const asy = Math.abs(as / v - 1) < 0.1 ? sig(as, 6) : '—'; // an expansion for large zeros: useless for the first few when b/a is large
      return `<tr data-i="${i}" style="cursor:pointer${i === sel ? ';background:var(--panel);font-weight:600' : ''}"><td>${i + 1}</td><td>${sig(v, 8)}</td><td>${asy}</td><td>${fmtF(fc(v))}</td></tr>`;
    }).join('');
    const te11 = Y.crossZeros(1, S.c, 1, 'slope')[0], tm01 = Y.crossZeros(0, S.c, 1, 'value')[0];
    q('.key4').innerHTML = [
      ['First zero x₁ (this choice)', sig(zs[0], 6), true],
      ['TE₁₁ cut-off (lowest higher mode)', fmtF(fc(te11)), true],
      ['Estimate 2/(1 + b/a)', `${sig(2 / (1 + S.c), 4)} <small>(${sig(100 * (2 / (1 + S.c) / te11 - 1), 2)} %)</small>`],
      ['Impedance (η₀/2π√ε<sub>r</sub>) ln(b/a)', `${sig((376.730313 / (2 * Math.PI * Math.sqrt(S.er))) * Math.log(S.c), 3)}<small>Ω</small>`],
      ['TM₀₁ cut-off', fmtF(fc(tm01))],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  update();
  return () => { xp.destroy(); rp.destroy(); offTheme(); ro.disconnect(); };
};
