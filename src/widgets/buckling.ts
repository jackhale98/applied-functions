/* ==========================================================================
   Column buckling instrument: Euler and Johnson critical loads for four end
   conditions, the buckled shape, and where the column sits on the
   critical-stress curve.
   Numerics: src/numerics/buckling.ts
   ========================================================================== */
import { bucklingFns as B } from '../numerics';
import type { Section } from '../numerics/beam';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { MATERIALS } from './materials';
import { columnScene } from './scenes';

type Kind = 'rod' | 'tube' | 'rect';
const SPEC: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Length L', unit: 'mm', min: 10, max: 10000, log: true },
  D: { key: 'D', label: 'Outside diameter D', unit: 'mm', min: 1, max: 500, log: true },
  t: { key: 't', label: 'Wall thickness t', unit: 'mm', min: 0.1, max: 50, log: true },
  b: { key: 'b', label: 'Width b', unit: 'mm', min: 1, max: 500, log: true },
  h: { key: 'h', label: 'Depth h (the thinner side buckles)', unit: 'mm', min: 1, max: 500, log: true },
  P: { key: 'P', label: 'Applied load', unit: 'kN', min: 0.01, max: 10000, log: true },
};
const SHOW: Record<Kind, string[]> = { rod: ['D'], tube: ['D', 't'], rect: ['b', 'h'] };
const ENDS_LABEL: Record<B.Ends, string> = { 'pinned-pinned': 'Pinned at both ends (K = 1)', 'fixed-free': 'Fixed base, free top (K = 2)', 'fixed-pinned': 'Fixed base, pinned top (K = 0.699)', 'fixed-fixed': 'Fixed at both ends (K = 0.5)' };
type St = { mat: string; kind: Kind; ends: B.Ends; L: number; D: number; t: number; b: number; h: number; P: number };
const PRESETS: Record<string, St & { label: string }> = {
  rod: { label: 'Steel rod 20 mm, 1 m', mat: 'steel', kind: 'rod', ends: 'pinned-pinned', L: 1000, D: 20, t: 2, b: 20, h: 20, P: 5 },
  short: { label: 'Same rod, 300 mm', mat: 'steel', kind: 'rod', ends: 'pinned-pinned', L: 300, D: 20, t: 2, b: 20, h: 20, P: 5 },
  pole: { label: 'Aluminium tube as a post', mat: 'al', kind: 'tube', ends: 'fixed-free', L: 2000, D: 40, t: 2, b: 20, h: 20, P: 0.5 },
};
const kN = (N: number) => (N >= 1e3 ? `${sig(N / 1e3, 3)}<small>kN</small>` : `${sig(N, 3)}<small>N</small>`);

