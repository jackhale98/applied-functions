/* ==========================================================================
   Annular fin instrument: a thin disc fin around a tube or a motor housing,
   with its temperature along the radius and its efficiency compared with a
   straight fin of the same length.
   Numerics: solveAnnular in src/numerics/fin.ts (modified Bessel I₀, I₁, K₀, K₁)
   ========================================================================== */
import { finFns as F } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, onTheme, readColours, sig, finder } from './chart';
import { annularScene } from './scenes';
import { MATERIALS } from './materials';

const SPEC: Record<string, CtlSpec> = {
  Di: { key: 'Di', label: 'Tube outside diameter', unit: 'mm', min: 2, max: 500, log: true },
  Do: { key: 'Do', label: 'Fin outside diameter', unit: 'mm', min: 3, max: 1000, log: true },
  t: { key: 't', label: 'Fin thickness t', unit: 'mm', min: 0.05, max: 20, log: true },
  h: { key: 'h', label: 'Heat transfer coefficient h', unit: 'W/(m² K)', min: 1, max: 1e4, log: true },
  dT: { key: 'dT', label: 'Tube above the air θ<sub>b</sub>', unit: 'K', min: 1, max: 500, step: 1 },
};
type St = { mat: string; Di: number; Do: number; t: number; h: number; dT: number; rim: boolean };
const PRESETS: Record<string, St & { label: string }> = {
  coil: { label: 'Aluminium fin on a 25 mm tube', mat: 'al', Di: 25, Do: 50, t: 1, h: 50, dT: 40, rim: false },
  big: { label: 'Same fin, 80 mm across', mat: 'al', Di: 25, Do: 80, t: 1, h: 50, dT: 40, rim: false },
  steel: { label: 'Steel fin, still air', mat: 'steel', Di: 50, Do: 100, t: 2, h: 10, dT: 60, rim: false },
};

