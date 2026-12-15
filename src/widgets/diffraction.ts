/* ==========================================================================
   Knife-edge diffraction widgets:
     • radio hop over a ridge or a roof: profile with the Earth's bulge and the
       first Fresnel zone, the diffraction loss J(ν) exact and ITU-R P.526's fit;
     • light at a straight edge: the fringes on a screen.
   Numerics: src/numerics/diffraction.ts (Fresnel integrals, src/numerics/fresnel.ts)
   ========================================================================== */
import { diffractionFns as DF } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;

/* ====================================================================== */
/* Radio hop                                                               */
/* ====================================================================== */
const LS: Record<string, CtlSpec> = {
  f: { key: 'f', label: 'Frequency', unit: 'MHz', min: 30, max: 100000, log: true },
  d: { key: 'd', label: 'Path length', unit: 'km', min: 0.05, max: 100, log: true },
  x1: { key: 'x1', label: 'Obstacle position along the path', unit: '%', min: 2, max: 98, step: 1 },
  h1: { key: 'h1', label: 'Antenna height at A', unit: 'm', min: 1, max: 500, log: true },
  h2: { key: 'h2', label: 'Antenna height at B', unit: 'm', min: 1, max: 500, log: true },
  ho: { key: 'ho', label: 'Obstacle height above its local ground', unit: 'm', min: 0, max: 600, step: 0.5 },
};
type LSt = { f: number; d: number; x1: number; h1: number; h2: number; ho: number; k: string };
const LP: Record<string, LSt & { label: string }> = {
  mw: { label: 'Microwave link: 6 GHz over 30 km, 40 m towers, a 30 m ridge 12 km out', f: 6000, d: 30, x1: 40, h1: 40, h2: 40, ho: 30, k: '4/3' },
  fm: { label: 'FM radio: 100 MHz from a 150 m mast to a car 40 km away, a 150 m hill halfway', f: 100, d: 40, x1: 50, h1: 150, h2: 1.5, ho: 150, k: '4/3' },
  wifi: { label: 'Wi-Fi: 2.4 GHz over a 10 m roof edge, 150 m from the access point, 200 m link', f: 2400, d: 0.2, x1: 75, h1: 2, h2: 2, ho: 10, k: 'flat' },
};
const KF: Record<string, number> = { '4/3': 4 / 3, '1': 1, '2/3': 2 / 3, flat: Infinity };

