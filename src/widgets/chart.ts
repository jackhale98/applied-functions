/* Lightweight SVG line chart and shared formatting/colour helpers for widgets. */
import { observeResize, type ResizeHandle } from '../app/resize';

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector(sel) as T;
/**
 * querySelector for a widget, by a function that keeps working while one of its figures is pinned: the phone dock moves
 * the pinned figure out of the widget, so an element found before is remembered and used for as long as it is on the page.
 */
export function finder(el: ParentNode): <T extends Element = HTMLElement>(sel: string) => T {
  const seen = new Map<string, Element>();
  return <T extends Element = HTMLElement>(sel: string) => {
    const hit = el.querySelector(sel);
    if (hit) { seen.set(sel, hit); return hit as unknown as T; }
    const old = seen.get(sel);
    return (old?.isConnected ? old : null) as unknown as T;
  };
}
export const minus = (s: string | number) => String(s).replace(/-/g, '−');

const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
/** An integer as Unicode superscript digits: −12 → ⁻¹². */
export const supNum = (e: number) => String(e).replace(/./g, (c) => SUP[c]);

/** Significant figures. Readouts on problem pages use 3, like a datasheet; function reference values pass more. */
export function sig(v: number, n = 3): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  // Decide on the rounded value: 999.6 is 1000 at three figures, not "1.00e+3".
  const r = +v.toPrecision(n), a = Math.abs(r);
  // keep trailing zeros (10.0 A, 1.00): they state the precision. Large whole numbers print in full (5720 rpm).
  if (a >= 1e-3 && a < 1e6) return minus(a >= 10 ** n ? String(r) : r.toPrecision(n));
  const [m, e] = v.toExponential(n - 1).split('e');
  return `${minus(m)} × 10${supNum(+e)}`; // Unicode, not <sup>: this text also goes into SVG, where an HTML tag ends the drawing
}
/** Temperatures: whole degrees from 100 up, one decimal below (3 significant figures in the usual range). */
export const fT = (T: number) => minus(String(Math.abs(T) >= 100 ? Math.round(T) : Math.round(T * 10) / 10));
export function timeUnit(tmax: number): { d: number; u: string } {
  if (tmax < 180) return { d: 1, u: 's' };
  if (tmax < 3 * 3600) return { d: 60, u: 'min' };
  return { d: 3600, u: 'h' };
}
export function fTime(s: number): string {
  if (s === 0) return '0 s';
  if (!Number.isFinite(s)) return '—';
  if (s < 0) return minus(`-${fTime(-s)}`);
  if (s < 1e-6) return `${sig(s * 1e9)} ns`;
  if (s < 1e-3) return `${+(s * 1e6).toPrecision(3)} µs`;
  if (s < 1) return `${+(s * 1000).toPrecision(3)} ms`;
  if (s < 120) return `${+s.toPrecision(3)} s`;
  if (s < 7200) return `${+(s / 60).toPrecision(3)} min`;
  if (s < 3 * 86400) return `${+(s / 3600).toPrecision(3)} h`;
  return `${+(s / 86400).toPrecision(3)} days`;
}
export function niceTicks(a: number, b: number, n: number): number[] {
  const span = b - a;
  if (!(span > 0)) return [a];
  const s0 = span / n, p = 10 ** Math.floor(Math.log10(s0)), r = s0 / p;
  const st = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
  const out: number[] = [];
  for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : +v.toPrecision(12)); // rounding leaves −8e−22 where 0 is meant
  return out;
}
function logTicks(a: number, b: number): number[] {
  const out: number[] = [];
  for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) out.push(e);
  const k = Math.ceil(out.length / 6);
  return out.filter((_, i) => i % k === 0);
}
/** On a log axis of less than about 2½ decades, whole powers of ten are too few: mark 1, 2, 5 instead (as log₁₀ values). */
function log125(a: number, b: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) for (const d of [1, 2, 5]) { const v = Math.log10(d * 10 ** e); if (v >= Math.log10(a) - 1e-9 && v <= Math.log10(b) + 1e-9) out.push(v); }
  return out;
}
export const legend = (items: [string, string][]) =>
  `<span class="lgd">${items.map(([cls, t]) => `<span><svg width="22" height="10" aria-hidden="true">${cls.startsWith('dot') ? `<circle class="${cls}" cx="11" cy="5" r="4"/>` : `<line class="${cls}" x1="1" x2="21" y1="5" y2="5"/>`}</svg> ${t}</span>`).join('')}</span>`;

