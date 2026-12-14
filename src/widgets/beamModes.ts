/* ==========================================================================
   Beam end-condition explorer: pick the support at each end (clamped, pinned
   or free) and see the first four mode shapes, the frequency function whose
   roots are the eigenvalues λₙ, and how the first frequency compares with a
   cantilever of the same beam.
   Numerics: src/numerics/beamBC.ts
   ========================================================================== */
import { beamBCFns as B } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, legend, sig } from './chart';

type End = B.End;
const NAME: Record<End, string> = { clamped: 'Clamped', pinned: 'Pinned', free: 'Free' };
const EQN: Record<string, string> = {
  'clamped-clamped': 'cos λ cosh λ = 1', 'free-free': 'cos λ cosh λ = 1', 'clamped-free': 'cos λ cosh λ = −1',
  'pinned-pinned': 'sin λ = 0', 'clamped-pinned': 'tan λ = tanh λ', 'free-pinned': 'tan λ = tanh λ',
};
const PRESETS: { k: string; label: string; l: End; r: End }[] = [
  { k: 'cf', label: 'Cantilever', l: 'clamped', r: 'free' },
  { k: 'ss', label: 'Simply supported', l: 'pinned', r: 'pinned' },
  { k: 'cp', label: 'Propped cantilever', l: 'clamped', r: 'pinned' },
  { k: 'cc', label: 'Fixed–fixed', l: 'clamped', r: 'clamped' },
  { k: 'ff', label: 'Free–free', l: 'free', r: 'free' },
];
const MODE_CLS = ['s1', 's2', 's3', 'sr'];
const isEnd = (v: string): v is End => (B.ENDS as string[]).includes(v);
const key = (l: End, r: End) => [l, r].sort().join('-');

/** Support symbols drawn as chart series at x = 0 or 1. */
function support(end: End, x: number): { pts: [number, number][]; cls: string }[] {
  if (end === 'clamped') return [{ pts: [[x, -1.25], [x, 1.25]], cls: 'sk' }];
  if (end === 'pinned') { const w = 0.025; return [{ pts: [[x, 0], [x - w, -0.3], [x + w, -0.3], [x, 0]], cls: 'sk thin' }]; }
  return [];
}

