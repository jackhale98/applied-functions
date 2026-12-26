/* ==========================================================================
   Beam on an elastic foundation: a rail on its track bed, a floating walkway
   on water, a short stiff block. Drawing, deflection, bending moment and
   foundation pressure, with the characteristic length 1/β.
   Numerics: src/numerics/foundation.ts
   ========================================================================== */
import { foundationFns as F } from '../numerics';
import type { End } from '../numerics/beamStatic';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { beamScene } from './beamScene';

const SPEC: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Length L', unit: 'm', min: 0.1, max: 200, log: true },
  EI: { key: 'EI', label: 'Bending stiffness EI', unit: 'kN·m²', min: 0.01, max: 1e6, log: true },
  k: { key: 'k', label: 'Foundation modulus k', unit: 'kN/m²', min: 1, max: 1e6, log: true },
  P: { key: 'P', label: 'Load P₁', unit: 'kN', min: 0, max: 1000, step: 0.01 },
  a: { key: 'a', label: 'Position of P₁, a/L', unit: '', min: 0, max: 1, step: 0.01 },
  P2: { key: 'P2', label: 'Second load P₂', unit: 'kN', min: 0, max: 1000, step: 0.01 },
  s: { key: 's', label: 'Spacing of P₂ after P₁', unit: 'm', min: 0, max: 50, step: 0.01 },
  q: { key: 'q', label: 'Uniform load q', unit: 'kN/m', min: 0, max: 1000, step: 0.01 },
};
type St = { L: number; EI: number; k: number; P: number; a: number; P2: number; s: number; q: number; left: End; right: End; water: boolean };
const PRESETS: Record<string, St & { label: string; name: string }> = {
  rail: { label: 'Rail on ballast, one wheel', name: 'UIC 60 rail, track modulus 34 MN/m²', L: 30, EI: 6380, k: 34000, P: 98, a: 0.5, P2: 0, s: 2.5, q: 0, left: 'free', right: 'free', water: false },
  bogie: { label: 'Rail, two wheels 2.5 m apart', name: 'UIC 60 rail, two wheels (spacing illustrative)', L: 30, EI: 6380, k: 34000, P: 98, a: 0.45, P2: 98, s: 2.5, q: 0, left: 'free', right: 'free', water: false },
  float: { label: 'Floating walkway, one person', name: 'pontoon 1.2 m wide: k = ρgb (illustrative EI)', L: 20, EI: 2000, k: 11.77, P: 0.8, a: 0.5, P2: 0, s: 2, q: 0, left: 'free', right: 'free', water: true },
  block: { label: 'Short stiff block', name: 'βL < π/4: settles almost rigidly', L: 0.6, EI: 6380, k: 34000, P: 98, a: 0.4, P2: 0, s: 1, q: 0, left: 'free', right: 'free', water: false },
};
const ENDS: [End, string][] = [['free', 'Free'], ['pinned', 'Pinned'], ['clamped', 'Clamped']];

