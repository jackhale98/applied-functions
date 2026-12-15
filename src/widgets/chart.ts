/* Lightweight SVG line chart and shared formatting/colour helpers for widgets. */
import { observeResize, type ResizeHandle } from '../app/resize';

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector(sel) as T;
export const minus = (s: string | number) => String(s).replace(/-/g, '−');

/** Significant figures. Readouts on problem pages use 3, like a datasheet; function reference values pass more. */
export function sig(v: number, n = 3): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const a = Math.abs(v);
  // keep trailing zeros (10.0 A, 1.00): they state the precision. Large whole numbers print in full (5720 rpm).
  if (a >= 1e-3 && a < 1e6) return minus(a >= 10 ** n ? String(+v.toPrecision(n)) : v.toPrecision(n));
  const e = Math.floor(Math.log10(a));
  const m = +(v / 10 ** e).toPrecision(n);
  return `${minus(m)} × 10<sup>${minus(e)}</sup>`;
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
  if (s === 0) return '0 s';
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
  for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) out.push(+v.toPrecision(12));
  return out;
}
function logTicks(a: number, b: number): number[] {
  const out: number[] = [];
  for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) out.push(e);
  const k = Math.ceil(out.length / 6);
  return out.filter((_, i) => i % k === 0);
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
}
export interface HoverResult { x: number; pts?: { y: number; cls: string }[]; rows: string[] }
export interface ChartCfg {
  h?: number; ml?: number; mr?: number; ny?: number; ylog?: boolean;
  xf?: (v: number) => string; yf?: (v: number) => string;
  hover?: (x: number) => HoverResult | null;
  pick?: (x: number) => void;
}

