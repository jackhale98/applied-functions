/* ==========================================================================
   Airy-function widgets:
     • explorer: Ai, Bi and derivatives on the real line, with their zeros;
     • rainbow: Airy's theory of the bow, coloured for white light, with the
       supernumerary arcs and the effect of drop size and the sun's disc;
     • self-buckling: how tall a pole or mast can stand under its own weight,
       and how much top load it carries below that height (Greenhill);
     • quantum well: a particle on a floor in a uniform force — neutrons above
       a mirror in gravity, electrons in a silicon MOSFET's inversion layer.
   Numerics: src/numerics/airy.ts, rainbow.ts, heavyColumn.ts, quantumWell.ts
   ========================================================================== */
import { airyFns as A, heavyColumnFns as HC, quantumWellFns as QW, rainbowFns as RB } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, onTheme, readColours, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const DEG = Math.PI / 180;
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 13) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;
const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');

/* ====================================================================== */
/* Explorer                                                                */
/* ====================================================================== */
export const mountAiryExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = P.num('ax', -2);
  if (!(x >= -2800 && x <= 103)) x = -2;
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Ai and Bi</b> · w″ = x w · tap to evaluate</span>${legend([['s1', 'Ai(x)'], ['sr', 'Bi(x)'], ['sm dash', '± envelope 1/(√π |x|<sup>1/4</sup>)'], ['dotm', 'zeros of Ai']])}</figcaption><div style="position:relative"><svg class="chart airy-ch" role="img" aria-label="The Airy functions Ai and Bi on the real line"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">
        <div class="c"><label for="ay-x-n"><span>x</span><span class="num"><input type="number" id="ay-x-n" step="any" inputmode="decimal" min="-2800" max="103"></span></label><input type="range" id="ay-x-r" min="-20" max="6" step="0.01" aria-label="x, from −20 to 6"></div>
        <p class="note">The slider covers −20 to 6; type any x from −2800 to 103 in the box. Beyond that Ai is too small and Bi too large for a double-precision number; use the scaled forms below in your own code.</p><p class="note range" role="status" hidden></p>
        <div class="quick" role="group" aria-label="Examples">${[['a₁', A.airyZero(1).x], ["a′₁", A.airyZero(1, 'aip').x], ['0', 0], ['−50', -50], ['10', 10]].map(([l, v]) => `<button type="button" data-x="${v}">x = ${l}</button>`).join('')}</div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = finder(el);
  const num = q<HTMLInputElement>('#ay-x-n'), rng = q<HTMLInputElement>('#ay-x-r');
  const sync = () => { num.value = String(+x.toPrecision(12)); rng.value = String(Math.min(6, Math.max(-20, x))); };
  const set = (v: number) => { if (!Number.isFinite(v) || v < -2800 || v > 103) return; x = v; P.set({ ax: x }); draw(); };
  rng.addEventListener('input', () => { set(+rng.value); num.value = String(x); });
  const range = q('.range');
  num.addEventListener('change', () => { const v = parseFloat(num.value), ok = v >= -2800 && v <= 103; range.hidden = ok; if (!ok) range.textContent = `x must lie between −2800 and 103; kept at ${sig(x, 4)}.`; set(v); sync(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; set(+b.dataset.x!); sync(); });
  const zeros = A.airyZeros(19); // those down to −20
  const ch = new Chart(q('.airy-ch'), {
    h: 270,
    pick: (v) => { set(+v.toPrecision(6)); sync(); },
    hover: (v) => { const r = A.airyInfo(v); return { x: v, pts: [{ y: r.ai, cls: 'dot1' }, ...(Math.abs(r.bi) < 1.6 ? [{ y: r.bi, cls: 'dotr' }] : [])], rows: [`x = ${sig(v, 4)}`, `<i>Ai</i> ${sig(r.ai, 5)}`, `<i>Bi</i> ${sig(r.bi, 5)}`] }; },
  }, q('.airy-ch').nextElementSibling as HTMLElement);
  const xs = Array.from({ length: 1041 }, (_, i) => -20 + (26 * i) / 1040); // the slider's range
  const vals = xs.map((v) => A.airyInfo(v));
  function draw() {
    const env = xs.filter((v) => v < -0.6).map((v) => [v, 1 / (Math.sqrt(Math.PI) * Math.abs(v) ** 0.25)] as [number, number]);
    ch.set({
      xd: [-20, 6], yd: [-0.6, 1.5], xl: 'x',
      series: [
        { pts: env, cls: 'sm dash' }, { pts: env.map(([a, b]) => [a, -b] as [number, number]), cls: 'sm dash' },
        { pts: xs.map((v, i) => [v, vals[i].bi] as [number, number]).filter(([, y]) => y < 1.6), cls: 'sr' },
        { pts: xs.map((v, i) => [v, vals[i].ai] as [number, number]), cls: 's1' },
      ],
      dots: zeros.filter((z) => z > -20).map((z) => ({ x: z, y: 0, cls: 'dotm', r: 3 })),
      vlines: x >= -20 && x <= 6 ? [{ x, cls: 'cross' }] : [],
    });
    const d = digitsNow(), r = A.airyInfo(x), s = x > 0 ? A.airyScaled(x) : null;
    const xs8 = String(+x.toPrecision(12)).replace('-', '−');
    // at a zero the last digit of x itself moves the value by about |x|^(5/4) × 10⁻¹⁶
    const near0 = (v: number) => sig(v, d) + (x < 0 && Math.abs(v) < 4e-16 * (1 + Math.abs(x) ** 1.25) ? ' <small>(zero, to rounding)</small>' : '');
    q('.big').innerHTML = `Ai(${xs8}) = ${near0(r.ai)}<br>Bi(${xs8}) = ${near0(r.bi)}`;
    q('dl').innerHTML = `<dt>Ai′(x)</dt><dd>${sig(r.aip, d)}</dd><dt>Bi′(x)</dt><dd>${sig(r.bip, d)}</dd>`
      + (s ? `<dt>e<sup>ζ</sup>Ai, e<sup>−ζ</sup>Bi</dt><dd>${sig(s.ai, 6)}, ${sig(s.bi, 6)}</dd>` : '')
      + `<dt>ζ = ⅔|x|<sup>3/2</sup></dt><dd>${sig(r.zeta, 5)}</dd>`
      + `<dt>Wronskian × π</dt><dd>${sig(Math.PI * (r.ai * r.bip - r.aip * r.bi), 12)}</dd>`
      + `<dt>Method</dt><dd>${r.method.replace(/ \(.*?\)/g, '')}</dd>`
      + `<dt>First zeros a<sub>k</sub></dt><dd>${zeros.slice(0, 4).map((z) => sig(z, 7)).join(', ')} …</dd>`;
  }
  sync(); draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ch.destroy(); };
};