export const mountFoundation: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.rail;
  const end = (v: string, d: End): End => (['clamped', 'pinned', 'free'].includes(v) ? (v as End) : d);
  const S: St = { L: P.num('L', d0.L), EI: P.num('EI', d0.EI), k: P.num('k', d0.k), P: P.num('P', d0.P), a: P.num('a', d0.a), P2: P.num('P2', d0.P2), s: P.num('s', d0.s), q: P.num('q', d0.q), left: end(P.str('le', d0.left), 'free'), right: end(P.str('re', d0.right), 'free'), water: P.str('w', '0') === '1' };
  let name = Object.values(PRESETS).map((p) => p.name).find((n) => n === P.str('nm', d0.name)) ?? '';
  const endSel = (id: string, label: string) => `<div class="c"><label for="${id}"><span>${label}</span></label><select id="${id}">${ENDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The beam on its foundation</b> · springs stand for the track bed or the water</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Deflection</b> (a sag plots below the axis)</span>${legend([['s1', 'deflection'], ['sm dash', '±1/β and ±3π/4β from the first load']])}</figcaption><div style="position:relative"><svg class="chart df" role="img" aria-label="Deflection along the beam"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Bending moment</b> (sagging positive)</span></figcaption><div style="position:relative"><svg class="chart bm" role="img" aria-label="Bending moment along the beam"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Foundation reaction</b> k v, per metre of beam</span>${legend([['s1', 'pushing up'], ['sr', 'would have to pull down']])}</figcaption><div style="position:relative"><svg class="chart fp" role="img" aria-label="Foundation reaction along the beam"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${['P', 'a', 'P2', 's', 'q'].map((k) => ctlHtml(SPEC[k], 'ef')).join('')}
      <details class="more" open><summary>Beam and foundation</summary>${['EI', 'k', 'L'].map((k) => ctlHtml(SPEC[k], 'ef')).join('')}${endSel('ef-le', 'Left end')}${endSel('ef-re', 'Right end')}<label class="chk"><input type="checkbox" id="ef-w"> Floating on water (drawing and lift-off note)</label></details>
      <p class="note">Winkler's model: each bit of foundation pushes back in proportion to its own deflection, independently of its neighbours. Water does exactly that (k = ρgb for a float of width b); ballast and soil only roughly, and they cannot pull the beam down where it lifts.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const le = q<HTMLSelectElement>('#ef-le'), re = q<HTMLSelectElement>('#ef-re'), wt = q<HTMLInputElement>('#ef-w');
  const save = () => P.set({ L: S.L, EI: S.EI, k: S.k, P: S.P, a: S.a, P2: S.P2, s: S.s, q: S.q, le: S.left, re: S.right, w: S.water ? '1' : '0', nm: name });
  clampTo(S, Object.values(SPEC));
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'ef', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; name = ''; save(); update(); }));
  const showSel = () => { le.value = S.left; re.value = S.right; wt.checked = S.water; };
  wt.addEventListener('change', () => { S.water = wt.checked; name = ''; save(); update(); });
  le.addEventListener('change', () => { S.left = le.value as End; save(); update(); });
  re.addEventListener('change', () => { S.right = re.value as End; save(); update(); });
  const setAll = (o: St & { name: string }) => { const { name: n, ...st } = o; Object.assign(S, st); name = n; showSel(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  let cur: F.FoundationSolution | null = null;
  const inR = (x: number) => cur && x >= 0 && x <= S.L;
  const df = new Chart(q('.df'), { h: 220, hover: (x) => (inR(x) ? { x, pts: [{ y: -cur!.v(x) * 1000, cls: 'dot1' }], rows: [`x = ${sig(x, 4)} m`, `sag ${sig(cur!.v(x) * 1000, 3)} mm`] } : null) }, q('.df').nextElementSibling as HTMLElement);
  const bm = new Chart(q('.bm'), { h: 200, hover: (x) => (inR(x) ? { x, pts: [{ y: cur!.M(x) / 1000, cls: 'dot1' }], rows: [`x = ${sig(x, 4)} m`, `<i>M</i> ${sig(cur!.M(x) / 1000, 3)} kN·m`] } : null) }, q('.bm').nextElementSibling as HTMLElement);
  const fp = new Chart(q('.fp'), { h: 190, hover: (x) => (inR(x) ? { x, pts: [{ y: (S.k * cur!.v(x)), cls: 'dot1' }], rows: [`x = ${sig(x, 4)} m`, `<i>kv</i> ${sig(S.k * cur!.v(x), 3)} kN/m`] } : null) }, q('.fp').nextElementSibling as HTMLElement);

  function update() {
    const L = S.L, EI = S.EI * 1e3, k = S.k * 1e3;
    const a2 = S.a * L + S.s, points = [{ a: S.a * L, P: S.P * 1e3 }, ...(S.P2 > 0 && a2 <= L ? [{ a: a2, P: S.P2 * 1e3 }] : [])].filter((p) => p.P > 0);
    const prob: F.FoundationProblem = { L, EI, k, left: S.left, right: S.right, points, udls: S.q > 0 ? [{ c: 0, d: L, q: S.q * 1e3 }] : [] };
    const sol = F.solveFoundation(prob); cur = sol;
    const beta = sol.beta, xs = Array.from({ length: 601 }, (_, i) => (L * i) / 600);
    for (const p of points) for (let j = -40; j <= 40; j++) { const x = p.a + (0.2 * j) / beta; if (x >= 0 && x <= L) xs.push(x); } // a very long beam dips and rises within a few 1/β of a load, between the even steps
    xs.sort((u, w) => u - w);
    q('.scene').innerHTML = beamScene({ L, left: S.left, right: S.right, points, udl: prob.udls[0] ?? null, v: sol.v, foundation: S.water ? 'water' : 'springs', label: name || undefined }).svg;
    const vs = xs.map((x) => -sol.v(x) * 1000), vr = Math.max(1e-9, ...vs.map(Math.abs)) * 1.15;
    const a1 = points.length ? points[0].a : 0, marks = [1 / beta, (3 * Math.PI) / (4 * beta)].flatMap((d) => [a1 - d, a1 + d]).filter((x) => x > 0 && x < L && points.length);
    df.set({ xd: [0, L], yd: [-vr, Math.max(0.3 * vr, ...vs) * 1.05], xl: 'x (m)', yl: 'height change (mm)', series: [{ pts: [[0, 0], [L, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x, vs[i]] as [number, number]), cls: 's1' }],
      vlines: marks.map((x) => ({ x, cls: 'sm dash' })) });
    const Ms = xs.map((x) => sol.M(x) / 1000), Mr = Math.max(1e-12, ...Ms.map(Math.abs)) * 1.1;
    bm.set({ xd: [0, L], yd: [Math.min(0, ...Ms) - 0.05 * Mr, Math.max(0, ...Ms) + 0.05 * Mr], xl: 'x (m)', yl: 'M (kN·m)', series: [{ pts: [[0, 0], [L, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x, Ms[i]] as [number, number]), cls: 's1' }] });
    const ps = xs.map((x) => S.k * sol.v(x)), pr = Math.max(1e-12, ...ps.map(Math.abs)) * 1.1;
    fp.set({ xd: [0, L], yd: [Math.min(0, ...ps) - 0.05 * pr, pr], xl: 'x (m)', yl: 'kN/m', series: [{ pts: [[0, 0], [L, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x, Math.max(0, ps[i])] as [number, number]), cls: 's1' }, { pts: xs.map((x, i) => [x, Math.min(0, ps[i])] as [number, number]), cls: 'sr' }] });
    const extreme = (f: (x: number) => number) => xs.reduce((b, x) => (Math.abs(f(x)) > Math.abs(b.v) ? { x, v: f(x) } : b), { x: 0, v: 0 });
    const vm = extreme(sol.v), mm = extreme(sol.M), lifts = xs.some((x) => sol.v(x) < -1e-9 * Math.abs(vm.v));
    const R = sol.reactions, total = R.left + R.right + R.foundation, bL = beta * L;
    const regime = bL < Math.PI / 4 ? 'short: nearly rigid' : bL < Math.PI ? 'intermediate' : 'long: the ends barely interact';
    q('.key4').innerHTML = [
      ['Largest deflection', `${sig(vm.v * 1000, 3)}<small>mm at x = ${sig(vm.x, 3)} m</small>`, true],
      ['Largest bending moment', `${sig(mm.v / 1000, 3)}<small>kN·m at x = ${sig(mm.x, 3)} m</small>`, true],
      ['Characteristic length 1/β', `${sig(1 / beta, 3)}<small>m</small>`],
      ['βL', `${sig(bL, 3)} <small>(${regime})</small>`],
    ].map(([k2, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k2}</dt><dd>${v}</dd></div>`).join('');
    const inf = points.length ? F.infiniteBeam(points[0].P, EI, k) : null;
    q('.rest').innerHTML = [
      ['Infinite-beam values under the first load alone', inf ? `${sig(inf.v0 * 1000, 3)} mm, ${sig(inf.M0 / 1000, 3)} kN·m` : '—'],
      ...(S.P2 > 0 && a2 > L ? [['Second load', `off the end (a + s = ${sig(a2, 3)} m > L): not applied`]] : []),
      ['Rises above its resting position?', !lifts ? 'no' : S.water ? 'yes, somewhere: water still pushes back while the float stays wet' : S.q > 0 ? 'yes: contact would be lost there (a bed cannot pull), and the true lift is larger' : 'yes, somewhere: contact is lost only if this rise exceeds the settlement under the dead weight; add that weight as q to check'],
      ['Carried by the foundation', `${sig(R.foundation / 1000, 4)}<small>kN of ${sig(total / 1000, 4)}</small>`],
      ['Carried by the end supports', Math.abs(R.left + R.right) < 1e-9 * total ? 'nothing' : `${sig((R.left + R.right) / 1000, 3)}<small>kN</small>`],
      ['Largest foundation reaction', `${sig(S.k * Math.abs(vm.v), 3)}<small>kN per metre of beam</small>`],
    ].map(([k2, v]) => `<div class="ro"><dt>${k2}</dt><dd>${v}</dd></div>`).join('');
  }
  showSel(); update();
  return () => { df.destroy(); bm.destroy(); fp.destroy(); };
};
