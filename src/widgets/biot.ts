/* ==========================================================================
   Convective cooling widgets: the cooling instrument (wall / cylinder /
   sphere with surface coefficient h, compared with the fixed-surface limit
   and with lumped capacitance) and the eigenvalue explorer.
   Numerics: src/numerics/biot.ts (and conduction.ts for the Bi → ∞ limit).
   ========================================================================== */
import { besselJ, biotFns as Bt, conduction as Cd } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, css, ctlHtml, type CtlSpec, fT, fTime, legend, onTheme, readColours, sig, sizeCanvas } from './chart';
import { drawSection, NR } from './conduction';
import { MATERIALS } from './materials';

type G = Cd.Geometry;
const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const GEO: Record<G, { name: string; size: string; pos: string; va: string }> = {
  slab: { name: 'Wall or plate', size: 'Half-thickness L', pos: 'distance from mid-plane (mm)', va: 'L' },
  cylinder: { name: 'Long cylinder', size: 'Radius R', pos: 'radius r (mm)', va: 'R/2' },
  sphere: { name: 'Sphere', size: 'Radius R', pos: 'radius r (mm)', va: 'R/3' },
};
const SPEC: Record<string, CtlSpec> = {
  L: { key: 'L', label: 'Size', unit: 'mm', min: 0.05, max: 500, log: true },
  h: { key: 'h', label: 'Heat transfer coefficient h', unit: 'W/(m² K)', min: 1, max: 1e5, log: true },
  Ti: { key: 'Ti', label: 'Initial temperature T<sub>i</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
  Tf: { key: 'Tf', label: 'Fluid temperature T<sub>∞</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
  t: { key: 't', label: 'Time t', unit: 's', min: 0.01, max: 1e6, log: true },
};
type Preset = { label: string; g: G; mat: string; L: number; h: number; Ti: number; Tf: number; t: number };
const PRESETS: Record<string, Preset> = {
  ball: { label: 'Steel ball in air', g: 'sphere', mat: 'steel', L: 0.5, h: 60, Ti: 200, Tf: 20, t: 10 }, // a 1 mm ball: Nu ≥ 2 puts h above 2k_air/D ≈ 52
  plate: { label: 'Aluminium plate in air', g: 'slab', mat: 'al', L: 5, h: 25, Ti: 200, Tf: 20, t: 600 },
  bar: { label: 'Steel bar quenched in water', g: 'cylinder', mat: 'steel', L: 25, h: 5000, Ti: 850, Tf: 40, t: 30 },
  pellet: { label: 'Plastic pellet in water', g: 'sphere', mat: 'abs', L: 2, h: 500, Ti: 230, Tf: 20, t: 10 },
};

export const mountBiotCooling: MountFn = (el, props, ctx) => {
  const P = ctx.params, focusLumped = props.focus === 'lumped';
  const d0 = PRESETS[focusLumped ? 'ball' : 'bar'];
  const S = { g: P.str('g', d0.g) as G, mat: P.str('mat', d0.mat), L: P.num('L', d0.L), h: P.num('h', d0.h), Ti: P.num('Ti', d0.Ti), Tf: P.num('Tf', d0.Tf), t: P.num('t', d0.t) };
  if (!GEO[S.g]) S.g = d0.g;
  if (!MATERIALS.some((m) => m.id === S.mat)) S.mat = d0.mat;
  const profFig = `<figure class="fig"${focusLumped ? '' : ' data-dock="primary"'}><figcaption><span><b>Temperature through the body</b> at t</span>${legend([['s1', 'surface coefficient h'], ['sm dash', 'surface held at T<sub>∞</sub>'], ['sr dash', 'lumped']])}</figcaption><div style="position:relative"><svg class="chart prof" role="img" aria-label="Temperature profile"></svg><div class="tip"></div></div></figure>`;
  const histFig = `<figure class="fig"${focusLumped ? ' data-dock="primary"' : ''}><figcaption><span><b>Temperature against time</b></span>${legend([['s1', 'centre'], ['s2', 'surface'], ['s3', 'mean'], ['sr dash', 'lumped']])}</figcaption><div style="position:relative"><svg class="chart hist" role="img" aria-label="Centre, surface, mean and lumped temperature against time"></svg><div class="tip"></div></div></figure>`;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The body at time t</b> · in the fluid; colour runs from the fluid temperature to the starting one</span></figcaption><canvas class="body" role="img" aria-label="Section through the body coloured by temperature, surrounded by the cooling fluid" style="width:100%;max-width:460px;display:block;margin:0 auto"></canvas></figure>
      <div style="margin-top:18px">${focusLumped ? histFig : profFig}</div>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <div style="margin-top:18px">${focusLumped ? profFig : histFig}</div>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="bc-g"><span>Shape</span></label><select id="bc-g">${(Object.keys(GEO) as G[]).map((g) => `<option value="${g}">${GEO[g].name}</option>`).join('')}</select></div>
      <div class="c"><label for="bc-mat"><span>Material</span></label><select id="bc-mat">${MATERIALS.map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></div>
      ${Object.values(SPEC).map((s) => ctlHtml(s, 'bc')).join('')}
      <p class="note">Typical h in W/(m² K): free convection in gases 2–25 (for parts a few centimetres and up; millimetre parts see more, since h ≥ 2k<sub>fluid</sub>/D for a sphere), in liquids 50–1000; forced convection in gases 25–250, in liquids 100–20 000. Size is the half-thickness of a wall or the radius of a cylinder or sphere.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const gSel = q<HTMLSelectElement>('#bc-g'), mSel = q<HTMLSelectElement>('#bc-mat');
  const sizeLabel = () => { const l = el.querySelector('label[for="bc-L-n"] span'); if (l) l.textContent = GEO[S.g].size; };
  const save = () => P.set({ ...S });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'bc', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const syncSel = () => { gSel.value = S.g; mSel.value = S.mat; sizeLabel(); };
  gSel.addEventListener('change', () => { S.g = gSel.value as G; sizeLabel(); save(); update(); });
  mSel.addEventListener('change', () => { S.mat = mSel.value; save(); update(); });
  const setAll = (o: Partial<typeof S>) => { Object.assign(S, o); syncSel(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const mat = () => MATERIALS.find((m) => m.id === S.mat)!;
  let tAx = { d: 1, u: 's' };
  const prof = new Chart(q('.prof'), { h: 250 });
  const hist = new Chart(q('.hist'), { h: 250, hover: (tt) => {
    if (tt <= 0) return null;
    const { Bi, a, Lm } = cur(), Fo = (a * tt * tAx.d) / (Lm * Lm), T = (th: number) => S.Tf + (S.Ti - S.Tf) * th;
    return { x: tt, rows: [`t = ${fTime(tt * tAx.d)}`, `<i>centre</i> ${fT(T(Bt.biotTheta(S.g, Bi, 0, Fo)))} °C`, `<i>surface</i> ${fT(T(Bt.biotTheta(S.g, Bi, 1, Fo)))} °C`, `<i>mean</i> ${fT(T(Bt.biotMean(S.g, Bi, Fo)))} °C`, `<i>lumped</i> ${fT(T(Bt.lumpedTheta(S.g, Bi, Fo)))} °C`] };
  } }, q('.hist').nextElementSibling as HTMLElement);
  function cur() { const m = mat(), a = m.k / (m.rho * m.cp), Lm = S.L / 1000; return { m, a, Lm, Bi: (S.h * Lm) / m.k }; }

  /* the body itself: a section coloured by temperature, the fluid around it, arrows for the heat leaving the surface */
  const bodyCv = q<HTMLCanvasElement>('.body');
  let COL = readColours(), body: { prof: Float64Array; hot: boolean; tc: number; ts: number } | null = null;
  function paintBody() {
    const w = bodyCv.clientWidth; if (!w || !body) return;
    const z = sizeCanvas(bodyCv, w / 1.6); if (!z) return;
    const { ctx, dpr, h } = z, W = w * dpr, H = h * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = css(COL.bg); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(${COL.blue.join(',')},0.10)`; ctx.fillRect(0, 0, W, H); // the fluid
    const s = Math.round(Math.min(H * 0.74, W * 0.48)), x0 = Math.round(W * 0.06), y0 = Math.round((H - s) / 2);
    drawSection(ctx, COL, S.g, body.prof, body.hot, x0, y0, s, s, dpr);
    // heat leaving (or entering) the surface: arrows with length ∝ the surface excess temperature
    const cx = x0 + s / 2, cy = y0 + s / 2, R0 = s / 2 - 3 * dpr, len = (14 + 26 * Math.abs(body.prof[NR - 1])) * dpr, out = body.hot;
    ctx.strokeStyle = ctx.fillStyle = css(out ? COL.red : COL.blue); ctx.lineWidth = 1.6 * dpr;
    const dirs = S.g === 'slab' ? [0, Math.PI].flatMap((a) => [-0.3, 0, 0.3].map((dy) => ({ a, dy }))) : Array.from({ length: 10 }, (_, i) => ({ a: (i * 2 * Math.PI) / 10, dy: 0 }));
    for (const { a, dy } of dirs) {
      const ux = Math.cos(a), uy = Math.sin(a), bx = S.g === 'slab' ? cx + ux * R0 : cx + ux * R0, by = S.g === 'slab' ? cy + dy * s : cy + uy * R0;
      const sx = bx + ux * 4 * dpr, sy = by + uy * 4 * dpr, ex = sx + ux * len, ey = sy + uy * len;
      const [tx, ty, fx, fy] = out ? [ex, ey, sx, sy] : [sx, sy, ex, ey];
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - (ux * 7 - uy * 4) * dpr * (out ? 1 : -1), ty - (uy * 7 + ux * 4) * dpr * (out ? 1 : -1)); ctx.lineTo(tx - (ux * 7 + uy * 4) * dpr * (out ? 1 : -1), ty - (uy * 7 - ux * 4) * dpr * (out ? 1 : -1)); ctx.closePath(); ctx.fill();
    }
    // labels
    const lx = x0 + s + 40 * dpr; let ly = y0 + 18 * dpr;
    const line = (k: string, v: string, col = COL.ink) => { ctx.fillStyle = css(COL.mute); ctx.font = `${13 * dpr}px "IBM Plex Sans", sans-serif`; ctx.fillText(k, lx, ly); ctx.fillStyle = css(col); ctx.font = `600 ${17 * dpr}px "IBM Plex Sans", sans-serif`; ctx.fillText(v, lx, ly + 20 * dpr); ly += 50 * dpr; };
    ctx.textAlign = 'start';
    line(S.g === 'slab' ? 'mid-plane' : 'centre', `${fT(body.tc)} °C`);
    line('surface', `${fT(body.ts)} °C`);
    line('fluid', `${fT(S.Tf)} °C`, COL.blue);
    ctx.fillStyle = css(COL.mute); ctx.font = `${13 * dpr}px "IBM Plex Sans", sans-serif`; ctx.fillText(`after ${fTime(S.t)}`, lx, ly);
  }
  function update() {
    const { m, a, Lm, Bi } = cur(), g = S.g, Fo = (a * S.t) / (Lm * Lm), dT = S.Ti - S.Tf, T = (th: number) => S.Tf + dT * th;
    body = { prof: Float64Array.from({ length: NR }, (_, i) => Bt.biotTheta(g, Bi, i / (NR - 1), Fo)), hot: dT >= 0, tc: T(Bt.biotTheta(g, Bi, 0, Fo)), ts: T(Bt.biotTheta(g, Bi, 1, Fo)) };
    paintBody();
    // profile at t: convective, fixed-surface limit, lumped (uniform)
    const rs = Array.from({ length: 121 }, (_, i) => i / 120);
    const NI = Cd.termsForTolerance(g, Fo, 1e-10);
    const conv = rs.map((r) => [r * S.L, T(Bt.biotTheta(g, Bi, r, Fo))] as [number, number]);
    const fixed = rs.map((r) => [r * S.L, T(Cd.theta(g, r, Fo, NI))] as [number, number]);
    const lump = T(Bt.lumpedTheta(g, Bi, Fo));
    const ys = [...conv.map((p) => p[1]), ...fixed.map((p) => p[1]), lump]; // scale to the curves at time t, not to T_i
    let lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
    const pad = 0.05 * (hi - lo);
    prof.set({ xd: [0, S.L], yd: [lo - pad, hi + pad], xl: GEO[g].pos, yl: 'temperature (°C)',
      series: [{ pts: fixed, cls: 'sm dash' }, { pts: [[0, lump], [S.L, lump]], cls: 'sr dash' }, { pts: conv, cls: 's1' }] });
    // history: 0 … max(3t, time for the mean to get 95 % of the way)
    const fo95 = (() => { let l = 1e-6, h = 1e9; for (let i = 0; i < 120; i++) { const mid = Math.sqrt(l * h); if (Bt.biotMean(g, Bi, mid) > 0.05) l = mid; else h = mid; } return l; })();
    const t95 = (fo95 * Lm * Lm) / a, tmax = Math.max(1.5 * S.t, 1.2 * t95);
    tAx = tmax < 1 ? { d: 1e-3, u: 'ms' } : tmax < 180 ? { d: 1, u: 's' } : tmax < 3 * 3600 ? { d: 60, u: 'min' } : tmax < 3 * 86400 ? { d: 3600, u: 'h' } : { d: 86400, u: 'days' };
    const ts = Array.from({ length: 201 }, (_, i) => (tmax * i) / 200), foOf = (tt: number) => (a * tt) / (Lm * Lm);
    const line = (f: (Fo: number) => number) => ts.map((tt) => [tt / tAx.d, tt === 0 ? S.Ti : T(f(foOf(tt)))] as [number, number]);
    hist.set({ xd: [0, tmax / tAx.d], yd: [Math.min(S.Ti, S.Tf) - 0.04 * Math.abs(dT || 1), Math.max(S.Ti, S.Tf) + 0.04 * Math.abs(dT || 1)], xl: `time (${tAx.u})`, yl: 'temperature (°C)',
      series: [{ pts: line((F) => Bt.lumpedTheta(g, Bi, F)), cls: 'sr dash' }, { pts: line((F) => Bt.biotMean(g, Bi, F)), cls: 's3' }, { pts: line((F) => Bt.biotTheta(g, Bi, 1, F)), cls: 's2' }, { pts: line((F) => Bt.biotTheta(g, Bi, 0, F)), cls: 's1' }],
      vlines: [{ x: S.t / tAx.d, cls: 'cross', label: 't' }] });
    const BiVA = Bt.biotVA(g, Bi), tau = (m.rho * m.cp * (Lm / (Bt.dimOf(g) + 1))) / S.h, t95L = tau * Math.log(20);
    const tc = T(Bt.biotTheta(g, Bi, 0, Fo)), ts_ = T(Bt.biotTheta(g, Bi, 1, Fo)), tm = T(Bt.biotMean(g, Bi, Fo));
    const lumpErr = 100 * (t95L / t95 - 1);
    q('.key4').innerHTML = (focusLumped ? [
      ['Biot number on V/A', sig(BiVA, 3), '', true],
      ['Time constant τ = ρcV/(hA)', fTime(tau), ''],
      ['Lumped time to cool 95 %', `${fTime(t95L)}`, ''],
      ['Lumped error in that time', `${lumpErr >= 0 ? '+' : '−'}${sig(Math.abs(lumpErr), 2)}`, '%', true],
    ] : [
      ['Biot number hL/k', sig(Bi, 3), '', true],
      ['Centre temperature', fT(tc), '°C'],
      ['Surface temperature', fT(ts_), '°C'],
      ['Mean temperature', fT(tm), '°C'],
    ]).map(ro).join('');
    const m1 = Bt.biotModes(g, Bi);
    q('.rest').innerHTML = [
      ...(focusLumped ? [['Centre temperature', fT(tc), '°C'], ['Surface temperature', fT(ts_), '°C'], ['Mean temperature', fT(tm), '°C'], ['Lumped temperature', fT(lump), '°C']] : [['Biot number on V/A (= ' + GEO[g].va + ')', sig(BiVA, 3), ''], ['Lumped estimate of the mean', fT(lump), '°C'], ['Lumped time to cool 95 %', `${fTime(t95L)} (${lumpErr >= 0 ? '+' : '−'}${sig(Math.abs(lumpErr), 2)} %)`, '']]),
      ['Time for the mean to cool 95 %', fTime(t95), ''],
      ['Heat removed so far', sig(100 * (1 - Bt.biotMean(g, Bi, Fo)), 3), '%'],
      ['Fourier number αt/L²', sig(Fo, 3), ''],
      ['First eigenvalue λ₁, coefficient C₁', `${sig(m1.lam[0], 4)}, ${sig(m1.C[0], 4)}`, ''],
    ].map(ro).join('');
  }
  syncSel(); update();
  const offTheme = onTheme(() => { COL = readColours(); paintBody(); });
  const roB = new ResizeObserver(() => requestAnimationFrame(paintBody)); roB.observe(bodyCv);
  return () => { offTheme(); roB.disconnect(); prof.destroy(); hist.destroy(); };
};

/* ---------------- Eigenvalue explorer ---------------- */
const BISPEC: CtlSpec = { key: 'bi', label: 'Biot number Bi', unit: '', min: 0.01, max: 1000, log: true };
const LHS: Record<G, { f: (l: number) => number; tex: string }> = {
  slab: { f: (l) => l * Math.tan(l), tex: 'λ tan λ' },
  cylinder: { f: (l) => (l * besselJ(1, l)) / besselJ(0, l), tex: 'λ J₁(λ)/J₀(λ)' },
  sphere: { f: (l) => 1 - l / Math.tan(l), tex: '1 − λ cot λ' },
};
export const mountBiotRoots: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let g = (P.str('eg', 'slab') as G), Bi = Math.min(BISPEC.max, Math.max(BISPEC.min, P.num('bi', 1)));
  if (!GEO[g]) g = 'slab';
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Roots are the crossings</b> of the left side with the line at Bi</span><span class="lg"></span></figcaption><div style="position:relative"><svg class="chart a" role="img" aria-label="Eigenvalue equation: left side against lambda with a horizontal line at Bi"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl"><div class="c"><label for="br-g"><span>Shape</span></label><select id="br-g">${(Object.keys(GEO) as G[]).map((k) => `<option value="${k}">${GEO[k].name}</option>`).join('')}</select></div>
        ${ctlHtml(BISPEC, 'br')}</div>
        <div class="scroll" style="margin-top:8px"><table class="wtable tb"></table></div>
        <p class="note">Dashed lines: where the roots go as Bi → ∞ (surface held at the fluid temperature).</p></div>
    </div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const gSel = q<HTMLSelectElement>('#br-g'); gSel.value = g;
  const A = new Chart(q('.a'), { h: 280 }, q('.a').nextElementSibling as HTMLElement);
  const save = () => P.set({ eg: g, bi: Bi });
  bindCtl(el, BISPEC, 'br', () => Bi, (v) => { Bi = v; save(); draw(); });
  gSel.addEventListener('change', () => { g = gSel.value as G; save(); draw(); });
  const XMAX = 12;
  function draw() {
    const top = Math.max(4, 1.8 * Bi), f = LHS[g].f, xs = Array.from({ length: 1201 }, (_, i) => 1e-4 + (XMAX * i) / 1200);
    const pts = xs.map((x) => { const y = f(x); return [x, Math.abs(y) > 3 * top ? NaN : y] as [number, number]; }); // break the curve at its poles
    const m = Bt.biotModes(g, Bi, 8), D = Cd.modes(g);
    const roots = Array.from(m.lam).filter((l) => l <= XMAX);
    A.set({ xd: [0, XMAX], yd: [-0.25 * top, top], xl: 'λ', series: [{ pts: [[0, 0], [XMAX, 0]], cls: 'sm thin' }, { pts: [[0, Bi], [XMAX, Bi]], cls: 'sr' }, { pts, cls: 's1' }],
      vlines: Array.from(D.lam).filter((l) => l <= XMAX).map((l) => ({ x: l, cls: 'cross' })), dots: roots.map((l) => ({ x: l, y: Bi, cls: 'dotr' })) });
    q('.lg').innerHTML = legend([['s1', LHS[g].tex], ['sr', 'Bi']]);
    q('.tb').innerHTML = `<thead><tr><th>n</th><th>λ<sub>n</sub></th><th>C<sub>n</sub></th><th>λ<sub>n</sub> as Bi → ∞</th></tr></thead><tbody>${[0, 1, 2, 3, 4].map((i) => `<tr><td>${i + 1}</td><td>${m.lam[i].toFixed(6)}</td><td>${sig(m.C[i], 6)}</td><td>${D.lam[i].toFixed(6)}</td></tr>`).join('')}</tbody>`;
  }
  draw();
  return () => A.destroy();
};