/* ---- colours resolved for canvas (CSS light-dark() tokens) ---- */
export interface Colours { ramp: number[][]; ink: number[]; red: number[]; bg: number[]; mute: number[]; blue: number[]; rule: number[] }
export function readColours(): Colours {
  const is = [...document.querySelectorAll('.ramp i')].map((el) => (getComputedStyle(el).color.match(/[\d.]+/g) || ['0', '0', '0']).slice(0, 3).map(Number));
  return { ramp: is.slice(0, 5), ink: is[5], red: is[6], bg: is[7], mute: is[8], blue: is[9], rule: is[10] };
}
export const css = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
export function rampAt(C: Colours, h: number): number[] {
  h = Math.min(1, Math.max(0, h)) * 4;
  const i = Math.min(3, Math.floor(h)), f = h - i, a = C.ramp[i], b = C.ramp[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
/** For signed quantities: background at 0, blue below, red above. v from −1 to 1. */
export function divergeAt(C: Colours, v: number): number[] {
  const t = Math.min(1, Math.abs(v)), b = v < 0 ? C.blue : C.red;
  return [0, 1, 2].map((i) => C.bg[i] + (b[i] - C.bg[i]) * t);
}
/** Calls fn now and whenever the theme changes. Returns an unsubscribe function. */
export function onTheme(fn: () => void): () => void {
  const mo = new MutationObserver(fn);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-ts'] }); // theme or text size
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', fn);
  return () => { mo.disconnect(); mq.removeEventListener('change', fn); };
}
export function sizeCanvas(cv: HTMLCanvasElement, h?: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, hh = h ?? w;
  if (!w) return null;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
  return { w, h: hh, dpr, ctx: cv.getContext('2d')! };
}

/* ---- SVG chart ---- */
export interface Series { pts: [number, number][]; cls: string }
export interface ChartData {
  xd: [number, number]; yd: [number, number]; xl?: string; yl?: string;
  series: Series[];
  areas?: Series[];
  vlines?: { x: number; cls: string; label?: string }[];
  dots?: { x: number; y: number; cls: string; r?: number }[];
  /** Tick positions on y, in place of the automatic ones (linear axes). */
  yticks?: number[];
  /** One scale on both axes (linear), by widening the range of the roomier one about its middle: circles stay round, angles true. */
  equal?: boolean;
  /** Names written beside curves. */
  texts?: { x: number; y: number; s: string; anchor?: 'start' | 'middle' | 'end' }[];
}
export interface HoverResult { x: number; pts?: { y: number; cls: string }[]; rows: string[] }
export interface ChartCfg {
  h?: number; ml?: number; mr?: number; ny?: number; ylog?: boolean;
  xf?: (v: number) => string; yf?: (v: number) => string;
  hover?: (x: number) => HoverResult | null;
  pick?: (x: number) => void;
}

const plainTick = (v: number) => minus(+v.toPrecision(6));
/** Labels for a set of ticks. Very large or small values share one power of ten, shown once at the end of the axis. */
export function tickLabels(ticks: number[]): { text: string[]; factor: string } {
  const top = Math.max(0, ...ticks.map(Math.abs));
  if (top === 0 || (top < 1e5 && top >= 1e-2)) return { text: ticks.map(plainTick), factor: '' };
  const e = Math.floor(Math.log10(top) + 1e-9);
  return { text: ticks.map((v) => plainTick(v / 10 ** e)), factor: `×10${supNum(e)}` };
}
/** Approximate width of a label in px at the given font size (markup stripped). Close enough to reserve room for it. */
const textW = (s: string, px: number) => s.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, 'x').length * px * 0.54;
const fontScale = () => Number(document.documentElement.style.getPropertyValue('--fs')) || 1;

let uid = 0;
export class Chart {
  svg: SVGSVGElement; tip: HTMLElement | null; data: ChartData | null = null;
  private sc: { sx: (x: number) => number; sy: (y: number) => number; m: { l: number; r: number; t: number; b: number }; W: number; H: number; x0: number; x1: number } | null = null;
  private hov: SVGGElement | null = null; private drag = false; private ro: ResizeHandle; private id = `c${++uid}`;
  constructor(svg: SVGSVGElement, private cfg: ChartCfg = {}, tip?: HTMLElement | null) {
    this.svg = svg; this.tip = tip ?? null;
    svg.classList.add('chart');
    this.ro = observeResize(svg, () => this.draw());
    svg.addEventListener('af:redraw', () => this.draw()); // the pinned-plot dock moves figures and needs their new size at once
    svg.addEventListener('pointermove', (e) => { if (this.drag) this.pickAt(e); this.hover(e); });
    svg.addEventListener('pointerdown', (e) => {
      if (cfg.pick) { this.drag = true; try { svg.setPointerCapture(e.pointerId); } catch { /* ignore */ } this.pickAt(e); }
      this.hover(e);
    });
    const end = () => { this.drag = false; };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', () => { if (!this.drag) this.clear(); });
  }
  destroy() { this.ro.disconnect(); }
  set(d: ChartData) { this.data = d; this.draw(); }
  private xAt(e: PointerEvent) {
    const r = this.svg.getBoundingClientRect(), { m, W, x0, x1 } = this.sc!;
    const px = e.clientX - r.left;
    return { px, x: Math.min(x1, Math.max(x0, x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0))) };
  }
  private pickAt(e: PointerEvent) { if (this.sc && this.cfg.pick) this.cfg.pick(this.xAt(e).x); }
  draw() {
    const d = this.data, c = this.cfg, W = this.svg.clientWidth;
    if (!d || W < 120) return; // not laid out yet (hidden or collapsed); the ResizeObserver redraws later
    const full = c.h || Math.round(Math.min(330, Math.max(230, W * 0.62)));
    const H = this.svg.closest('.dock') ? Math.min(full, 190) : full; // compact when pinned on a phone
    let { xd, yd } = d;
    if (d.equal) {
      const pw = W - (c.ml || 54) - (c.mr || 14), ph = H - 36 - 16 * fontScale(), u = Math.max((xd[1] - xd[0]) / pw, (yd[1] - yd[0]) / ph);
      const mx = (xd[0] + xd[1]) / 2, my = (yd[0] + yd[1]) / 2;
      xd = [mx - (u * pw) / 2, mx + (u * pw) / 2]; yd = [my - (u * ph) / 2, my + (u * ph) / 2];
    }
    const [x0, y0, y1, lg] = [xd[0], yd[0], yd[1], !!c.ylog];
    const x1 = xd[1] > x0 ? xd[1] : x0 + 1; // a zero-width range (one of the inputs at its limit) still gets an axis
    const fy = lg ? (v: number) => Math.log10(Math.max(v, 1e-300)) : (v: number) => v;
    const Y0 = fy(y0), Y1 = fy(y1) > Y0 ? fy(y1) : Y0 + 1;
    const fs = fontScale(), tk = 12 * fs;
    /* y ticks first: their widest label sets the left margin */
    const fine = lg && Y1 - Y0 < 2.5;
    const yt = lg ? (fine ? log125(y0, y1) : logTicks(y0, y1)) : d.yticks ?? niceTicks(y0, y1 > y0 ? y1 : y0 + 1, c.ny || 5);
    const auto = lg || c.yf ? null : tickLabels(yt);
    const ylab = yt.map((v, i) => (fine ? plainTick(10 ** v) : lg ? `10<tspan dy="-5" font-size="${10 * fs}">${minus(v)}</tspan>` : auto ? auto.text[i] : c.yf!(v)));
    const wide = Math.max(0, ...ylab.map((t) => textW(t, tk)));
    const m = { l: Math.round(Math.max(c.ml || 54, wide + 6 + (d.yl ? 24 * fs : 6))), r: c.mr || 14, t: auto?.factor ? Math.round(12 + 12 * fs) : 10, b: Math.round(26 + 16 * fs) };
    /* x ticks: fewer when the labels are wide, and room on the right for a label centred on the last tick */
    let nx = Math.max(3, Math.floor((W - m.l) / 80)), xt: number[], xlab: string[], xfac: string;
    for (;;) {
      xt = niceTicks(x0, x1, nx);
      if (c.xf) { xlab = xt.map(c.xf); xfac = ''; } else { const q = tickLabels(xt); xlab = q.text; xfac = q.factor; }
      const w = Math.max(0, ...xlab.map((t) => textW(t, tk)));
      if (nx <= 2 || xt.length < 3 || w + 8 <= ((W - m.l - m.r) * (xt[1] - xt[0])) / (x1 - x0)) break;
      nx--;
    }
    const last = xt.length - 1;
    if (last >= 0) m.r = Math.max(m.r, Math.ceil(textW(xlab[last], tk) / 2 - ((x1 - xt[last]) / (x1 - x0)) * (W - m.l - m.r)));
    const sx = (x: number) => m.l + ((x - x0) / (x1 - x0)) * (W - m.l - m.r);
    const sy = (y: number) => Math.max(-2000, Math.min(4000, H - m.b - ((fy(y) - Y0) / (Y1 - Y0)) * (H - m.t - m.b)));
    this.sc = { sx, sy, m, W, H, x0, x1 };
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.svg.style.height = `${H}px`;
    const cid = `cp${this.id}`;
    let s = `<defs><clipPath id="${cid}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs>`;
    yt.forEach((v, i) => {
      const y = sy(lg ? 10 ** v : v);
      s += `<line class="ax" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/><text class="axt" x="${m.l - 6}" y="${y + 4}" text-anchor="end">${ylab[i]}</text>`;
    });
    xt.forEach((v, i) => {
      const x = sx(v);
      s += `<line class="ax" x1="${x}" x2="${x}" y1="${H - m.b}" y2="${H - m.b + 5}"/><text class="axt" x="${x}" y="${H - m.b + 6 + 12 * fs}" text-anchor="middle">${xlab[i]}</text>`;
    });
    if (auto?.factor) s += `<text class="axt" x="${m.l}" y="${m.t - 8}" text-anchor="middle">${auto.factor}</text>`;
    if (xfac) s += `<text class="axt" x="${W - 2}" y="${H - 6}" text-anchor="end">${xfac}</text>`;
    s += `<line class="ax" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}"/>`;
    if (!lg && y0 < 0 && y1 > 0) s += `<line class="sm" style="opacity:.5;stroke-width:1" x1="${m.l}" x2="${W - m.r}" y1="${sy(0)}" y2="${sy(0)}"/>`;
    /* axis titles shrink a little rather than run off a small plot */
    const fit = (t: string, room: number) => { const w = textW(t, 13 * fs); return w > room ? ` style="font-size:${Math.max(9.5, (13 * fs * room) / w).toFixed(1)}px"` : ''; };
    const xl = d.xl || '', yl = d.yl || '';
    s += `<text class="axl"${fit(xl, W - 8 - (xfac ? 2 * textW(xfac, tk) + 8 : 0))} x="${Math.max(textW(xl, 13 * fs) / 2, (m.l + W - m.r) / 2)}" y="${H - 6}" text-anchor="middle">${xl}</text>`;
    s += `<text class="axl"${fit(yl, H - 12)} transform="translate(${13 * fs},${yl.length * 7 > H - m.t - m.b ? H / 2 : (m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${yl}</text>`;
    s += `<g clip-path="url(#${cid})">`;
    for (const a of d.areas || []) {
      const ps = a.pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
      if (!ps.length) continue;
      const p = ps.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
      s += `<polygon class="${a.cls}" points="${sx(ps[0][0])},${sy(0)} ${p} ${sx(ps[ps.length - 1][0])},${sy(0)}"/>`;
    }
    for (const se of d.series) {
      let p = '', pen = false;
      for (const [x, y] of se.pts) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || (lg && !(y > 0))) { pen = false; continue; }
        p += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`; pen = true;
      }
      s += `<path class="${se.cls}" d="${p}"/>`;
    }
    /* vertical markers; a label moves to the other side or down a row rather than over another label */
    const boxes: [number, number, number][] = [];
    let labels = '';
    for (const v of d.vlines || []) {
      if (!Number.isFinite(v.x)) continue;
      const x = sx(v.x);
      s += `<line class="${v.cls}" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/>`;
      if (!v.label || v.x < x0 || v.x > x1) continue;
      const w = textW(v.label, 13 * fs), R: [number, number] = [x + 6, x + 6 + w], L: [number, number] = [x - 6 - w, x - 6];
      const sides = R[1] <= W - 2 ? (L[0] >= m.l ? [R, L] : [R]) : [L];
      let row = 0, at = sides[0];
      search: for (row = 0; row < 5; row++) for (const q of sides) if (!boxes.some(([a, b, r]) => r === row && q[0] < b + 4 && a < q[1] + 4)) { at = q; break search; }
      boxes.push([at[0], at[1], row]);
      const right = at === R;
      labels += `<text class="lab" x="${right ? x + 6 : x - 6}" y="${m.t + 14 * fs + row * 16 * fs}" text-anchor="${right ? 'start' : 'end'}">${v.label}</text>`;
    }
    for (const t of d.texts || []) labels += `<text class="axt" x="${sx(t.x)}" y="${sy(t.y)}" text-anchor="${t.anchor || 'start'}">${t.s}</text>`;
    s += `</g>${labels}`;
    // Dots sit outside the clip group so one at the edge of the plot is drawn whole; those beyond the range are left out.
    for (const p of d.dots || []) {
      const X = sx(p.x), Y = sy(p.y);
      if (X >= m.l - 1 && X <= W - m.r + 1 && Y >= m.t - 1 && Y <= H - m.b + 1) s += `<circle class="${p.cls}" cx="${X}" cy="${Y}" r="${p.r || 4.5}"/>`;
    }
    s += `<g class="hov"></g>`;
    this.svg.innerHTML = s;
    this.hov = this.svg.querySelector('g.hov');
  }
  private hover(e: PointerEvent) {
    if (!this.cfg.hover || !this.sc) return;
    const { x } = this.xAt(e), { sx, sy, m, H, W } = this.sc;
    const r = this.cfg.hover(x);
    if (!r) return this.clear();
    const X = sx(r.x);
    let g = `<line class="cross" x1="${X}" x2="${X}" y1="${m.t}" y2="${H - m.b}"/>`;
    let top = H - m.b;
    for (const p of r.pts || []) { if (!Number.isFinite(p.y)) continue; const Y = sy(p.y); top = Math.min(top, Y); g += `<circle class="${p.cls}" cx="${X}" cy="${Y}" r="4.5"/>`; }
    if (this.hov) this.hov.innerHTML = g;
    if (this.tip) {
      this.tip.innerHTML = r.rows.join('<br>');
      this.tip.style.left = `${Math.min(W - 80, Math.max(80, X))}px`;
      this.tip.style.top = `${Math.max(top, 60)}px`;
      this.tip.classList.add('on');
    }
  }
  clear() { if (this.hov) this.hov.innerHTML = ''; this.tip?.classList.remove('on'); }
}

/** Builds a labelled range + number control pair. Log scale maps the slider 0..1000 logarithmically. */
export interface CtlSpec { key: string; label: string; unit: string; min: number; max: number; step?: number; log?: boolean; /** log scale whose left end means zero */ zero?: boolean }
export function ctlHtml(s: CtlSpec, prefix: string): string {
  const rng = s.log ? 'min="0" max="1000" step="1"' : `min="${s.min}" max="${s.max}" step="${s.step ?? 'any'}"`;
  return `<div class="c"><label for="${prefix}-${s.key}-n"><span>${s.label}</span><span class="num"><input type="number" id="${prefix}-${s.key}-n" min="${s.zero ? 0 : s.min}" max="${s.max}" step="any" inputmode="decimal"><span class="u">${s.unit}</span></span></label><input type="range" id="${prefix}-${s.key}-r" ${rng} aria-label="${s.label.replace(/<[^>]+>/g, '')}"></div>`;
}
/** Bring values read from a link inside the limits of their controls, so a page never computes with inputs it would not let you type. */
export function clampTo(S: object, specs: CtlSpec[]) {
  const o = S as Record<string, unknown>;
  for (const s of specs) { const v = o[s.key]; if (typeof v === 'number') if (!(s.zero && v === 0)) o[s.key] = Math.min(s.max, Math.max(s.min, s.step === 1 ? Math.round(v) : v)); }
}
export function bindCtl(root: ParentNode, s: CtlSpec, prefix: string, get: () => number, set: (v: number) => void) {
  const num = root.querySelector(`#${prefix}-${s.key}-n`) as HTMLInputElement, rng = root.querySelector(`#${prefix}-${s.key}-r`) as HTMLInputElement;
  const fromR = (p: number) => (s.log ? (s.zero && p === 0 ? 0 : +(s.min * (s.max / s.min) ** (p / 1000)).toPrecision(3)) : s.step ? p : +p.toPrecision(4)); // a drag never gives 13 digits
  const apply = (v: number, rewrite: boolean) => {
    if (!Number.isFinite(v)) { if (rewrite) sync(); return; } // an emptied box shows the value still in use
    if (!(s.zero && v === 0)) v = Math.min(s.max, Math.max(s.min, v));
    if (s.step === 1) v = Math.round(v);
    set(v); sync(rewrite);
  };
  const sync = (rewrite = true) => {
    const v = get();
    if (rewrite) num.value = String(v);
    rng.value = String(s.log ? v <= 0 ? 0 : Math.round((1000 * Math.log(v / s.min)) / Math.log(s.max / s.min)) : v);
  };
  rng.addEventListener('input', () => apply(fromR(+rng.value), true));
  num.addEventListener('input', () => { const v = parseFloat(num.value); if ((v >= s.min && v <= s.max) || (s.zero && v === 0)) apply(v, false); });
  num.addEventListener('change', () => apply(parseFloat(num.value), true));
  sync();
  return sync;
}