/* ====================================================================== */
/* Rainbow                                                                 */
/* ====================================================================== */
const RS: Record<string, CtlSpec> = {
  a: { key: 'a', label: 'Drop radius', unit: 'mm', min: 0.01, max: 2, log: true },
  sun: { key: 'sun', label: 'Sun’s height above the horizon', unit: '°', min: 0, max: 40, step: 1 },
};
type RSt = { a: number; sun: number; blur: number };
const RP: Record<string, RSt & { label: string }> = {
  rain: { label: 'Shower, 0.5 mm radius drops', a: 0.5, sun: 15, blur: 1 },
  small: { label: 'Small drops, 0.15 mm radius: supernumeraries', a: 0.15, sun: 15, blur: 1 },
  fog: { label: 'Fogbow, 20 µm radius droplets', a: 0.02, sun: 10, blur: 1 },
  point: { label: '0.5 mm radius, point-like sun', a: 0.5, sun: 15, blur: 0 },
};
const RHO_LO = 30, RHO_HI = 46, RHO_STEP = 0.02; // degrees from the antisolar point
const LAMS_CH: [number, string][] = [[650, 'sl-r'], [550, 'sl-g'], [450, 'sl-b']];

/** Colour of the sky at angle ρ (deg) from the antisolar point, as linear-RGB arrays on a grid, normalised to peak luminance 1. */
function bowLUT(aMm: number, blur: boolean): { rho: number[]; rgb: Float32Array; I: Map<number, Float64Array> } {
  const n = Math.round((RHO_HI - RHO_LO) / RHO_STEP) + 1, rho = Array.from({ length: n }, (_, i) => RHO_LO + i * RHO_STEP);
  const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), Iby = new Map<number, Float64Array>();
  // sun's disc as a kernel on the grid: weights ∝ √(1 − u²), u = offset / 0.2665°
  const R = 0.2665, m = Math.ceil(R / RHO_STEP), ker: number[] = [];
  for (let j = -m; j <= m; j++) { const u = (j * RHO_STEP) / R; ker.push(blur && Math.abs(u) < 1 ? Math.sqrt(1 - u * u) : j === 0 ? 1 : 0); }
  for (const nm of RB.WAVELENGTHS.concat([650, 550, 450].filter((v) => !RB.WAVELENGTHS.includes(v)))) {
    const lam = nm / 1000, ni = RB.waterIndex(lam), raw = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const theta = Math.PI - rho[i] * DEG; // deviation
      const xArg = RB.airyArg(theta, aMm * 1000, lam, ni);
      raw[i] = xArg > 400 ? 0 : A.airyInfo(-xArg).ai ** 2 / RB.AI2_MAX; // far inside: beyond the theory's reach, and dimmed below anyway
    }
    const I = new Float64Array(n);
    for (let i = 0; i < n; i++) { let s = 0, ws = 0; for (let j = -m; j <= m; j++) { const k = i + j; if (k >= 0 && k < n) { s += ker[j + m] * raw[k]; ws += ker[j + m]; } } I[i] = s / ws; } // the kernel is cut at the ends of the grid
    Iby.set(nm, I);
    if (!RB.WAVELENGTHS.includes(nm)) continue;
    const cmf = RB.cieXYZ(nm), w = (nm / 550) ** (-1 / 3);
    for (let i = 0; i < n; i++) { X[i] += w * I[i] * cmf[0]; Y[i] += w * I[i] * cmf[1]; Z[i] += w * I[i] * cmf[2]; }
  }
  // white balance: scale the channels so the weighted spectrum itself (every wavelength at equal intensity) renders neutral
  const Wt = [0, 0, 0];
  for (const nm of RB.WAVELENGTHS) { const cmf = RB.cieXYZ(nm), w = (nm / 550) ** (-1 / 3); for (let c = 0; c < 3; c++) Wt[c] += w * cmf[c]; }
  const wr = RB.xyzToLinearRGB(Wt).map((v) => v / Wt[1]);
  const Ymax = Math.max(...Y), rgb = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { const c = RB.xyzToLinearRGB([X[i] / Ymax, Y[i] / Ymax, Z[i] / Ymax]); rgb.set([c[0] / wr[0], c[1] / wr[1], c[2] / wr[2]], 3 * i); }
  return { rho, rgb, I: Iby };
}

