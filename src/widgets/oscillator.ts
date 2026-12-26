/* ==========================================================================
   Second-order system widgets
     oscillator         mechanical (mass–spring–damper) or electrical (series
                        RLC) instrument with an animated schematic and a
                        one-click jump to its twin in the other domain
     ode2-explorer      damping ratio → poles, step, impulse, frequency response
     exp-explorer       e^{st}: decay, oscillation, growth
   Numerics: src/numerics/oscillator.ts
   ========================================================================== */
import { osc } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, type ChartData, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, minus, onTheme, readColours, sig, sizeCanvas, finder } from './chart';
import { observeResize } from '../app/resize';

type Sys = osc.Sys;
const pts = (n: number, f: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => f(i));
const fmtHz = (f: number) => (f >= 1000 ? `${sig(f / 1000, 3)} kHz` : `${sig(f, 3)} Hz`);
const fmtT = (t: number) => (!Number.isFinite(t) ? '—' : t === 0 ? '0 s' : t < 1e-3 ? `${sig(t * 1e6, 3)} µs` : t < 1 ? `${sig(t * 1e3, 3)} ms` : `${sig(t, 3)} s`);
const tickT = (tmax: number) => (tmax < 1e-3 ? { d: 1e-6, u: 'µs' } : tmax < 1 ? { d: 1e-3, u: 'ms' } : { d: 1, u: 's' });

/** ωₙ inside an SVG label. */
const WN = 'ω<tspan dy="3" font-size="75%">n</tspan><tspan dy="-3">​</tspan>';

/* ---- shared panels ---- */
function poleData(s: Sys, extra: { zetas?: boolean } = {}): ChartData {
  const circle = pts(121, (i) => { const a = Math.PI / 2 + (Math.PI * i) / 120; return [Math.cos(a), Math.sin(a)]; });
  const locus = extra.zetas === false ? [] : [
    { pts: pts(101, (i) => { const z = i / 100; return [-z, Math.sqrt(1 - z * z)] as [number, number]; }), cls: 's3' },
    { pts: pts(101, (i) => { const z = i / 100; return [-z, -Math.sqrt(1 - z * z)] as [number, number]; }), cls: 's3' },
    { pts: pts(101, (i) => { const z = 1 + (2.5 * i) / 100; return [-z + Math.sqrt(z * z - 1), 0] as [number, number]; }), cls: 's3' },
    { pts: pts(101, (i) => { const z = 1 + (2.5 * i) / 100; return [-z - Math.sqrt(z * z - 1), 0] as [number, number]; }), cls: 's3' },
  ];
  const p = osc.poles(s);
  return {
    xd: [-3.2, 0.6], yd: [-1.4, 1.4], xl: `Re s / ${WN} (−decay rate)`, yl: `Im s / ${WN} (oscillation)`,
    series: [{ pts: circle, cls: 'sm dash thin' }, ...locus, { pts: [[0, -1.4], [0, 1.4]], cls: 'sm' }],
    dots: p.map((q) => ({ x: q.re / s.wn, y: q.im / s.wn, cls: 'dotr', r: 6 })),
  };
}
function bodeData(s: Sys, mark?: number): ChartData {
  const xs = pts(301, (i) => { const lx = -1 + (2 * i) / 300; const g = osc.freq({ wn: 1, zeta: s.zeta }, 10 ** lx).mag; return [lx, 20 * Math.log10(g)]; });
  const top = Math.max(10, Math.min(46, Math.ceil(Math.max(...xs.map(([, y]) => y)) / 10) * 10 + 4));
  return {
    xd: [-1, 1], yd: [-40, top], xl: 'frequency / natural frequency', yl: 'gain (dB)',
    series: [{ pts: xs.map(([x, y]) => [x, Math.min(top, y)] as [number, number]), cls: 's1' }],
    vlines: mark !== undefined && mark > 0 ? [{ x: Math.log10(mark), cls: 'sr', label: 'drive' }] : [],
  };
}
const logX = (v: number) => (v === 0 ? '1' : v === -1 ? '0.1' : v === 1 ? '10' : `${+(10 ** v).toPrecision(2)}`);

/* ==========================================================================
   Instrument
   ========================================================================== */
