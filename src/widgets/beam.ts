/* ==========================================================================
   Cantilever designer: natural frequencies and mode shapes of a uniform
   cantilever with an optional tip payload (robot link, probe, sensor arm).
   Numerics: src/numerics/beam.ts
   ========================================================================== */
import { beamFns as Bm } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { MATERIALS } from './materials';
import { animate, armScene } from './scenes';

type Kind = 'tube' | 'rod' | 'rect';
const SPEC: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Length L', unit: 'mm', min: 10, max: 5000, log: true },
  D: { key: 'D', label: 'Outside diameter D', unit: 'mm', min: 1, max: 300, log: true },
  t: { key: 't', label: 'Wall thickness t', unit: 'mm', min: 0.1, max: 50, log: true },
  b: { key: 'b', label: 'Width b', unit: 'mm', min: 1, max: 300, log: true },
  h: { key: 'h', label: 'Depth h (bending direction)', unit: 'mm', min: 0.2, max: 300, log: true },
  M: { key: 'M', label: 'Tip payload M', unit: 'kg', min: 0, max: 50, step: 0.01 },
};
const SHOW: Record<Kind, string[]> = { tube: ['D', 't'], rod: ['D'], rect: ['b', 'h'] };
type St = { mat: string; kind: Kind; L: number; D: number; t: number; b: number; h: number; M: number };
const PRESETS: Record<string, St & { label: string }> = {
  arm: { label: 'Robot link: aluminium tube', mat: 'al', kind: 'tube', L: 1000, D: 40, t: 2, b: 20, h: 5, M: 1 },
  ruler: { label: 'Steel ruler', mat: 'steel', kind: 'rect', L: 300, D: 10, t: 1, b: 30, h: 1, M: 0 },
  probe: { label: 'Steel probe rod', mat: 'steel', kind: 'rod', L: 150, D: 6, t: 1, b: 20, h: 5, M: 0.02 },
};
const MODE_CLS = ['s1', 's2', 's3', 'sr'];

