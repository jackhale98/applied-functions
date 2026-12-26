/* ==========================================================================
   Beam deflection: any pair of clamped / pinned / free ends, one point load,
   a uniform load and optional self-weight; deflection, bending moment and
   shear diagrams, peak stress against yield.
   Numerics: src/numerics/beamStatic.ts (sections from beam.ts)
   ========================================================================== */
import { beamFns as Bm, beamStaticFns as B } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { MATERIALS } from './materials';
import { beamScene } from './beamScene';

type Kind = 'tube' | 'rod' | 'rect';
const SPEC: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Span L', unit: 'mm', min: 10, max: 10000, log: true },
  D: { key: 'D', label: 'Outside diameter D', unit: 'mm', min: 1, max: 500, log: true },
  t: { key: 't', label: 'Wall thickness t', unit: 'mm', min: 0.1, max: 50, log: true },
  b: { key: 'b', label: 'Width b', unit: 'mm', min: 1, max: 500, log: true },
  h: { key: 'h', label: 'Depth h (bending direction)', unit: 'mm', min: 0.2, max: 500, log: true },
  P: { key: 'P', label: 'Point load P', unit: 'N', min: 0, max: 100000, step: 1 },
  a: { key: 'a', label: 'Position of P, a/L', unit: '', min: 0, max: 1, step: 0.01 },
  q: { key: 'q', label: 'Uniform load q', unit: 'N/m', min: 0, max: 100000, step: 1 },
};
const SHOW: Record<Kind, string[]> = { tube: ['D', 't'], rod: ['D'], rect: ['b', 'h'] };
type St = { left: B.End; right: B.End; mat: string; kind: Kind; L: number; D: number; t: number; b: number; h: number; P: number; a: number; q: number; sw: boolean };
const PRESETS: Record<string, St & { label: string }> = {
  arm: { label: 'Robot link with a 5 kg payload', left: 'clamped', right: 'free', mat: 'al', kind: 'tube', L: 1000, D: 40, t: 2, b: 40, h: 80, P: 49, a: 1, q: 0, sw: true },
  gantry: { label: 'Gantry beam, carriage at mid-span (illustrative)', left: 'pinned', right: 'pinned', mat: 'al', kind: 'rect', L: 1500, D: 40, t: 2, b: 20, h: 60, P: 300, a: 0.5, q: 0, sw: true },
  pipe: { label: 'Steel pipe welded at both ends', left: 'clamped', right: 'clamped', mat: 'steel', kind: 'tube', L: 3000, D: 60.3, t: 3.9, b: 40, h: 80, P: 0, a: 0.5, q: 250, sw: true },
};
const ENDS: [B.End, string][] = [['clamped', 'Clamped (built in)'], ['pinned', 'Pinned (simple support)'], ['free', 'Free']];
const G = 9.81;

