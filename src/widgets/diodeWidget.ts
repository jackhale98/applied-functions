/* ==========================================================================
   A diode and a resistor in series: the exact current from Lambert W
   (Wright's ω), the I–V curve with the resistor's load line, and the
   circuit drawn with its readings.
   Numerics: src/numerics/diode.ts
   ========================================================================== */
import { diodeFns as Dd } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';

const SPEC: Record<string, CtlSpec> = {
  V: { key: 'V', label: 'Supply voltage V', unit: 'V', min: -20, max: 50, step: 0.01 },
  R: { key: 'R', label: 'Resistor R', unit: 'Ω', min: 0.1, max: 1e6, log: true },
  Is: { key: 'Is', label: 'Saturation current I<sub>s</sub>', unit: 'A', min: 1e-20, max: 1e-6, log: true },
  n: { key: 'n', label: 'Ideality factor n', unit: '', min: 1, max: 3, step: 0.01 },
};
type St = { V: number; R: number; Is: number; n: number };
const PRESETS: Record<string, St & { label: string }> = {
  sig: { label: 'Silicon signal diode, 5 V through 1 kΩ', V: 5, R: 1000, Is: 2.5e-9, n: 1.75 },
  low: { label: 'Same diode, 1 V through 10 Ω', V: 1, R: 10, Is: 2.5e-9, n: 1.75 },
  led: { label: 'Red LED, 3.3 V through 150 Ω', V: 3.3, R: 150, Is: 1e-18, n: 2 },
};
const kB = 1.380649e-23, qe = 1.602176634e-19;
const fmtI = (I: number) => { const a = Math.abs(I); return a >= 1 ? `${sig(I, 4)} A` : a >= 1e-3 ? `${sig(I * 1e3, 4)} mA` : a >= 1e-6 ? `${sig(I * 1e6, 4)} µA` : `${sig(I * 1e9, 4)} nA`; };

/** The circuit: a battery, the resistor and the diode in a loop, with the current and the two voltage drops. */
function circuitScene(V: number, I: number, Vr: number, Vd: number): string {
  const W = 640, H = 230, L = 90, Rt = 540, T = 50, B = 180;
  const on = I > 1e-6;
  let g = `<path d="M${L},${B} L${L},${T} L${Rt},${T} L${Rt},${B} Z" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
  // battery on the left
  g += `<rect x="${L - 26}" y="${(T + B) / 2 - 18}" width="52" height="36" fill="var(--bg)"/><line x1="${L - 22}" x2="${L + 22}" y1="${(T + B) / 2 - 8}" y2="${(T + B) / 2 - 8}" stroke="var(--ink)" stroke-width="3"/><line x1="${L - 12}" x2="${L + 12}" y1="${(T + B) / 2 + 8}" y2="${(T + B) / 2 + 8}" stroke="var(--ink)" stroke-width="5"/>`;
  g += `<text x="${L - 34}" y="${(T + B) / 2 + 5}" text-anchor="end" fill="var(--ink)" font-size="16" font-family="var(--sans)">${sig(V, 3)} V</text>`;
  // resistor on top
  const rx = 230, rw = 110;
  g += `<rect x="${rx}" y="${T - 12}" width="${rw}" height="24" rx="3" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>`;
  g += `<text x="${rx + rw / 2}" y="${T - 20}" text-anchor="middle" fill="var(--ink)" font-size="15" font-family="var(--sans)">R: ${sig(Vr, 3)} V across</text>`;
  // diode on the right side, pointing down (conventional current clockwise)
  const dy = (T + B) / 2;
  g += `<rect x="${Rt - 22}" y="${dy - 24}" width="44" height="48" fill="var(--bg)"/><path d="M${Rt - 18},${dy - 16} L${Rt + 18},${dy - 16} L${Rt},${dy + 14} Z" fill="${on ? 'var(--red)' : 'var(--panel)'}" stroke="var(--ink)" stroke-width="2"/><line x1="${Rt - 18}" x2="${Rt + 18}" y1="${dy + 14}" y2="${dy + 14}" stroke="var(--ink)" stroke-width="3"/>`;
  g += `<text x="${Rt - 30}" y="${dy + 5}" text-anchor="end" fill="var(--ink)" font-size="15" font-family="var(--sans)">diode: ${sig(Vd, 3)} V</text>`;
  // current arrow
  g += `<path d="M${400},${T + 22} l-10,-6 v12 z" fill="var(--blue)"/><text x="${410}" y="${T + 27}" fill="var(--blue)" font-size="16" font-family="var(--sans)">I = ${fmtI(I)}</text>`;
  g += `<text x="20" y="${H - 10}" fill="var(--mute)" font-size="14" font-family="var(--sans)">${on ? 'conducting: the diode drop barely moves while the current changes a lot' : V < 0 ? 'reverse biased: only the tiny saturation current flows' : 'below turn-on: almost all of the supply sits across the diode'}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The circuit with its current and voltage drops" style="display:block">${g}</svg>`;
}

