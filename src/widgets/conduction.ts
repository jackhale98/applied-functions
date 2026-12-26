/* ==========================================================================
   Transient conduction instrument (slab / cylinder) and the geometry
   comparison. Numerics come from src/numerics/conduction.ts; this file only
   tabulates, draws and wires controls.
   ========================================================================== */
import { conduction as C } from '../numerics';
import type { MountFn } from '../app/params';
import { MATERIALS } from './materials';
import {
  Chart, type Colours, bindCtl, clampTo, css, ctlHtml, type CtlSpec, fT, fTime, legend, minus, niceTicks, onTheme, rampAt, readColours, sig, sizeCanvas, timeUnit, finder
} from './chart';
import { observeResize } from '../app/resize';

type G = C.Geometry;
export const NR = 161;
export const RHO = Float64Array.from({ length: NR }, (_, j) => j / (NR - 1));
const FO_MIN = 1e-6;

/* ---------- per-geometry tables (dimensionless, computed once) ---------- */
interface Tables { X: Float64Array; rows: number; hist: Float64Array[]; HF: Float64Array; hmap: Float64Array | null }
const TABLES = new Map<G, Tables>();
function tables(g: G): Tables {
  let t = TABLES.get(g);
  if (!t) {
    t = { X: new Float64Array(C.NMAX * NR), rows: 0, hist: [], HF: Float64Array.from({ length: 241 }, (_, i) => (i / 240) ** 2), hmap: null };
    TABLES.set(g, t);
  }
  return t;
}
function ensureRows(g: G, n: number) {
  const T = tables(g), { lam } = C.modes(g);
  n = Math.min(n, C.NMAX);
  for (; T.rows < n; T.rows++) {
    const o = T.rows * NR;
    for (let j = 0; j < NR; j++) T.X[o + j] = C.shape(g, lam[T.rows] * RHO[j]);
  }
  return T.X;
}
export const refN = (g: G, Fo: number) => (Fo < FO_MIN ? C.NMAX : C.termsForTolerance(g, Fo, 1e-10));
export function profile(g: G, Fo: number, N: number): Float64Array {
  const out = new Float64Array(NR);
  if (Fo < FO_MIN) { out.fill(1); out[NR - 1] = 0; return out; }
  N = Math.min(N, C.NMAX);
  const X = ensureRows(g, N), { lam, c } = C.modes(g);
  for (let n = 0; n < N; n++) {
    const w = c[n] * Math.exp(-(lam[n] ** 2) * Fo);
    if (Math.abs(w) < 1e-17) break;
    for (let j = 0; j < NR; j++) out[j] += w * X[n * NR + j];
  }
  return out;
}
function history(g: G): Float64Array[] {
  const T = tables(g);
  if (!T.hist.length) T.hist = [0, 80, 144].map((j) => Float64Array.from(T.HF, (Fo) => (Fo < FO_MIN ? 1 : profile(g, Fo, refN(g, Fo))[j])));
  return T.hist;
}
const HM_C = 200, HM_R = 81;
function heatmap(g: G): Float64Array {
  const T = tables(g);
  if (!T.hmap) {
    T.hmap = new Float64Array(HM_C * HM_R);
    for (let i = 0; i < HM_C; i++) {
      const p = profile(g, (i + 0.5) / HM_C, C.termsForTolerance(g, (i + 0.5) / HM_C, 1e-7));
      for (let r = 0; r < HM_R; r++) T.hmap[r * HM_C + i] = p[2 * r];
    }
  }
  return T.hmap;
}
export function interp(arr: Float64Array, rho: number): number {
  const p = Math.min(1, Math.max(0, rho)) * (NR - 1), i = Math.min(NR - 2, Math.floor(p)), f = p - i;
  return arr[i] * (1 - f) + arr[i + 1] * f;
}