/** Paint the sky with the bow: each pixel's angle from the antisolar point picks a colour from the table. */
function paintSky(cv: HTMLCanvasElement, lut: ReturnType<typeof bowLUT>, sunDeg: number, dark: boolean) {
  const cssW = cv.clientWidth || 600, cssH = Math.round(cssW * 0.46), dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(cssW * dpr), H = Math.round(cssH * dpr);
  cv.width = W; cv.height = H; cv.style.height = `${cssH}px`;
  const g = cv.getContext('2d')!, img = g.createImageData(W, H), d = img.data;
  // view: 100° wide, centred on the antisolar azimuth, horizon 22 % up from the bottom
  const fov = 100, pxDeg = W / fov, horizon = H * 0.78, asEl = -sunDeg * DEG;
  const sky0 = dark ? [0.03, 0.05, 0.09] : [0.32, 0.40, 0.52], sky1 = dark ? [0.01, 0.015, 0.03] : [0.16, 0.2, 0.28];
  const n = lut.rho.length;
  for (let py = 0; py < H; py++) {
    const el = ((horizon - py) / pxDeg) * DEG, t = Math.min(1, Math.max(0, py / horizon));
    for (let px = 0; px < W; px++) {
      const o = 4 * (py * W + px);
      if (py > horizon) { const v = dark ? 0.06 : 0.18; d[o] = 255 * RB.srgbGamma(v * 0.55); d[o + 1] = 255 * RB.srgbGamma(v * 0.62); d[o + 2] = 255 * RB.srgbGamma(v * 0.45); d[o + 3] = 255; continue; }
      const az = ((px - W / 2) / pxDeg) * DEG;
      const cr = Math.cos(el) * Math.cos(asEl) * Math.cos(az) + Math.sin(el) * Math.sin(asEl), rho = Math.acos(Math.max(-1, Math.min(1, cr))) / DEG;
      let r = sky0[0] * (1 - t) + sky1[0] * t, gg = sky0[1] * (1 - t) + sky1[1] * t, b = sky0[2] * (1 - t) + sky1[2] * t;
      if (rho > RHO_LO && rho < RHO_HI) {
        const f = (rho - RHO_LO) / RHO_STEP, i = Math.min(n - 2, Math.floor(f)), w = f - i;
        // fade in over the inner 4°: Airy's cubic phase is only trusted near the bow
        const fade = Math.min(1, (rho - RHO_LO) / 4) * Math.min(1, (RHO_HI - rho) / 0.5), k = 0.85 * fade;
        r += k * Math.max(0, lut.rgb[3 * i] * (1 - w) + lut.rgb[3 * i + 3] * w);
        gg += k * Math.max(0, lut.rgb[3 * i + 1] * (1 - w) + lut.rgb[3 * i + 4] * w);
        b += k * Math.max(0, lut.rgb[3 * i + 2] * (1 - w) + lut.rgb[3 * i + 5] * w);
      }
      d[o] = 255 * RB.srgbGamma(Math.min(1, r)); d[o + 1] = 255 * RB.srgbGamma(Math.min(1, gg)); d[o + 2] = 255 * RB.srgbGamma(Math.min(1, b)); d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = dark ? '#cfd6e0' : '#f4f6f8'; g.font = `${12 * dpr}px system-ui, sans-serif`;
  g.fillText(`sun ${sunDeg}° up, behind you · view 100° wide`, 10 * dpr, H - 10 * dpr);
}

/** The Descartes ray in a drop: enters at b_R, refracts, reflects once, leaves at the rainbow angle. */
function dropScene(n: number): string {
  const W = 320, H = 326, cx = 140, cy = 125, R = 95, Rr = RB.rainbowRay(n), i = Rr.i, r = Math.asin(Math.sin(i) / n);
  // entry point on the circle at height b R above the centre (light travels left to right)
  const ang = (deg: number) => [cx + R * Math.cos(deg), cy - R * Math.sin(deg)];
  // entry at height b R on the sunward side (polar angle π − i); each chord inside subtends π − 2r at the centre
  const a1 = Math.PI - i, a2 = a1 - (Math.PI - 2 * r), a3 = a2 - (Math.PI - 2 * r);
  const [x1, y1] = ang(a1), [x2, y2] = ang(a2), [x3, y3] = ang(a3);
  const dev = Rr.D; // incoming along +x; the ray leaves turned clockwise by D (y up), i.e. heading back and down
  let g = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--blue)" fill-opacity="0.12" stroke="var(--blue)" stroke-width="1.5"/>`;
  g += `<line x1="10" x2="${x1}" y1="${y1}" y2="${y1}" stroke="var(--red)" stroke-width="2"/><path d="M${x1 - 30},${y1} l-9,-5 v10 z" fill="var(--red)"/>`;
  g += `<polyline points="${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="none" stroke="var(--red)" stroke-width="2"/>`;
  const ex = x3 + 70 * Math.cos(dev), ey = y3 + 70 * Math.sin(dev); // screen y points down
  g += `<line x1="${x3}" y1="${y3}" x2="${ex}" y2="${ey}" stroke="var(--red)" stroke-width="2"/>`;
  g += `<line x1="${cx - R - 20}" x2="${cx + R + 20}" y1="${cy}" y2="${cy}" stroke="var(--rule)" stroke-dasharray="3 4"/>`;
  g += txt(12, y1 - 10, 'sunlight', 'start', 'var(--ink)', 17);
  g += txt(ex + 4, ey + 20, `out at ${sig(Rr.radius / DEG, 4)}°`, 'start', 'var(--red)', 17);
  g += txt(8, H - 8, `turned through ${sig(Rr.D / DEG, 4)}°`, 'start', 'var(--mute)', 16);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The rainbow ray through a raindrop: in, one reflection, out" style="display:block;max-width:340px">${g}</svg>`;
}

export const mountRainbow: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = RP.rain;
  const S: RSt = { a: P.num('a', d0.a), sun: P.num('sun', d0.sun), blur: P.num('blur', d0.blur) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The bow in the sky</b> · white light, Airy theory, brightness normalised</span></figcaption><canvas class="sky" role="img" aria-label="The rainbow in the sky for the chosen drop size" style="width:100%;display:block;border-radius:6px"></canvas></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Intensity against angle</b> from the point opposite the sun</span>${legend([['sl-r', '650 nm'], ['sl-g', '550 nm'], ['sl-b', '450 nm'], ['sm dash', 'geometric (Descartes) angle']])}</figcaption><div style="position:relative"><svg class="chart rb-ch" role="img" aria-label="Rainbow intensity against angle for red, green and blue light"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>The rainbow ray</b> · minimum deviation, at 550 nm</span></figcaption><div class="drop"></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(RP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${ctlHtml(RS.a, 'rb')}${ctlHtml(RS.sun, 'rb')}
      <label class="chk"><input type="checkbox" id="rb-blur"> Blur by the sun’s disc (0.53° across)</label>
      <p class="note">One drop size at a time, spherical drops, Airy’s cubic-wavefront theory (accurate near the bow, less so for small drops and far inside it). Real showers mix sizes, which blurs the supernumeraries further.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const blurBox = q<HTMLInputElement>('#rb-blur');
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(RS));
  const syncs = Object.values(RS).map((sp) => bindCtl(el, sp, 'rb', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  blurBox.addEventListener('change', () => { S.blur = blurBox.checked ? 1 : 0; save(); update(); });
  const setAll = (o: RSt) => { Object.assign(S, o); syncs.forEach((f) => f()); blurBox.checked = !!S.blur; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = RP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  blurBox.checked = !!S.blur;
  const ch = new Chart(q('.rb-ch'), { h: 240, hover: (v) => {
    const i = Math.round((v - RHO_LO) / RHO_STEP); if (!lut || i < 0 || i >= lut.rho.length) return null;
    return { x: v, pts: LAMS_CH.map(([nm]) => ({ y: lut!.I.get(nm)![i], cls: 'dot1' })), rows: [`${sig(v, 4)}° from the antisolar point`, ...LAMS_CH.map(([nm]) => `${nm} nm: ${sig(lut!.I.get(nm)![i], 3)}`)] };
  } }, q('.rb-ch').nextElementSibling as HTMLElement);
  let lut: ReturnType<typeof bowLUT> | null = null, key = '';
  const dark = () => { const bg = readColours().bg || [255, 255, 255]; return bg[0] + bg[1] + bg[2] < 384; };
  function update() {
    const k = `${S.a}|${S.blur}`;
    if (k !== key) { lut = bowLUT(S.a, !!S.blur); key = k; }
    paintSky(q<HTMLCanvasElement>('.sky'), lut!, S.sun, dark());
    const geo = LAMS_CH.map(([nm]) => RB.rainbowRay(RB.waterIndex(nm / 1000)).radius / DEG);
    const peak = Math.max(...LAMS_CH.map(([nm]) => Math.max(...lut!.I.get(nm)!)));
    const bow = RB.bowAngles(S.a * 1000, 0.55, RB.waterIndex(0.55), 3), left = Math.max(RHO_LO, Math.min(RHO_LO + 4, Math.floor((Math.PI - bow.maxima[1]) / DEG) - 1)); // keep the first supernumerary in view
    ch.set({
      xd: [left, RHO_HI], yd: [0, peak * 1.08], xl: 'angle from the antisolar point (°)', yl: 'intensity (point-sun peak = 1)',
      series: LAMS_CH.map(([nm, cls]) => ({ pts: lut!.rho.map((r, i) => [r, lut!.I.get(nm)![i]] as [number, number]).filter(([r]) => r >= left), cls })),
      vlines: geo.map((g) => ({ x: g, cls: 'cross' })),
    });
    const n = RB.waterIndex(0.55), b = RB.bowAngles(S.a * 1000, 0.55, n, 3), blue = RB.rainbowRay(RB.waterIndex(0.45)).radius, red = RB.rainbowRay(RB.waterIndex(0.65)).radius;
    const ka = (2 * Math.PI * S.a * 1000) / 0.55;
    q('.key4').innerHTML = roHtml([
      ['Bright peak (550 nm)', `${sig((Math.PI - b.maxima[0]) / DEG, 4)}°`, true],
      ['Geometric angle (550 nm)', `${sig((Math.PI - b.geometric) / DEG, 4)}°`, true],
      ['First supernumerary', `${sig(b.spacing / DEG, 3)}° inside the peak`],
      ['Top of the bow above the horizon', (Math.PI - b.maxima[0]) / DEG > S.sun ? `${sig((Math.PI - b.maxima[0]) / DEG - S.sun, 3)}° (bow radius − sun’s height)` : 'below the horizon: the sun is too high'],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Red–blue width (geometric, 650–450 nm)', `${sig((red - blue) / DEG, 3)}°`],
      ['Size parameter ka at 550 nm', sig(ka, 4)],
      ['Peak moved in from Descartes’ angle', `${sig((b.maxima[0] - b.geometric) / DEG, 3)}° = 1.0188/(2(ka)²/D″)<sup>1/3</sup>`],
      ['Supernumerary spacing compared with the sun', `${sig(b.spacing / DEG / 0.53, 3)} × the sun’s diameter`],
      ['Water index at 450 / 550 / 650 nm', [0.45, 0.55, 0.65].map((l) => RB.waterIndex(l).toFixed(4)).join(' / ')],
      ['D″ at the rainbow ray (550 nm)', sig(RB.rainbowRay(n).D2, 4)],
    ]);
    q('.drop').innerHTML = dropScene(n);
  }
  update();
  const off = onTheme(update);
  const ro = new ResizeObserver(() => paintSky(q<HTMLCanvasElement>('.sky'), lut!, S.sun, dark()));
  ro.observe(q('.sky'));
  return () => { off(); ro.disconnect(); ch.destroy(); };
};

/* ====================================================================== */
/* Self-buckling column                                                    */
/* ====================================================================== */
const MATS: Record<string, { label: string; E: number; rho: number }> = {
  steel: { label: 'Steel', E: 200e9, rho: 7850 },
  alu: { label: 'Aluminium alloy', E: 69e9, rho: 2700 },
  timber: { label: 'Softwood timber (along the grain)', E: 10e9, rho: 500 },
  gfrp: { label: 'Glass-fibre composite (pultruded)', E: 25e9, rho: 1900 },
};
const HS: Record<string, CtlSpec> = {
  D: { key: 'D', label: 'Outside diameter D', unit: 'mm', min: 5, max: 1000, log: true },
  t: { key: 't', label: 'Wall thickness (0 = solid)', unit: 'mm', min: 0, max: 100, step: 0.1 },
  L: { key: 'L', label: 'Height L', unit: 'm', min: 0.5, max: 200, log: true },
  P: { key: 'P', label: 'Load on top P', unit: 'N', min: 0, max: 5000, step: 10 },
};
type HSt = { mat: string; D: number; t: number; L: number; P: number };
const HP: Record<string, HSt & { label: string }> = {
  flag: { label: 'Aluminium flagpole, 100 × 3 mm, 9 m', mat: 'alu', D: 100, t: 3, L: 9, P: 0 },
  mast: { label: 'Steel tube mast, 60 × 3 mm, 12 m, 150 N antenna', mat: 'steel', D: 60, t: 3, L: 12, P: 150 },
  pole: { label: 'Timber pole, 100 mm solid, 15 m', mat: 'timber', D: 100, t: 0, L: 15, P: 0 },
  rod: { label: 'Steel rod, 20 mm, standing on end', mat: 'steel', D: 20, t: 0, L: 6, P: 0 },
};

function poleScene(mode: { y: number[] }, L: number, Lg: number, P: number, ok: boolean, label: string): string {
  const W = 640, H = 320, gy = 285, x0 = 220, hMax = 230, scale = hMax / Math.max(L, Lg) ;
  const top = gy - L * scale, amp = ok ? 10 : 34; // bow drawn exaggerated; larger once past the critical height
  let g = `<rect x="0" y="${gy}" width="${W}" height="${H - gy}" fill="var(--mute)" opacity="0.3"/><line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="var(--ink)" stroke-width="1.5"/>`;
  g += `<rect x="${x0 - 22}" y="${gy}" width="44" height="18" fill="var(--mute)" opacity="0.6"/>`; // footing: clamped
  // Greenhill height marker
  const ygh = gy - Lg * scale;
  g += `<line x1="${x0 - 70}" x2="${x0 + 150}" y1="${ygh}" y2="${ygh}" stroke="var(--red)" stroke-dasharray="6 5"/>${txt(x0 + 155, ygh + 6, `self-buckling ${sig(Lg, 3)} m`, 'start', 'var(--red)', 18)}`;
  // the pole, its buckled shape
  const n = mode.y.length - 1;
  const pts = mode.y.map((yv, i) => `${(x0 + amp * yv).toFixed(1)},${(top + (i / n) * (gy - top)).toFixed(1)}`);
  g += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>`;
  g += `<line x1="${x0}" x2="${x0}" y1="${top}" y2="${gy}" stroke="var(--rule)" stroke-width="1" stroke-dasharray="3 4"/>`;
  if (P > 0) { g += `<rect x="${x0 + amp - 14}" y="${top - 22}" width="28" height="18" rx="3" fill="var(--blue)"/><path d="M${x0 + amp},${top - 50} v20 m-6,-8 l6,8 l6,-8" stroke="var(--blue)" stroke-width="2" fill="none"/>${txt(x0 + amp - 24, top - 30, `${sig(P, 3)} N`, 'end', 'var(--blue)', 18)}`; }
  // a 1.8 m person for scale when it fits
  const ph = 1.8 * scale;
  if (ph > 8) { const px = x0 - 110; g += `<circle cx="${px}" cy="${gy - ph + ph * 0.09}" r="${ph * 0.09}" fill="var(--mute)"/><line x1="${px}" x2="${px}" y1="${gy - ph * 0.82}" y2="${gy - ph * 0.42}" stroke="var(--mute)" stroke-width="${Math.max(2, ph * 0.08)}"/><path d="M${px - ph * 0.12},${gy} L${px},${gy - ph * 0.42} L${px + ph * 0.12},${gy}" stroke="var(--mute)" stroke-width="${Math.max(2, ph * 0.07)}" fill="none"/>`; }
  g += txt(x0 + 24, (top + gy) / 2, `${sig(L, 3)} m`, 'start', 'var(--ink)', 18);
  g += txt(W - 10, 24, label, 'end', ok ? 'var(--ink)' : 'var(--red)', 18);
  g += txt(10, H - 8, 'clamped base, free top; bow exaggerated', 'start', 'var(--mute)', 16);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The pole standing on its footing, with its buckling shape" style="display:block">${g}</svg>`;
}

export const mountSelfBuckling: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = HP.mast;
  const S: HSt = { mat: P.str('mat', d0.mat), D: P.num('D', d0.D), t: P.num('t', d0.t), L: P.num('L', d0.L), P: P.num('P', d0.P) };
  if (!MATS[S.mat]) S.mat = d0.mat;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The pole</b> · drawn to scale, with its buckling shape</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Load the top can carry</b> against height</span>${legend([['s1', 'with the column’s own weight (Airy)'], ['sm dash', 'weightless column (Euler, π²EI/4L²)'], ['dotr', 'this pole']])}</figcaption><div style="position:relative"><svg class="chart hc-ch" role="img" aria-label="Critical top load against height"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(HP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="hc-mat"><span>Material</span></label><select id="hc-mat">${Object.entries(MATS).map(([k, m]) => `<option value="${k}">${m.label} (E ${sig(m.E / 1e9, 3)} GPa, ${m.rho} kg/m³)</option>`).join('')}</select></div>
      ${Object.values(HS).map((s) => ctlHtml(s, 'hc')).join('')}
      <p class="note">Straight, uniform, elastic, clamped upright at the base and free at the top; no wind. Material values are typical, not design values: real masts need wind loading, a factor of safety and the code’s buckling curves.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#hc-mat');
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(HS));
  const syncs = Object.values(HS).map((sp) => bindCtl(el, sp, 'hc', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  const setAll = (o: HSt) => { Object.assign(S, o); syncs.forEach((f) => f()); mSel.value = S.mat; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = HP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  mSel.value = S.mat;
  const sec = () => {
    const m = MATS[S.mat], D = S.D / 1000, t = Math.min(S.t, S.D / 2) / 1000;
    return t <= 0 || t >= D / 2 ? HC.solidRod(D, m.E, m.rho) : HC.tube(D, t, m.E, m.rho);
  };
  const pcr = (L: number) => { const s = sec(), qd = (s.w * L ** 3) / s.EI; return qd >= HC.GREENHILL_Q ? NaN : (HC.criticalTopLoad(qd) * s.EI) / (L * L); };
  const ch = new Chart(q('.hc-ch'), { h: 240, hover: (L) => { const v = pcr(L); return { x: L, pts: Number.isFinite(v) ? [{ y: v / 1000, cls: 'dot1' }] : [], rows: [`L = ${sig(L, 3)} m`, Number.isFinite(v) ? `P<sub>cr</sub> ${sig(v, 3)} N` : 'buckles under its own weight'] }; } }, q('.hc-ch').nextElementSibling as HTMLElement);
  function update() {
    const s = sec(), Lg = HC.selfBucklingHeight(s.EI, s.w), qd = (s.w * S.L ** 3) / s.EI;
    const Pc = qd >= HC.GREENHILL_Q ? NaN : (HC.criticalTopLoad(qd) * s.EI) / (S.L * S.L);
    const ok = Number.isFinite(Pc) && Pc > S.P;
    const Ph = Number.isFinite(Pc) ? (Pc * S.L * S.L) / s.EI : 0;
    const mode = HC.bucklingMode(Math.min(qd, HC.GREENHILL_Q), Number.isFinite(Pc) ? Ph : 0, 120);
    q('.scene').innerHTML = poleScene(mode, S.L, Lg, S.P, ok, ok ? (S.P > 0 ? `stands: critical load ${sig(Pc / S.P, 3)} × the top load` : 'stands (nothing on top)') : Number.isFinite(Pc) ? 'buckles: the top load exceeds the critical load' : 'buckles under its own weight');
    // chart: critical top load against height, kN
    const L1 = Lg * 0.999, L0 = Math.max(0.05 * Lg, 0.2), Ls = Array.from({ length: 160 }, (_, i) => L0 * (L1 / L0) ** (i / 159));
    const pts = Ls.map((L) => [L, pcr(L) / 1000] as [number, number]).filter(([, v]) => Number.isFinite(v));
    const eul = Ls.map((L) => [L, (Math.PI ** 2 * s.EI) / (4 * L * L) / 1000] as [number, number]);
    const ymax = Math.min(Math.max(...pts.map(([, v]) => v)), Math.max(4 * (Number.isFinite(Pc) ? Pc : 0), 1.5 * S.P, 1) / 1000 * 3) ;
    ch.set({
      xd: [0, Math.max(Lg * 1.05, S.L * 1.05)], yd: [0, Math.max(ymax, (S.P / 1000) * 1.3, 1e-3)], xl: 'height L (m)', yl: 'critical top load (kN)',
      series: [{ pts: eul, cls: 'sm dash' }, { pts, cls: 's1' }],
      dots: [{ x: S.L, y: (Number.isFinite(Pc) ? Pc : 0) / 1000, cls: 'dotr' }],
      vlines: [{ x: Lg, cls: 'cross', label: 'self-buckling' }],
    });
    q('.key4').innerHTML = roHtml([
      ['Self-buckling height (no top load)', `${sig(Lg, 3)}<small>m</small>`, true],
      ['Critical top load at this height', Number.isFinite(Pc) ? `${sig(Pc, 3)}<small>N</small>` : '— (too tall)', true],
      ['Critical load ÷ top load', !Number.isFinite(Pc) ? '— (buckles under its own weight)' : S.P > 0 ? `${sig(Pc / S.P, 3)}${Pc < S.P ? ' — buckles' : ''}` : 'no top load'],
      ['wL³/EI (7.837 at self-buckling)', sig(qd, 4)],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Euler load ignoring the weight', `${sig((Math.PI ** 2 * s.EI) / (4 * S.L * S.L), 3)} N`],
      ['Weight of the pole', `${sig(s.w * S.L, 3)} N (${sig((s.w * S.L) / 9.81, 3)} kg)`],
      ['Bending stiffness EI', `${sig(s.EI, 3)} N m²`],
      ['Timoshenko’s estimate P ≈ π²EI/4L² − 0.3wL', `${sig((Math.PI ** 2 * s.EI) / (4 * S.L * S.L) - 0.3 * s.w * S.L, 3)} N`],
      ['Height grows as', S.t > 0 && S.t < S.D / 2 ? 'about D<sup>2/3</sup> for a thin tube (EI/w ∝ D²)' : 'd<sup>2/3</sup> for a solid rod (EI/w = Ed²/16ρg)'],
    ]);
  }
  update();
  return () => ch.destroy();
};

/* ====================================================================== */
/* Quantum well                                                            */
/* ====================================================================== */
type QSt = { sys: string; F: number; h: number; valley: number };
const QP: Record<string, QSt & { label: string }> = {
  neutron: { label: 'Neutrons above a mirror (Earth’s gravity)', sys: 'neutron', F: 1, h: 20, valley: 0 },
  si1: { label: 'Silicon inversion layer, 0.1 MV/cm', sys: 'si', F: 0.1, h: 20, valley: 0 },
  si10: { label: 'Silicon inversion layer, 1 MV/cm', sys: 'si', F: 1, h: 20, valley: 0 },
};
const QSP: Record<string, CtlSpec> = {
  F: { key: 'F', label: 'Field at the interface ℰ', unit: 'MV/cm', min: 0.01, max: 3, log: true },
  h: { key: 'h', label: 'Absorber height above the mirror (neutron)', unit: 'µm', min: 5, max: 60, step: 0.5 },
};

function wellScene(sys: string, h: number, lv: { zTurn: number }[], pdf: (z: number) => number, zMax: number): string {
  const W = 640, H = 256;
  let g = '';
  if (sys === 'neutron') {
    const y0 = 180, sc = 140 / zMax, yh = y0 - h * 1e-6 * sc, xm0 = 170, xm1 = 500;
    g += `<rect x="${xm0}" y="${y0}" width="${xm1 - xm0}" height="16" fill="var(--blue)" opacity="0.45"/>${txt(xm0, y0 + 38, 'polished glass mirror', 'start', 'var(--ink)', 17)}`;
    g += `<rect x="${xm0 + 110}" y="${yh - 12}" width="${xm1 - xm0 - 110}" height="12" fill="var(--mute)" opacity="0.75"/>${txt(xm1 + 8, yh - 1, `absorber ${sig(h, 3)} µm`, 'start', 'var(--ink)', 16)}`;
    lv.forEach((v, i) => { const y = y0 - v.zTurn * sc; g += `<line x1="${xm0}" x2="${xm1}" y1="${y}" y2="${y}" stroke="var(--red)" stroke-width="1" stroke-dasharray="4 4" opacity="0.6"/>${i < 3 ? txt(xm0 - 8, y + 5, `z${'₁₂₃'[i]} ${sig(v.zTurn * 1e6, 3)} µm`, 'end', 'var(--red)', 15) : ''}`; });
    // classical hops with the energy of state 1 (apex at z₁): quantum mechanically the neutron is spread over |ψ₁|² instead
    const v1 = lv[0].zTurn * sc;
    let path = `M${xm0},${y0}`;
    for (let x = xm0; x < xm1 - 10; x += 41) path += ` Q${x + 20.5},${y0 - 2 * v1} ${x + 41},${y0}`;
    g += `<path d="${path}" fill="none" stroke="var(--red)" stroke-width="1.6" opacity="0.8"/>`;
    g += txt(10, 22, 'Neutrons at 5–10 m/s along the mirror; heights to scale', 'start', 'var(--mute)', 16);
  } else {
    // MOSFET section: gate, oxide, silicon with the inversion layer
    g += `<rect x="40" y="30" width="560" height="34" fill="var(--mute)" opacity="0.65"/>${txt(48, 54, 'gate (+)', 'start', 'var(--bg)', 17)}`;
    g += `<rect x="40" y="64" width="560" height="16" fill="var(--blue)" opacity="0.25"/>${txt(46, 77, 'oxide', 'start', 'var(--ink)', 13)}`;
    g += `<rect x="40" y="80" width="560" height="140" fill="var(--panel)" stroke="var(--rule)"/>${txt(48, 212, 'p-type silicon', 'start', 'var(--mute)', 17)}`;
    const zMean = (2 / 3) * lv[0].zTurn, nmPx = Math.min(26, 136 / (2.6 * zMean * 1e9)); // the lowest state fits in the drawn silicon
    // sample depths from |ψ₁|² by inverting its cumulative distribution on a grid; x from a low-discrepancy sequence
    const zs = Array.from({ length: 400 }, (_, i) => (zMax * i) / 399), cdf = [0];
    for (let i = 1; i < zs.length; i++) cdf.push(cdf[i - 1] + 0.5 * (pdf(zs[i]) + pdf(zs[i - 1])) * (zs[i] - zs[i - 1]));
    const tot = cdf[cdf.length - 1];
    for (let i = 0; i < 240; i++) {
      const x = 46 + 548 * ((i * 0.6180339887) % 1), u = (((i + 0.5) * 0.7548776662) % 1) * tot;
      let k = 1; while (k < cdf.length - 1 && cdf[k] < u) k++;
      const z = zs[k - 1] + ((u - cdf[k - 1]) / Math.max(1e-300, cdf[k] - cdf[k - 1])) * (zs[k] - zs[k - 1]);
      const y = 80 + z * 1e9 * nmPx; if (y < 218) g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" fill="var(--red)" opacity="0.7"/>`;
    }
    g += `<line x1="610" x2="610" y1="80" y2="${80 + zMean * 1e9 * nmPx}" stroke="var(--red)" stroke-width="2"/>${txt(600, 80 + zMean * 1e9 * nmPx + 20, `⟨z⟩ = ${sig(zMean * 1e9, 3)} nm`, 'end', 'var(--red)', 16)}`;
    g += txt(10, 248, 'dots: electrons in the lowest state, drawn to depth scale', 'start', 'var(--mute)', 15);
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${sys === 'neutron' ? 'Neutrons skimming a mirror under an absorber' : 'Cross-section of a MOSFET channel with the inversion layer'}" style="display:block">${g}</svg>`;
}

export const mountQuantumWell: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = QP.neutron;
  const S: QSt = { sys: P.str('sys', d0.sys), F: P.num('F', d0.F), h: P.num('h', d0.h), valley: P.num('valley', d0.valley) };
  if (S.sys !== 'neutron' && S.sys !== 'si') S.sys = 'neutron';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The real system</b></span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Levels and wavefunctions</b> · |ψ|² drawn at each energy</span>${legend([['sk', 'potential F z'], ['s1', '|ψ<sub>k</sub>|²'], ['sm dash', 'energy E<sub>k</sub>']])}</figcaption><div style="position:relative"><svg class="chart qw-ch" role="img" aria-label="Energy levels and probability densities in the linear well"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(QP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="qw-sys"><span>System</span></label><select id="qw-sys"><option value="neutron">Neutron above a mirror</option><option value="si">Electron in a silicon (100) inversion layer</option></select></div>
      <div class="c si-only"><label for="qw-val"><span>Valleys</span></label><select id="qw-val"><option value="0">two-fold, effective mass 0.916 m₀ (lowest ladder)</option><option value="1">four-fold, effective mass 0.190 m₀</option></select></div>
      ${Object.values(QSP).map((s) => ctlHtml(s, 'qw')).join('')}
      <p class="note">An ideal hard floor and an exactly uniform force. For the neutron this is very nearly true. In a MOSFET the field falls off as the electrons screen it, so a self-consistent calculation gives lower levels; the triangular well is the standard first estimate.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const sSel = q<HTMLSelectElement>('#qw-sys'), vSel = q<HTMLSelectElement>('#qw-val');
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(QSP));
  const syncs = Object.values(QSP).map((sp) => bindCtl(el, sp, 'qw', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  sSel.addEventListener('change', () => { S.sys = sSel.value; save(); update(); });
  vSel.addEventListener('change', () => { S.valley = +vSel.value; save(); update(); });
  const setAll = (o: QSt) => { Object.assign(S, o); syncs.forEach((f) => f()); sSel.value = S.sys; vSel.value = String(S.valley); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = QP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  sSel.value = S.sys; vSel.value = String(S.valley);
  const ch = new Chart(q('.qw-ch'), { h: 260 }, q('.qw-ch').nextElementSibling as HTMLElement);
  function update() {
    const neutron = S.sys === 'neutron';
    el.querySelectorAll<HTMLElement>('.si-only').forEach((e) => { e.style.display = neutron ? 'none' : ''; });
    (q('#qw-h-n').closest('.c') as HTMLElement).style.display = neutron ? '' : 'none';
    (q('#qw-F-n').closest('.c') as HTMLElement).style.display = neutron ? 'none' : '';
    const m = neutron ? QW.MN : (S.valley ? QW.SI_MT : QW.SI_ML) * QW.ME;
    const F = neutron ? QW.MN * QW.G0 : QW.QE * S.F * 1e8; // S.F in MV/cm for silicon: 1 MV/cm = 10⁸ V/m
    const { l, E0 } = QW.scales(m, F), lv = QW.levels(m, F, 4), many = QW.levels(m, F, 12);
    const zU = neutron ? 1e-6 : 1e-9, eU = neutron ? QW.QE * 1e-12 : QW.QE * 1e-3, zName = neutron ? 'µm' : 'nm', eName = neutron ? 'peV' : 'meV';
    const zMax = Math.max(lv[3].zTurn * 1.25, neutron ? S.h * 1e-6 * 1.1 : 0);
    const Emax = lv[3].E * 1.15, scaleP = (lv[0].E * 0.55) / Math.max(...Array.from({ length: 200 }, (_, i) => QW.psi(lv[0], l, (zMax * i) / 199) ** 2));
    const zs = Array.from({ length: 300 }, (_, i) => (zMax * i) / 299);
    const series = [{ pts: [[0, 0], [zMax / zU, (F * zMax) / eU]] as [number, number][], cls: 'sk' }];
    for (const v of lv) {
      series.push({ pts: [[0, v.E / eU], [v.zTurn / zU, v.E / eU]] as [number, number][], cls: 'sm dash' });
      series.push({ pts: zs.map((z) => [z / zU, (v.E + scaleP * QW.psi(v, l, z) ** 2) / eU] as [number, number]), cls: 's1' });
    }
    ch.set({ xd: [0, zMax / zU], yd: [0, Emax / eU], xl: `height z (${zName})`, yl: `energy (${eName})`, series, vlines: neutron ? [{ x: S.h, cls: 'cross', label: 'absorber' }] : [] });
    q('.scene').innerHTML = wellScene(S.sys, S.h, lv, (z) => QW.psi(lv[0], l, z) ** 2, zMax);
    const fits = many.filter((v) => v.zTurn < S.h * 1e-6).length; // 12 levels reach 75 µm, past the slider's 60 µm
    q('.key4').innerHTML = roHtml([
      ['Lowest level E₁', `${sig(lv[0].E / eU, 4)}<small>${eName}</small>`, true],
      [neutron ? 'Height of state 1, z₁' : 'Mean depth of state 1, ⟨z⟩', neutron ? `${sig(lv[0].zTurn / zU, 4)}<small>µm</small>` : `${sig(lv[0].zMean / zU, 3)}<small>nm</small>`, true],
      ['Next levels E₂, E₃', `${sig(lv[1].E / eU, 4)}, ${sig(lv[2].E / eU, 4)} ${eName}`],
      [neutron ? 'States lower than the absorber (roughly, those that pass)' : 'Spacing E₂ − E₁', neutron ? String(fits) + (fits === 0 ? ' — the slit is closed' : '') : `${sig((lv[1].E - lv[0].E) / eU, 3)} meV`],
    ]);
    const other = neutron ? null : QW.levels((S.valley ? QW.SI_ML : QW.SI_MT) * QW.ME, F, 1)[0];
    q('.rest').innerHTML = roHtml([
      ['Length scale l = (ħ²/2mF)<sup>1/3</sup>', `${sig(l / zU, 4)} ${zName}`],
      ['Energy scale E₀ = F l', `${sig(E0 / eU, 4)} ${eName}`],
      ['E<sub>k</sub> / E₀ = −a<sub>k</sub> (zeros of Ai)', lv.map((v) => sig(-v.a, 5)).join(', ')],
      ...(neutron
        ? [['Vertical speed for E₁, √(2E₁/m)', `${sig(Math.sqrt((2 * lv[0].E) / m) * 100, 3)} cm/s`]]
        : [['Lowest level in the other valleys', `${sig(other!.E / eU, 4)} meV (${sig(Math.abs(other!.E - lv[0].E) / eU, 3)} meV ${other!.E > lv[0].E ? 'above' : 'below'})`], ['Thermal energy kT at 300 K', '25.9 meV']]),
    ] as string[][]);
  }
  update();
  return () => ch.destroy();
};