export const mountDiodeResistor: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.sig;
  const S: St = { V: P.num('V', d0.V), R: P.num('R', d0.R), Is: P.num('Is', d0.Is), n: P.num('n', d0.n) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The circuit</b></span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Where the diode and the resistor agree</b> · I against the diode voltage</span>${legend([['s1', 'diode I<sub>s</sub>(e<sup>V<sub>D</sub>/nV<sub>T</sub></sup> − 1)'], ['s2', 'resistor (V − V<sub>D</sub>)/R'], ['dotr', 'operating point']])}</figcaption><div style="position:relative"><svg class="chart iv" role="img" aria-label="Diode characteristic and load line"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${['V', 'R'].map((k) => ctlHtml(SPEC[k], 'dr')).join('')}
      <details class="more" open><summary>Diode model</summary>${['Is', 'n'].map((k) => ctlHtml(SPEC[k], 'dr')).join('')}</details>
      <p class="note">The presets' diode parameters are illustrative: I<sub>s</sub> and n vary from part to part and with temperature (I<sub>s</sub> rises steeply with temperature, so a warm diode conducts at a lower voltage). Thermal voltage at 25 °C. Series resistance inside the diode and breakdown at large reverse voltage are not modelled.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const save = () => P.set({ ...S });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'dr', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const circ = (): Dd.DiodeCircuit => ({ V: S.V, R: S.R, Is: S.Is, n: S.n, VT: (kB * 298.15) / qe }); // at 25 °C
  const iv = new Chart(q('.iv'), { h: 260, ml: 62, yf: (v) => (v === 0 ? '0' : fmtI(+v.toPrecision(3)).replace(/(\.\d*?)0+ /, '$1 ').replace(/\. /, ' ').replace(' ', '')), hover: (vd) => { const c = circ(), id = c.Is * Math.expm1(vd / (c.n * c.VT)); return { x: vd, rows: [`V<sub>D</sub> = ${sig(vd, 4)} V`, `diode ${fmtI(id)}`, `resistor ${fmtI((c.V - vd) / c.R)}`] }; } }, q('.iv').nextElementSibling as HTMLElement);

  function update() {
    const c = circ(), I = Dd.diodeCurrent(c), Vd = c.V - I * c.R, Vr = I * c.R, nVT = c.n * c.VT;
    q('.scene').innerHTML = circuitScene(c.V, I, Vr, Vd);
    // plot around the operating point: diode voltage from a little below 0 to a little past Vd (or V)
    const vmin = Math.min(-0.1, c.V < 0 ? c.V * 1.05 : -0.1), vmax = Math.max(Vd + 0.15, 0.3), Imax = Math.max(Math.abs(I) * 2, Math.abs(c.V) / c.R * 0.02, c.Is * 3);
    const vs = Array.from({ length: 301 }, (_, i) => vmin + ((vmax - vmin) * i) / 300);
    iv.set({ xd: [vmin, vmax], yd: [Math.min(-Imax * 0.08, I * 1.3), Imax], xl: 'diode voltage V_D (V)', yl: 'current',
      series: [{ pts: [[vmin, 0], [vmax, 0]], cls: 'sm thin' }, { pts: vs.map((v) => [v, Math.min(Imax * 2, c.Is * Math.expm1(v / nVT))] as [number, number]), cls: 's1' }, { pts: vs.map((v) => [v, (c.V - v) / c.R] as [number, number]), cls: 's2' }],
      dots: [{ x: Vd, y: I, cls: 'dotr' }] });
    const cd = Dd.constantDrop(c), z = Math.log((c.Is * c.R) / nVT) + (c.V + c.Is * c.R) / nVT;
    q('.key4').innerHTML = [
      ['Current', fmtI(I), true],
      ['Diode voltage', `${sig(Vd, 4)}<small>V</small>`, true],
      ['Power in the diode', `${sig(Vd * I * 1e3, 3)}<small>mW</small>`],
      ['Thermal voltage kT/q', `${sig(c.VT * 1e3, 4)}<small>mV</small>`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Constant 0.7 V model', c.V > 0.7 ? `${fmtI(cd)} (${cd >= I ? '+' : '−'}${sig(Math.abs(100 * (cd / I - 1)), 2)} %)` : '0 (says the diode is off)'],
      ['Argument z of ω(z)', sig(z, 5)],
      ['Exact current I = (nV<sub>T</sub>/R) ω(z) − I<sub>s</sub>', fmtI(I)],
      ['Small-signal resistance nV<sub>T</sub>/(I + I<sub>s</sub>)', I > 0 ? `${sig(nVT / (I + c.Is), 3)}<small>Ω</small>` : '—'],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  update();
  return () => iv.destroy();
};