let uid = 0;
export class Chart {
  svg: SVGSVGElement; tip: HTMLElement | null; data: ChartData | null = null;
  private sc: { sx: (x: number) => number; sy: (y: number) => number; m: { l: number; r: number; t: number; b: number }; W: number; H: number; x0: number; x1: number } | null = null;
  private hov: SVGGElement | null = null; private drag = false; private ro: ResizeHandle; private id = `c${++uid}`;
  constructor(svg: SVGSVGElement, private cfg: ChartCfg = {}, tip?: HTMLElement | null) {
    this.svg = svg; this.tip = tip ?? null;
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
    const m = { l: c.ml || 54, r: c.mr || 14, t: 10, b: 42 };
    const [x0, x1] = d.xd, [y0, y1] = d.yd, lg = !!c.ylog;
    const fy = lg ? (v: number) => Math.log10(Math.max(v, 1e-300)) : (v: number) => v;
    const Y0 = fy(y0), Y1 = fy(y1);
    const sx = (x: number) => m.l + ((x - x0) / (x1 - x0)) * (W - m.l - m.r);
    const sy = (y: number) => Math.max(-2000, Math.min(4000, H - m.b - ((fy(y) - Y0) / (Y1 - Y0)) * (H - m.t - m.b)));
    this.sc = { sx, sy, m, W, H, x0, x1 };
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.svg.style.height = `${H}px`;
    const cid = `cp${this.id}`;
    let s = `<defs><clipPath id="${cid}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs>`;
    for (const v of lg ? logTicks(y0, y1) : niceTicks(y0, y1, c.ny || 5)) {
      const y = lg ? sy(10 ** v) : sy(v);
      const lab = lg ? `10<tspan dy="-5" font-size="10">${minus(v)}</tspan>` : c.yf ? c.yf(v) : minus(+v.toPrecision(6));
      s += `<line class="ax" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/><text class="axt" x="${m.l - 6}" y="${y + 4}" text-anchor="end">${lab}</text>`;
    }
    for (const v of niceTicks(x0, x1, Math.max(3, Math.floor((W - m.l) / 80)))) {
      const x = sx(v);
      s += `<line class="ax" x1="${x}" x2="${x}" y1="${H - m.b}" y2="${H - m.b + 5}"/><text class="axt" x="${x}" y="${H - m.b + 18}" text-anchor="middle">${c.xf ? c.xf(v) : minus(+v.toPrecision(6))}</text>`;
    }
    s += `<line class="ax" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}"/>`;
    if (!lg && y0 < 0 && y1 > 0) s += `<line class="sm" style="opacity:.5;stroke-width:1" x1="${m.l}" x2="${W - m.r}" y1="${sy(0)}" y2="${sy(0)}"/>`;
    s += `<text class="axl" x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${d.xl || ''}</text>`;
    s += `<text class="axl" transform="translate(13,${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${d.yl || ''}</text>`;
    s += `<g clip-path="url(#${cid})">`;
    for (const a of d.areas || []) {
      const p = a.pts.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
      s += `<polygon class="${a.cls}" points="${sx(a.pts[0][0])},${sy(0)} ${p} ${sx(a.pts[a.pts.length - 1][0])},${sy(0)}"/>`;
    }
    for (const se of d.series) {
      let p = '', pen = false;
      for (const [x, y] of se.pts) {
        if (!Number.isFinite(y) || (lg && !(y > 0))) { pen = false; continue; }
        p += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`; pen = true;
      }
      s += `<path class="${se.cls}" d="${p}"/>`;
    }
    for (const v of d.vlines || []) {
      const x = sx(v.x);
      s += `<line class="${v.cls}" x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}"/>`;
      if (v.label) { const right = x < W - 110; s += `<text class="lab" x="${right ? x + 6 : x - 6}" y="${m.t + 14}" text-anchor="${right ? 'start' : 'end'}">${v.label}</text>`; }
    }
    for (const p of d.dots || []) s += `<circle class="${p.cls}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="${p.r || 4.5}"/>`;
    s += `</g><g class="hov"></g>`;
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
export interface CtlSpec { key: string; label: string; unit: string; min: number; max: number; step?: number; log?: boolean }
export function ctlHtml(s: CtlSpec, prefix: string): string {
  const rng = s.log ? 'min="0" max="1000" step="1"' : `min="${s.min}" max="${s.max}" step="${s.step ?? 'any'}"`;
  return `<div class="c"><label for="${prefix}-${s.key}-n"><span>${s.label}</span><span class="num"><input type="number" id="${prefix}-${s.key}-n" min="${s.min}" max="${s.max}" step="any" inputmode="decimal"><span class="u">${s.unit}</span></span></label><input type="range" id="${prefix}-${s.key}-r" ${rng} aria-label="${s.label.replace(/<[^>]+>/g, '')}"></div>`;
}
export function bindCtl(root: ParentNode, s: CtlSpec, prefix: string, get: () => number, set: (v: number) => void) {
  const num = root.querySelector(`#${prefix}-${s.key}-n`) as HTMLInputElement, rng = root.querySelector(`#${prefix}-${s.key}-r`) as HTMLInputElement;
  const fromR = (p: number) => (s.log ? +(s.min * (s.max / s.min) ** (p / 1000)).toPrecision(3) : p);
  const apply = (v: number, rewrite: boolean) => {
    if (!Number.isFinite(v)) return;
    v = Math.min(s.max, Math.max(s.min, v));
    if (s.step === 1) v = Math.round(v);
    set(v); sync(rewrite);
  };
  const sync = (rewrite = true) => {
    const v = get();
    if (rewrite) num.value = String(v);
    rng.value = String(s.log ? Math.round((1000 * Math.log(v / s.min)) / Math.log(s.max / s.min)) : v);
  };
  rng.addEventListener('input', () => apply(fromR(+rng.value), true));
  num.addEventListener('input', () => { const v = parseFloat(num.value); if (v >= s.min && v <= s.max) apply(v, false); });
  num.addEventListener('change', () => apply(parseFloat(num.value), true));
  sync();
  return sync;
}