export const mountKnifeEdge: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = LP.mw;
  const S: LSt = { f: P.num('f', d0.f), d: P.num('d', d0.d), x1: P.num('x1', d0.x1), h1: P.num('h1', d0.h1), h2: P.num('h2', d0.h2), ho: P.num('ho', d0.ho), k: KF[P.str('k', d0.k)] !== undefined ? P.str('k', d0.k) : '4/3' };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The path</b> · heights exaggerated, ground curved by the Earth's bulge, the first Fresnel zone shaded around the line of sight</span></figcaption><div class="scene"></div></figure>
      <dl class="readouts key4" style="margin-top:14px"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Diffraction loss</b> against ν · dotted: 60 % of F₁ clear (ν = −0.85) and grazing (ν = 0)</span>${legend([['s1', 'exact, from the Fresnel integrals'], ['sm dash', 'ITU-R P.526 fit (ν > −0.78)']])}</figcaption><div style="position:relative"><svg class="chart kec" role="img" aria-label="Knife-edge diffraction loss against the parameter nu"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(LP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(LS).map((s) => ctlHtml(s, 'ke')).join('')}
      <div class="c"><label for="ke-k"><span>Refraction (effective Earth radius factor k)</span></label><select id="ke-k"><option value="4/3">k = 4/3 (standard atmosphere)</option><option value="1">k = 1 (no bending)</option><option value="2/3">k = 2/3 (sub-refraction, worse)</option><option value="flat">flat Earth (short paths)</option></select></div>
      <p class="note">One sharp obstacle, scalar Fresnel–Kirchhoff diffraction (ITU-R P.526 §4.1). Rounded hills, several obstacles and ground reflection add their own terms.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const kSel = q<HTMLSelectElement>('#ke-k'); kSel.value = S.k;
  const save = () => P.set({ ...S });
  const syncs = Object.values(LS).map((sp) => bindCtl(el, sp, 'ke', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  kSel.addEventListener('change', () => { S.k = kSel.value; save(); update(); });
  const setAll = (o: LSt) => { Object.assign(S, o); syncs.forEach((f) => f()); kSel.value = S.k; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = LP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ch = new Chart(q('.kec'), { h: 230, hover: (nu) => ({ x: nu, pts: [{ y: DF.knifeEdgeLoss(nu), cls: 'dot1' }], rows: [`ν = ${sig(nu, 3)}`, `loss ${sig(DF.knifeEdgeLoss(nu), 3)} dB`, nu > -0.78 ? `ITU fit ${sig(DF.knifeEdgeLossITU(nu), 3)} dB` : 'ITU fit not valid here'] }) }, q('.kec').nextElementSibling as HTMLElement);
  function update() {
    const L = { f: S.f * 1e6, d: S.d * 1e3, h1: S.h1, h2: S.h2, d1: (S.x1 / 100) * S.d * 1e3, ho: S.ho, k: KF[S.k] };
    const r = DF.linkBudget(L);
    const nus = Array.from({ length: 321 }, (_, i) => -3 + (8 * i) / 320), nuShow = Math.max(-3, Math.min(5, r.nu));
    ch.set({ xd: [-3, 5], yd: [-2, 30], xl: 'ν (obstacle height above the line of sight, in units of F₁/√2)', yl: 'loss (dB)', series: [{ pts: nus.filter((v) => v > -0.78).map((v) => [v, DF.knifeEdgeLossITU(v)] as [number, number]), cls: 'sm dash' }, { pts: nus.map((v) => [v, DF.knifeEdgeLoss(v)] as [number, number]), cls: 's1' }], vlines: [{ x: 0, cls: 'cross' }, { x: -0.6 * Math.SQRT2, cls: 'cross' }], dots: [{ x: nuShow, y: Math.min(30, DF.knifeEdgeLoss(nuShow)), cls: 'dotr', r: 5 }] });
    q('.scene').innerHTML = profile(L, r);
    const clr = r.clearance;
    q('.key4').innerHTML = roHtml([
      ['Diffraction loss', `${sig(r.J, 3)}<small> dB${r.J < 0 ? ' (a slight gain: the first fringe)' : ''}</small>`, true],
      clr >= 0 ? ['Clearance of the line of sight', `${sig(clr * 100, 3)}<small> % of the first Fresnel zone${clr >= 0.6 ? ' ✓ (≥ 60 %)' : ' (60 % is the usual target)'}</small>`, true]
        : ['Line of sight blocked', `${sig(-clr * 100, 3)}<small> % of F₁: the obstacle top is ${sig(r.h, 3)} m above the line</small>`, true],
      ['ν', sig(r.nu, 4)],
      ['Free-space loss + diffraction', `${sig(r.fspl + r.J, 4)} dB`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Wavelength', r.lambda >= 1 ? `${sig(r.lambda, 3)} m` : `${sig(r.lambda * 100, 3)} cm`],
      ['First Fresnel-zone radius at the obstacle F₁', `${sig(r.F1, 3)} m`],
      ['Line of sight at the obstacle', `${sig(r.los, 4)} m above the chord`],
      ['Earth bulge at the obstacle', Number.isFinite(KF[S.k]) ? `${sig(r.bulge, 3)} m` : 'ignored (flat)'],
      ['Obstacle top above the line of sight h', `${sig(r.h, 3)} m`],
      ['Free-space loss alone', `${sig(r.fspl, 4)} dB`],
      ['ITU-R P.526 fit', r.nu > -0.78 ? `${sig(DF.knifeEdgeLossITU(r.nu), 3)} dB` : 'not valid below ν = −0.78'],
    ]);
  }
  function profile(L: { d: number; h1: number; h2: number; d1: number; ho: number; k: number }, r: ReturnType<typeof DF.linkBudget>): string {
    const W = 640, H = 250, x0 = 40, x1 = W - 40, yb = H - 34;
    const bul = (x: number) => (Number.isFinite(L.k) ? DF.earthBulge(x, L.d, L.k) : 0);
    // vertical scale: fit the towers, the obstacle top and the Fresnel zone
    const F1mid = DF.fresnelRadius(1, r.lambda, L.d / 2, L.d / 2);
    const top = Math.max(L.h1, L.h2, r.top, (L.h1 + L.h2) / 2 + F1mid) * 1.1, bot = Math.min(0, (L.h1 + L.h2) / 2 - F1mid) - 0.08 * top;
    const X = (x: number) => x0 + ((x1 - x0) * x) / L.d, Y = (h: number) => yb - ((yb - 30) * (h - bot)) / (top - bot);
    const n = 120, xs = Array.from({ length: n + 1 }, (_, i) => (L.d * i) / n);
    const los = (x: number) => L.h1 + ((L.h2 - L.h1) * x) / L.d;
    const Fz = (x: number, f = 1) => f * DF.fresnelRadius(1, r.lambda, Math.max(x, 1e-9), Math.max(L.d - x, 1e-9));
    let g = `<rect x="0" y="0" width="${W}" height="${H}" fill="none"/>`;
    // ground (bulge)
    g += `<path d="M${X(0)},${H} ${xs.map((x) => `L${X(x).toFixed(1)},${Y(bul(x)).toFixed(1)}`).join(' ')} L${X(L.d)},${H} Z" fill="var(--mute)" fill-opacity="0.18" stroke="var(--mute)" stroke-width="1.4"/>`;
    // Fresnel zone and 0.6 of it
    g += `<path d="M${xs.map((x) => `${X(x).toFixed(1)},${Y(los(x) + Fz(x)).toFixed(1)}`).join(' L')} L${xs.slice().reverse().map((x) => `${X(x).toFixed(1)},${Y(los(x) - Fz(x)).toFixed(1)}`).join(' L')} Z" fill="var(--blue)" fill-opacity="0.13" stroke="var(--blue)" stroke-opacity="0.5" stroke-width="1"/>`;
    g += `<path d="M${xs.map((x) => `${X(x).toFixed(1)},${Y(los(x) - Fz(x, 0.6)).toFixed(1)}`).join(' L')}" fill="none" stroke="var(--blue)" stroke-dasharray="4 4" stroke-width="1"/>`;
    // towers and line of sight
    const tower = (x: number, h: number, lab: string) => `<line x1="${X(x)}" x2="${X(x)}" y1="${Y(bul(x))}" y2="${Y(h)}" stroke="var(--ink)" stroke-width="2.5"/><circle cx="${X(x)}" cy="${Y(h)}" r="4" fill="var(--ink)"/>` + txt(X(x), Y(h) - 8, lab, 'middle', 'var(--ink)', 14);
    g += `<line x1="${X(0)}" x2="${X(L.d)}" y1="${Y(L.h1)}" y2="${Y(L.h2)}" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="7 4"/>`;
    g += tower(0, L.h1, 'A') + tower(L.d, L.h2, 'B');
    // obstacle as a sharp ridge on the local ground
    const xo = L.d1, w = L.d * 0.03, base = bul(xo), hit = r.h > -0.6 * r.F1;
    g += `<path d="M${X(xo - w)},${Y(bul(xo - w))} L${X(xo)},${Y(base + L.ho)} L${X(xo + w)},${Y(bul(xo + w))} Z" fill="${hit ? 'var(--red)' : 'var(--mute)'}" fill-opacity="${hit ? 0.45 : 0.4}" stroke="${hit ? 'var(--red)' : 'var(--mute)'}" stroke-width="1.4"/>`;
    g += txt(X(xo), Y(base + L.ho) - 8, `h = ${sig(r.h, 3)} m`, 'middle', hit ? 'var(--red)' : 'var(--ink)', 13);
    g += txt(x0, H - 10, `0`, 'middle', 'var(--mute)', 12) + txt(x1, H - 10, L.d >= 1000 ? `${sig(L.d / 1000, 3)} km` : `${sig(L.d, 3)} m`, 'middle', 'var(--mute)', 12);
    g += txt(W / 2, H - 10, `shaded: first Fresnel zone (${sig(F1mid, 3)} m radius at mid-path) · dashed: 60 % of it`, 'middle', 'var(--mute)', 12);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Path profile with towers, obstacle and the first Fresnel zone" style="display:block">${g}</svg>`;
  }
  update();
  return () => { ch.destroy(); };
};

/* ====================================================================== */
/* Light at a straight edge                                                */
/* ====================================================================== */
const ES: Record<string, CtlSpec> = {
  lam: { key: 'lam', label: 'Wavelength', unit: 'nm', min: 380, max: 750, step: 1 },
  z: { key: 'z', label: 'Edge-to-screen distance', unit: 'm', min: 0.05, max: 20, log: true },
};
/** Approximate sRGB of a spectral colour (piecewise-linear fit, for display only). */
function lambdaRGB(nm: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (750 - nm)) / 50 : 1;
  return [r * f, g * f, b * f];
}
export const mountEdgeFringes: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { lam: P.num('lam', 633), z: P.num('z', 1) };
  el.innerHTML = `<div class="cols2"><div>
      <figure class="fig"><figcaption><span><b>On the screen</b> · the edge's shadow on the left of the dashed line, the lit side on the right, as in the plot below</span></figcaption><canvas class="fr" style="width:100%;height:90px;display:block;border-radius:4px" aria-label="Fringes of light at the edge of a shadow"></canvas></figure>
      <figure class="fig" data-dock="primary" style="margin-top:14px"><figcaption><span><b>Intensity</b> across the edge of the shadow</span>${legend([['s1', 'Fresnel diffraction'], ['sm dash', 'geometric shadow']])}</figcaption><div style="position:relative"><svg class="chart frc" role="img" aria-label="Intensity across the shadow edge"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl></div>
      <div class="ctl">${ctlHtml(ES.lam, 'ef')}${ctlHtml(ES.z, 'ef')}<div class="quick" role="group" aria-label="Lasers"><button type="button" data-l="633">He-Ne red 633 nm</button><button type="button" data-l="532">green laser 532 nm</button><button type="button" data-l="405">violet diode 405 nm</button></div><p class="note">A plane wave (a laser beam, or distant light) and a straight, opaque edge. The pattern scales with √(λz).</p></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const save = () => P.set({ ...S });
  const syncs = Object.values(ES).map((sp) => bindCtl(el, sp, 'ef', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; save(); update(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; S.lam = +b.dataset.l!; syncs.forEach((f) => f()); save(); update(); });
  const ch = new Chart(q('.frc'), { h: 220, hover: (xmm) => { const I = DF.edgeIntensity(xmm * 1e-3, S.lam * 1e-9, S.z); return { x: xmm, pts: [{ y: I, cls: 'dot1' }], rows: [`${sig(xmm, 3)} mm`, `I/I₀ = ${sig(I, 3)}`] }; } }, q('.frc').nextElementSibling as HTMLElement);
  const cv = q<HTMLCanvasElement>('.fr');
  const span = () => 6 * Math.sqrt((S.lam * 1e-9 * S.z) / 2) * 1e3; // mm each side
  function drawStrip() {
    const z = sizeCanvas(cv, 90); if (!z) return;
    const { ctx: g, dpr } = z, w = cv.width, h = cv.height, [r, gg, b] = lambdaRGB(S.lam), X = span();
    const img = g.createImageData(w, 1);
    for (let i = 0; i < w; i++) {
      const xmm = -X + (2 * X * i) / (w - 1), I = Math.min(1, DF.edgeIntensity(xmm * 1e-3, S.lam * 1e-9, S.z) / 1.4);
      const v = Math.pow(I, 0.6);
      img.data[4 * i] = 255 * r * v; img.data[4 * i + 1] = 255 * gg * v; img.data[4 * i + 2] = 255 * b * v; img.data[4 * i + 3] = 255;
    }
    for (let y = 0; y < h; y++) g.putImageData(img, 0, y);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(w / dpr / 2, 0); g.lineTo(w / dpr / 2, h / dpr); g.stroke(); g.setLineDash([]);
  }
  function update() {
    const X = span(), xs = Array.from({ length: 601 }, (_, i) => X - (2 * X * i) / 600);
    ch.set({ xd: [-X, X], yd: [0, 1.5], xl: 'position on the screen (mm; positive = lit side)', yl: 'I / I₀', series: [{ pts: [[-X, 0], [0, 0], [0, 1], [X, 1]], cls: 'sm dash' }, { pts: xs.map((x) => [x, DF.edgeIntensity(x * 1e-3, S.lam * 1e-9, S.z)] as [number, number]), cls: 's1' }] });
    const scale = Math.sqrt((S.lam * 1e-9 * S.z) / 2) * 1e3;
    q('.key4').innerHTML = roHtml([
      ['First (brightest) fringe', `${sig(DF.EDGE_FIRST_MAX_NU * scale, 3)}<small> mm into the light, ${sig(DF.EDGE_FIRST_MAX_I, 4)} × the open-beam intensity</small>`, true],
      ['At the geometric shadow edge', '¼ of the open-beam intensity (half the field)', true],
      ['Pattern scale √(λz/2)', `${sig(scale, 3)} mm`],
    ]);
    drawStrip();
  }
  const ro = observeResize(cv, drawStrip);
  update();
  return () => { ch.destroy(); ro.disconnect(); };
};