export const mountBeamModes: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let left = P.str('le', 'clamped') as End, right = P.str('re', 'free') as End;
  if (!isEnd(left)) left = 'clamped';
  if (!isEnd(right)) right = 'free';
  const opts = (sel: End) => B.ENDS.map((e) => `<option value="${e}"${e === sel ? ' selected' : ''}>${NAME[e]}</option>`).join('');
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Mode shapes</b> (largest deflection scaled to 1)</span>${legend([1, 2, 3, 4].map((n, i) => [MODE_CLS[i], `mode ${n}`] as [string, string]))}</figcaption><div style="position:relative"><svg class="chart ms" role="img" aria-label="First four mode shapes for the chosen supports"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Frequency function det M(λ)</b> · its zeros are the eigenvalues</span>${legend([['s1', 'det M(λ)'], ['cross', 'asymptote']])}</figcaption><div style="position:relative"><svg class="chart fq" role="img" aria-label="The frequency function against lambda, with its roots marked"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${PRESETS.map((p) => `<button type="button" data-p="${p.k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="bm-l"><span>Left end (x = 0)</span></label><select id="bm-l">${opts(left)}</select></div>
      <div class="c"><label for="bm-r"><span>Right end (x = L)</span></label><select id="bm-r">${opts(right)}</select></div>
      <p class="note">Uniform beam, no axial load. The natural frequencies are ω<sub>n</sub> = λ<sub>n</sub>² √(EI / ρAL⁴), so for the same beam they scale with λ<sub>n</sub>².</p>
      <p class="note eqn"></p></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const lSel = q<HTMLSelectElement>('#bm-l'), rSel = q<HTMLSelectElement>('#bm-r');
  const set = (l: End, r: End) => { left = l; right = r; lSel.value = l; rSel.value = r; P.set({ le: l, re: r }); update(); };
  lSel.addEventListener('change', () => set(lSel.value as End, right));
  rSel.addEventListener('change', () => set(left, rSel.value as End));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const p = PRESETS.find((x) => x.k === b.dataset.p)!; set(p.l, p.r); });

  const ms = new Chart(q('.ms'), { h: 250 });
  const LMAX = 14.5;
  const fq = new Chart(q('.fq'), { h: 230, hover: (l) => { if (l <= 0) return null; const v = B.freqFn(left, right)(l); return { x: l, pts: [{ y: v, cls: 'dot1' }], rows: [`λ = ${l.toFixed(3)}`, `<i>det M</i> ${sig(v, 3)}`] }; } }, q('.fq').nextElementSibling as HTMLElement);
  const xs = Array.from({ length: 241 }, (_, i) => i / 240);

  function update() {
    const lam = B.beamRoots(left, right, 4), rigid = B.rigidModes(left, right), k = key(left, right);
    ms.set({ xd: [-0.04, 1.04], yd: [-1.3, 1.3], xl: 'position along the beam, x / L', yl: 'relative deflection',
      series: [{ pts: [[0, 0], [1, 0]], cls: 'sm thin' }, ...support(left, 0), ...support(right, 1), ...Array.from(lam, (l, i) => {
        const f = B.beamMode(left, right, l), ys = xs.map(f), m = Math.max(...ys.map(Math.abs)) || 1;
        return { pts: xs.map((x, j) => [x, ys[j] / m] as [number, number]), cls: MODE_CLS[i] };
      })] });
    const f = B.freqFn(left, right), ls = Array.from({ length: 581 }, (_, i) => 0.05 + ((LMAX - 0.05) * i) / 580), vs = ls.map(f);
    const ym = Math.max(...vs.map(Math.abs)) * 1.1 || 1;
    const asy = [1, 2, 3, 4, 5].map((n) => B.asymptote(left, right, n)).filter((g) => g > 0 && g < LMAX);
    fq.set({ xd: [0, LMAX], yd: [-ym, ym], xl: 'λ = βL', series: [{ pts: [[0, 0], [LMAX, 0]], cls: 'sm thin' }, { pts: ls.map((l, i) => [l, vs[i]] as [number, number]), cls: 's1' }],
      vlines: asy.map((x) => ({ x, cls: 'cross' })), dots: Array.from(B.beamRoots(left, right, 5)).filter((l) => l < LMAX).map((x) => ({ x, y: 0, cls: 'dotr' })) });
    const cf = B.beamRoots('clamped', 'free', 1)[0] ** 2;
    q('.key4').innerHTML = [
      ['λ₁ (first elastic mode)', sig(lam[0], 6), '', true],
      ['f₁ relative to a cantilever', sig(lam[0] ** 2 / cf, 3), '×'],
      ['f₂ / f₁', sig((lam[1] / lam[0]) ** 2, 3), ''],
      ['Rigid-body modes', rigid ? `${rigid} (λ = 0)` : 'none', ''],
    ].map(([a, v, u, kk]) => `<div class="ro${kk ? ' key' : ''}"><dt>${a}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['λ₁ … λ₄', Array.from(lam, (l) => sig(l, 8)).join(', ')],
      ['f₃ / f₁, f₄ / f₁', `${sig((lam[2] / lam[0]) ** 2, 4)}, ${sig((lam[3] / lam[0]) ** 2, 4)}`],
      ['Large-n asymptote', `λ<sub>n</sub> → ${asyText(k)}`],
      ['λ₄ − asymptote', sig(lam[3] - B.asymptote(left, right, 4), 2)],
    ].map(([a, v]) => `<div class="ro"><dt>${a}</dt><dd>${v}</dd></div>`).join('');
    q('.eqn').innerHTML = `Frequency equation for ${NAME[left].toLowerCase()}–${NAME[right].toLowerCase()}: <b>${EQN[k]}</b>${rigid ? `. The beam can also move as a rigid body (${rigid === 2 ? 'translate and rotate' : 'rotate about the pin'}) at zero frequency.` : '.'}`;
  }
  update();
  return () => { ms.destroy(); fq.destroy(); };
};

function asyText(k: string): string {
  return ({ 'clamped-free': '(n − ½)π', 'pinned-pinned': 'nπ (exact)', 'clamped-clamped': '(n + ½)π', 'free-free': '(n + ½)π', 'clamped-pinned': '(n + ¼)π', 'free-pinned': '(n + ¼)π' } as Record<string, string>)[k];
}