/* ---------- drawing ---------- */
export function drawSection(ctx: CanvasRenderingContext2D, C_: Colours, g: G, prof: Float64Array, hot: boolean, x0: number, y0: number, w: number, h: number, dpr: number) {
  const img = ctx.getImageData(x0, y0, w, h), d = img.data;
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 3 * dpr;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let rho: number;
    if (g === 'slab') { if (Math.abs(y + 0.5 - cy) > h * 0.42) continue; rho = Math.abs(x + 0.5 - cx) / (w / 2 - 3 * dpr); }
    else rho = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R;
    if (rho > 1) continue;
    const th = interp(prof, rho), col = rampAt(C_, hot ? th : 1 - th), o = (y * w + x) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, x0, y0);
  ctx.save();
  ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = css(C_.ink);
  if (g === 'slab') {
    const hw = w / 2 - 3 * dpr, top = y0 + cy - h * 0.42, bot = y0 + cy + h * 0.42;
    ctx.beginPath(); ctx.moveTo(x0 + cx - hw, top); ctx.lineTo(x0 + cx - hw, bot); ctx.moveTo(x0 + cx + hw, top); ctx.lineTo(x0 + cx + hw, bot); ctx.stroke();
    ctx.setLineDash([3 * dpr, 4 * dpr]); ctx.lineWidth = dpr; ctx.strokeStyle = css(C_.mute);
    ctx.beginPath(); ctx.moveTo(x0 + cx, top); ctx.lineTo(x0 + cx, bot); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x0 + cx, y0 + cy, R, 0, 2 * Math.PI); ctx.stroke();
    ctx.setLineDash([3 * dpr, 4 * dpr]); ctx.lineWidth = dpr; ctx.strokeStyle = css(C_.mute);
    ctx.beginPath(); ctx.arc(x0 + cx, y0 + cy, R / 2, 0, 2 * Math.PI); ctx.stroke();
    if (g === 'sphere') { ctx.beginPath(); ctx.ellipse(x0 + cx, y0 + cy, R, R * 0.28, 0, 0, Math.PI); ctx.stroke(); }
  }
  ctx.restore();
}

