/* ==========================================================================
   Straight-fin instrument: a pin or plate fin of uniform section, with the
   temperature along it and the heat it carries against its length.
   Numerics: src/numerics/fin.ts
   ========================================================================== */
import { finFns as F } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, onTheme, readColours, sig, finder } from './chart';
import { finScene } from './scenes';
import { MATERIALS } from './materials';

type Kind = 'pin' | 'plate';
const SPEC: Record<string, CtlSpec> = {
  D: { key: 'D', label: 'Pin diameter D', unit: 'mm', min: 0.2, max: 100, log: true },
  t: { key: 't', label: 'Plate thickness t', unit: 'mm', min: 0.1, max: 50, log: true },
  w: { key: 'w', label: 'Plate width w', unit: 'mm', min: 1, max: 500, log: true },
  L: { key: 'L', label: 'Fin length L', unit: 'mm', min: 1, max: 1000, log: true },
  h: { key: 'h', label: 'Heat transfer coefficient h', unit: 'W/(m² K)', min: 1, max: 1e4, log: true },
  dT: { key: 'dT', label: 'Base temperature above the air θ<sub>b</sub>', unit: 'K', min: 1, max: 500, step: 1 },
};
const SHOW: Record<Kind, string[]> = { pin: ['D'], plate: ['t', 'w'] };
const TIPS: [F.Tip, string][] = [['convective', 'Convection from the tip'], ['insulated', 'Insulated tip'], ['corrected', 'Insulated, corrected length'], ['infinite', 'Infinitely long']];
type St = { mat: string; kind: Kind; tip: F.Tip; D: number; t: number; w: number; L: number; h: number; dT: number };
const PRESETS: Record<string, St & { label: string }> = {
  pin: { label: 'Aluminium pin, still air', mat: 'al', kind: 'pin', tip: 'convective', D: 3, t: 1.5, w: 50, L: 30, h: 15, dT: 40 },
  sink: { label: 'Heat-sink plate fin, with a fan', mat: 'al', kind: 'plate', tip: 'convective', D: 3, t: 1.5, w: 50, L: 40, h: 50, dT: 40 },
  rod: { label: 'Stainless rod out of a hot tank', mat: 'ss', kind: 'pin', tip: 'convective', D: 10, t: 1.5, w: 50, L: 150, h: 10, dT: 150 },
};
const fmtW = (q: number) => (q < 1 ? `${sig(q * 1000, 3)}<small>mW</small>` : `${sig(q, 3)}<small>W</small>`);

