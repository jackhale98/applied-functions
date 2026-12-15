/* ==========================================================================
   Home-page showcase: one figure, four fields. Each scene is drawn from the
   same numerics as its page, so the picture is a true example, not an
   illustration:
     heat       — a wall, a cylinder and a sphere cooling (conduction.ts)
     vibration  — a drum's first modes, Bessel J_m(j r) cos mθ (membrane.ts)
     light      — a rainbow with supernumerary arcs, Airy's Ai² (rainbow.ts)
     magnetism  — the field of a current loop, from elliptic integrals (elliptic.ts)
   Tabs switch scenes; it advances by itself every few seconds while visible,
   unless the reader prefers reduced motion or has picked a scene.
   ========================================================================== */
import { airyFns as A, ellip as EL, membraneFns as MB, rainbowFns as RB } from '../numerics';
import { observeResize } from '../app/resize';
import { css, onTheme, readColours, sizeCanvas } from './chart';
import { heroFigure } from './conduction';

interface Scene { id: string; tab: string; caption: string; href: string; aria: string; draw?: (cv: HTMLCanvasElement) => void; mount?: (cv: HTMLCanvasElement) => () => void }

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const label = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, dpr: number, col: string) => {
  ctx.fillStyle = col; ctx.font = `${13 * dpr}px "IBM Plex Sans", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(s, x, y);
};

/* ---- vibration: three drum modes, coloured up/down ---- */
function drawDrum(cv: HTMLCanvasElement) {
  const z = sizeCanvas(cv, cv.clientWidth / 2.4); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const ms = MB.modes(12), pick = [ms.find((m) => m.n === 0 && m.m === 1)!, ms.find((m) => m.n === 1 && m.m === 1)!, ms.find((m) => m.n === 2 && m.m === 1)!];
  const cell = Math.floor(W / 3), size = Math.min(cell - 16 * dpr, H - 30 * dpr), R = size / 2;
  pick.forEach((md, i) => {
    const cx = i * cell + cell / 2, cy = 4 * dpr + R, n = Math.round(size), img = ctx.createImageData(n, n);
    for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
      const x = (px - n / 2) / (n / 2), y = (py - n / 2) / (n / 2), r = Math.hypot(x, y), o = 4 * (py * n + px);
      if (r > 1) { img.data[o + 3] = 0; continue; }
      const v = MB.shape(md, r, Math.atan2(y, x)) / (md.n === 0 ? 1 : 0.582); // J₁, J₂ peak near 0.58, 0.49: roughly level the colours
      const c = v >= 0 ? mix(Cs.bg, Cs.red, Math.min(1, v)) : mix(Cs.bg, Cs.blue, Math.min(1, -v));
      img.data.set([c[0], c[1], c[2], 255], o);
    }
    ctx.putImageData(img, Math.round(cx - n / 2), Math.round(cy - n / 2));
    ctx.strokeStyle = css(Cs.ink); ctx.lineWidth = 1.2 * dpr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
    label(ctx, md.n === 0 ? `(${md.n}, ${md.m}) · f₀₁` : `(${md.n}, ${md.m}) · ${md.ratio.toFixed(2)} f₀₁`, cx, cy + R + 20 * dpr, dpr, css(Cs.mute));
  });
}

/* ---- light: a rainbow from 0.15 mm drops ---- */
let bowCache: { rho: number[]; rgb: number[][] } | null = null;
function bowColours() {
  if (bowCache) return bowCache;
  const a = 150, rho: number[] = [], rgb: number[][] = [];
  const lams = Array.from({ length: 16 }, (_, i) => 400 + i * 20);
  const W0 = [0, 0, 0];
  for (const nm of lams) { const c = RB.cieXYZ(nm), w = (nm / 550) ** (-1 / 3); for (let k = 0; k < 3; k++) W0[k] += w * c[k]; }
  const wb = RB.xyzToLinearRGB(W0).map((v) => v / W0[1]);
  let Ymax = 0;
  const XYZ: number[][] = [];
  for (let r = 34; r <= 44; r += 0.025) {
    const X = [0, 0, 0];
    for (const nm of lams) {
      const lam = nm / 1000, n = RB.waterIndex(lam), xa = RB.airyArg(Math.PI - r * (Math.PI / 180), a, lam, n);
      const I = A.airyInfo(-xa).ai ** 2 / RB.AI2_MAX, c = RB.cieXYZ(nm), w = (nm / 550) ** (-1 / 3);
      for (let k = 0; k < 3; k++) X[k] += w * I * c[k];
    }
    rho.push(r); XYZ.push(X); Ymax = Math.max(Ymax, X[1]);
  }
  for (const X of XYZ) { const c = RB.xyzToLinearRGB(X.map((v) => v / Ymax)); rgb.push(c.map((v, k) => Math.max(0, v / wb[k]))); }
  bowCache = { rho, rgb };
  return bowCache;
}
function drawBow(cv: HTMLCanvasElement) {
  const z = sizeCanvas(cv, cv.clientWidth / 2.4); if (!z) return;
  const { ctx } = z, W = cv.width, H = cv.height, Cs = readColours(), dark = Cs.bg[0] + Cs.bg[1] + Cs.bg[2] < 384;
  const { rho, rgb } = bowColours(), img = ctx.createImageData(W, H);
  const pxDeg = H / 30, cx = W / 2, cy = H + 18 * pxDeg; // antisolar point 18° below the bottom edge
  const s0 = dark ? [0.03, 0.05, 0.09] : [0.33, 0.41, 0.53], s1 = dark ? [0.015, 0.02, 0.04] : [0.2, 0.25, 0.33];
  for (let py = 0; py < H; py++) {
    const t = py / H;
    for (let px = 0; px < W; px++) {
      const r = Math.hypot(px - cx, py - cy) / pxDeg, o = 4 * (py * W + px);
      let c = [0, 1, 2].map((k) => s0[k] * (1 - t) + s1[k] * t);
      if (r >= rho[0] && r < rho[rho.length - 1]) {
        const f = (r - rho[0]) / 0.025, i = Math.floor(f), w = f - i, fade = Math.min(1, (r - rho[0]) / 3) * 0.85;
        c = c.map((v, k) => v + fade * (rgb[i][k] * (1 - w) + rgb[Math.min(i + 1, rgb.length - 1)][k] * w));
      }
      img.data.set([255 * RB.srgbGamma(Math.min(1, c[0])), 255 * RB.srgbGamma(Math.min(1, c[1])), 255 * RB.srgbGamma(Math.min(1, c[2])), 255], o);
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* ---- magnetism: |B| around a current loop, with field lines ---- */
function drawCoil(cv: HTMLCanvasElement) {
  const z = sizeCanvas(cv, cv.clientWidth / 2.4); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
  // a section through the loop axis: horizontal = radius ρ (−ρ on the left), vertical = z; loop radius 1 at (±1, 0)
  const xr = 2.4, zr = xr / (W / H); // half-widths in loop radii
  const toX = (rho: number) => W / 2 + (rho / xr) * (W / 2), toY = (zz: number) => H / 2 - (zz / zr) * (H / 2);
  const B = (rho: number, zz: number) => { const s = Math.sign(rho) || 1, f = EL.loopField(1, 1, Math.max(1e-6, Math.abs(rho)), zz); return { Br: s * f.Br, Bz: f.Bz }; };
  const nx = Math.round(W / (1.5 * dpr)), ny = Math.round(H / (1.5 * dpr)), img = ctx.createImageData(nx, ny);
  const B0 = EL.loopField(1, 1, 1e-6, 0).Bz;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const rho = ((i + 0.5) / nx - 0.5) * 2 * xr, zz = (0.5 - (j + 0.5) / ny) * 2 * zr, b = B(rho, zz);
    const m = Math.min(1, Math.max(0, (Math.log10(Math.hypot(b.Br, b.Bz) / B0) + 1.6) / 2.2)), c = mix(Cs.bg, Cs.blue, 0.75 * m); // |B| on a log scale
    img.data.set([c[0], c[1], c[2], 255], 4 * (j * nx + i));
  }
  const tmp = document.createElement('canvas'); tmp.width = nx; tmp.height = ny; tmp.getContext('2d')!.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(tmp, 0, 0, W, H);
  // field lines: start on the midplane inside the loop and follow B both ways (RK2 on the unit direction)
  ctx.strokeStyle = css(Cs.ink); ctx.globalAlpha = 0.55; ctx.lineWidth = 1.1 * dpr;
  for (const side of [-1, 1]) for (const r0 of [0.12, 0.3, 0.48, 0.64, 0.78, 0.89]) for (const dir of [1, -1]) {
    let rho = side * r0, zz = 0; const h = 0.02;
    ctx.beginPath(); ctx.moveTo(toX(rho), toY(zz));
    for (let k = 0; k < 900; k++) {
      const b1 = B(rho, zz), n1 = Math.hypot(b1.Br, b1.Bz), mr = rho + 0.5 * h * dir * (b1.Br / n1), mz = zz + 0.5 * h * dir * (b1.Bz / n1);
      const b2 = B(mr, mz), n2 = Math.hypot(b2.Br, b2.Bz);
      rho += h * dir * (b2.Br / n2); zz += h * dir * (b2.Bz / n2);
      ctx.lineTo(toX(rho), toY(zz));
      if (Math.abs(rho) > xr * 1.05 || Math.abs(zz) > zr * 1.05) break;
      if (k > 20 && Math.abs(zz) < h && Math.abs(rho - side * r0) < h) break; // closed the loop
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // the wire, cut in two places
  for (const s of [-1, 1]) { ctx.fillStyle = css(Cs.red); ctx.beginPath(); ctx.arc(toX(s), toY(0), 5 * dpr, 0, 2 * Math.PI); ctx.fill(); }
  label(ctx, 'current out', toX(-1), toY(0) + 30 * dpr, dpr, css(Cs.ink)); label(ctx, 'current in', toX(1), toY(0) + 30 * dpr, dpr, css(Cs.ink));
}

const SCENES: Scene[] = [
  { id: 'heat', tab: 'Heat', href: '#/t/cylinder-conduction', aria: 'Wall, cylinder and sphere cross-sections coloured by temperature during cooling', caption: 'One equation, three shapes: a wall, a cylinder and a sphere cooling, at the same Fourier number. Cosines, Bessel J<sub>0</sub> and sin x/x.', mount: heroFigure },
  { id: 'vibration', tab: 'Vibration', href: '#/t/membrane-vibration', aria: 'The first three vibration modes of a drum, coloured up and down', caption: 'A drum’s first three modes: Bessel J<sub>0</sub>, J<sub>1</sub> and J<sub>2</sub> across the radius, and why a drum is not in tune.', draw: drawDrum },
  { id: 'light', tab: 'Light', href: '#/t/rainbow', aria: 'A rainbow with supernumerary arcs inside it', caption: 'A rainbow from drops 0.15 mm in radius, with faint supernumerary arcs inside: Airy’s Ai² for each colour.', draw: drawBow },
  { id: 'magnetism', tab: 'Magnetism', href: '#/t/current-loop-field', aria: 'The magnetic field of a current loop, with field lines', caption: 'The field of a single current loop, in section: elliptic integrals K and E give it everywhere, not just on the axis.', draw: drawCoil },
];

/** Builds the showcase inside `fig` (a figure with a canvas and a caption). Returns a cleanup function. */
export function heroShowcase(fig: HTMLElement): () => void {
  const cv = fig.querySelector('canvas') as HTMLCanvasElement, cap = fig.querySelector('figcaption') as HTMLElement, tabs = fig.querySelector('.heroTabs') as HTMLElement;
  let idx = new Date().getDate() % SCENES.length, unmount: (() => void) | null = null, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, timer = 0, visible = true;
  tabs.innerHTML = SCENES.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="false">${s.tab}</button>`).join('');
  const show = (i: number) => {
    idx = i; unmount?.(); unmount = null;
    const s = SCENES[i];
    cv.setAttribute('aria-label', s.aria);
    cap.innerHTML = `${s.caption} <a href="${s.href}">Open the page →</a>`;
    tabs.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (s.mount) unmount = s.mount(cv);
    else { const draw = () => s.draw!(cv); draw(); const ro = observeResize(cv, draw), off = onTheme(draw); unmount = () => { ro.disconnect(); off(); }; }
  };
  tabs.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; auto = false; show(+b.dataset.i!); });
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(fig);
  timer = window.setInterval(() => { if (auto && visible && document.visibilityState === 'visible') show((idx + 1) % SCENES.length); }, 7000);
  show(idx);
  return () => { clearInterval(timer); io.disconnect(); unmount?.(); };
}