const KINDS = {
  mechanical: {
    specs: [
      { key: 'm', label: 'Mass m', unit: 'kg', min: 1e-4, max: 1000, log: true },
      { key: 'k', label: 'Stiffness k', unit: 'N/m', min: 1, max: 1e8, log: true },
      { key: 'c', label: 'Damping c', unit: 'N·s/m', min: 0.001, max: 1e4, log: true },
      { key: 'a', label: 'Amplitude', unit: '', min: 0.1, max: 1000, log: true },
      { key: 'f', label: 'Drive frequency', unit: 'Hz', min: 0.01, max: 1e4, log: true },
    ] as CtlSpec[],
    def: { m: 2, k: 2000, c: 20, a: 10, f: 5, in: 'release' },
    inputs: { release: 'Pulled and released', step: 'Sudden constant force', sine: 'Vibrating force' },
    ampUnit: { release: 'mm', step: 'N', sine: 'N' } as Record<string, string>,
    out: 'displacement x', outUnit: 'mm',
    sys: (p: Record<string, number>) => osc.fromMechanical(p.m, p.c, p.k),
    // static deflection for unit-amplitude forcing: F/k (m) → mm
    scale: (p: Record<string, number>, _input: string) => (1000 * p.a) / p.k, // static deflection F/k in mm
  },
  electrical: {
    specs: [
      { key: 'L', label: 'Inductance L', unit: 'mH', min: 0.001, max: 1e5, log: true },
      { key: 'C', label: 'Capacitance C', unit: 'µF', min: 0.001, max: 1e6, log: true },
      { key: 'R', label: 'Resistance R', unit: 'Ω', min: 0.01, max: 1e4, log: true },
      { key: 'a', label: 'Amplitude', unit: 'V', min: 0.1, max: 1000, log: true },
      { key: 'f', label: 'Drive frequency', unit: 'Hz', min: 1, max: 1e6, log: true },
    ] as CtlSpec[],
    def: { L: 10, C: 10, R: 15, a: 5, f: 500, in: 'step' },
    inputs: { release: 'Charged capacitor discharges', step: 'Switched-on voltage', sine: 'AC voltage' },
    ampUnit: { release: 'V', step: 'V', sine: 'V' } as Record<string, string>,
    out: 'capacitor voltage v_C', outUnit: 'V',
    sys: (p: Record<string, number>) => osc.fromRLC(p.R, p.L / 1000, p.C / 1e6),
    scale: (p: Record<string, number>, _input: string) => p.a,
  },
} as const;

/** At most ~900 columns, keeping the lowest and highest sample of each, so a fast oscillation shows its full height. */
function thin(t: Float64Array, y: Float64Array): [number, number][] {
  const n = t.length, w = Math.ceil(n / 900);
  if (w === 1) return Array.from(t, (x, i) => [x, y[i]]);
  const out: [number, number][] = [];
  for (let i = 0; i < n; i += w) {
    let lo = i, hi = i;
    for (let k = i; k < Math.min(n, i + w); k++) { if (y[k] < y[lo]) lo = k; if (y[k] > y[hi]) hi = k; }
    for (const k of lo < hi ? [lo, hi] : [hi, lo]) out.push([t[k], y[k]]);
  }
  return out;
}