export const mountStraightFin: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.pin;
  const S: St = { mat: P.str('mat', d0.mat), kind: P.str('kind', d0.kind) as Kind, tip: P.str('tip', d0.tip) as F.Tip, D: P.num('D', d0.D), t: P.num('t', d0.t), w: P.num('w', d0.w), L: P.num('L', d0.L), h: P.num('h', d0.h), dT: P.num('dT', d0.dT) };
  if (!SHOW[S.kind]) S.kind = 'pin';
  if (!TIPS.some(([k]) => k === S.tip)) S.tip = 'convective';
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = 'al';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The fin</b> · coloured by temperature; arrows show the heat leaving each part</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Temperature along the fin</b> (above the air)</span>${legend([['s1', 'this fin'], ['sm dash', 'infinitely long fin']])}</figcaption><div style="position:relative"><svg class="chart pr" role="img" aria-label="Temperature excess along the fin"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Heat carried against fin length</b></span>${legend([['s1', 'this tip condition'], ['sm dash', 'infinitely long fin']])}</figcaption><div style="position:relative"><svg class="chart ql" role="img" aria-label="Heat flow from the fin against its length"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="fn-mat"><span>Material</span></label><select id="fn-mat">${MATERIALS.map((m) => `<option value="${m.id}">${m.name} (k = ${m.k})</option>`).join('')}</select></div>
      <div class="c"><label for="fn-kind"><span>Shape</span></label><select id="fn-kind"><option value="pin">Round pin</option><option value="plate">Rectangular plate</option></select></div>
      ${Object.values(SPEC).map((s) => `<div data-k="${s.key}">${ctlHtml(s, 'fn')}</div>`).join('')}
      <div class="c"><label for="fn-tip"><span>Tip</span></label><select id="fn-tip">${TIPS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <p class="note">Typical h: still air 5–25, a fan 25–250, water 500–10 000 W/(m² K). The base is held at θ<sub>b</sub> above the surrounding air.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#fn-mat'), kSel = q<HTMLSelectElement>('#fn-kind'), tSel = q<HTMLSelectElement>('#fn-tip');
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(SPEC));
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'fn', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const showKind = () => { for (const k of ['D', 't', 'w']) q(`[data-k="${k}"]`).hidden = !SHOW[S.kind].includes(k); kSel.value = S.kind; mSel.value = S.mat; tSel.value = S.tip; };
  kSel.addEventListener('change', () => { S.kind = kSel.value as Kind; showKind(); save(); update(); });
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  tSel.addEventListener('change', () => { S.tip = tSel.value as F.Tip; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); showKind(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const fin = (L = S.L / 1000): F.Fin => {
    const mm = 1e-3, k = MATERIALS.find((x) => x.id === S.mat)!.k;
    const shape: F.FinShape = S.kind === 'pin' ? { kind: 'pin', D: S.D * mm } : { kind: 'plate', t: S.t * mm, w: S.w * mm };
    return { k, h: S.h, L, shape, tip: S.tip };
  };
  const pr = new Chart(q('.pr'), { h: 240, hover: (xmm) => { const r = F.solveFin(fin()); if (xmm < 0 || xmm > S.L) return null; const v = (S.tip === 'infinite' ? Math.exp((-r.m * xmm) / 1000) : r.theta(xmm / 1000)) * S.dT; return { x: xmm, pts: [{ y: v, cls: 'dot1' }], rows: [`x = ${sig(xmm, 3)} mm`, `<i>θ</i> ${sig(v, 3)} K`] }; } }, q('.pr').nextElementSibling as HTMLElement);
  const ql = new Chart(q('.ql'), { h: 230, hover: (Lmm) => { if (Lmm <= 0) return null; const r = F.solveFin(fin(Lmm / 1000)); return { x: Lmm, pts: [{ y: r.q * S.dT, cls: 'dot1' }], rows: [`L = ${sig(Lmm, 3)} mm`, `<i>q</i> ${sig(r.q * S.dT, 3)} W`, ...(S.tip === 'infinite' ? [] : [`<i>η</i> ${sig(100 * r.eta, 3)} %`])] }; } }, q('.ql').nextElementSibling as HTMLElement);

  let C = readColours();
  function update() {
    const r = F.solveFin(fin()), xs = Array.from({ length: 161 }, (_, i) => (S.L * i) / 160);
    q('.scene').innerHTML = finScene({ C, L: S.L / 1000, thick: (S.kind === 'pin' ? S.D : S.t) / 1000, kind: S.kind, theta: S.tip === 'infinite' ? (x: number) => Math.exp(-r.m * x) : r.theta, thetaB: S.dT, tipLoses: S.tip === 'convective', endless: S.tip === 'infinite' });
    pr.set({ xd: [0, S.L], yd: [0, S.dT * 1.05], xl: 'distance from the base (mm)', yl: 'θ (K)',
      series: [{ pts: xs.map((x) => [x, S.dT * Math.exp((-r.m * x) / 1000)] as [number, number]), cls: 'sm dash' }, { pts: xs.map((x) => [x, S.dT * (S.tip === 'infinite' ? Math.exp((-r.m * x) / 1000) : r.theta(x / 1000))] as [number, number]), cls: 's1' }],
      dots: S.tip !== 'infinite' ? [{ x: S.L, y: S.dT * r.tipTheta, cls: 'dotr' }] : [] });
    const Lmax = Math.max(1.5 * S.L, (3 / r.m) * 1000), Ls = Array.from({ length: 121 }, (_, i) => (Lmax * (i + 0.001)) / 120);
    const qs = Ls.map((Lm) => F.solveFin({ ...fin(Lm / 1000), tip: S.tip === 'infinite' ? 'convective' : S.tip }).q * S.dT);
    ql.set({ xd: [0, Lmax], yd: [0, Math.max(r.qInf * S.dT, ...qs) * 1.08], xl: 'fin length L (mm)', yl: 'heat (W)',
      series: [{ pts: [[0, r.qInf * S.dT], [Lmax, r.qInf * S.dT]], cls: 'sm dash' }, ...(S.tip === 'infinite' ? [] : [{ pts: Ls.map((Lm, i) => [Lm, qs[i]] as [number, number]), cls: 's1' }])],
      dots: [{ x: S.L, y: r.q * S.dT, cls: 'dotr' }] });
    const inf = S.tip === 'infinite';
    q('.key4').innerHTML = [
      ['Heat from the fin', fmtW(r.q * S.dT), true],
      ['Fin efficiency η', inf ? '—' : `${sig(100 * r.eta, 3)}<small>%</small>`],
      ['Effectiveness ε', sig(r.eff, 3)],
      ['Tip above the air', inf ? '0<small>K</small>' : `${sig(r.tipTheta * S.dT, 3)}<small>K</small>`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['m = √(hP / kA<sub>c</sub>)', `${sig(r.m, 4)}<small>1/m</small>`],
      ['mL', sig(r.mL, 4)],
      ['Infinitely long fin would carry', fmtW(r.qInf * S.dT)],
      ['Length for 99 % of that (insulated tip)', `${sig(F.lengthForFraction(r.m, 0.99) * 1000, 3)}<small>mm</small>`],
      ['Corrected length L + A<sub>c</sub>/P', `${sig(r.Lc * 1000, 4)}<small>mm</small>`],
      ['Across-fin Biot number h·(half-thickness)/k', `${sig(r.Bi, 2)}${r.Bi > 0.1 ? ' <small>(too thick for a 1-D fin model)</small>' : ''}`],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  showKind(); update();
  const offTheme = onTheme(() => { C = readColours(); update(); });
  return () => { offTheme(); pr.destroy(); ql.destroy(); };
};
