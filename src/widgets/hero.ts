/* ==========================================================================
   Home-page showcase: one figure, four fields. Each scene is drawn from the
   same numerics as its page, so the picture is a true example, not an
   illustration:
     heat       — a wall, a cylinder and a sphere cooling (conduction.ts)
     vibration  — a drum's first modes, Bessel J_m(j r) cos mθ (membrane.ts)
     light      — a rainbow with supernumerary arcs, Airy's Ai² (rainbow.ts)
     magnetism  — the field of a current loop, from elliptic integrals (elliptic.ts)
   All four are shown at once, as a compact 2 × 2 grid of links.
   ========================================================================== */
import { airyFns as A, ellip as EL, membraneFns as MB, rainbowFns as RB } from '../numerics';
import { observeResize } from '../app/resize';
import { css, onTheme, readColours, sizeCanvas } from './chart';
import { drawSection, profile, refN } from './conduction';
import { conduction as CD } from '../numerics';


const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const label = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, dpr: number, col: string) => {
  ctx.fillStyle = col; ctx.font = `${11 * dpr}px "IBM Plex Sans", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(s, x, y);
};

/* ---- heat: a wall, a cylinder and a sphere cooling, at the same Fourier number ---- */
let heatProfs: Float64Array[] | null = null;
function drawHeat(cv: HTMLCanvasElement) {
  const z = sizeCanvas(cv, cv.clientWidth / ASPECT); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
  const Fo = 0.08;
  heatProfs ??= CD.GEOMETRIES.map((g) => profile(g, Fo, refN(g, Fo)));
  ctx.clearRect(0, 0, W, H);
  const cell = Math.floor(W / 3), size = Math.min(cell - 8 * dpr, H - 24 * dpr);
  CD.GEOMETRIES.forEach((g, i) => {
    const x = Math.round(i * cell + (cell - size) / 2), y = Math.round(4 * dpr);
    drawSection(ctx, Cs, g, heatProfs![i], true, x, y, Math.round(size), Math.round(size), dpr);
    label(ctx, ['wall', 'cylinder', 'sphere'][i], x + size / 2, y + size + 16 * dpr, dpr, css(Cs.mute));
  });
}

/* ---- vibration: three drum modes, coloured up/down ---- */
function drawDrum(cv: HTMLCanvasElement) {
  const z = sizeCanvas(cv, cv.clientWidth / ASPECT); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const ms = MB.modes(12), pick = [ms.find((m) => m.n === 0 && m.m === 1)!, ms.find((m) => m.n === 1 && m.m === 1)!, ms.find((m) => m.n === 2 && m.m === 1)!];
  const cell = Math.floor(W / 3), size = Math.min(cell - 8 * dpr, H - 24 * dpr), R = size / 2;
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
    label(ctx, md.n === 0 ? 'f₀₁' : `${md.ratio.toFixed(2)} f₀₁`, cx, cy + R + 16 * dpr, dpr, css(Cs.mute));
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
  const z = sizeCanvas(cv, cv.clientWidth / ASPECT); if (!z) return;
  const { ctx } = z, W = cv.width, H = cv.height, Cs = readColours(), dark = Cs.bg[0] + Cs.bg[1] + Cs.bg[2] < 384;
  const { rho, rgb } = bowColours(), img = ctx.createImageData(W, H);
  const pxDeg = H / 12, cx = W / 2, cy = H + 31 * pxDeg; // antisolar point 27° below the bottom edge: the top of the bow fills the tile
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
  const z = sizeCanvas(cv, cv.clientWidth / ASPECT); if (!z) return;
  const Cs = readColours(), { ctx, dpr } = z, W = cv.width, H = cv.height;
  // a section through the loop axis: horizontal = radius ρ (−ρ on the left), vertical = z; loop radius 1 at (±1, 0)
  const xr = 2.2, zr = xr / (W / H); // half-widths in loop radii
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
  for (const s of [-1, 1]) { ctx.fillStyle = css(Cs.red); ctx.beginPath(); ctx.arc(toX(s), toY(0), 4 * dpr, 0, 2 * Math.PI); ctx.fill(); }
}

const ASPECT = 2.1;
interface Tile { tab: string; sub: string; href: string; aria: string; draw: (cv: HTMLCanvasElement) => void }
const TILES: Tile[] = [
  { tab: 'Heat', sub: 'cooling: cos, J₀, sin x/x', href: '#/t/cylinder-conduction', aria: 'Wall, cylinder and sphere cross-sections coloured by temperature during cooling', draw: drawHeat },
  { tab: 'Vibration', sub: 'drum: J₀, J₁, J₂', href: '#/t/membrane-vibration', aria: 'The first three vibration modes of a drum, coloured up and down', draw: drawDrum },
  { tab: 'Light', sub: 'rainbow: Airy Ai²', href: '#/t/rainbow', aria: 'A rainbow with supernumerary arcs inside it', draw: drawBow },
  { tab: 'Magnetism', sub: 'coil field: K and E', href: '#/t/current-loop-field', aria: 'The magnetic field of a current loop, with field lines', draw: drawCoil },
];

/** Builds the four-panel showcase inside `grid`. Returns a cleanup function. */
export function heroShowcase(grid: HTMLElement): () => void {
  grid.innerHTML = TILES.map((t) => `<a class="heroTile" href="${t.href}"><canvas role="img" aria-label="${t.aria}"></canvas><span><b>${t.tab}</b> · ${t.sub}</span></a>`).join('');
  const cvs = [...grid.querySelectorAll('canvas')] as HTMLCanvasElement[];
  const drawAll = () => cvs.forEach((cv, i) => TILES[i].draw(cv));
  drawAll();
  const ro = observeResize(grid, drawAll), off = onTheme(drawAll);
  return () => { ro.disconnect(); off(); };
}
