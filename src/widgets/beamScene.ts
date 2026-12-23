/* ==========================================================================
   A drawing of the real beam: its supports, the loads as arrows, the bent
   shape (exaggerated so it can be seen, with the factor stated), and for a
   beam on an elastic foundation the springs and the ground under it.
   Pure SVG string, coloured with the theme's CSS variables.
   ========================================================================== */
import type { End } from '../numerics/beamStatic';

/** The label can hold text from a shared link, so it is escaped before it becomes markup. */
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export interface SceneInput {
  L: number;                      // span (any unit, only ratios are drawn)
  left: End; right: End;
  points: { a: number; P: number }[];
  udl: { c: number; d: number; q: number } | null;
  v: (x: number) => number;       // deflection, downwards positive, same length unit as L
  foundation?: 'springs' | 'water';
  label?: string;                 // e.g. 'UIC 60 rail'
}

const W = 640, H = 200, X0 = 40, X1 = W - 40, Y0 = 86; // drawing box and the beam's undeflected line

/** Returns SVG markup and the exaggeration factor used. */
export function beamScene(s: SceneInput): { svg: string; scale: number } {
  const n = 160, xs = Array.from({ length: n + 1 }, (_, i) => (s.L * i) / n), vs = xs.map(s.v);
  const vmax = Math.max(...vs.map(Math.abs)) || 1;
  const px = (x: number) => X0 + ((X1 - X0) * x) / s.L;
  const room = s.foundation ? 26 : 34; // the largest drawn deflection, in px
  const scale = room / ((vmax / s.L) * (X1 - X0)); // drawn deflection ÷ true deflection, both relative to the span
  const py = (v: number) => Y0 + (v / vmax) * room;
  const beamPath = xs.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)},${py(vs[i]).toFixed(1)}`).join('');
  let g = '';
  // ground / foundation
  const ground = Y0 + 64;
  if (s.foundation === 'water') {
    g += `<rect x="0" y="${Y0 + 8}" width="${W}" height="${H - Y0 - 8}" fill="var(--blue)" opacity="0.10"/>`;
    g += `<path d="M0,${Y0 + 8} ${Array.from({ length: 33 }, (_, i) => `q${10},${i % 2 ? 4 : -4} 20,0`).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="1.2" opacity="0.6"/>`;
  } else if (s.foundation === 'springs') {
    g += `<line x1="${X0 - 20}" x2="${X1 + 20}" y1="${ground}" y2="${ground}" stroke="var(--mute)" stroke-width="1.5"/>`;
    for (let x = X0 - 16; x < X1 + 20; x += 12) g += `<line x1="${x}" x2="${x - 8}" y1="${ground}" y2="${ground + 8}" stroke="var(--mute)" stroke-width="1"/>`;
    const m = 22;
    for (let i = 0; i <= m; i++) {
      const x = (s.L * (i + 0.5)) / (m + 1), X = px(x), top = py(s.v(x)) + 6, z = 7;
      const len = ground - top, pts = Array.from({ length: 9 }, (_, j) => `${(X + (j === 0 || j === 8 ? 0 : j % 2 ? -z / 2 : z / 2)).toFixed(1)},${(top + (len * j) / 8).toFixed(1)}`).join(' ');
      const lifts = s.v(x) < -0.005 * vmax; // the beam has lifted (visibly): a real track bed cannot pull it down
      g += `<polyline points="${pts}" fill="none" stroke="${lifts ? 'var(--red)' : 'var(--mute)'}" stroke-width="1.2"${lifts ? ' stroke-dasharray="2 2"' : ''}/>`;
    }
  }
  // supports at the ends
  const sup = (x: number, end: End, dir: 1 | -1) => {
    const X = px(x), Y = py(s.v(x));
    if (end === 'pinned') return `<path d="M${X},${Y + 6} l-11,18 h22 z" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/><line x1="${X - 16}" x2="${X + 16}" y1="${Y + 27}" y2="${Y + 27}" stroke="var(--ink)" stroke-width="1.5"/>`;
    if (end === 'clamped') {
      const wx = X - dir * 4;
      let t = `<rect x="${dir > 0 ? wx - 14 : wx}" y="${Y - 30}" width="14" height="60" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>`;
      for (let k = 0; k < 6; k++) t += `<line x1="${dir > 0 ? wx - 14 : wx}" x2="${dir > 0 ? wx : wx + 14}" y1="${Y - 26 + k * 10}" y2="${Y - 20 + k * 10}" stroke="var(--mute)" stroke-width="1"/>`;
      return t;
    }
    return '';
  };
  g += sup(0, s.left, 1) + sup(s.L, s.right, -1);
  // undeflected line, then the beam itself
  g += `<line x1="${X0}" x2="${X1}" y1="${Y0}" y2="${Y0}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="4 4"/>`;
  g += `<path d="${beamPath}" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="butt" opacity="0.85"/>`;
  g += `<path d="${beamPath}" fill="none" stroke="var(--bg)" stroke-width="3" opacity="0.5"/>`;
  // loads
  // a load arrow whose tip touches the beam's top face (downward load) or leaves from it (upward load)
  const arrow = (X: number, Yt: number, len: number, up: boolean, col = 'var(--red)') => up
    ? `<line x1="${X}" x2="${X}" y1="${Yt}" y2="${Yt - len + 8}" stroke="${col}" stroke-width="2.2"/><path d="M${X},${Yt - len} l-5,9 h10 z" fill="${col}"/>`
    : `<line x1="${X}" x2="${X}" y1="${Yt - len}" y2="${Yt - 8}" stroke="${col}" stroke-width="2.2"/><path d="M${X},${Yt} l-5,-9 h10 z" fill="${col}"/>`;
  if (s.udl && s.udl.q !== 0) {
    const { c, d } = s.udl, k = Math.max(2, Math.round(((d - c) / s.L) * 16));
    for (let i = 0; i <= k; i++) { const x = c + ((d - c) * i) / k, tip = py(s.v(x)) - 7; g += s.udl.q < 0 ? arrow(px(x), tip, 20, true, 'var(--blue)') : arrow(px(x), tip, tip - (Y0 - 34), false, 'var(--blue)'); } // arrows hang from the load line down to the bent beam
    g += `<line x1="${px(c)}" x2="${px(d)}" y1="${Y0 - 34}" y2="${Y0 - 34}" stroke="var(--blue)" stroke-width="1.5"/>`;
  }
  const Pmax = Math.max(1e-30, ...s.points.map((p) => Math.abs(p.P)));
  for (const p of s.points) if (p.P !== 0) g += arrow(px(p.a), py(s.v(p.a)) - 7, 22 + 26 * (Math.abs(p.P) / Pmax), p.P < 0);
  if (s.label) g += `<text x="${X1}" y="${H - 8}" text-anchor="end" fill="var(--mute)" font-size="17" font-family="var(--sans)">${esc(s.label)}</text>`;
  g += `<text x="${X0}" y="${H - 8}" fill="var(--mute)" font-size="17" font-family="var(--sans)">bend drawn ${scale >= 10 ? `${Math.round(scale).toLocaleString('en')}×` : `${scale.toFixed(1)}×`} true size</text>`;
  return { svg: `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The beam, its supports and loads, with the bend exaggerated" style="display:block">${g}</svg>`, scale };
}