export const mountAnnularFin: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.coil;
  const S: St = { mat: P.str('mat', d0.mat), Di: P.num('Di', d0.Di), Do: P.num('Do', d0.Do), t: P.num('t', d0.t), h: P.num('h', d0.h), dT: P.num('dT', d0.dT), rim: P.str('rim', '0') === '1' };
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = 'al';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The fin, seen along the tube</b> · coloured by temperature</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Temperature across the fin</b> (above the air)</span>${legend([['s1', 'annular fin'], ['sm dash', 'straight fin, same length']])}</figcaption><div style="position:relative"><svg class="chart pr" role="img" aria-label="Temperature excess along the fin radius"></svg><div class="tip"></div></div></figure>
      <p class="warn dow" hidden>The fin’s outside diameter must be larger than the tube.</p><dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Efficiency against fin size</b> (this tube, thickness and h)</span>${legend([['s1', 'annular'], ['sm dash', 'straight, same length']])}</figcaption><div style="position:relative"><svg class="chart ef" role="img" aria-label="Fin efficiency against outside diameter"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="af-mat"><span>Material</span></label><select id="af-mat">${MATERIALS.map((m) => `<option value="${m.id}">${m.name} (k = ${m.k})</option>`).join('')}</select></div>
      ${Object.values(SPEC).map((s) => ctlHtml(s, 'af')).join('')}
      <label class="chk"><input type="checkbox" id="af-rim"> Allow for heat lost from the rim (corrected radius r<sub>2</sub> + t/2)</label>
      <p class="note">Both faces lose heat; the rim is insulated unless the box is ticked. Typical h: still air 5–25, a fan 25–250 W/(m² K).</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#af-mat'), rim = q<HTMLInputElement>('#af-rim');
  const save = () => P.set({ mat: S.mat, Di: S.Di, Do: S.Do, t: S.t, h: S.h, dT: S.dT, rim: S.rim ? '1' : '0' });
  clampTo(S, Object.values(SPEC));
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'af', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const sync = () => { mSel.value = S.mat; rim.checked = S.rim; syncs.forEach((f) => f()); };
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  rim.addEventListener('change', () => { S.rim = rim.checked; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); sync(); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const fin = (Do = S.Do): F.Annular => ({ k: MATERIALS.find((m) => m.id === S.mat)!.k, h: S.h, t: S.t / 1000, r1: S.Di / 2000, r2: Math.max(Do, S.Di * 1.0001) / 2000, corrected: S.rim });
  const pr = new Chart(q('.pr'), { h: 240 });
  const ef = new Chart(q('.ef'), { h: 230, hover: (D) => { if (D <= S.Di) return null; const r = F.solveAnnular(fin(D)); return { x: D, pts: [{ y: 100 * r.eta, cls: 'dot1' }], rows: [`D = ${sig(D, 3)} mm`, `<i>annular</i> ${sig(100 * r.eta, 3)} %`, `<i>straight</i> ${sig(100 * r.etaStraight, 3)} %`, `<i>q</i> ${sig(r.q * S.dT, 3)} W`] }; } }, q('.ef').nextElementSibling as HTMLElement);

  let C = readColours();
  function update() {
    const none = S.Do <= S.Di;
    q('.dow').hidden = !none;
    if (none) { q('.scene').innerHTML = ''; q('.key4').innerHTML = q('.rest').innerHTML = ''; for (const c of [pr, ef]) c.set({ xd: [0, 1], yd: [0, 1], series: [] }); return; }
    const f = fin(), r = F.solveAnnular(f), r1 = f.r1 * 1000, r2 = f.r2 * 1000, L = (r.r2c - f.r1);
    q('.scene').innerHTML = annularScene({ C, r1: f.r1, r2: f.r2, theta: r.theta, thetaB: S.dT });
    const rs = Array.from({ length: 121 }, (_, i) => r1 + ((r2 - r1) * i) / 120);
    const straight = (x: number) => (Math.exp(-r.m * x) + Math.exp(-r.m * (2 * L - x))) / (1 + Math.exp(-2 * r.m * L)); // cosh m(L − x)/cosh mL, without overflow for a long thin fin
    pr.set({ xd: [r1, r2], yd: [0, S.dT * 1.05], xl: 'radius (mm)', yl: 'θ (K)',
      series: [{ pts: rs.map((v) => [v, S.dT * straight((v - r1) / 1000)] as [number, number]), cls: 'sm dash' }, { pts: rs.map((v) => [v, S.dT * r.theta(v / 1000)] as [number, number]), cls: 's1' }],
      dots: [{ x: r2, y: S.dT * r.theta(f.r2), cls: 'dotr' }] });
    const Dmax = Math.max(S.Do * 1.5, S.Di * 4), Ds = Array.from({ length: 121 }, (_, i) => S.Di * 1.001 + ((Dmax - S.Di * 1.001) * i) / 120);
    const res = Ds.map((D) => F.solveAnnular(fin(D)));
    ef.set({ xd: [S.Di, Dmax], yd: [0, 105], xl: 'fin outside diameter (mm)', yl: 'efficiency (%)',
      series: [{ pts: Ds.map((D, i) => [D, 100 * res[i].etaStraight] as [number, number]), cls: 'sm dash' }, { pts: Ds.map((D, i) => [D, 100 * res[i].eta] as [number, number]), cls: 's1' }],
      dots: [{ x: S.Do, y: 100 * r.eta, cls: 'dotr' }] });
    const Bi = (S.h * (S.t / 2000)) / f.k;
    q('.key4').innerHTML = [
      ['Heat from one fin', r.q * S.dT < 1 ? `${sig(r.q * S.dT * 1000, 3)}<small>mW</small>` : `${sig(r.q * S.dT, 3)}<small>W</small>`, true],
      ['Fin efficiency η', `${sig(100 * r.eta, 3)}<small>%</small>`],
      ['Straight fin, same length', `${sig(100 * r.etaStraight, 3)}<small>%</small>`],
      ['Rim above the air', `${sig(S.dT * r.theta(f.r2), 3)}<small>K</small>`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['m = √(2h / kt)', `${sig(r.m, 4)}<small>1/m</small>`],
      ['m(r<sub>2</sub> − r<sub>1</sub>)', sig(r.m * L, 4)],
      ['Effectiveness (vs the bare strip of tube under the fin)', sig(r.eff, 3)],
      ['Fin area, both faces', `${sig(r.Af * 1e4, 3)}<small>cm²</small>`],
      ['Across-fin Biot number h(t/2)/k', `${sig(Bi, 2)}${Bi > 0.1 ? ' <small>(too thick for a 1-D fin model)</small>' : ''}`],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  sync(); update();
  const offTheme = onTheme(() => { C = readColours(); update(); });
  return () => { offTheme(); pr.destroy(); ef.destroy(); };
};