export const mountBeamStatic: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.arm;
  const end = (v: string, d: B.End): B.End => (['clamped', 'pinned', 'free'].includes(v) ? (v as B.End) : d);
  const S: St = {
    left: end(P.str('le', d0.left), d0.left), right: end(P.str('re', d0.right), d0.right), mat: P.str('mat', d0.mat), kind: P.str('kind', d0.kind) as Kind,
    L: P.num('L', d0.L), D: P.num('D', d0.D), t: P.num('t', d0.t), b: P.num('b', d0.b), h: P.num('h', d0.h), P: P.num('P', d0.P), a: P.num('a', d0.a), q: P.num('q', d0.q), sw: P.str('sw', '1') === '1',
  };
  if (!SHOW[S.kind]) S.kind = 'tube';
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = 'al';
  const endSel = (id: string, label: string) => `<div class="c"><label for="${id}"><span>${label}</span></label><select id="${id}">${ENDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The beam</b> · supports, loads and the bent shape</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Deflected shape</b> (true scale in mm; a sag plots below the axis)</span>${legend([['s1', 'deflection'], ['dotr', 'largest']])}</figcaption><div style="position:relative"><svg class="chart df" role="img" aria-label="Deflection along the beam"></svg><div class="tip"></div></div></figure>
      <p class="warn" hidden></p>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Bending moment</b> (sagging positive)</span>${legend([['s1', 'M(x)'], ['sm dash', 'yield moment']])}</figcaption><div style="position:relative"><svg class="chart bm" role="img" aria-label="Bending moment diagram"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Shear force</b></span></figcaption><div style="position:relative"><svg class="chart sf" role="img" aria-label="Shear force diagram"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${endSel('bs-le', 'Left end')}${endSel('bs-re', 'Right end')}
      ${['L', 'P', 'a', 'q'].map((k) => ctlHtml(SPEC[k], 'bs')).join('')}
      <label class="chk"><input type="checkbox" id="bs-sw"> Include the beam's own weight</label>
      <details class="more" open><summary>Section and material</summary>
      <div class="c"><label for="bs-mat"><span>Material</span></label><select id="bs-mat">${MATERIALS.filter((m) => m.sy > 0).map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></div>
      <div class="c"><label for="bs-kind"><span>Cross-section</span></label><select id="bs-kind"><option value="tube">Round tube</option><option value="rod">Solid round rod</option><option value="rect">Rectangle</option></select></div>
      ${['D', 't', 'b', 'h'].map((k) => `<div data-k="${k}">${ctlHtml(SPEC[k], 'bs')}</div>`).join('')}</details>
      <p class="note">Slender, straight, linear-elastic beam with small deflections and ideal supports; shear deformation is ignored (about 3 % extra deflection at span ÷ depth = 10 for a simply supported rectangle; several times more with clamped ends or thin-walled tubes). Yield strengths are typical values.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const le = q<HTMLSelectElement>('#bs-le'), re = q<HTMLSelectElement>('#bs-re'), mSel = q<HTMLSelectElement>('#bs-mat'), kSel = q<HTMLSelectElement>('#bs-kind'), sw = q<HTMLInputElement>('#bs-sw');
  const save = () => P.set({ le: S.left, re: S.right, mat: S.mat, kind: S.kind, L: S.L, D: S.D, t: S.t, b: S.b, h: S.h, P: S.P, a: S.a, q: S.q, sw: S.sw ? '1' : '0' });
  clampTo(S, Object.values(SPEC));
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'bs', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const showAll = () => { for (const k of ['D', 't', 'b', 'h']) q(`[data-k="${k}"]`).hidden = !SHOW[S.kind].includes(k); kSel.value = S.kind; mSel.value = S.mat; le.value = S.left; re.value = S.right; sw.checked = S.sw; };
  le.addEventListener('change', () => { S.left = le.value as B.End; save(); update(); });
  re.addEventListener('change', () => { S.right = re.value as B.End; save(); update(); });
  kSel.addEventListener('change', () => { S.kind = kSel.value as Kind; showAll(); save(); update(); });
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  sw.addEventListener('change', () => { S.sw = sw.checked; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); showAll(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const mm = 1e-3;
  const section = (): { s: Bm.Section; c: number } => {
    if (S.kind === 'tube') return { s: { kind: 'tube', D: S.D * mm, t: Math.min(S.t, S.D / 2) * mm }, c: (S.D / 2) * mm };
    if (S.kind === 'rod') return { s: { kind: 'rod', D: S.D * mm }, c: (S.D / 2) * mm };
    return { s: { kind: 'rect', b: S.b * mm, h: S.h * mm }, c: (S.h / 2) * mm };
  };
  let cur: { sol: B.BeamSolution; L: number } | null = null;
  const at = (xmm: number) => (cur && xmm >= 0 && xmm <= S.L ? xmm / 1000 : null);
  const df = new Chart(q('.df'), { h: 220, hover: (xmm) => { const x = at(xmm); if (x === null) return null; const v = cur!.sol.v(x) * 1000; return { x: xmm, pts: [{ y: -v, cls: 'dot1' }], rows: [`x = ${sig(xmm, 4)} mm`, `sag ${sig(v, 3)} mm`, `slope ${sig(cur!.sol.slope(x) * 1000, 3)} mrad`] }; } }, q('.df').nextElementSibling as HTMLElement);
  const bm = new Chart(q('.bm'), { h: 210, hover: (xmm) => { const x = at(xmm); if (x === null) return null; const M = cur!.sol.M(x); return { x: xmm, pts: [{ y: M, cls: 'dot1' }], rows: [`x = ${sig(xmm, 4)} mm`, `<i>M</i> ${sig(M, 3)} N·m`] }; } }, q('.bm').nextElementSibling as HTMLElement);
  const sf = new Chart(q('.sf'), { h: 190, hover: (xmm) => { const x = at(xmm); if (x === null) return null; const V = cur!.sol.V(x); return { x: xmm, pts: [{ y: V, cls: 'dot1' }], rows: [`x = ${sig(xmm, 4)} mm`, `<i>V</i> ${sig(V, 3)} N`] }; } }, q('.sf').nextElementSibling as HTMLElement);

  function update() {
    const warn = q('.warn');
    if (!B.isStable(S.left, S.right)) {
      warn.hidden = false;
      warn.textContent = `${S.left === 'free' ? 'Free' : 'Pinned'} at the left and ${S.right} at the right cannot carry load: the beam would ${S.left === 'free' && S.right === 'free' ? 'fall' : 'swing about the pin'}. Clamp one end, or support both.`;
      cur = null;
      q('.scene').innerHTML = '';
      for (const c of [df, bm, sf]) c.set({ xd: [0, S.L], yd: [-1, 1], xl: 'x (mm)', series: [] });
      q('.key4').innerHTML = ''; q('.rest').innerHTML = '';
      return;
    }
    warn.hidden = true;
    const m = MATERIALS.find((x) => x.id === S.mat)!, { s, c } = section(), { A, I } = Bm.sectionProps(s);
    const L = S.L * mm, qs = S.sw ? m.rho * A * G : 0, EI = m.E * I;
    const prob: B.BeamProblem = { L, EI, left: S.left, right: S.right, points: S.P > 0 ? [{ a: S.a * L, P: S.P }] : [], udls: S.q + qs > 0 ? [{ c: 0, d: L, q: S.q + qs }] : [] };
    const sol0 = B.solveBeam(prob), total = S.P + (S.q + qs) * L;
    // shear just inside the ends: a load standing on a support goes straight into it and bends nothing
    const sol = { ...sol0, V: (x: number) => { const v = sol0.V(Math.max(x, L * 1e-9)); return Math.abs(v) < 1e-9 * total ? 0 : v; } }; cur = { sol, L };
    const xs = Array.from({ length: 401 }, (_, i) => (L * i) / 400), aL = S.a * L;
    if (S.P > 0 && aL > 0 && aL < L) xs.push(aL * (1 - 1e-9), aL * (1 + 1e-9)); // sharp corner in M and jump in V at the load
    xs.sort((u, w) => u - w);
    q('.scene').innerHTML = beamScene({ L, left: S.left, right: S.right, points: prob.points, udl: prob.udls[0] ?? null, v: sol.v,
      label: `${S.kind === 'tube' && S.t < S.D / 2 ? `${sig(S.D, 3)} × ${sig(S.t, 2)} mm tube` : S.kind !== 'rect' ? `${sig(S.D, 3)} mm rod` : `${sig(S.b, 3)} × ${sig(S.h, 3)} mm bar`}, ${m.name.toLowerCase()}` }).svg;
    const vmax = B.extreme(sol.v, L, [aL]), Mmax = B.extreme(sol.M, L, [aL, 0, L]), Vmax = B.extreme(sol.V, L, [0, L]);
    const vs = xs.map((x) => -sol.v(x) * 1000), vr = Math.max(1e-6, Math.abs(vmax.value) * 1000) * 1.2;
    df.set({ xd: [0, S.L], yd: [-vr, Math.max(vr * 0.25, ...vs) * 1.05], xl: 'x (mm)', yl: 'height change (mm)', series: [{ pts: [[0, 0], [S.L, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x * 1000, vs[i]] as [number, number]), cls: 's1' }],
      dots: [{ x: vmax.x * 1000, y: -vmax.value * 1000, cls: 'dotr' }] });
    const My = (m.sy * I) / c, Ms = xs.map((x) => sol.M(x)), Mr = Math.max(1e-9, ...Ms.map(Math.abs)) * 1.15;
    bm.set({ xd: [0, S.L], yd: [Math.min(0, ...Ms) - 0.05 * Mr, Math.max(0, ...Ms) + 0.05 * Mr], xl: 'x (mm)', yl: 'M (N·m)',
      series: [{ pts: [[0, 0], [S.L, 0]], cls: 'sm thin' }, ...(My < 1.5 * Mr ? [{ pts: [[0, My], [S.L, My]] as [number, number][], cls: 'sm dash' }, { pts: [[0, -My], [S.L, -My]] as [number, number][], cls: 'sm dash' }] : []), { pts: xs.map((x, i) => [x * 1000, Ms[i]] as [number, number]), cls: 's1' }] });
    const Vs = xs.map((x) => sol.V(x)), Vr = Math.max(1e-9, ...Vs.map(Math.abs)) * 1.15;
    sf.set({ xd: [0, S.L], yd: [-Vr, Vr], xl: 'x (mm)', yl: 'V (N)', series: [{ pts: [[0, 0], [S.L, 0]], cls: 'sm thin' }, { pts: xs.map((x, i) => [x * 1000, Vs[i]] as [number, number]), cls: 's1' }] });
    const sig_ = (Math.abs(Mmax.value) * c) / I, fos = m.sy / sig_, ratio = L / Math.abs(vmax.value);
    const R = sol.reactions, endTxt = (e: B.End, r: { F: number; M: number }) => (e === 'free' ? 'free end' : `${sig(r.F, 3)} N up${e === 'clamped' ? `; ${sig(Math.abs(r.M), 3)} N·m ${r.M < 0 ? 'hogging' : 'sagging'}` : ''}`);
    q('.key4').innerHTML = [
      ['Largest deflection', `${sig(vmax.value * 1000, 3)}<small>mm at x = ${sig(vmax.x * 1000, 3)} mm</small>`, true],
      ['Span ÷ deflection', `L / ${ratio >= 1e5 ? '> 10⁵' : sig(ratio, 3)}${ratio < 10 ? ' <small style="color:var(--red)">too large for this small-deflection theory: the real beam moves less</small>' : ''}`, true],
      ['Peak bending stress', `${sig(sig_ / 1e6, 3)}<small>MPa</small>`],
      ['Yield ÷ peak stress', `${sig(fos, 3)}${fos < 1 ? ' <small>(yields)</small>' : ''}`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Largest bending moment', `${sig(Mmax.value, 3)}<small>N·m at x = ${sig(Mmax.x * 1000, 3)} mm</small>`],
      ['Largest shear force', `${sig(Math.abs(Vmax.value), 3)}<small>N</small>`],
      ['Left support: reaction; bending moment there', endTxt(S.left, R.left)],
      ['Right support: reaction; bending moment there', endTxt(S.right, R.right)],
      ['Self-weight', S.sw ? `${sig(qs, 3)}<small>N/m (${sig(qs * L, 3)} N in all)</small>` : 'not included'],
      ['Bending stiffness EI', `${sig(EI, 3)}<small>N·m²</small>`],
      ['Second moment of area I', `${sig(I * 1e12, 3)}<small>mm⁴</small>`],
      ['Span ÷ depth', sig(S.L / (S.kind === 'rect' ? S.h : S.D), 3)],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  showAll(); update();
  return () => { df.destroy(); bm.destroy(); sf.destroy(); };
};