export const mountOscillator: MountFn = (el, props, ctx) => {
  const kind = props.kind === 'electrical' ? 'electrical' : 'mechanical';
  const K = KINDS[kind], P = ctx.params, pre = `os-${kind}`;
  const S: Record<string, number> = {};
  for (const sp of K.specs) S[sp.key] = P.num(sp.key, (K.def as Record<string, number | string>)[sp.key] as number);
  let input = P.str('in', K.def.in);
  if (!(input in K.inputs)) input = K.def.in;
  let tNow = P.num('tt', 0);
  const spec = (k: string) => K.specs.find((s) => s.key === k)!;
  el.innerHTML = `<div class="inst">
    <div class="figs">
      <figure class="fig"><figcaption><span><b>${kind === 'mechanical' ? 'The system' : 'The circuit'}</b> at the current time${kind === 'electrical' ? ' · dots move with the charge that has flowed' : ''}</span></figcaption><canvas class="sch" style="width:100%;aspect-ratio:2.6;min-height:170px;max-height:230px;display:block" aria-label="Animated schematic"></canvas></figure>
      <figure class="fig" data-dock="primary" style="margin-top:10px"><figcaption><span><b>Response</b> ${K.out.replace('_C', '<sub>C</sub>')}</span><span class="rlg"></span></figcaption><div style="position:relative"><svg class="chart resp" role="img" aria-label="Response against time"></svg><div class="tip"></div></div></figure>
      <div class="timebar"><button class="play" type="button" aria-label="Play"></button><label class="small" for="${pre}-t">Time</label><input type="range" id="${pre}-t" min="0" max="1000" step="1"><span class="tval"></span></div>
      <dl class="readouts key4"></dl>
      <details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl">
      <div class="c"><label for="${pre}-in"><span>Input</span></label><select id="${pre}-in">${Object.entries(K.inputs).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      ${['m', 'k', 'c', 'L', 'C', 'R'].filter((k) => K.specs.some((s) => s.key === k)).map((k) => ctlHtml(spec(k), pre)).join('')}
      ${ctlHtml(spec('a'), pre)}
      <div class="fdrive">${ctlHtml(spec('f'), pre)}</div>
      <button type="button" class="ghost twin" style="width:100%;margin-top:8px"></button>
      <p class="note twn">The twin has the same natural frequency and damping ratio, so the same curves.</p>
      <button type="button" class="ghost reset" style="margin-top:6px">Reset</button>
    </div>
  </div>
  <div class="cols2" style="margin-top:24px">
    <figure class="fig"><figcaption><span><b>Poles</b> roots of s² + 2ζω<sub>n</sub>s + ω<sub>n</sub>² = 0</span>${legend([['s3', 'all damping ratios'], ['sm dash thin', 'radius ω<sub>n</sub>']])}</figcaption><svg class="chart pz" role="img" aria-label="Pole positions"></svg></figure>
    <figure class="fig"><figcaption><span><b>Frequency response</b> gain to a sine input</span></figcaption><div style="position:relative"><svg class="chart bode" role="img" aria-label="Gain against frequency"></svg><div class="tip"></div></div></figure>
  </div>`;
  const q = finder(el);
  const ampSpec = spec('a');
  const syncs: (() => void)[] = [];
  clampTo(S, K.specs);
  for (const sp of K.specs) syncs.push(bindCtl(el, sp, pre, () => S[sp.key], (v) => { S[sp.key] = v; tNow = 0; update(); persist(); }));
  const inSel = q<HTMLSelectElement>(`#${pre}-in`);
  inSel.value = input;
  inSel.addEventListener('change', () => { input = inSel.value; tNow = 0; update(); persist(); });
  const persist = () => P.set({ ...S, in: input, tt: +tNow.toPrecision(4) });
  q('.reset').addEventListener('click', () => { stopPlay(); for (const sp of K.specs) S[sp.key] = (K.def as Record<string, number | string>)[sp.key] as number; input = K.def.in; inSel.value = input; tNow = 0; syncs.forEach((f) => f()); update(); persist(); });

  /* twin: the same ωₙ and ζ in the other domain, with every component inside that page's limits */
  function twin(): Record<string, string | number> | null {
    const s = K.sys(S), there = KINDS[kind === 'mechanical' ? 'electrical' : 'mechanical'].specs;
    // free choice of scale: characteristic impedance √(L/C) near 10 Ω, or stiffness near 1000 N/m
    const base = kind === 'mechanical' ? 10 : 1000;
    for (let i = 0; i <= 240; i++) {
      const g = base * 10 ** (((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / 20);
      const v: Record<string, number> = kind === 'mechanical'
        ? { L: (1e3 * g) / s.wn, C: 1e6 / (g * s.wn), R: 2 * s.zeta * g }
        : { m: g / (s.wn * s.wn), k: g, c: (2 * s.zeta * g) / s.wn };
      if (Object.entries(v).every(([k, x]) => { const sp = there.find((o) => o.key === k)!; return x >= sp.min && x <= sp.max; }))
        return { ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, +x.toPrecision(4)])), a: kind === 'mechanical' ? 5 : 10, f: +S.f.toPrecision(4), in: input };
    }
    return null;
  }
  q('.twin').textContent = kind === 'mechanical' ? 'Same dynamics as an RLC circuit →' : 'Same dynamics as a mass on a spring →';
  q('.twin').addEventListener('click', () => {
    const p = twin(); if (!p) return;
    const qs = new URLSearchParams(Object.entries(p).map(([a, b]) => [a, String(b)]));
    ctx.go(`#/t/${kind === 'mechanical' ? 'rlc-transient' : 'mass-spring-damper'}?${qs}`);
  });

  /* charts */
  let R: { s: Sys; t: Float64Array; y: Float64Array; u: (t: number) => number; tEnd: number; scale: number; ymax: number; band: [number, number][]; drive: [number, number][] } | null = null;
  const resp = new Chart(q('.resp'), {
    pick: (x) => { stopPlay(); tNow = x * tickT(R!.tEnd).d; draw(); },
    hover: (x) => { if (!R) return null; const i = idx(x * tickT(R.tEnd).d); return { x, pts: [{ y: R.y[i] * R.scale, cls: 'dot1' }], rows: [`t = ${fmtT(R.t[i])}`, `${minus((R.y[i] * R.scale).toPrecision(4))} ${K.outUnit}`] }; },
  }, q('.resp').nextElementSibling as HTMLElement);
  const pz = new Chart(q('.pz'), { h: 250 });
  const bode = new Chart(q('.bode'), {
    h: 250, xf: logX,
    hover: (lx) => { if (!R) return null; const g = osc.freq({ wn: 1, zeta: R.s.zeta }, 10 ** lx); return { x: lx, pts: [{ y: 20 * Math.log10(g.mag), cls: 'dot1' }], rows: [`f = ${fmtHz(R.s.wn / (2 * Math.PI) * 10 ** lx)}`, `gain ${sig(g.mag, 3)} (${(20 * Math.log10(g.mag)).toFixed(1)} dB)`, `phase ${(g.phase * 180 / Math.PI).toFixed(0)}°`] }; },
  }, q('.bode').nextElementSibling as HTMLElement);
  const idx = (t: number) => (R ? Math.max(0, Math.min(R.t.length - 1, Math.round((t / R.tEnd) * (R.t.length - 1)))) : 0);

  /* schematic */
  let COL = readColours();
  const sch = q<HTMLCanvasElement>('.sch');
  function drawSchematic() {
    const z = sizeCanvas(sch, sch.clientHeight); if (!z || !R) return;
    const { ctx: g, dpr } = z, W = sch.width, H = sch.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.scale(dpr, dpr);
    const w = W / dpr, h = H / dpr, i = idx(tNow), y = R.y[i], ink = css(COL.ink), mute = css(COL.mute), blue = css(COL.blue), red = css(COL.red);
    g.lineWidth = 1.6; g.strokeStyle = ink; g.fillStyle = ink; g.font = '13px "IBM Plex Sans", sans-serif';
    const zig = (x0: number, x1: number, yy: number, n: number, amp: number) => { g.beginPath(); g.moveTo(x0, yy); const d = (x1 - x0) / (n * 2 + 2); g.lineTo(x0 + d, yy); for (let k = 0; k < n * 2; k++) g.lineTo(x0 + d * (k + 1.5), yy + (k % 2 ? amp : -amp)); g.lineTo(x1 - d, yy); g.lineTo(x1, yy); g.stroke(); };
    if (kind === 'mechanical') {
      const wallX = 24, rest = w * 0.58, travel = w * 0.22, xm = rest + (y / R.ymax) * travel, bw = Math.min(70, w * 0.18), top = h * 0.3, bot = h * 0.7;
      g.fillStyle = css(COL.rule); g.fillRect(wallX - 12, top - 20, 12, bot - top + 40); g.fillStyle = ink;
      g.beginPath(); g.moveTo(wallX, top - 20); g.lineTo(wallX, bot + 20); g.stroke();
      g.beginPath(); g.moveTo(wallX - 12, bot + 22); g.lineTo(w - 12, bot + 22); g.strokeStyle = mute; g.stroke(); g.strokeStyle = ink;
      zig(wallX, xm - bw / 2, top + 14, 7, 9);
      const dy = bot - 14, mid = wallX + (xm - bw / 2 - wallX) * 0.5;
      g.beginPath(); g.moveTo(wallX, dy); g.lineTo(mid - 14, dy); g.moveTo(mid - 22, dy - 11); g.lineTo(mid + 14, dy - 11); g.lineTo(mid + 14, dy + 11); g.lineTo(mid - 22, dy + 11); g.moveTo(mid - 4, dy - 8); g.lineTo(mid - 4, dy + 8); g.moveTo(mid - 4, dy); g.lineTo(xm - bw / 2, dy); g.stroke();
      g.fillStyle = blue; g.fillRect(xm - bw / 2, top - 6, bw, bot - top + 12);
      g.fillStyle = css(COL.bg); g.textAlign = 'center'; g.fillText('m', xm, (top + bot) / 2 + 5);
      g.setLineDash([3, 4]); g.strokeStyle = mute; g.beginPath(); g.moveTo(rest, top - 22); g.lineTo(rest, bot + 18); g.stroke(); g.setLineDash([]);
      g.fillStyle = mute; g.fillText('k', mid, top - 4); g.fillText('c', mid, bot + 14);
      if (input !== 'release') {
        const F = R.u(R.t[i]), len = 46 * F;
        if (Math.abs(len) > 1) { g.strokeStyle = red; g.fillStyle = red; g.lineWidth = 2.2; const x0 = xm + bw / 2 + 4, yy = (top + bot) / 2; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + Math.abs(len), yy); g.stroke(); g.beginPath(); const tip = len > 0 ? x0 + len : x0; const dir = len > 0 ? 1 : -1; g.moveTo(tip, yy); g.lineTo(tip - dir * 8, yy - 5); g.lineTo(tip - dir * 8, yy + 5); g.fill(); g.fillText('F', x0 + Math.abs(len) / 2, yy - 8); }
      }
    } else {
      const x0 = w * 0.16, x1 = w * 0.84, y0 = h * 0.18, y1 = h * 0.82, cx = (x0 + x1) / 2;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(cx - 42, y0); g.stroke(); zig(cx - 42, cx + 42, y0, 4, 8); g.beginPath(); g.moveTo(cx + 42, y0); g.lineTo(x1, y0); g.lineTo(x1, (y0 + y1) / 2 - 36); g.stroke();
      g.beginPath(); for (let k = 0; k < 4; k++) g.arc(x1, (y0 + y1) / 2 - 27 + k * 18, 9, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.beginPath(); g.moveTo(x1, (y0 + y1) / 2 + 36); g.lineTo(x1, y1); g.lineTo(cx + 8, y1); g.moveTo(cx - 8, y1); g.lineTo(x0, y1); g.lineTo(x0, (y0 + y1) / 2 + 18); g.moveTo(x0, (y0 + y1) / 2 - 18); g.lineTo(x0, y0); g.stroke();
      const vc = y / (R.ymax || 1), fillA = Math.min(1, Math.abs(vc));
      g.lineWidth = 4; g.strokeStyle = blue; g.beginPath(); g.moveTo(cx - 8, y1 - 18); g.lineTo(cx - 8, y1 + 18); g.moveTo(cx + 8, y1 - 18); g.lineTo(cx + 8, y1 + 18); g.stroke();
      g.globalAlpha = 0.25 + 0.75 * fillA; g.fillStyle = vc >= 0 ? red : blue; g.font = '15px "IBM Plex Sans", sans-serif'; g.textAlign = 'center';
      g.fillText(vc >= 0 ? '−' : '+', cx - 18, y1 - 22); g.fillText(vc >= 0 ? '+' : '−', cx + 18, y1 - 22); // the dots are positive charge: for v_C > 0 it has gone clockwise, through R and L, on to the right-hand plate
      g.globalAlpha = 1;
      g.lineWidth = 1.6; g.strokeStyle = ink; g.beginPath(); g.arc(x0, (y0 + y1) / 2, 18, 0, 2 * Math.PI); g.stroke();
      g.font = '13px "IBM Plex Sans", sans-serif'; g.fillStyle = ink; g.fillText(input === 'sine' ? '~' : input === 'step' ? 'V' : '0', x0, (y0 + y1) / 2 + 5);
      g.fillStyle = mute; g.fillText('R', cx, y0 - 14); g.textAlign = 'left'; g.fillText('L', x1 + 16, (y0 + y1) / 2 + 4); g.textAlign = 'center'; g.fillText('C', cx, y1 + 32);
      // charge carriers: displacement along the loop ∝ charge that has flowed (∝ v_C)
      const per = 2 * (x1 - x0) + 2 * (y1 - y0), shift = (((vc * per) / 3) % per + per) % per;
      g.fillStyle = red;
      for (let k = 0; k < 14; k++) {
        let d = (k * per) / 14 + shift; d %= per;
        let px: number, py: number;
        const a = x1 - x0, b = y1 - y0;
        if (d < a) { px = x0 + d; py = y0; } else if (d < a + b) { px = x1; py = y0 + d - a; } else if (d < 2 * a + b) { px = x1 - (d - a - b); py = y1; } else { px = x0; py = y1 - (d - 2 * a - b); }
        g.beginPath(); g.arc(px, py, 2.6, 0, 2 * Math.PI); g.fill();
      }
    }
  }
  const ro = observeResize(sch, drawSchematic);
  const offTheme = onTheme(() => { COL = readColours(); drawSchematic(); });

  /* playback */
  const playBtn = q<HTMLButtonElement>('.play'), slider = q<HTMLInputElement>(`#${pre}-t`);
  let raf = 0, last = 0;
  const icon = (on: boolean) => { playBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  function stopPlay() { cancelAnimationFrame(raf); raf = 0; icon(false); }
  playBtn.addEventListener('click', () => {
    if (raf) return stopPlay();
    if (R && tNow >= R.tEnd * 0.999) tNow = 0;
    last = performance.now(); icon(true);
    const step = (now: number) => { if (!R) return; tNow += ((now - last) / 8000) * R.tEnd; last = now; if (tNow >= R.tEnd) { tNow = R.tEnd; draw(); return stopPlay(); } draw(); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  });
  slider.addEventListener('input', () => { stopPlay(); if (R) tNow = (+slider.value / 1000) * R.tEnd; draw(); });
  icon(false);

  function update() {
    const s = K.sys(S), m = osc.metrics(s), wd = 2 * Math.PI * S.f;
    (q('.fdrive') as HTMLElement).hidden = input !== 'sine';
    const ampLbl = el.querySelector(`label[for="${pre}-a-n"] span`) as HTMLElement;
    ampLbl.textContent = input === 'release' ? (kind === 'mechanical' ? 'Initial displacement' : 'Initial capacitor voltage') : input === 'step' ? (kind === 'mechanical' ? 'Force' : 'Voltage') : (kind === 'mechanical' ? 'Force amplitude' : 'Voltage amplitude');
    (ampLbl.parentElement!.querySelector('.u') as HTMLElement).textContent = K.ampUnit[input];
    void ampSpec;
    const slow = Math.min(...osc.poles(s).map((p) => Math.abs(p.re)).filter((x) => x > 0), Infinity);
    const Tn = (2 * Math.PI) / s.wn;
    // long enough to settle (or 30 periods if it barely does); an overdamped system can take far longer than its period
    let tEnd = Math.max(4 * Tn, Number.isFinite(slow) ? 5 / slow : 30 * Tn);
    if (s.zeta < 1) tEnd = Math.min(30 * Tn, tEnd);
    if (input === 'sine') { const Td = (2 * Math.PI) / wd; tEnd = Math.min(3000 * Td, Math.max(tEnd, 10 * Td)); }
    const u = input === 'step' ? () => 1 : input === 'sine' ? (t: number) => Math.sin(wd * t) : () => 0;
    const n = Math.min(40000, Math.max(2000, Math.ceil((tEnd / Math.min(Tn, input === 'sine' ? (2 * Math.PI) / wd : Tn)) * 60)));
    const f = osc.forced(s, wd), yOf = input === 'release' ? (t: number) => osc.free(s, 1, 0, t) : input === 'step' ? (t: number) => osc.step(s, t) : f;
    const T = Float64Array.from({ length: n + 1 }, (_, i) => (tEnd * i) / n), Y = T.map(yOf);
    const scale = input === 'release' ? S.a : K.scale(S, input);
    let ymax = 0; for (const v of Y) ymax = Math.max(ymax, Math.abs(v));
    R = { s, t: T, y: Y, u, tEnd, scale, ymax: ymax || 1, band: thin(T, Y), drive: input === 'sine' ? thin(T, T.map(u)) : [[0, 1], [tEnd, 1]] };
    if (tNow > tEnd) tNow = 0;

    const ro_ = ([k, v, u_, key]: [string, string, string, boolean?]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u_ ? `<small>${u_}</small>` : ''}</dd></div>`;
    q('.key4').innerHTML = [
      ['Natural frequency', fmtHz(m.fn), '', true],
      ['Damping ratio ζ', `${sig(s.zeta, 3)}`, m.regime, true],
      ['Step overshoot', m.overshoot > 0 ? (m.overshoot * 100).toFixed(1) : '0', '%'],
      ['Settling time (2 %)', fmtT(m.settling2), ''],
    ].map((r) => ro_(r as [string, string, string, boolean?])).join('');
    q('.rest').innerHTML = [
      ['Damped frequency', m.fd > 0 ? fmtHz(m.fd) : 'no oscillation', ''],
      ['Quality factor Q = 1/2ζ', Number.isFinite(m.Q) ? sig(m.Q, 3) : '∞', ''],
      ['Resonance peak', m.resonance ? `${sig(m.resonance.mag, 3)}× at ${fmtHz(m.resonance.w / (2 * Math.PI))}` : 'none (ζ ≥ 0.707)', ''],
      ['Logarithmic decrement', Number.isFinite(m.logDecrement) ? sig(m.logDecrement, 3) : '—', ''],
      ['Peak time (step)', fmtT(m.peakTime), ''],
      ...(input === 'sine' ? [['Steady amplitude ratio at drive', sig(osc.freq(s, wd).mag, 3), '×']] : []),
    ].map((r) => ro_(r as [string, string, string])).join('');
    const tw = !!twin();
    q<HTMLButtonElement>('.twin').disabled = !tw;
    q('.twn').textContent = tw ? 'The twin has the same natural frequency and damping ratio, so the same curves.' : 'No twin: these values fall outside the component ranges of the other page.';
    pz.set(poleData(s));
    bode.set(bodeData(s, input === 'sine' ? wd / s.wn : undefined));
    draw();
  }
  function draw() {
    if (!R) return;
    const tu = tickT(R.tEnd), sc = (p: [number, number][]) => p.map(([t, y]) => [t / tu.d, y * R!.scale] as [number, number]);
    const a = R.s.zeta * R.s.wn, env = input === 'release' && R.s.zeta < 1 && R.s.zeta > 0;
    const amp = R.scale * (env ? Math.sqrt(1 + (R.s.zeta ** 2) / (1 - R.s.zeta ** 2)) : 1);
    const series: { pts: [number, number][]; cls: string }[] = [];
    if (env) for (const sg of [1, -1]) series.push({ pts: pts(200, (i) => { const t = (R!.tEnd * i) / 199; return [t / tu.d, sg * amp * Math.exp(-a * t)]; }), cls: 'sm dash' });
    if (input !== 'release') series.push({ pts: sc(R.drive), cls: input === 'sine' ? 'sm thin' : 'sk dash thin' });
    series.push({ pts: sc(R.band), cls: 's1' });
    q('.rlg').innerHTML = legend([['s1', 'response'], ...(env ? [['sm dash', 'decay envelope']] : []), ...(input !== 'release' ? [[input === 'sine' ? 'sm thin' : 'sk dash thin', kind === 'mechanical' ? 'F/k, the steady push' : 'source voltage']] : [])] as [string, string][]);
    let lo = 0, hi = 0; for (const s of series) for (const [, y] of s.pts) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const pad = (hi - lo) * 0.08 || 1, i = idx(tNow);
    resp.set({ xd: [0, R.tEnd / tu.d], yd: [lo - pad, hi + pad], xl: `time (${tu.u})`, yl: `${K.outUnit}`, series, vlines: [{ x: tNow / tu.d, cls: 'sr' }], dots: [{ x: R.t[i] / tu.d, y: R.y[i] * R.scale, cls: 'dotr' }] });
    slider.value = String(Math.round((1000 * tNow) / R.tEnd));
    q('.tval').textContent = fmtT(tNow);
    drawSchematic();
  }
  update();
  return () => { stopPlay(); ro.disconnect(); offTheme(); [resp, pz, bode].forEach((c) => c.destroy()); };
};

/* ==========================================================================
   ODE2 explorer: one slider (ζ), four views
   ========================================================================== */
export const mountOde2Explorer: MountFn = (el, _props, ctx) => {
  const P = ctx.params;
  let zeta = Math.min(2.5, Math.max(0, P.num('z', 0.2)));
  el.innerHTML = `<div class="c" style="max-width:520px"><label for="o2-z"><span>Damping ratio ζ</span><span class="num"><b class="zv"></b>&nbsp;<span class="chip rg"></span></span></label><input type="range" id="o2-z" min="0" max="2.5" step="0.01" aria-label="Damping ratio"></div>
    <div class="quick" role="group" aria-label="Presets">${[[0, 'none'], [0.1, 'light'], [0.707, '0.707'], [1, 'critical'], [2, 'heavy']].map(([z, t]) => `<button type="button" data-z="${z}">${t}</button>`).join('')}</div>
    <div class="ms4 o2">
      <figure class="fig"><figcaption><span><b>Poles</b></span></figcaption><svg class="chart a" role="img" aria-label="Poles"></svg></figure>
      <figure class="fig"><figcaption><span><b>Step response</b></span></figcaption><svg class="chart b" role="img" aria-label="Step response"></svg></figure>
      <figure class="fig"><figcaption><span><b>Impulse response</b></span></figcaption><svg class="chart c2" role="img" aria-label="Impulse response"></svg></figure>
      <figure class="fig"><figcaption><span><b>Gain vs frequency</b></span></figcaption><svg class="chart d" role="img" aria-label="Frequency response"></svg></figure>
    </div>`;
  const cfg = { h: 190, ml: 40, mr: 8 };
  const A = new Chart(el.querySelector('.a') as SVGSVGElement, cfg), B = new Chart(el.querySelector('.b') as SVGSVGElement, cfg);
  const Cc = new Chart(el.querySelector('.c2') as SVGSVGElement, cfg), D = new Chart(el.querySelector('.d') as SVGSVGElement, { ...cfg, xf: logX });
  const r = el.querySelector('input') as HTMLInputElement;
  const draw = () => {
    const s = { wn: 1, zeta };
    r.value = String(zeta); (el.querySelector('.zv') as HTMLElement).textContent = zeta.toFixed(2);
    (el.querySelector('.rg') as HTMLElement).textContent = osc.regime(zeta);
    el.querySelectorAll<HTMLButtonElement>('[data-z]').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.z! - zeta) < 1e-3)));
    const pd = poleData(s); A.set({ ...pd, xl: 'Re', yl: 'Im' });
    const T = 25;
    B.set({ xd: [0, T], yd: [-0.05, 2.05], xl: `${WN} t`, series: [{ pts: [[0, 1], [T, 1]], cls: 'sk dash thin' }, { pts: pts(400, (i) => { const t = (T * i) / 399; return [t, osc.step(s, t)]; }), cls: 's1' }] });
    Cc.set({ xd: [0, T], yd: [-1.05, 1.05], xl: `${WN} t`, series: [{ pts: pts(400, (i) => { const t = (T * i) / 399; return [t, osc.impulse(s, t)]; }), cls: 's1' }] });
    D.set({ ...bodeData(s), xl: `ω / ${WN}`, yl: 'dB' });
  };
  r.addEventListener('input', () => { zeta = +r.value; P.set({ z: zeta }); draw(); });
  el.querySelector('.quick')!.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { zeta = +b.dataset.z!; P.set({ z: zeta }); draw(); } });
  draw();
  return () => [A, B, Cc, D].forEach((c) => c.destroy());
};

/* ==========================================================================
   Exponential explorer
   ========================================================================== */
export const mountExpExplorer: MountFn = (el, _props, ctx) => {
  const P = ctx.params;
  let sg = Math.min(0.4, Math.max(-1.5, P.num('sg', -0.3))), om = Math.min(8, Math.max(0, P.num('om', 2)));
  el.innerHTML = `<div class="cols2">
    <figure class="fig"><figcaption><span><b>e<sup>−t/τ</sup></b> the time constant</span></figcaption><svg class="chart a" role="img" aria-label="Exponential decay with time-constant marks"></svg>
      <p class="note">After τ, 3τ and 5τ: 36.8 %, 5.0 % and 0.7 % left. The tangent at the start reaches zero at τ.</p></figure>
    <figure class="fig"><figcaption><span><b>Re e<sup>st</sup></b>, s = σ + iω</span>${legend([['s1', 'e<sup>σt</sup> cos ωt'], ['sm dash', 'envelope e<sup>σt</sup>']])}</figcaption><svg class="chart b" role="img" aria-label="Real part of e to the s t"></svg>
      <div class="c"><label for="ex-s"><span>σ (growth or decay)</span><span class="num"><b class="sv"></b></span></label><input type="range" id="ex-s" min="-1.5" max="0.4" step="0.01" aria-label="sigma"></div>
      <div class="c"><label for="ex-w"><span>ω (oscillation)</span><span class="num"><b class="wv"></b></span></label><input type="range" id="ex-w" min="0" max="8" step="0.05" aria-label="omega"></div>
      <p class="note kind"></p></figure></div>`;
  const A = new Chart(el.querySelector('.a') as SVGSVGElement, { h: 240 });
  const ts = pts(301, (i) => { const t = (6 * i) / 300; return [t, Math.exp(-t)]; });
  A.set({
    xd: [0, 6], yd: [0, 1.05], xl: 't / τ', yl: 'fraction left',
    series: [{ pts: [[0, 1], [1, 0]], cls: 'sm dash' }, { pts: ts, cls: 's1' }],
    dots: [1, 3, 5].map((k) => ({ x: k, y: Math.exp(-k), cls: 'dotr' })),
    vlines: [1, 3, 5].map((k) => ({ x: k, cls: 'cross', label: `${k === 1 ? '' : k}τ` })),
  });
  const B = new Chart(el.querySelector('.b') as SVGSVGElement, { h: 220 });
  const rs = el.querySelector('#ex-s') as HTMLInputElement, rw = el.querySelector('#ex-w') as HTMLInputElement;
  const draw = () => {
    rs.value = String(sg); rw.value = String(om);
    (el.querySelector('.sv') as HTMLElement).textContent = minus(sg.toFixed(2));
    (el.querySelector('.wv') as HTMLElement).textContent = om.toFixed(2);
    const T = 10, y = pts(500, (i) => { const t = (T * i) / 499; return [t, Math.exp(sg * t) * Math.cos(om * t)] as [number, number]; });
    const top = Math.max(1.1, Math.min(60, Math.exp(sg * T) * 1.1));
    B.set({ xd: [0, T], yd: [-top, top], xl: 't', series: [1, -1].map((k) => ({ pts: pts(200, (i) => { const t = (T * i) / 199; return [t, k * Math.exp(sg * t)] as [number, number]; }), cls: 'sm dash' })).concat([{ pts: y, cls: 's1' }]) });
    (el.querySelector('.kind') as HTMLElement).textContent = `${sg < 0 ? 'Decays' : sg > 0 ? 'Grows' : 'Neither grows nor decays'}${om > 0 ? ` while oscillating with period ${(2 * Math.PI / om).toFixed(2)}` : ' without oscillating'}. A pole at this s gives exactly this response.`;
  };
  rs.addEventListener('input', () => { sg = +rs.value; P.set({ sg }); draw(); });
  rw.addEventListener('input', () => { om = +rw.value; P.set({ om }); draw(); });
  draw();
  return () => { A.destroy(); B.destroy(); };
};