export const mountBuckling: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.rod, mats = MATERIALS.filter((m) => m.sy > 0);
  const S: St = { mat: P.str('mat', d0.mat), kind: P.str('kind', d0.kind) as Kind, ends: P.str('ends', d0.ends) as B.Ends, L: P.num('L', d0.L), D: P.num('D', d0.D), t: P.num('t', d0.t), b: P.num('b', d0.b), h: P.num('h', d0.h), P: P.num('P', d0.P) };
  if (!SHOW[S.kind]) S.kind = 'rod';
  if (!B.ENDS.includes(S.ends)) S.ends = 'pinned-pinned';
  if (!mats.some((m) => m.id === S.mat)) S.mat = 'steel';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The column</b> · its ends, the load, and how far it bows</span></figcaption><div class="scene"></div><p class="note" style="margin:4px 0 0">Drawn with an initial crookedness of L/1000, a common straightness tolerance. Under load the bow grows by 1/(1 − P/P<sub>E</sub>), where P<sub>E</sub> is the Euler load: slowly at first, without limit near P<sub>E</sub>.</p></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Critical stress against slenderness KL/r</b></span>${legend([['s1', 'Euler'], ['s2', 'Johnson (short columns)'], ['sm dash', 'yield']])}</figcaption><div style="position:relative"><svg class="chart sc" role="img" aria-label="Critical stress against slenderness, with this column marked"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Buckled shape</b> (first mode, scaled)</span></figcaption><div style="position:relative"><svg class="chart ms" role="img" aria-label="Buckled shape of the column"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="bk-mat"><span>Material</span></label><select id="bk-mat">${mats.map((m) => `<option value="${m.id}">${m.name} (σ<sub>y</sub> ≈ ${sig(m.sy / 1e6, 3)} MPa)</option>`).join('')}</select></div>
      <div class="c"><label for="bk-ends"><span>Ends</span></label><select id="bk-ends">${B.ENDS.map((e) => `<option value="${e}">${ENDS_LABEL[e]}</option>`).join('')}</select></div>
      <div class="c"><label for="bk-kind"><span>Cross-section</span></label><select id="bk-kind"><option value="rod">Solid round rod</option><option value="tube">Round tube</option><option value="rect">Rectangle</option></select></div>
      ${Object.values(SPEC).map((s) => `<div data-k="${s.key}">${ctlHtml(s, 'bk')}</div>`).join('')}
      <p class="note">Yield strengths are typical values; check the grade you use. Ideal ends and a perfectly straight column: real columns carry less (see Assumptions).</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const mSel = q<HTMLSelectElement>('#bk-mat'), eSel = q<HTMLSelectElement>('#bk-ends'), kSel = q<HTMLSelectElement>('#bk-kind');
  const save = () => P.set({ ...S });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'bk', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const show = () => { for (const k of ['D', 't', 'b', 'h']) q(`[data-k="${k}"]`).hidden = !SHOW[S.kind].includes(k); kSel.value = S.kind; mSel.value = S.mat; eSel.value = S.ends; };
  kSel.addEventListener('change', () => { S.kind = kSel.value as Kind; show(); save(); update(); });
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  eSel.addEventListener('change', () => { S.ends = eSel.value as B.Ends; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); show(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const section = (): Section => S.kind === 'rod' ? { kind: 'rod', D: S.D / 1000 } : S.kind === 'tube' ? { kind: 'tube', D: S.D / 1000, t: Math.min(S.t, S.D / 2) / 1000 } : { kind: 'rect', b: Math.max(S.b, S.h) / 1000, h: Math.min(S.b, S.h) / 1000 };
  const sc = new Chart(q('.sc'), { h: 250 }), ms = new Chart(q('.ms'), { h: 200 });
  function update() {
    const m = mats.find((x) => x.id === S.mat)!, r = B.buckle({ E: m.E, sy: m.sy, L: S.L / 1000, section: section(), ends: S.ends });
    {
      // initial bow e₀ = L/1000 in the shape of the first mode, amplified by 1/(1 − P/P_E) (exact for a bow of that shape)
      const PE = r.euler, Pn = S.P * 1e3, ratio = Pn / r.Pcr, amp = Pn < PE ? 1 / (1 - Pn / PE) : Infinity, e0 = S.L / 1000 / 1000;
      q('.scene').innerHTML = columnScene({ shape: B.modeShape(S.ends), ends: S.ends, K: r.K, bow: e0 * amp, ampPx: Math.min(64, 8 * amp), ratio });
    }
    const smax = Math.max(2.2 * r.slenderT, 1.3 * r.slender), ss = Array.from({ length: 301 }, (_, i) => (smax * i) / 300);
    const MPa = (v: number) => v / 1e6;
    sc.set({ xd: [0, smax], yd: [0, MPa(m.sy) * 1.1], xl: 'slenderness KL/r', yl: 'critical stress (MPa)',
      series: [{ pts: [[0, MPa(m.sy)], [smax, MPa(m.sy)]], cls: 'sm dash' },
        { pts: ss.filter((s) => s >= r.slenderT * 0.6).map((s) => [s, Math.min(MPa(m.sy) * 1.1, MPa((Math.PI ** 2 * m.E) / s ** 2))] as [number, number]), cls: 's1' },
        { pts: ss.filter((s) => s <= r.slenderT).map((s) => [s, MPa(B.criticalStress(s, m.E, m.sy))] as [number, number]), cls: 's2' }],
      dots: [{ x: r.slender, y: MPa(r.sigmaCr), cls: 'dotr' }], vlines: [{ x: r.slenderT, cls: 'cross' }] });
    const w = B.modeShape(S.ends), xs = Array.from({ length: 121 }, (_, i) => i / 120);
    ms.set({ xd: [0, S.L], yd: [-1.2, 1.2], xl: 'position along the column (mm)', yl: 'deflection', series: [{ pts: [[0, 0], [S.L, 0]], cls: 'sm thin' }, { pts: xs.map((x) => [x * S.L, w(x)] as [number, number]), cls: 's1' }] });
    const load = S.P * 1000, sf = r.Pcr / load;
    q('.key4').innerHTML = [
      ['Critical load', kN(r.Pcr), true],
      ['Safety factor on buckling', `${sig(sf, 3)}${sf < 1 ? ' <small>(buckles)</small>' : ''}`],
      ['Slenderness KL/r', sig(r.slender, 3)],
      ['Governed by', r.regime === 'Euler' ? 'Euler (elastic)' : 'Johnson (inelastic)'],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Euler load π²EI/(KL)²', kN(r.euler)], ['Effective-length factor K', sig(r.K, 4)], ['Transition slenderness √(2π²E/σy)', sig(r.slenderT, 3)],
      ['Critical stress', `${sig(MPa(r.sigmaCr), 3)}<small>MPa</small>`], ['Radius of gyration r = √(I/A)', `${sig(r.r * 1000, 3)}<small>mm</small>`],
      ['Load that would yield the section, σy A', kN(m.sy * r.A)],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  show(); update();
  return () => { sc.destroy(); ms.destroy(); };
};