export const mountCantilever: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.arm;
  const S: St = { mat: P.str('mat', d0.mat), kind: P.str('kind', d0.kind) as Kind, L: P.num('L', d0.L), D: P.num('D', d0.D), t: P.num('t', d0.t), b: P.num('b', d0.b), h: P.num('h', d0.h), M: P.num('M', d0.M) };
  if (!SHOW[S.kind]) S.kind = 'tube';
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = 'al';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The arm</b> · swinging in one mode</span><span class="seg" role="group" aria-label="Mode shown">${[1, 2, 3, 4].map((n) => `<button type="button" data-mode="${n}" aria-pressed="${n === 1}">${n}</button>`).join('')}</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Mode shapes</b> (largest deflection scaled to 1)</span>${legend([1, 2, 3, 4].map((n, i) => [MODE_CLS[i], `mode ${n}`] as [string, string]))}</figcaption><div style="position:relative"><svg class="chart ms" role="img" aria-label="First four mode shapes along the beam"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>First frequency against payload</b></span>${legend([['s1', 'exact'], ['sr dash', 'Rayleigh estimate']])}</figcaption><div style="position:relative"><svg class="chart pl" role="img" aria-label="First natural frequency against tip payload"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="cb-mat"><span>Material</span></label><select id="cb-mat">${MATERIALS.filter((m) => m.id !== 'conc').map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></div>
      <div class="c"><label for="cb-kind"><span>Cross-section</span></label><select id="cb-kind"><option value="tube">Round tube</option><option value="rod">Solid round rod</option><option value="rect">Rectangle</option></select></div>
      ${Object.values(SPEC).map((s) => `<div data-k="${s.key}">${ctlHtml(s, 'cb')}</div>`).join('')}
      <p class="note">Clamped rigidly at the base, free at the tip; the payload is a point mass (its rotary inertia is ignored). Typical E: steel 200, aluminium 69, ABS 2.3 GPa.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const mSel = q<HTMLSelectElement>('#cb-mat'), kSel = q<HTMLSelectElement>('#cb-kind');
  const save = () => P.set({ ...S });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'cb', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const showKind = () => { for (const k of ['D', 't', 'b', 'h']) q(`[data-k="${k}"]`).hidden = !SHOW[S.kind].includes(k); kSel.value = S.kind; mSel.value = S.mat; };
  kSel.addEventListener('change', () => { S.kind = kSel.value as Kind; showKind(); save(); update(); });
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); showKind(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const section = (): Bm.Section => {
    const mm = 1e-3;
    if (S.kind === 'tube') return { kind: 'tube', D: S.D * mm, t: Math.min(S.t, S.D / 2) * mm };
    if (S.kind === 'rod') return { kind: 'rod', D: S.D * mm };
    return { kind: 'rect', b: S.b * mm, h: S.h * mm };
  };
  const beam = () => { const m = MATERIALS.find((x) => x.id === S.mat)!; return { E: m.E, rho: m.rho, L: S.L / 1000, section: section(), tipMass: S.M }; };
  const ms = new Chart(q('.ms'), { h: 250 });
  const pl = new Chart(q('.pl'), { h: 230, hover: (Mx) => { if (Mx < 0) return null; const r = Bm.cantileverFrequencies({ ...beam(), tipMass: Mx }, 1); return { x: Mx, rows: [`M = ${sig(Mx, 3)} kg`, `<i>exact</i> ${sig(r.f[0], 3)} Hz`, `<i>Rayleigh</i> ${sig(r.rayleigh, 3)} Hz`] }; } }, q('.pl').nextElementSibling as HTMLElement);

  let shown = 1, arm: Parameters<typeof armScene>[0] | null = null;
  q('.seg').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mode]'); if (!b) return; shown = +b.dataset.mode!; q('.seg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); update(); });
  function update() {
    const c = beam(), r = Bm.cantileverFrequencies(c, 4);
    { const l = r.lam[shown - 1], tip = Bm.modeShape(l, 1) || 1; arm = { shape: (xi) => Bm.modeShape(l, xi) / Math.abs(tip) * Math.sign(tip) / Math.max(1, ...Array.from({ length: 51 }, (_, i) => Math.abs(Bm.modeShape(l, i / 50) / tip))), payload: S.M, beamMass: r.beamMass, f: r.f[shown - 1], mode: shown }; }
    // mode shapes, each scaled to unit maximum, along x in mm
    const xs = Array.from({ length: 201 }, (_, i) => i / 200);
    ms.set({ xd: [0, S.L], yd: [-1.1, 1.1], xl: 'distance from the clamp (mm)', yl: 'relative deflection',
      series: [{ pts: [[0, 0], [S.L, 0]], cls: 'sm thin' }, ...Array.from(r.lam, (l, i) => {
        const ys = xs.map((x) => Bm.modeShape(l, x)), m = Math.max(...ys.map(Math.abs)) || 1, sg = Math.sign(ys[ys.length - 1]) || 1;
        return { pts: xs.map((x, k) => [x * S.L, (sg * ys[k]) / m] as [number, number]), cls: MODE_CLS[i] };
      })] });
    // f1 against payload: 0 … max(3 × beam mass, 1.5 × current)
    const Mmax = Math.max(3 * r.beamMass, 1.5 * S.M, 1e-6), Ms = Array.from({ length: 81 }, (_, i) => (Mmax * i) / 80);
    const fx = Ms.map((Mx) => Bm.cantileverFrequencies({ ...c, tipMass: Mx }, 1));
    pl.set({ xd: [0, Mmax], yd: [0, 1.08 * fx[0].f[0]], xl: 'tip payload M (kg)', yl: 'first frequency (Hz)',
      series: [{ pts: Ms.map((Mx, i) => [Mx, fx[i].rayleigh] as [number, number]), cls: 'sr dash' }, { pts: Ms.map((Mx, i) => [Mx, fx[i].f[0]] as [number, number]), cls: 's1' }],
      dots: [{ x: S.M, y: r.f[0], cls: 'dotr' }] });
    const err = 100 * (r.rayleigh / r.f[0] - 1);
    q('.key4').innerHTML = [
      ['First natural frequency', sig(r.f[0], 3), 'Hz', true],
      ['Second', sig(r.f[1], 3), 'Hz'],
      ['Beam mass', sig(r.beamMass, 3), 'kg'],
      ['Payload ÷ beam mass', sig(r.mu, 3), ''],
    ].map(([k, v, u, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Third, fourth', `${sig(r.f[2], 3)}, ${sig(r.f[3], 3)}`, 'Hz'],
      ['Ratio f₂ / f₁', sig(r.f[1] / r.f[0], 3), ''],
      ['Rayleigh estimate of f₁', `${sig(r.rayleigh, 3)} (${err >= 0 ? '+' : '−'}${sig(Math.abs(err), 2)} %)`, 'Hz'],
      ['Tip stiffness 3EI/L³', sig(r.k / 1000, 3), 'N/mm'],
      ['Static tip deflection under the payload', r.k > 0 ? sig((S.M * 9.81 * 1000) / r.k, 3) : '—', 'mm'],
      ['Eigenvalues β<sub>n</sub>L', Array.from(r.lam, (l) => sig(l, 5)).join(', '), ''],
      ['Second moment of area I', sig(r.I * 1e12, 3), 'mm⁴'],
    ].map(([k, v, u]) => `<div class="ro"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');
  }
  showKind(); update();
  const stopAnim = animate(q('.scene'), (ph) => (arm ? armScene(arm, ph) : ''));
  return () => { stopAnim(); ms.destroy(); pl.destroy(); };
};