/** Home-page figure: wall, cylinder and sphere at the same Fourier number. */
export function heroFigure(cv: HTMLCanvasElement): () => void {
  const Fo = 0.08;
  const profs = C.GEOMETRIES.map((g) => profile(g, Fo, refN(g, Fo)));
  const draw = () => {
    const z = sizeCanvas(cv, cv.clientWidth / 2.4); if (!z) return;
    const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    const cell = Math.floor(W / 3), size = Math.min(cell - 16 * dpr, H - 30 * dpr);
    C.GEOMETRIES.forEach((g, i) => {
      const x = Math.round(i * cell + (cell - size) / 2), y = Math.round(4 * dpr);
      drawSection(ctx, Cs, g, profs[i], true, x, y, Math.round(size), Math.round(size), dpr);
      ctx.fillStyle = css(Cs.mute); ctx.font = `${13 * dpr}px "IBM Plex Sans", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(['Wall', 'Cylinder', 'Sphere'][i], x + size / 2, y + size + 20 * dpr);
    });
  };
  const ro = observeResize(cv, draw);
  const off = onTheme(draw);
  return () => { ro.disconnect(); off(); };
}

/* ---------- instrument ---------- */
const PRESETS = MATERIALS;
const GEO = {
  slab: { L: 'Half-thickness L', sym: 'L', Ldef: 20, pos: 'x from mid-plane (mm)', sec: 'Section through the wall', half: 'x = L/2', mid: 'mid-plane' },
  cylinder: { L: 'Radius R<sub>0</sub>', sym: 'R₀', Ldef: 25, pos: 'radius r (mm)', sec: 'Cross-section', half: 'r = R₀/2', mid: 'axis' },
  sphere: { L: 'Radius R', sym: 'R', Ldef: 25, pos: 'radius r (mm)', sec: 'Section through the centre', half: 'r = R/2', mid: 'centre' },
} as const;

export const mount: MountFn = (el, props, ctx) => {
  const g = (['slab', 'cylinder', 'sphere'].includes(props.geometry) ? props.geometry : 'slab') as G;
  const G_ = GEO[g], P = ctx.params, pre = `cd-${g}`;
  const steel = PRESETS[0];
  const alpha0 = steel.k / (steel.rho * steel.cp);
  const DEF = { mat: 'steel', L: G_.Ldef, k: steel.k, rho: steel.rho, cp: steel.cp, Ti: 600, Ts: 20, t: +(0.1 * (G_.Ldef / 1000) ** 2 / alpha0).toPrecision(2), N: 10, tgt: 100 };
  const S = {
    mat: P.str('mat', DEF.mat), L: P.num('L', DEF.L), k: P.num('k', DEF.k), rho: P.num('rho', DEF.rho), cp: P.num('cp', DEF.cp),
    Ti: P.num('Ti', DEF.Ti), Ts: P.num('Ts', DEF.Ts), t: P.num('t', DEF.t), N: P.num('N', DEF.N), tgt: P.num('tgt', DEF.tgt),
  };
  // a link that names a material without spelling out its properties means that material's
  const named = PRESETS.find((p) => p.id === S.mat);
  if (named && !['k', 'rho', 'cp'].some((x) => P.str(x, ''))) Object.assign(S, { k: named.k, rho: named.rho, cp: named.cp });
  else S.mat = PRESETS.find((p) => p.k === S.k && p.rho === S.rho && p.cp === S.cp)?.id ?? 'custom';
  const SPEC: Record<string, CtlSpec> = {
    k: { key: 'k', label: 'Thermal conductivity k', unit: 'W/(m·K)', min: 0.05, max: 450, log: true },
    rho: { key: 'rho', label: 'Density ρ', unit: 'kg/m³', min: 100, max: 22000, log: true },
    cp: { key: 'cp', label: 'Specific heat c<sub>p</sub>', unit: 'J/(kg·K)', min: 100, max: 5000, log: true },
    L: { key: 'L', label: G_.L, unit: 'mm', min: 0.5, max: 500, log: true },
    Ti: { key: 'Ti', label: 'Initial temperature T<sub>i</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
    Ts: { key: 'Ts', label: 'Surface temperature T<sub>s</sub>', unit: '°C', min: -50, max: 1200, step: 1 },
    tgt: { key: 'tgt', label: 'Target centre temperature', unit: '°C', min: -50, max: 1200, step: 1 },
    N: { key: 'N', label: 'Terms N in the plotted profile', unit: '', min: 1, max: 50, step: 1 },
  };
  el.innerHTML = `
  <div class="inst">
    <div class="figs">
      <div class="pair">
        <figure class="fig"><figcaption><span><b>${G_.sec}</b> now</span></figcaption>
          <div class="xsec"><canvas class="xs" aria-label="${G_.sec} coloured by temperature"></canvas><div class="tip"></div></div>
          <div class="scale" style="margin-top:8px"></div></figure>
        <figure class="fig" data-dock="primary"><figcaption><span><b>Temperature profile</b> ${G_.mid} → surface</span>${legend([['s1', 'N terms'], ['sk dash thin', 'converged'], ['sm dash', 'initial']])}</figcaption>
          <div style="position:relative"><svg class="chart prof" role="img" aria-label="Temperature against position"></svg><div class="tip"></div></div></figure>
      </div>
      <div class="timebar">
        <button class="play" type="button" aria-label="Play"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5 3l10 6-10 6z" fill="currentColor"/></svg></button>
        <label for="${pre}-time" class="small" title="Square-root scale: early, fast changes get more of the slider">Time</label>
        <input type="range" id="${pre}-time" min="0" max="1000" step="1">
        <span class="tval"></span><span class="small mute">Fo = <span class="fo"></span></span>
      </div>
      <p class="warn t0" hidden>t = 0: showing the initial state. The series cannot represent the jump at the surface exactly.</p>
      <dl class="readouts key4"></dl>
      <details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl">
      <div class="c"><label for="${pre}-mat"><span>Material</span></label><select id="${pre}-mat">${PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}<option value="custom">Custom</option></select></div>
      ${['L', 'Ti', 'Ts'].map((k) => ctlHtml(SPEC[k], pre)).join('')}
      <details class="more"><summary>Material properties <span class="mute small">α = <b class="alpha"></b></span></summary>
        ${['k', 'rho', 'cp'].map((k) => ctlHtml(SPEC[k], pre)).join('')}<p class="note">Presets are illustrative room-temperature values, held constant.</p></details>
      <details class="more"><summary>Target and series terms</summary>${ctlHtml(SPEC.tgt, pre)}${ctlHtml(SPEC.N, pre)}<p class="note">The blue profile uses N terms; everything else uses the converged series.</p></details>
      <button type="button" class="ghost reset">Reset</button>
    </div>
  </div>
  <div class="cols2" style="margin-top:28px">
    <figure class="fig"><figcaption><span><b>Temperature history</b> · tap or drag to scrub</span>${legend([['s1', G_.mid], ['s2', G_.half], ['s3', '0.9 of the way out']])}</figcaption>
      <div style="position:relative"><svg class="chart hist" role="img" aria-label="Temperature against time at three positions"></svg><div class="tip"></div></div></figure>
    <figure class="fig"><figcaption><span><b>Position × time</b> · tap to scrub</span></figcaption>
      <div style="position:relative"><canvas class="heat" style="width:100%;height:230px;display:block;touch-action:pan-y" aria-label="Heat map of temperature over position and time"></canvas><div class="tip"></div></div></figure>
  </div>
  </div>`;
  const q = finder(el);
  const syncs: Record<string, () => void> = {};
  const setVal = (key: string, v: number) => {
    (S as unknown as Record<string, number>)[key] = v;
    if (['k', 'rho', 'cp'].includes(key)) { const p = PRESETS.find((x) => x.k === S.k && x.rho === S.rho && x.cp === S.cp); S.mat = p ? p.id : 'custom'; }
    update(); persist();
  };
  clampTo(S, Object.values(SPEC));
  for (const key of Object.keys(SPEC)) syncs[key] = bindCtl(el, SPEC[key], pre, () => (S as unknown as Record<string, number>)[key], (v) => setVal(key, v));
  const persist = () => P.set({ mat: S.mat, L: S.L, k: S.k, rho: S.rho, cp: S.cp, Ti: S.Ti, Ts: S.Ts, t: S.t, N: S.N, tgt: S.tgt });
  const matSel = q<HTMLSelectElement>(`#${pre}-mat`);
  matSel.addEventListener('change', () => {
    const p = PRESETS.find((x) => x.id === matSel.value);
    S.mat = matSel.value;
    if (p) { S.k = p.k; S.rho = p.rho; S.cp = p.cp; ['k', 'rho', 'cp'].forEach((k) => syncs[k]()); }
    update(); persist();
  });
  q('.reset').addEventListener('click', () => { stop(); Object.assign(S, DEF); Object.values(syncs).forEach((f) => f()); update(); persist(); });

  const derived = () => { const L = S.L / 1000, alpha = S.k / (S.rho * S.cp); return { L, alpha, tmax: (L * L) / alpha, dT: S.Ti - S.Ts }; };
  const setT = (t: number) => { S.t = Math.min(derived().tmax, Math.max(0, t)); update(); persist(); };

  /* time & playback */
  const slider = q<HTMLInputElement>(`#${pre}-time`), playBtn = q<HTMLButtonElement>('.play');
  slider.addEventListener('input', () => { stop(); setT(derived().tmax * (+slider.value / 1000) ** 2); });
  let raf = 0, last = 0;
  const icon = (on: boolean) => {
    playBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`;
    playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
  };
  function stop() { cancelAnimationFrame(raf); raf = 0; icon(false); }
  playBtn.addEventListener('click', () => {
    if (raf) return stop();
    if (S.t >= derived().tmax * 0.999) S.t = 0;
    last = performance.now(); icon(true);
    const step = (now: number) => {
      const { tmax } = derived(), p = Math.sqrt(S.t / tmax) + (now - last) / 10000;
      last = now;
      if (p >= 1) { setT(tmax); return stop(); }
      setT(tmax * p * p); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });

  /* charts */
  let R: { L: number; alpha: number; tmax: number; dT: number; Fo: number; tu: { d: number; u: string }; pN: Float64Array; pRef: Float64Array; e: number[]; err: Float64Array } | null = null;
  const Tof = (th: number) => S.Ts + th * (S.Ti - S.Ts);
  const prof = new Chart(q('.prof'), {
    hover: (x) => {
      if (!R) return null;
      const rho = x / (R.L * 1000), tn = Tof(interp(R.pN, rho)), tr = Tof(interp(R.pRef, rho));
      return { x, pts: [{ y: tn, cls: 'dot1' }], rows: [`${g === 'slab' ? 'x' : 'r'} = ${sig(x, 3)} mm`, `<i>N terms</i> ${fT(tn)} °C`, `<i>converged</i> ${fT(tr)} °C`] };
    },
  }, q('.prof').nextElementSibling as HTMLElement);
  const H = history(g);
  const hist = new Chart(q('.hist'), {
    pick: (x) => { stop(); setT(x * (R?.tu.d ?? 1)); },
    hover: (x) => {
      if (!R) return null;
      const Fo = (R.alpha * x * R.tu.d) / (R.L * R.L), HF = tables(g).HF;
      const i = Math.min(239, Math.floor(Math.sqrt(Math.min(1, Fo)) * 240)), w = (Fo - HF[i]) / (HF[i + 1] - HF[i]);
      const v = H.map((h) => Tof(h[i] * (1 - w) + h[i + 1] * w));
      return { x, pts: v.map((y) => ({ y, cls: 'dot1' })), rows: [`t = ${fTime(x * R.tu.d)}`, `<i>${G_.mid}</i> ${fT(v[0])} °C`, `<i>${G_.half}</i> ${fT(v[1])} °C`, `<i>0.9 out</i> ${fT(v[2])} °C`] };
    },
  }, q('.hist').nextElementSibling as HTMLElement);
  const { lam, c } = C.modes(g);
  /* canvases */
  let COL = readColours();
  const xs = q<HTMLCanvasElement>('.xs'), heat = q<HTMLCanvasElement>('.heat');
  const drawXs = () => {
    const z = sizeCanvas(xs); if (!z || !R) return;
    z.ctx.clearRect(0, 0, xs.width, xs.height);
    drawSection(z.ctx, COL, g, R.pRef, R.dT >= 0, 0, 0, xs.width, xs.height, z.dpr);
  };
  let hm: { m: { l: number; r: number; t: number; b: number }; pw: number; ph: number } | null = null;
  const drawHeat = () => {
    const z = sizeCanvas(heat, 230); if (!z || !R) return;
    const { ctx, dpr, w, h } = z, m = { l: 54, r: 14, t: 10, b: 42 }, hot = R.dT >= 0, M = heatmap(g);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, heat.width, heat.height);
    const off = document.createElement('canvas'); off.width = HM_C; off.height = HM_R;
    const oc = off.getContext('2d')!, img = oc.createImageData(HM_C, HM_R);
    for (let r = 0; r < HM_R; r++) for (let i = 0; i < HM_C; i++) {
      const th = M[r * HM_C + i], col = rampAt(COL, hot ? th : 1 - th), o = ((HM_R - 1 - r) * HM_C + i) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    oc.putImageData(img, 0, 0);
    ctx.scale(dpr, dpr);
    const pw = w - m.l - m.r, ph = h - m.t - m.b;
    ctx.drawImage(off, m.l, m.t, pw, ph);
    ctx.font = '12px "IBM Plex Sans", sans-serif'; ctx.fillStyle = css(COL.mute); ctx.strokeStyle = css(COL.mute); ctx.lineWidth = 1; ctx.textAlign = 'center';
    const tmaxU = R.tmax / R.tu.d;
    for (const v of niceTicks(0, tmaxU, Math.max(3, Math.floor(pw / 80)))) {
      const x = m.l + (v / tmaxU) * pw; ctx.fillText(minus(+v.toPrecision(6)), x, h - m.b + 18);
      ctx.beginPath(); ctx.moveTo(x, h - m.b); ctx.lineTo(x, h - m.b + 5); ctx.stroke();
    }
    ctx.font = '13px "IBM Plex Sans", sans-serif'; ctx.fillText(`time t (${R.tu.u})`, m.l + pw / 2, h - 6);
    ctx.textAlign = 'end'; ctx.font = '12px "IBM Plex Sans", sans-serif';
    const Lmm = R.L * 1000;
    for (const v of niceTicks(0, Lmm, 4)) ctx.fillText(minus(+v.toPrecision(6)), m.l - 6, m.t + ph - (v / Lmm) * ph + 4);
    ctx.save(); ctx.translate(13, m.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.font = '13px "IBM Plex Sans", sans-serif';
    ctx.fillText(g === 'slab' ? 'x (mm)' : 'r (mm)', 0, 0); ctx.restore();
    const xt = m.l + Math.min(1, S.t / R.tmax) * pw;
    ctx.strokeStyle = css(COL.ink); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xt, m.t); ctx.lineTo(xt, m.t + ph); ctx.stroke();
    hm = { m, pw, ph };
  };
  const tipAt = (tip: HTMLElement, x: number, y: number, html: string) => { tip.innerHTML = html; tip.style.left = `${x}px`; tip.style.top = `${y}px`; tip.classList.add('on'); };
  xs.addEventListener('pointermove', (e) => {
    if (!R) return;
    const b = xs.getBoundingClientRect(), cx = b.width / 2, tip = xs.nextElementSibling as HTMLElement;
    const rho = g === 'slab' ? Math.abs(e.clientX - b.left - cx) / (cx - 3) : Math.hypot(e.clientX - b.left - cx, e.clientY - b.top - b.height / 2) / (cx - 3);
    if (rho > 1 || (g === 'slab' && Math.abs(e.clientY - b.top - b.height / 2) > b.height * 0.42)) return tip.classList.remove('on');
    tipAt(tip, e.clientX - b.left, e.clientY - b.top, `${g === 'slab' ? 'x' : 'r'} = ${sig(rho * R.L * 1000, 3)} mm<br>T = ${fT(Tof(interp(R.pRef, rho)))} °C`);
  });
  xs.addEventListener('pointerleave', () => (xs.nextElementSibling as HTMLElement).classList.remove('on'));
  const heatAt = (e: PointerEvent) => {
    if (!hm || !R) return null;
    const b = heat.getBoundingClientRect(), fx = (e.clientX - b.left - hm.m.l) / hm.pw, fy = 1 - (e.clientY - b.top - hm.m.t) / hm.ph;
    return fx < 0 || fx > 1 || fy < 0 || fy > 1 ? null : { fx, fy, px: e.clientX - b.left, py: e.clientY - b.top };
  };
  heat.addEventListener('pointermove', (e) => {
    const p = heatAt(e), tip = heat.nextElementSibling as HTMLElement;
    if (!p || !R) return tip.classList.remove('on');
    const i = Math.min(HM_C - 1, Math.floor(p.fx * HM_C)), r = Math.round(p.fy * (HM_R - 1));
    tipAt(tip, p.px, p.py, `t = ${fTime(p.fx * R.tmax)}<br>${g === 'slab' ? 'x' : 'r'} = ${sig(p.fy * R.L * 1000, 3)} mm<br>T = ${fT(Tof(heatmap(g)[r * HM_C + i]))} °C`);
  });
  heat.addEventListener('pointerleave', () => (heat.nextElementSibling as HTMLElement).classList.remove('on'));
  heat.addEventListener('pointerdown', (e) => { const p = heatAt(e); if (p && R) { stop(); setT(p.fx * R.tmax); } });
  const ro = observeResize([xs, heat], () => { drawXs(); drawHeat(); });
  const offTheme = onTheme(() => { COL = readColours(); drawXs(); drawHeat(); });

  /* update */
  let tgtCache = { key: '', Fo: NaN };
  function update() {
    const { L, alpha, tmax, dT } = derived();
    if (S.t > tmax) S.t = tmax;
    const Fo = (alpha * S.t) / (L * L), tu = timeUnit(tmax);
    const pN = profile(g, Fo, S.N), nRef = refN(g, Fo), pRef = profile(g, Fo, nRef);
    const e = [0, 1, 2, 3].map((n) => (Fo < FO_MIN ? 1 : Math.exp(-(lam[n] ** 2) * Fo)));
    const err = new Float64Array(60), part = new Float64Array(NR), X = ensureRows(g, 60);
    for (let n = 0; n < 60; n++) {
      const w = c[n] * (Fo < FO_MIN ? 1 : Math.exp(-(lam[n] ** 2) * Fo));
      let mx = 0;
      for (let j = 0; j < NR; j++) { part[j] += w * X[n * NR + j]; mx = Math.max(mx, Math.abs(part[j] - pRef[j])); }
      err[n] = Math.max(mx, 1e-16);
    }
    R = { L, alpha, tmax, dT, Fo, tu, pN, pRef, e, err };

    slider.value = String(Math.round(1000 * Math.sqrt(S.t / tmax)));
    q('.tval').textContent = fTime(S.t);
    q('.fo').innerHTML = sig(Fo, 3);
    q('.alpha').innerHTML = `${sig(alpha, 2)} m²/s`;
    matSel.value = S.mat;
    q('.t0').hidden = Fo >= FO_MIN;

    const mean = Fo < FO_MIN ? 1 : C.meanTheta(g, Fo, nRef);
    const grad = Fo < FO_MIN ? Infinity : C.surfaceGradient(g, Fo, nRef);
    const flux = (S.k * dT) / L * grad, dTdx = (-dT / L) * grad / 1000;
    const vol = { slab: 2 * L, cylinder: Math.PI * L * L, sphere: (4 / 3) * Math.PI * L ** 3 }[g];
    const Q = S.rho * S.cp * vol * dT * (1 - mean);
    const thT = dT !== 0 ? (S.tgt - S.Ts) / dT : NaN, key = thT.toFixed(12);
    if (tgtCache.key !== key) tgtCache = { key, Fo: thT > 0 && thT < 1 ? C.foForCentreTheta(g, thT) : NaN };
    const tT = (tgtCache.Fo * L * L) / alpha;
    const qU: [number, string] = Math.abs(flux) >= 1e6 ? [1e6, 'MW/m²'] : [1e3, 'kW/m²'];
    const Qunit = { slab: 'per m² of wall, both faces', cylinder: 'per metre', sphere: '' }[g];
    const QU: [number, string] = Math.abs(Q) >= 1e6 ? [1e6, 'MJ'] : Math.abs(Q) >= 1e3 ? [1e3, 'kJ'] : [1, 'J'];
    const items: [string, string, string, boolean?][] = [
      [`Temperature at ${G_.mid}`, fT(Tof(pRef[0])), '°C', true],
      [`Time for ${G_.mid} to reach ${fT(S.tgt)} °C`, Number.isFinite(tT) ? fTime(tT) : S.tgt === S.Ts ? 'never (asymptotic)' : 'outside T<sub>s</sub>–T<sub>i</sub>', '', true],
      [`Temperature at ${G_.half}`, fT(Tof(pRef[80])), '°C'],
      ['Mean temperature', fT(Tof(mean)), '°C'],
      [`Fourier number αt/${G_.sym}²`, sig(Fo, 3), ''],
      ['Surface gradient ∂T/∂n', Number.isFinite(dTdx) ? sig(dTdx, 3) : 'unbounded', Number.isFinite(dTdx) ? 'K/mm' : ''],
      ['Surface heat flux (outward)', Number.isFinite(flux) ? sig(flux / qU[0], 3) : 'unbounded', Number.isFinite(flux) ? qU[1] : ''],
      [`${dT >= 0 ? 'Heat released' : 'Heat absorbed'} ${Qunit}`, sig(Math.abs(Q) / QU[0], 3), QU[1]],
      Fo < FO_MIN ? [`Profile error with N = ${S.N}`, '—', ''] : [`Profile error with N = ${S.N}`, sig(err[Math.min(59, S.N - 1)] * Math.abs(dT), 2), 'K'],
    ];
    const ro = ([k, v, u, key]: [string, string, string, boolean?]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
    q('.key4').innerHTML = [items[0], items[1], items[3], items[4]].map(ro).join('');
    q('.rest').innerHTML = [items[2], items[5], items[6], items[7], items[8]].map(ro).join('');

    const Lmm = L * 1000;
    let lo = Math.min(S.Ti, S.Ts), hi = Math.max(S.Ti, S.Ts);
    for (const v of pN) { lo = Math.min(lo, Tof(v)); hi = Math.max(hi, Tof(v)); }
    const pad = (hi - lo) * 0.06 || 1;
    prof.set({
      xd: [0, Lmm], yd: [lo - pad, hi + pad], xl: G_.pos, yl: 'T (°C)',
      series: [
        { pts: [[0, S.Ti], [Lmm, S.Ti]], cls: 'sm dash' },
        { pts: Array.from(RHO, (r, j) => [r * Lmm, Tof(pRef[j])] as [number, number]), cls: 'sk dash thin' },
        { pts: Array.from(RHO, (r, j) => [r * Lmm, Tof(pN[j])] as [number, number]), cls: 's1' },
      ],
      dots: [{ x: Lmm, y: S.Ts, cls: 'dotr' }],
    });
    const tmU = tmax / tu.d, hp = (Math.max(S.Ti, S.Ts) - Math.min(S.Ti, S.Ts)) * 0.05 || 1;
    hist.set({
      xd: [0, tmU], yd: [Math.min(S.Ti, S.Ts) - hp, Math.max(S.Ti, S.Ts) + hp], xl: `time t (${tu.u})`, yl: 'T (°C)',
      series: H.map((h, k) => ({ pts: Array.from(tables(g).HF, (f, i) => [f * tmU, Tof(h[i])] as [number, number]), cls: ['s1', 's2', 's3'][k] })),
      vlines: [{ x: S.t / tu.d, cls: 'sr', label: fTime(S.t) }],
    });
    q('.scale').innerHTML = `<div style="height:10px;border-radius:2px;background:linear-gradient(90deg,var(--h0),var(--h1),var(--h2),var(--h3),var(--h4))"></div><div class="small mute" style="display:flex;justify-content:space-between;gap:10px"><span>${fT(Math.min(S.Ti, S.Ts))} °C</span><span>${fT(Math.max(S.Ti, S.Ts))} °C</span></div><div class="small mute">dashed: ${g === 'slab' ? 'mid-plane' : G_.half}</div>`;
    drawXs(); drawHeat();
  }
  update();
  return () => { stop(); ro.disconnect(); offTheme(); [prof, hist].forEach((ch) => ch.destroy()); };
};

/* ---------- geometry comparison ---------- */
export const mountCompare: MountFn = (el) => {
  el.innerHTML = `<div class="cols2"><figure class="fig"><figcaption><span><b>Centre temperature</b> θ = (T − T<sub>s</sub>)/(T<sub>i</sub> − T<sub>s</sub>)</span>${legend([['s1', 'wall'], ['s2', 'cylinder'], ['s3', 'sphere']])}</figcaption>
    <div style="position:relative"><svg class="chart" role="img" aria-label="Centre temperature against Fourier number for three shapes"></svg><div class="tip"></div></div></figure>
    <div class="scroll"><table class="wtable fit"><thead><tr><th>Shape</th><th>Surface / volume</th><th>λ<sub>1</sub></th><th>Fo to θ = ½</th></tr></thead><tbody>${C.GEOMETRIES.map((g, i) => `<tr><td>${['Wall (half-thickness L)', 'Cylinder (radius R)', 'Sphere (radius R)'][i]}</td><td>${['1/L', '2/R', '3/R'][i]}</td><td>${C.modes(g).lam[0].toPrecision(4)}</td><td>${C.foForCentreTheta(g, 0.5).toPrecision(3)}</td></tr>`).join('')}</tbody></table>
    <p class="note">λ₁ sets the late-time decay rate e<sup>−λ₁²Fo</sup>: π/2, j<sub>0,1</sub> and π.</p></div></div>`;
  const Fos = Array.from({ length: 201 }, (_, i) => 1.2 * (i / 200) ** 1.5);
  const th = C.GEOMETRIES.map((g) => Fos.map((Fo) => (Fo === 0 ? 1 : C.theta(g, 0, Fo, C.termsForTolerance(g, Fo, 1e-10)))));
  const svg = el.querySelector('svg.chart') as SVGSVGElement;
  const ch = new Chart(svg, {
    h: 260,
    hover: (Fo) => {
      const v = C.GEOMETRIES.map((g) => (Fo <= 0 ? 1 : C.theta(g, 0, Fo, C.termsForTolerance(g, Fo, 1e-10))));
      return { x: Fo, pts: v.map((y) => ({ y, cls: 'dot1' })), rows: [`Fo = ${Fo.toFixed(3)}`, ...v.map((y, i) => `<i>${['wall', 'cylinder', 'sphere'][i]}</i> ${y.toFixed(3)}`)] };
    },
  }, svg.nextElementSibling as HTMLElement);
  ch.set({ xd: [0, 1.2], yd: [0, 1.05], xl: 'Fourier number Fo', yl: 'centre θ', series: th.map((s, k) => ({ pts: s.map((y, i) => [Fos[i], y] as [number, number]), cls: ['s1', 's2', 's3'][k] })) });
  return () => ch.destroy();
};
