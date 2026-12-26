/* ==========================================================================
   Sine and cosine integral explorer, and the dipole antenna
   Numerics: src/numerics/sici.ts, src/numerics/dipole.ts
   ========================================================================== */
import { siciFns as SC, dipoleFns as DP } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, minus, sig } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, fig, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
export const mountSiciExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'sc', init: { x: 5, xm: 25 },
    specs: [{ key: 'x', label: 'Evaluate at x', unit: '', min: 0.001, max: 1000 }, { key: 'xm', label: 'Plot range up to', unit: '', min: 5, max: 60 }],
    a: { cls: 'sa', title: '<b>Si(x)</b> and <b>Ci(x)</b>', aria: 'Sine and cosine integrals', lg: [['s1', 'Si(x)'], ['s2', 'Ci(x)'], ['sm dash', 'π/2']] },
    b: { cls: 'sb', title: '<b>With the ripple taken out</b>: the auxiliary functions f and g', aria: 'Auxiliary functions f and g', lg: [['s1', 'f(x)'], ['s2', 'g(x)'], ['sm dash', '1/x, 1/x²']] },
  }, () => draw());
  const { S, q } = K;
  const A = new Chart(q('.sa'), { h: 260, pick: (v) => K.set({ x: Math.max(0.001, +v.toFixed(2)) }), hover: (v) => { if (v <= 0) return null; const r = SC.siciInfo(v); return { x: v, pts: [{ y: r.Si, cls: 'dot1' }, { y: r.Ci, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `Si ${sig(r.Si, 5)}`, `Ci ${sig(r.Ci, 5)}`] }; } }, K.tip('sa'));
  const B = new Chart(q('.sb'), { h: 260, hover: (v) => { if (v <= 0.2) return null; const r = SC.siciInfo(v); return { x: v, pts: [{ y: r.f, cls: 'dot1' }, { y: r.g, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `f ${sig(r.f, 4)}`, `g ${sig(r.g, 4)}`] }; } }, K.tip('sb'));
  function draw() {
    const xs = grid(500, 1e-3, S.xm), r = xs.map((x) => SC.siciInfo(x)), pts = (k: 'Si' | 'Ci' | 'f' | 'g', from = 0): Pt[] => xs.map((x, i) => [x, r[i][k]] as Pt).filter(([x]) => x >= from);
    const at = SC.siciInfo(S.x), inside = S.x <= S.xm;
    A.set({ xd: [0, S.xm], yd: [-1.5, 2.1], xl: 'x', series: [{ pts: [[0, Math.PI / 2], [S.xm, Math.PI / 2]], cls: 'sm dash' }, { pts: pts('Ci'), cls: 's2' }, { pts: pts('Si'), cls: 's1' }], dots: inside ? [{ x: S.x, y: at.Si, cls: 'dotr' }, { x: S.x, y: at.Ci, cls: 'dotr' }] : [] });
    B.set({ xd: [0, S.xm], yd: [0, 1.4], xl: 'x', series: [{ pts: xs.map((x) => [x, 1 / x] as Pt).filter(([, y]) => y < 3), cls: 'sm dash' }, { pts: xs.map((x) => [x, 1 / (x * x)] as Pt).filter(([, y]) => y < 3), cls: 'sm dash' }, { pts: pts('g', 0.05), cls: 's2' }, { pts: pts('f', 0), cls: 's1' }] });
    const d = getDigits();
    K.value(`Si(${S.x}) = ${sig(at.Si, d)}<br>Ci(${S.x}) = ${sig(at.Ci, d)}`, [
      ['Cin(x) = γ + ln x − Ci(x)', sig(at.Cin, d)],
      ['f(x) and g(x)', `${sig(at.f, d)} and ${sig(at.g, d)}`],
      ['Distance of Si from π/2', sig(at.Si - Math.PI / 2, d)],
      ['Method', S.x <= SC.SERIES_MAX ? 'power series (DLMF 6.6.5, 6.6.6)' : 'continued fraction for f and g (DLMF 6.9.1), then 6.2.19 and 6.2.20'],
      ['Accuracy', 'about 10<sup>−14</sup> (Ci relative to 1/x where it crosses zero)'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Dipole antenna ---------------- */
type DS = { f: number; l: number; d: number; Z: number };
const ham: DS = { f: 145, l: 0.98, d: 3, Z: 50 };
const C0 = 299.792458; // m·MHz
const RAD = Math.PI / 180;
export const mountDipole: MountFn = (el, _p, ctx) => {
  const K = appKit<DS>(el, ctx, {
    prefix: 'di', init: ham,
    presets: {
      ham: { label: '2 m band, 145 MHz, 98 cm of 3 mm rod', v: {} },
      half: { label: 'The same, cut to exactly half a wavelength', v: { l: 1.034 } },
      fm: { label: 'FM radio, 98 MHz, 1.45 m of 10 mm tube', v: { f: 98, l: 1.45, d: 10, Z: 75 } },
      wire: { label: '20 m band wire, 14.2 MHz', v: { f: 14.2, l: 10.2, d: 2 } },
      short: { label: '2 m whip pair used at 14.2 MHz: too short', v: { f: 14.2, l: 2, d: 3 } },
      long: { label: 'One and a quarter wavelengths, for gain', v: { l: 2.584 } },
    },
    selects: [{ key: 'Z', label: 'Cable or feeder', options: [['50', '50 Ω coaxial'], ['75', '75 Ω coaxial'], ['300', '300 Ω twin lead'], ['450', '450 Ω open wire']] }],
    specs: [
      { key: 'f', label: 'Frequency', unit: 'MHz', min: 1, max: 6000, log: true },
      { key: 'l', label: 'Total length, tip to tip', unit: 'm', min: 0.005, max: 200, log: true },
      { key: 'd', label: 'Wire diameter', unit: 'mm', min: 0.05, max: 50, log: true },
    ],
    figs: [
      `<figure class="fig"><figcaption><span><b>Where the power goes</b> · field strength against direction, in dB, seen from the side</span></figcaption><div class="polar"></div><p class="small mute" style="margin:6px 0 0">Turn the figure about the wire for the full pattern. Free space; ground and mast are left out.</p></figure>`,
      fig({ cls: 'zz', title: '<b>Impedance at the feed point</b> against length', aria: 'Resistance and reactance against length', lg: [['s1', 'resistance R'], ['s2', 'reactance X'], ['dotr', 'this antenna']], dock: true }),
      fig({ cls: 'sw', title: '<b>Standing-wave ratio</b> across the band', aria: 'Standing-wave ratio against frequency', lg: [['s1', 'with this cable'], ['sm dash', '2 : 1, a common limit'], ['dotr', 'now']] }),
    ].join(''),
    note: 'A straight, thin, lossless wire in free space, fed at its centre, carrying a sinusoidal current. The true current is not quite a sine. For a real rod near half a wavelength R is 11 to 18 % higher than shown and X about 5 Ω higher. Beyond 0.6 wavelengths the figures are rough, and near a full wavelength they are wrong. Nearby ground, masts and people shift real antennas by tens of ohms.',
  }, () => update());
  const { S, q } = K;
  const at = (f: number) => DP.dipole((S.l * f) / C0, ((S.d / 2000) * f) / C0);
  const Zc = new Chart(q('.zz'), { h: 260, hover: (v) => { const r = DP.dipole(v, rad()); return { x: v, pts: [{ y: r.R, cls: 'dot1' }, { y: r.X, cls: 'dot1' }], rows: [`${sig(v, 3)} λ = ${sig((v * C0) / S.f, 3)} m`, `R ${sig(r.R, 3)} Ω`, `X ${sig(r.X, 3)} Ω`] }; } }, K.tip('zz'));
  const Sw = new Chart(q('.sw'), { h: 220, hover: (v) => { const r = at(v), m = DP.match(r.R, r.X, S.Z); return { x: v, pts: [{ y: Math.min(m.swr, 10), cls: 'dot1' }], rows: [`${sig(v, 4)} MHz`, `ratio ${sig(m.swr, 3)}`, `${sig(100 * m.gamma ** 2, 2)} % reflected`] }; } }, K.tip('sw'));
  const rad = () => ((S.d / 2000) * S.f) / C0;
  function polar(len: number, D: number) {
    const Rr = 118, W = 330, cx = W / 2, cy = Rr + 24, floor = -30, r = (db: number) => (Rr * (Math.max(db, floor) - floor)) / -floor;
    const text = (x: number, y: number, s: string, a = 'middle') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" fill="var(--mute)" stroke="var(--bg)" stroke-width="3" paint-order="stroke" font-size="11" font-family="var(--sans)">${s}</text>`;
    let g = '', scale = '';
    for (const db of [0, -10, -20]) { g += `<circle cx="${cx}" cy="${cy}" r="${r(db)}" fill="none" stroke="var(--rule)"/>`; scale += text(cx + 4, cy - r(db) + 12, db ? `${minus(db)} dB` : '0 dB', 'start'); }
    for (let t = 0; t < 180; t += 30) { const c = Math.sin(t * RAD), s = Math.cos(t * RAD); g += `<line x1="${cx - Rr * c}" x2="${cx + Rr * c}" y1="${cy - Rr * s}" y2="${cy + Rr * s}" stroke="var(--rule)"/>`; for (const k of [1, -1]) if (t) g += text(cx + k * (Rr + 15) * c, cy + 4 - k * (Rr + 13) * s * (k === 1 ? 1 : 1), `${k === 1 ? t : 180 - t}°`); }
    const curve = (L: number) => { let mx = 0; const v = Array.from({ length: 361 }, (_, i) => Math.abs(DP.pattern(L, i * RAD))); v.forEach((x) => { mx = Math.max(mx, x); }); return v.map((x, i) => { const a = i * RAD, q0 = r(20 * Math.log10(Math.max(x / mx, 1e-6))); return `${(cx + q0 * Math.sin(a)).toFixed(1)},${(cy - q0 * Math.cos(a)).toFixed(1)}`; }).join(' '); };
    g += `<polyline points="${curve(len)}" fill="var(--blue)" fill-opacity="0.15" stroke="var(--blue)" stroke-width="2.5"/><line x1="${cx}" x2="${cx}" y1="${cy - 46}" y2="${cy + 46}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>${scale}`;
    return `<svg viewBox="0 0 ${W} ${2 * Rr + 48}" width="100%" style="display:block;max-width:420px;margin:auto" role="img" aria-label="Radiation pattern, directivity ${sig(10 * Math.log10(D), 3)} dBi">${g}</svg>`;
  }
  function update() {
    const lam = C0 / S.f, len = S.l / lam, a = rad(), Z = +S.Z, r = DP.dipole(len, a), m = DP.match(r.R, r.X, Z), far = len > 0.8 && Math.abs(len - Math.round(len)) < 0.1, rough = !far && len > 0.6, thick = a > 1e-3;
    const res = DP.resonantLength(a), rr = DP.dipole(res, a), ohm = (v: number) => sig(v, 3);
    q('.polar').innerHTML = polar(len, r.D);
    const l0 = Math.min(0.1, 0.8 * len), l1 = Math.max(0.75, Math.min(3, 1.15 * len)), top = far ? 600 : Math.max(600, 1.25 * Math.abs(r.X), 1.25 * r.R), ls = grid(400, l0, l1), z = ls.map((l) => DP.dipole(l, a));
    Zc.set({ xd: [l0, l1], yd: [-top, top], xl: 'length ÷ wavelength', yl: 'Ω', series: [{ pts: ls.map((l, i) => [l, z[i].R] as Pt), cls: 's1' }, { pts: ls.map((l, i) => [l, z[i].X] as Pt), cls: 's2' }], vlines: res > 0 ? [{ x: res, cls: 'cross', label: 'resonance' }] : [], dots: !far && len <= l1 ? [{ x: len, y: r.R, cls: 'dotr' }, { x: len, y: r.X, cls: 'dotr' }] : [] });
    const fs = grid(240, S.f * 0.85, S.f * 1.15), sw = fs.map((f) => { const p = at(f); return [f, DP.match(p.R, p.X, Z).swr] as Pt; }), least = Math.min(...sw.map((p) => p[1]));
    Sw.set({ xd: [fs[0], fs[240]], yd: [1, 6], xl: 'frequency, MHz', yl: 'ratio', series: [{ pts: [[fs[0], 2], [fs[240], 2]], cls: 'sm dash' }, { pts: sw, cls: 's1' }], texts: m.swr > 6 ? [{ x: S.f, y: 3.6, s: least > 6 ? 'above 6 at every frequency shown' : 'above 6 at your frequency', anchor: 'middle' }] : [], dots: m.swr <= 6 ? [{ x: S.f, y: m.swr, cls: 'dotr', r: 5 }] : [] });
    K.readouts([
      ['Impedance at the feed point', far ? `—${warn('close to a whole wavelength: beyond this model')}` : `${ohm(r.R)} ${r.X < 0 ? '−' : '+'} j${ohm(Math.abs(r.X))} Ω${rough ? warn('longer than 0.6 λ: a rough estimate') : ''}`, true],
      ['Standing-wave ratio on the cable', far ? '—' : `${m.swr > 100 ? 'over 100' : sig(m.swr, 3)}<small> (${sig(100 * m.gamma ** 2, 2)} % of the power comes back)</small>`, true],
      ['Directivity', `${sig(r.D, 3)}<small> (${sig(10 * Math.log10(r.D), 3)} dBi)</small>`],
      ['Cut it to resonate at', res > 0 ? `${sig(res * lam, 3)} m<small> (${sig(res, 3)} λ; then R = ${ohm(rr.R)} Ω, or about 72 Ω for a real rod)</small>` : `—${warn('too thick for this model')}`],
    ], [
      ['Wavelength', `${sig(lam, 4)} m`],
      ['Length ÷ wavelength', sig(len, 4)],
      ['Wire radius ÷ wavelength', `${sig(a, 3)}${thick ? warn('(thick: X may be off by several ohms)') : ''}`],
      ['Radiation resistance at the current maximum', `${ohm(r.Rm)} Ω`],
      ['Reflection coefficient', far ? '—' : sig(m.gamma, 3)],
      ['Power lost to reflection, if the source is matched to the cable', far ? '—' : `${sig(m.lossDb, 3)} dB`],
      ['Series reactance that would tune it', far ? '—' : r.X < 0 ? `coil of ${sig((-r.X / (2 * Math.PI * S.f)) , 3)} µH` : `capacitor of ${sig(1e6 / (2 * Math.PI * S.f * r.X), 3)} pF`],
    ]);
  }
  update();
  return () => { Zc.destroy(); Sw.destroy(); };
};
