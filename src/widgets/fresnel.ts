/* ==========================================================================
   Fresnel-integral widgets: explorer (Cornu spiral with C(x), S(x)) and the
   clothoid turn designer (straight → transition → arc → transition → straight).
   Numerics: src/numerics/fresnel.ts
   ========================================================================== */
import { fresnelFns as F } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, css, ctlHtml, type CtlSpec, legend, onTheme, readColours, sig, sizeCanvas } from './chart';
import { observeResize } from '../app/resize';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;
const DEG = Math.PI / 180;
/** Lengths in m, shown in mm below 1 m or km above 10 km. */
const fmtLen = (m: number) => { const a = Math.abs(m); return a < 1 ? `${sig(m * 1000, 3)} mm` : a < 1e4 ? `${sig(m, 3)} m` : `${sig(m / 1000, 3)} km`; };

/* ---------------- Explorer: Cornu spiral and C, S ---------------- */
const XSPEC: CtlSpec = { key: 'x', label: 'x (arc length along the spiral)', unit: '', min: 0, max: 8, step: 0.001 };
const TMAX = 6;
export const mountFresnelExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  let x = Math.min(XSPEC.max, Math.max(0, P.num('fx', 1.2)));
  el.innerHTML = `<div class="cols2">
        <figure class="fig"><figcaption><span><b>Cornu spiral</b> (C(t), S(t)), winding into (±½, ±½) · drag along it</span></figcaption><canvas class="sp" style="width:100%;aspect-ratio:1;display:block;touch-action:none;cursor:pointer" aria-label="Cornu spiral traced by C and S"></canvas></figure>
        <figure class="fig" data-dock="primary"><figcaption><span><b>C(x) and S(x)</b> · tap to evaluate</span>${legend([['s1', 'C(x)'], ['s2', 'S(x)'], ['sm dash', '½']])}</figcaption><div style="position:relative"><svg class="chart cs" role="img" aria-label="C and S against x"></svg><div class="tip"></div></div></figure>
      </div>
    <div class="cols2" style="margin-top:12px"><div class="ctl">${ctlHtml(XSPEC, 'fr')}
      <div class="quick" role="group" aria-label="Examples">${[['0.5', 0.5], ['1', 1], ['√2', Math.SQRT2], ['3', 3], ['6', 6]].map(([n, v]) => `<button type="button" data-x="${v}">${n}</button>`).join('')}</div></div>
      <div class="evalbox" style="margin-top:0">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const setX = (v: number) => { x = Math.min(XSPEC.max, Math.max(0, +v.toFixed(4))); P.set({ fx: x }); sync(); draw(); };
  const sync = bindCtl(el, XSPEC, 'fr', () => x, (v) => { x = v; P.set({ fx: x }); draw(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setX(+b.dataset.x!); });
  const cs = new Chart(q('.cs'), {
    h: 260, pick: (v) => setX(v),
    hover: (v) => { const r = F.fresnel(v); return { x: v, pts: [{ y: r.C, cls: 'dot1' }, { y: r.S, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `<i>C</i> ${r.C.toFixed(6)}`, `<i>S</i> ${r.S.toFixed(6)}`] }; },
  }, q('.cs').nextElementSibling as HTMLElement);
  const xs = Array.from({ length: 801 }, (_, i) => (8 * i) / 800), tab = xs.map((v) => F.fresnel(v));
  const ts = Array.from({ length: 2401 }, (_, i) => -TMAX + (2 * TMAX * i) / 2400), spiral = ts.map((t) => F.fresnel(t));
  const sp = q<HTMLCanvasElement>('.sp');
  let COL = readColours();
  const H = 0.86; // half-width of the square view
  function drawSpiral() {
    const z = sizeCanvas(sp); if (!z) return;
    const { ctx: g, dpr, w } = z;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sp.width, sp.height); g.scale(dpr, dpr);
    const X = (c: number) => ((c + H) / (2 * H)) * w, Y = (s: number) => ((H - s) / (2 * H)) * w;
    g.strokeStyle = css(COL.rule); g.lineWidth = 1; g.beginPath(); g.moveTo(X(-H), Y(0)); g.lineTo(X(H), Y(0)); g.moveTo(X(0), Y(-H)); g.lineTo(X(0), Y(H)); g.stroke();
    // whole spiral, then the part traced from 0 to x
    g.strokeStyle = css(COL.mute); g.lineWidth = 1.2; g.globalAlpha = 0.6; g.beginPath();
    spiral.forEach((r, i) => (i ? g.lineTo(X(r.C), Y(r.S)) : g.moveTo(X(r.C), Y(r.S)))); g.stroke(); g.globalAlpha = 1;
    const r = F.fresnel(x), n = Math.max(2, Math.ceil(x * 200));
    g.strokeStyle = css(COL.blue); g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(0), Y(0));
    for (let i = 1; i <= n; i++) { const p = F.fresnel((x * i) / n); g.lineTo(X(p.C), Y(p.S)); }
    g.stroke();
    // osculating circle: radius 1/(πx), centre on the left-hand normal
    if (x > 0.15) {
      const k = Math.PI * x, th = (Math.PI / 2) * x * x, cx = r.C - Math.sin(th) / k, cy = r.S + Math.cos(th) / k;
      g.setLineDash([3, 4]); g.strokeStyle = css(COL.red); g.lineWidth = 1; g.beginPath(); g.arc(X(cx), Y(cy), (1 / k / (2 * H)) * w, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    }
    // the eyes ±(½, ½)
    for (const e of [0.5, -0.5]) { g.fillStyle = css(COL.ink); g.beginPath(); g.arc(X(e), Y(e), 2.5, 0, 2 * Math.PI); g.fill(); }
    g.fillStyle = css(COL.red); g.strokeStyle = css(COL.bg); g.lineWidth = 2; g.beginPath(); g.arc(X(r.C), Y(r.S), 6.5, 0, 2 * Math.PI); g.fill(); g.stroke();
  }
  // drag along the spiral: nearest sampled point with t ≥ 0
  let drag = false;
  const pickAt = (e: PointerEvent) => {
    const b = sp.getBoundingClientRect(), c = ((e.clientX - b.left) / b.width) * 2 * H - H, s = H - ((e.clientY - b.top) / b.height) * 2 * H;
    let best = 0, bd = Infinity;
    for (let i = 1200; i < spiral.length; i++) { const d = (spiral[i].C - c) ** 2 + (spiral[i].S - s) ** 2; if (d < bd) { bd = d; best = ts[i]; } }
    setX(Math.min(XSPEC.max, best));
  };
  sp.addEventListener('pointerdown', (e) => { drag = true; try { sp.setPointerCapture(e.pointerId); } catch { /* */ } pickAt(e); });
  sp.addEventListener('pointermove', (e) => { if (drag) pickAt(e); });
  sp.addEventListener('pointerup', () => { drag = false; });
  const roS = observeResize(sp, drawSpiral);
  const off = onTheme(() => { COL = readColours(); drawSpiral(); });
  function draw() {
    const r = F.fresnel(x);
    cs.set({ xd: [0, 8], yd: [-0.05, 0.9], xl: 'x', series: [{ pts: [[0, 0.5], [8, 0.5]], cls: 'sm dash thin' }, { pts: xs.map((v, i) => [v, tab[i].C] as [number, number]), cls: 's1' }, { pts: xs.map((v, i) => [v, tab[i].S] as [number, number]), cls: 's2' }],
      dots: [{ x, y: r.C, cls: 'dotr' }, { x, y: r.S, cls: 'dotr' }], vlines: [{ x, cls: 'cross' }] });
    q('.big').innerHTML = `C(${x}) = ${sig(r.C, digitsNow())}<br>S(${x}) = ${sig(r.S, digitsNow())}`;
    const dist = Math.hypot(r.f, r.g);
    q('dl').innerHTML = `<dt>Auxiliary f, g</dt><dd>${sig(r.f, digitsNow())}, ${sig(r.g, digitsNow())}</dd>`
      + `<dt>Distance to (½, ½)</dt><dd>${sig(dist, 6)}${x > 0.5 ? ` · 1/(πx) = ${sig(1 / (Math.PI * x), 6)}` : ''}</dd>`
      + `<dt>Heading, curvature</dt><dd>${sig(((90 * x * x) % 360 + 360) % 360, 4)}°, ${sig(Math.PI * x, 4)}</dd>`
      + `<dt>Method</dt><dd>${r.method === 'power series' ? 'power series, DLMF 7.6.4, 7.6.6' : r.method === 'continued fraction' ? 'continued fraction for erfc, DLMF 7.9.2 with 7.5.10' : 'asymptotic series, DLMF 7.12.4–7.12.5'} · ${r.terms} terms</dd>`
      + `<dt>Accuracy</dt><dd>about 10<sup>−15</sup> relative (tested)</dd>`;
    drawSpiral();
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); roS.disconnect(); off(); cs.destroy(); };
};

/* ---------------- Clothoid turn designer ---------------- */
const TSPEC: CtlSpec[] = [
  { key: 'd', label: 'Turn angle Δ', unit: '°', min: 5, max: 180, step: 1 },
  { key: 'R', label: 'Tightest radius R', unit: 'm', min: 0.2, max: 2000, log: true },
  { key: 'Ls', label: 'Transition length L<sub>s</sub>', unit: 'm', min: 0, max: 1, step: 0.001 },
  { key: 'v', label: 'Speed v', unit: 'm/s', min: 0.1, max: 60, log: true },
  { key: 'W', label: 'Wheelbase W', unit: 'm', min: 0.1, max: 6, log: true },
];
const PRESETS: Record<string, { d: number; R: number; Ls: number; v: number; W: number; label: string }> = {
  agv: { label: 'Warehouse AGV', d: 90, R: 1.5, Ls: 1.2, v: 1.5, W: 0.6 },
  car: { label: 'Car on a bend', d: 60, R: 200, Ls: 60, v: 20, W: 2.7 }, // 0.2 g, 0.67 m/s³: typical road-design values
  rover: { label: 'Small rover', d: 120, R: 0.5, Ls: 0.4, v: 0.4, W: 0.25 },
};
export const mountClothoidTurn: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { d: P.num('d', 90), R: P.num('R', 1.5), Ls: P.num('Ls', 1.2), v: P.num('v', 1.5), W: P.num('W', 0.6) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>Plan view</b></span>${legend([['sr', 'transition'], ['s1', 'arc'], ['sm dash', 'plain arc, same R']])}</figcaption><canvas class="plan" style="width:100%;aspect-ratio:1.5;display:block" aria-label="Plan view of the turn with clothoid transitions and a plain circular arc"></canvas></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <div class="cols2" style="margin-top:18px">
        <figure class="fig" data-dock="primary"><figcaption><span><b>Curvature</b> along the path</span>${legend([['s1', 'with transitions'], ['sm dash', 'plain arc']])}</figcaption><div style="position:relative"><svg class="chart kc" role="img" aria-label="Curvature against distance"></svg><div class="tip"></div></div></figure>
        <figure class="fig"><figcaption><span><b>Lateral acceleration</b> at speed v</span>${legend([['s1', 'with transitions'], ['sm dash', 'plain arc']])}</figcaption><div style="position:relative"><svg class="chart ac" role="img" aria-label="Lateral acceleration against time"></svg><div class="tip"></div></div></figure>
      </div>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${TSPEC.map((s) => ctlHtml(s, 'ct')).join('')}
      <p class="note lsnote"></p>
      <p class="note">Symmetric turn: the same transition on the way in and out. The wheelbase only sets the steering readouts (bicycle model, tan δ = Wκ).</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const LS = TSPEC[2];
  const lsR = q<HTMLInputElement>('#ct-Ls-r'), lsN = q<HTMLInputElement>('#ct-Ls-n');
  /** The transition cannot be longer than RΔ (then the turn is all spiral): keep the slider's range in step. */
  const fitLs = () => { LS.max = +(S.R * S.d * DEG).toPrecision(4); lsR.max = String(LS.max); lsN.max = String(LS.max); lsR.step = String(LS.max / 1000); if (S.Ls > LS.max) S.Ls = LS.max; };
  fitLs();
  const save = () => P.set({ ...S });
  const syncs = TSPEC.map((sp) => bindCtl(el, sp, 'ct', () => (S as unknown as Record<string, number>)[sp.key], (v) => {
    (S as unknown as Record<string, number>)[sp.key] = v;
    if (sp.key === 'R' || sp.key === 'd') { const share = S.Ls / LS.max; fitLs(); S.Ls = +(share * LS.max).toPrecision(4); syncs[2]?.(); }
    save(); update();
  }));
  const setAll = (o: typeof S) => { Object.assign(S, o); fitLs(); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = PRESETS.agv; setAll(p); });

  let COL = readColours(), turn: F.Turn | null = null, plain: F.TurnPoint[] = [];
  const plan = q<HTMLCanvasElement>('.plan');
  const kc = new Chart(q('.kc'), { h: 250, hover: (s) => hoverK(s) }, q('.kc').nextElementSibling as HTMLElement);
  const ac = new Chart(q('.ac'), { h: 230 });
  let lead = 0, s1 = 0; // straight run before the clothoid starts; where the plain arc starts (from the clothoid start)
  const kAt = (s: number) => { // curvature of the clothoid turn at distance s from its start
    const { Ls } = S, R = S.R, arc = turn!.arcLength;
    if (s <= 0 || s >= 2 * Ls + arc) return 0;
    if (s < Ls) return s / (R * Ls);
    if (s <= Ls + arc) return 1 / R;
    return (2 * Ls + arc - s) / (R * Ls);
  };
  const kPlain = (s: number) => (s > s1 && s < s1 + S.R * S.d * DEG ? 1 / S.R : 0);
  function hoverK(s: number) {
    if (!turn) return null;
    const a = kAt(s), b = kPlain(s);
    return { x: s, pts: [{ y: a, cls: 'dot1' }], rows: [`distance ${fmtLen(s)}`, `<i>with transitions</i> ${sig(a, 3)} 1/m`, `<i>plain arc</i> ${sig(b, 3)} 1/m`, `<i>steering</i> ${sig(Math.atan(S.W * a) / DEG, 3)}°`] };
  }

  function drawPlan() {
    const z = sizeCanvas(plan, plan.clientWidth / 1.5); if (!z || !turn) return;
    const { ctx: g, dpr, w, h } = z;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, plan.width, plan.height); g.scale(dpr, dpr);
    const d = S.d * DEG, [px] = turn.PI, out = lead;
    // show the corner where the straights meet unless it is far away (turns near 180°)
    const corner = Number.isFinite(px) && turn.Ts < 3 * turn.length;
    // extent: both paths plus the straights on either side
    const ptsAll: [number, number][] = [[-lead, 0], ...turn.pts.map((p) => [p.x, p.y] as [number, number]), [turn.end[0] + out * Math.cos(d), turn.end[1] + out * Math.sin(d)], ...plain.map((p) => [p.x, p.y] as [number, number])];
    if (corner) ptsAll.push([px, 0]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of ptsAll) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pad = 18, sc = Math.min((w - 2 * pad) / (x1 - x0 || 1), (h - 2 * pad) / (y1 - y0 || 1));
    const ox = (w - sc * (x1 - x0)) / 2, oy = (h - sc * (y1 - y0)) / 2;
    const X = (x: number) => ox + (x - x0) * sc, Y = (y: number) => h - oy - (y - y0) * sc;
    const line = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); };
    // tangent lines through the intersection point (dotted)
    if (corner) {
      g.setLineDash([2, 4]); g.strokeStyle = css(COL.rule); g.lineWidth = 1;
      line([[0, 0], [px, 0], [turn.end[0], turn.end[1]]]); g.setLineDash([]);
      g.fillStyle = css(COL.mute); g.beginPath(); g.arc(X(px), Y(0), 2.5, 0, 2 * Math.PI); g.fill();
    }
    // plain arc
    g.setLineDash([5, 4]); g.strokeStyle = css(COL.mute); g.lineWidth = 1.5; line(plain.map((p) => [p.x, p.y])); g.setLineDash([]);
    // straights
    g.strokeStyle = css(COL.ink); g.lineWidth = 2;
    line([[-lead, 0], [0, 0]]); line([[turn.end[0], turn.end[1]], [turn.end[0] + out * Math.cos(d), turn.end[1] + out * Math.sin(d)]]);
    // clothoid turn: transitions red, arc blue
    const Ls = S.Ls, arc = turn.arcLength;
    const seg = (a: number, b: number, col: number[]) => { g.strokeStyle = css(col); g.lineWidth = 3; line(turn!.pts.filter((p) => p.s >= a - 1e-12 && p.s <= b + 1e-12).map((p) => [p.x, p.y])); };
    seg(0, Ls, COL.red); seg(Ls, Ls + arc, COL.blue); seg(Ls + arc, 2 * Ls + arc, COL.red);
    // centre of the arc and its radius
    if (arc > 0) {
      const mid = turn.pts.reduce((b, p) => (Math.abs(p.s - (Ls + arc / 2)) < Math.abs(b.s - (Ls + arc / 2)) ? p : b));
      const cx = mid.x - S.R * Math.sin(mid.theta), cy = mid.y + S.R * Math.cos(mid.theta);
      g.strokeStyle = css(COL.mute); g.lineWidth = 1; g.setLineDash([2, 3]); line([[cx, cy], [mid.x, mid.y]]); g.setLineDash([]);
      g.fillStyle = css(COL.mute); g.beginPath(); g.arc(X(cx), Y(cy), 2.5, 0, 2 * Math.PI); g.fill();
      g.font = '12px "IBM Plex Sans", sans-serif'; g.fillText('R', (X(cx) + X(mid.x)) / 2 + 4, (Y(cy) + Y(mid.y)) / 2);
    }
  }
  const roP = observeResize(plan, drawPlan);
  const off = onTheme(() => { COL = readColours(); drawPlan(); });

  function update() {
    const d = S.d * DEG;
    turn = F.symmetricTurn({ R: S.R, Ls: S.Ls, delta: d }, 400);
    // the plain arc shares the incoming straight and (except at 180°, where the straights are parallel) the outgoing one
    const uturn = Math.abs(d - Math.PI) < 1e-9;
    s1 = uturn ? turn.q : turn.Ts - S.R * Math.tan(d / 2);
    plain = uturn
      ? Array.from({ length: 121 }, (_, i) => { const a = (d * i) / 120; return { s: S.R * a, x: s1 + S.R * Math.sin(a), y: S.R * (1 - Math.cos(a)), theta: a, kappa: 1 / S.R }; })
      : F.plainArcTurn(S.R, d, turn.PI[0]);
    const total = turn.length;
    lead = 0.25 * total;
    const sMax = Math.max(total, s1 + S.R * d) + lead;
    // curvature against distance: exact piecewise-linear profiles
    const kTurn: [number, number][] = [[-lead, 0], [0, 0], [S.Ls, 1 / S.R], [S.Ls + turn.arcLength, 1 / S.R], [total, 0], [sMax, 0]];
    const kPl: [number, number][] = [[-lead, 0], [s1, 0], [s1, 1 / S.R], [s1 + S.R * d, 1 / S.R], [s1 + S.R * d, 0], [sMax, 0]];
    kc.set({ xd: [-lead, sMax], yd: [0, 1.15 / S.R], xl: 'distance along the path (m)', yl: 'curvature (1/m)', series: [{ pts: kPl, cls: 'sm dash' }, { pts: kTurn, cls: 's1' }] });
    // lateral acceleration against time
    const v = S.v, a = (v * v) / S.R;
    ac.set({ xd: [-lead / v, sMax / v], yd: [0, 1.15 * a], xl: 'time (s)', yl: 'acceleration (m/s²)', series: [{ pts: kPl.map(([s, k]) => [s / v, v * v * k] as [number, number]), cls: 'sm dash' }, { pts: kTurn.map(([s, k]) => [s / v, v * v * k] as [number, number]), cls: 's1' }] });
    const dyn = F.turnDynamics(S.R, S.Ls, S.v, S.W);
    const hasT = S.Ls > 0;
    q('.key4').innerHTML = [
      ['Lateral acceleration on the arc', sig(dyn.aLat, 3), 'm/s²'],
      ['Lateral jerk in the transition', hasT ? sig(dyn.jerk, 3) : 'step', hasT ? 'm/s³' : '', true],
      ['Peak steering rate', hasT ? sig(dyn.steerRate / DEG, 3) : 'step', hasT ? '°/s' : '', true],
      ['Arc moved inward by', fmtLen(turn.p), ''],
    ].map(ro).join('');
    q('.rest').innerHTML = [
      ['Steering angle on the arc', sig(dyn.steer / DEG, 3), '°'],
      ['Time in each transition', hasT ? sig(dyn.transitionTime, 3) : '0', 's'],
      ['Turn length (RΔ + L<sub>s</sub>)', fmtLen(total), ''],
      ['Circular arc remaining', fmtLen(turn.arcLength), ''],
      ['Spiral angle each side L<sub>s</sub>/(2R)', sig(turn.tau / DEG, 3), '°'],
      ['Clothoid parameter A = √(RL<sub>s</sub>)', fmtLen(Math.sqrt(S.R * S.Ls)), ''],
      ['Tangent length to the corner', uturn ? '— (parallel straights)' : fmtLen(turn.Ts), ''],
      ['Shift estimate L<sub>s</sub>²/(24R)', fmtLen((S.Ls * S.Ls) / (24 * S.R)), ''],
    ].map(ro).join('');
    q('.lsnote').innerHTML = S.Ls >= LS.max * 0.999 ? `L<sub>s</sub> = RΔ: no circular arc is left; the whole turn is two spirals.` : S.Ls === 0 ? 'L<sub>s</sub> = 0: a plain arc. Curvature, lateral acceleration and steering all jump.' : `Up to RΔ = ${fmtLen(LS.max)}, where no circular arc is left.`;
    drawPlan();
  }
  update();
  return () => { roP.disconnect(); off(); kc.destroy(); ac.destroy(); };
};
