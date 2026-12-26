/* ==========================================================================
   DC motor instrument and step-response design (pole placement)
   Numerics: src/numerics/motor.ts, src/numerics/oscillator.ts
   ========================================================================== */
import { motor as Mo, osc } from '../numerics';
import type { MountFn } from '../app/params';
import { animate, stageScene } from './scenes';
import { Chart, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, minus, niceTicks, onTheme, readColours, sig, sizeCanvas, finder } from './chart';
import { observeResize } from '../app/resize';

const tick = (tmax: number) => (tmax < 1 ? { d: 1e-3, u: 'ms' } : { d: 1, u: 's' });
const fmtT = (t: number) => (!Number.isFinite(t) ? '—' : t < 1 ? `${sig(t * 1e3, 3)} ms` : `${sig(t, 3)} s`);
const RPM = 60 / (2 * Math.PI);
const ro = ([k, v, u, key]: (string | boolean)[]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`;

/* ---------------- DC motor ---------------- */
const SPECS: CtlSpec[] = [
  { key: 'V', label: 'Supply voltage', unit: 'V', min: 1, max: 48, step: 0.5 },
  { key: 'TL', label: 'Load torque (applied halfway)', unit: 'mN·m', min: 0, max: 200, step: 0.5 },
  { key: 'R', label: 'Resistance R', unit: 'Ω', min: 0.05, max: 50, log: true },
  { key: 'L', label: 'Inductance L', unit: 'mH', min: 0.01, max: 50, log: true },
  { key: 'K', label: 'Torque constant K', unit: 'mN·m/A', min: 1, max: 500, log: true },
  { key: 'J', label: 'Rotor inertia J', unit: 'g·cm²', min: 0.5, max: 5000, log: true },
  { key: 'b', label: 'Viscous friction b', unit: 'µN·m·s', min: 0.01, max: 1000, log: true },
];
const DEF: Record<string, number> = { V: 12, TL: 5, R: 1, L: 0.5, K: 20, J: 20, b: 1 };

export const mountMotor: MountFn = (el, _p, ctx) => {
  const P = ctx.params, S: Record<string, number> = {};
  for (const s of SPECS) S[s.key] = P.num(s.key, DEF[s.key]);
  // The dial shows the moment tNow. It opens just before the load goes on (steady at no load), and a change of
  // parameter keeps the same point of the run, so the dial shows the new motor rather than resetting to rest.
  let tNow = 0, keep = 0.48;
  el.innerHTML = `<div class="inst"><div class="figs">
      <div class="pair">
        <figure class="fig"><figcaption><span><b>Shaft speed and current</b> now</span></figcaption><canvas class="dial" style="width:100%;aspect-ratio:1.5;display:block" aria-label="Speed dial and current gauge"></canvas></figure>
        <figure class="fig"><figcaption><span><b>Torque–speed</b></span>${legend([['sk dash thin', 'steady-state line'], ['s1', 'path during start-up']])}</figcaption><div style="position:relative"><svg class="chart ts" role="img" aria-label="Torque against speed"></svg><div class="tip"></div></div></figure>
      </div>
      <div class="timebar"><button class="play" type="button" aria-label="Play"></button><label class="small" for="dm-t">Time</label><input type="range" id="dm-t" min="0" max="1000" step="1"><span class="tval"></span></div>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl">${SPECS.slice(0, 2).map((s) => ctlHtml(s, 'dm')).join('')}
      <details class="more" open><summary>Motor constants <span class="mute small">illustrative small motor</span></summary>${SPECS.slice(2).map((s) => ctlHtml(s, 'dm')).join('')}</details>
      <button type="button" class="ghost reset">Reset</button></div></div>
    <div class="cols2" style="margin-top:22px">
      <figure class="fig" data-dock="primary"><figcaption><span><b>Speed</b></span></figcaption><div style="position:relative"><svg class="chart sp" role="img" aria-label="Speed against time"></svg><div class="tip"></div></div></figure>
      <figure class="fig"><figcaption><span><b>Current</b> · note the start-up spike</span></figcaption><div style="position:relative"><svg class="chart cu" role="img" aria-label="Current against time"></svg><div class="tip"></div></div></figure>
    </div>`;
  const q = finder(el);
  clampTo(S, SPECS);
  const syncs = SPECS.map((s) => bindCtl(el, s, 'dm', () => S[s.key], (v) => { S[s.key] = v; if (R) keep = tNow / R.tEnd; update(); P.set({ ...S }); }));
  q('.reset').addEventListener('click', () => { stop(); Object.assign(S, DEF); syncs.forEach((f) => f()); keep = 0.48; update(); P.set({ ...S }); });
  const motorSI = (): Mo.Motor => ({ R: S.R, L: S.L * 1e-3, K: S.K * 1e-3, J: S.J * 1e-7, b: S.b * 1e-6 });
  let R: { t: Float64Array; i: Float64Array; w: Float64Array; tEnd: number; tLoad: number; m: Mo.Motor; noLoad: number; stallI: number } | null = null;
  const idx = (t: number) => { // nearest sample; the times are not evenly spaced
    if (!R) return 0;
    let lo = 0, hi = R.t.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (R.t[mid] <= t) lo = mid; else hi = mid; }
    return t - R.t[lo] < R.t[hi] - t ? lo : hi;
  };
  const pick = (x: number) => { stop(); tNow = x * tick(R!.tEnd).d; draw(); };
  const hov = (arr: () => Float64Array, f: (v: number) => string) => (x: number) => { if (!R) return null; const i = idx(x * tick(R.tEnd).d); return { x, pts: [{ y: arr()[i] * (arr() === R.w ? RPM : 1), cls: 'dot1' }], rows: [`t = ${fmtT(R.t[i])}`, f(arr()[i])] }; };
  const sp = new Chart(q('.sp'), { h: 220, pick, hover: hov(() => R!.w, (v) => `${(v * RPM).toFixed(0)} rpm`) }, q('.sp').nextElementSibling as HTMLElement);
  const cu = new Chart(q('.cu'), { h: 220, pick, hover: hov(() => R!.i, (v) => `${v.toFixed(3)} A`) }, q('.cu').nextElementSibling as HTMLElement);
  const ts = new Chart(q('.ts'), { h: 230 });

  /* dial */
  let COL = readColours();
  const dial = q<HTMLCanvasElement>('.dial');
  function drawDial() {
    const z = sizeCanvas(dial, dial.clientWidth / 1.5); if (!z || !R) return;
    const { ctx: g, dpr } = z; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, dial.width, dial.height); g.scale(dpr, dpr);
    const w = dial.width / dpr, h = dial.height / dpr, i = idx(tNow), cx = w * 0.4, cy = h * 0.62, r = Math.min(w * 0.33, h * 0.52);
    const a0 = Math.PI * 0.85, a1 = Math.PI * 2.15, maxW = R.noLoad * 1.05, frac = Math.max(0, Math.min(1, R.w[i] / maxW));
    g.lineWidth = 10; g.lineCap = 'round'; g.strokeStyle = css(COL.rule); g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
    g.strokeStyle = css(COL.blue); g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * frac); g.stroke();
    const an = a0 + (a1 - a0) * frac; g.lineWidth = 2.5; g.strokeStyle = css(COL.ink); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(an) * (r - 16), cy + Math.sin(an) * (r - 16)); g.stroke();
    g.fillStyle = css(COL.ink); g.beginPath(); g.arc(cx, cy, 5, 0, 2 * Math.PI); g.fill();
    g.textAlign = 'center'; g.font = '600 20px "IBM Plex Sans", sans-serif'; g.fillText(`${sig(R.w[i] * RPM, 3)}`, cx, cy + r * 0.45);
    g.font = '12px "IBM Plex Sans", sans-serif'; g.fillStyle = css(COL.mute); g.fillText('rpm', cx, cy + r * 0.45 + 16);
    // current bar
    const bx = w * 0.82, by0 = h * 0.12, by1 = h * 0.88, Imax = Math.max(R.stallI * 0.6, Math.max(...R.i) * 1.05), fi = Math.max(0, Math.min(1, R.i[i] / Imax));
    g.fillStyle = css(COL.rule); g.fillRect(bx - 9, by0, 18, by1 - by0);
    g.fillStyle = css(COL.red); g.fillRect(bx - 9, by1 - (by1 - by0) * fi, 18, (by1 - by0) * fi);
    g.fillStyle = css(COL.ink); g.font = '600 14px "IBM Plex Sans", sans-serif'; g.fillText(`${sig(R.i[i], 3)} A`, bx, by0 - 4 < 12 ? 12 : by0 - 4);
    g.fillStyle = css(COL.mute); g.font = '12px "IBM Plex Sans", sans-serif'; g.fillText('current', bx, by1 + 14);
  }
  const roC = observeResize(dial, drawDial);
  const offTheme = onTheme(() => { COL = readColours(); drawDial(); });

  /* playback */
  const playBtn = q<HTMLButtonElement>('.play'), slider = q<HTMLInputElement>('#dm-t');
  let raf = 0, last = 0;
  const icon = (on: boolean) => { playBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">${on ? '<path d="M5 3h3v12H5zM10 3h3v12h-3z" fill="currentColor"/>' : '<path d="M5 3l10 6-10 6z" fill="currentColor"/>'}</svg>`; playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  function stop() { cancelAnimationFrame(raf); raf = 0; icon(false); }
  playBtn.addEventListener('click', () => {
    if (raf) return stop();
    if (R && tNow >= R.tEnd * 0.999) tNow = 0;
    last = performance.now(); icon(true);
    const f = (now: number) => { if (!R) return; tNow += ((now - last) / 7000) * R.tEnd; last = now; if (tNow >= R.tEnd) { tNow = R.tEnd; draw(); return stop(); } draw(); raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
  });
  slider.addEventListener('input', () => { stop(); if (R) tNow = (+slider.value / 1000) * R.tEnd; draw(); });
  icon(false);

  function update() {
    const m = motorSI(), { sys } = Mo.speedSystem(m), poles = osc.poles(sys);
    const slow = Math.min(...poles.map((p) => Math.abs(p.re)));
    const tLoad = 6 / slow, tEnd = 2 * tLoad, TL = S.TL * 1e-3;
    // evenly spaced samples, plus finer ones just after switch-on and load-on, where the current moves in microseconds
    const resp = Mo.motorResponse(m, S.V, TL, tLoad), N = 1200, ts0 = [0];
    for (let k = 1; k <= N; k++) ts0.push((tEnd * k) / N);
    for (let k = 0; k < 400; k++) { const d = tLoad * 1e-6 * 1e6 ** (k / 400); ts0.push(d, tLoad + d); }
    ts0.sort((a, b) => a - b);
    const st = ts0.map(resp), r = { t: Float64Array.from(ts0), speed: Float64Array.from(st, (v) => v.speed), current: Float64Array.from(st, (v) => v.current) };
    const noLoad = Mo.steady(m, S.V).speed;
    R = { t: r.t, i: r.current, w: r.speed, tEnd, tLoad, m, noLoad, stallI: Mo.stallCurrent(m, S.V) };
    tNow = keep * tEnd;
    const met = osc.metrics(sys);
    let t95 = NaN; for (let k = 0; k < r.t.length && r.t[k] < tLoad; k++) if (r.speed[k] >= 0.95 * noLoad) { t95 = r.t[k - 1] + ((r.t[k] - r.t[k - 1]) * (0.95 * noLoad - r.speed[k - 1])) / (r.speed[k] - r.speed[k - 1]); break; }
    let ipk = 0; for (let k = 0; k < r.t.length && r.t[k] < tLoad; k++) ipk = Math.max(ipk, r.current[k]);
    const loaded = Mo.steady(m, S.V, TL);
    q('.key4').innerHTML = [
      ['No-load speed', sig(noLoad * RPM, 3), 'rpm', true],
      ['Time to 95 % speed', fmtT(t95), '', true],
      ['Start-up current peak', sig(ipk, 3), 'A'],
      ['Speed with load', sig(loaded.speed * RPM, 3), loaded.speed < 0 ? 'rpm: the load is more than the stall torque and drives the motor backwards' : 'rpm'],
    ].map(ro).join('');
    q('.rest').innerHTML = [
      ['Stall current V/R', sig(Mo.stallCurrent(m, S.V), 3), 'A'],
      ['Stall torque KV/R', sig(Mo.stallTorque(m, S.V) * 1e3, 3), 'mN·m'],
      ['Current with load', sig(loaded.current, 3), 'A'],
      ['Electrical time constant L/R', fmtT(Mo.tauElectrical(m)), ''],
      ['Mechanical time constant', fmtT(Mo.tauMechanical(m)), ''],
      ['Damping ratio ζ', sig(sys.zeta, 3), met.regime],
    ].map(ro).join('');
    // torque-speed
    const Ts = Mo.stallTorque(m, S.V) * 1e3, path: [number, number][] = [];
    for (let k = 0; k < r.t.length; k++) path.push([r.speed[k] * RPM, m.K * r.current[k] * 1e3]);
    const tMax = Math.max(Ts, ...path.map(([, y]) => y)) * 1.05, tMin = Math.min(0, ...path.map(([, y]) => y)) * 1.05; // an underdamped motor overshoots its no-load speed and brakes
    const back = Math.min(0, ...r.speed) * RPM * 1.08, fast = Math.max(noLoad, ...r.speed) * RPM * 1.08;
    ts.set({ xd: [back, fast], yd: [tMin, tMax], xl: 'speed (rpm)', yl: 'motor torque (mN·m)', series: [{ pts: [[back, Ts - (m.K * m.K * back * 1e3) / (m.R * RPM)], [(S.V / m.K) * RPM, 0]], cls: 'sk dash thin' }, { pts: path, cls: 's1' }], dots: [] });
    draw();
  }
  function draw() {
    if (!R) return;
    const tu = tick(R.tEnd), i = idx(tNow), xs = Array.from(R.t, (t) => t / tu.d);
    const thin = (a: Float64Array, s = 1) => { const o: [number, number][] = []; for (let k = 0; k < a.length; k++) o.push([xs[k], a[k] * s]); return o; };
    const vl = [{ x: R.tLoad / tu.d, cls: 'cross', label: 'load on' }, { x: tNow / tu.d, cls: 'sr' }];
    const wMax = Math.max(...R.w) * RPM * 1.08, iMax = Math.max(...R.i), iMin = Math.min(0, ...R.i);
    sp.set({ xd: [0, R.tEnd / tu.d], yd: [Math.min(0, ...R.w) * RPM * 1.08, wMax], xl: `time (${tu.u})`, yl: 'rpm', series: [{ pts: thin(R.w, RPM), cls: 's1' }], vlines: vl, dots: [{ x: R.t[i] / tu.d, y: R.w[i] * RPM, cls: 'dotr' }] });
    cu.set({ xd: [0, R.tEnd / tu.d], yd: [iMin, iMax * 1.08], xl: `time (${tu.u})`, yl: 'A', series: [{ pts: thin(R.i), cls: 's2' }], vlines: vl, dots: [{ x: R.t[i] / tu.d, y: R.i[i], cls: 'dotr' }] });
    const tsd = ts.data;
    if (tsd) ts.set({ ...tsd, dots: [{ x: R.w[i] * RPM, y: R.m.K * R.i[i] * 1e3, cls: 'dotr', r: 6 }] });
    slider.value = String(Math.round((1000 * tNow) / R.tEnd));
    q('.tval').textContent = fmtT(tNow);
    drawDial();
  }
  update();
  return () => { stop(); roC.disconnect(); offTheme(); [sp, cu, ts].forEach((c) => c.destroy()); };
};

/* ---------------- Step-response design by pole placement ---------------- */
export const mountStepDesign: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { os: P.num('os', 10), ts: P.num('ts', 2), sg: P.num('sg', -1.2), wd: P.num('wd', 2.5) };
  el.innerHTML = `<div class="cols2">
      <div class="ctl"><div class="c"><label for="sd-os-n"><span>Allowed overshoot</span><span class="num"><input type="number" id="sd-os-n" min="1" max="60" step="any"><span class="u">%</span></span></label><input type="range" id="sd-os-r" min="1" max="60" step="0.5" aria-label="Allowed overshoot"></div>
        <div class="c"><label for="sd-ts-n"><span>Required settling time (2 %)</span><span class="num"><input type="number" id="sd-ts-n" min="0.2" max="20" step="any"><span class="u">s</span></span></label><input type="range" id="sd-ts-r" min="0.2" max="20" step="0.1" aria-label="Settling time"></div>
        <figure class="fig"><figcaption><span><b>Drag the pole</b> into the shaded region</span>${legend([['fillb', 'meets both specs'], ['sr', 'your poles']]).replace('<line class="fillb"', '<line class="s1" style="stroke-width:8;opacity:.2"')}</figcaption>
          <svg class="splane" style="width:100%;display:block;touch-action:none;cursor:grab" role="img" aria-label="Complex plane with draggable poles"></svg></figure></div>
      <div><figure class="fig"><figcaption><span><b>The axis</b> · a positioning stage commanded to move</span></figcaption><div class="stage"></div></figure>
        <figure class="fig" style="margin-top:18px"><figcaption><span><b>Step response</b> of the poles you placed</span>${legend([['s1', 'response'], ['sr dash', 'limits']])}</figcaption><svg class="chart st" role="img" aria-label="Step response"></svg></figure>
        <dl class="readouts verdict"></dl></div></div>`;
  const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  S.os = lim(S.os, 1, 60); S.ts = lim(S.ts, 0.2, 20); S.sg = lim(S.sg, -100, -0.02); S.wd = lim(Math.abs(S.wd), 0, 200);
  const q = finder(el);
  const st = new Chart(q('.st'), { h: 260 });
  bindCtl(el, { key: 'os', label: '', unit: '%', min: 1, max: 60, step: 0.5 }, 'sd', () => S.os, (v) => { S.os = v; save(); draw(); });
  bindCtl(el, { key: 'ts', label: '', unit: 's', min: 0.2, max: 20 }, 'sd', () => S.ts, (v) => { S.ts = v; save(); draw(); });
  const save = () => P.set({ os: S.os, ts: S.ts, sg: +S.sg.toPrecision(4), wd: +S.wd.toPrecision(4) });
  const svg = q<SVGSVGElement>('.splane');
  let drag = false, view = { x0: -6, x1: 1, y0: -5, y1: 5, W: 0, H: 260 };
  const X = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * view.W, Y = (y: number) => view.H - ((y - view.y0) / (view.y1 - view.y0)) * view.H;
  function drawPlane() {
    const W = svg.clientWidth; if (W < 120) return;
    const H = Math.round(Math.min(360, W));
    const zm = osc.zetaForOvershoot(S.os / 100), corner = (4 / S.ts) * (Math.sqrt(1 - zm * zm) / zm);
    if (!drag || view.W !== W) { // one scale on both axes, so the ζ line stands at its true angle; held still during a drag
      const span = Math.max(8 / S.ts, Math.abs(S.sg) * 1.5, 1), u = Math.max((span * 1.18) / W, (2.4 * Math.max(corner, S.wd, 1)) / H), x1 = Math.max(0.15 * u * W, 34 * u);
      view = { x0: x1 - u * W, x1, y0: (-u * H) / 2, y1: (u * H) / 2, W, H };
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H}px`;
    const zmin = osc.zetaForOvershoot(S.os / 100), sgMax = -4 / S.ts, slope = Math.sqrt(1 - zmin * zmin) / zmin; // |ω| ≤ |σ|·tan(acos ζ)
    const far = view.x0;
    const region = [[sgMax, 0], [sgMax, -sgMax * slope], [far, -far * slope], [far, far * slope], [sgMax, sgMax * slope]].map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
    let s = `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;
    s += `<polygon points="${region}" class="fillb" style="opacity:.16"/>`;
    s += `<line class="ax" x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/><line class="ax" x1="${X(0)}" x2="${X(0)}" y1="0" y2="${H}"/>`;
    s += `<line class="sr dash thin" x1="${X(sgMax)}" x2="${X(sgMax)}" y1="0" y2="${H}"/><text class="axt" x="${X(sgMax) + 4}" y="14">σ = −4/T<tspan dy="3" font-size="9">s</tspan></text>`;
    s += `<line class="sr dash thin" x1="${X(0)}" y1="${Y(0)}" x2="${X(far)}" y2="${Y(-far * slope)}"/><line class="sr dash thin" x1="${X(0)}" y1="${Y(0)}" x2="${X(far)}" y2="${Y(far * slope)}"/>`;
    s += `<text class="axt" x="${Math.max(4, Math.min(W - 60, X(far) + 4))}" y="${Math.max(30, Math.min(H - 8, Y(-far * slope) + 14))}">ζ = ${zmin.toFixed(2)}</text><text class="axl" x="${W - 6}" y="${Y(0) - 6}" text-anchor="end">Re s</text><text class="axl" x="${X(0) - 6}" y="14" text-anchor="end">Im s</text>`;
    const tk = niceTicks(view.y0, view.y1, 6), stp = tk.length > 1 ? tk[1] - tk[0] : 1;
    for (const v of tk) if (Math.abs(v) > 1e-9 && Y(v) > 24 && Y(v) < H - 6) s += `<line class="ax" x1="${X(0) - 3}" x2="${X(0) + 3}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axt" x="${X(0) + 6}" y="${Y(v) + 4}">${minus(v)}</text>`;
    for (let v = -stp; v > view.x0; v -= stp) if (X(v) > 14) s += `<line class="ax" x1="${X(v)}" x2="${X(v)}" y1="${Y(0) - 3}" y2="${Y(0) + 3}"/><text class="axt" x="${X(v)}" y="${Y(0) + 17}" text-anchor="middle">${minus(+v.toPrecision(6))}</text>`;
    for (const sg of [1, -1]) s += `<circle class="dotr" cx="${X(S.sg)}" cy="${Y(sg * S.wd)}" r="${sg > 0 ? 9 : 6}" ${sg > 0 ? 'style="cursor:grab"' : ''}/>`;
    svg.innerHTML = s;
  }
  const toData = (e: PointerEvent) => { const b = svg.getBoundingClientRect(); const px = e.clientX - b.left, py = e.clientY - b.top; return { x: view.x0 + (px / view.W) * (view.x1 - view.x0), y: view.y0 + ((view.H - py) / view.H) * (view.y1 - view.y0) }; };
  svg.addEventListener('pointerdown', (e) => { drag = true; try { svg.setPointerCapture(e.pointerId); } catch { /* */ } move(e); });
  svg.addEventListener('pointermove', (e) => { if (drag) move(e); });
  svg.addEventListener('pointerup', () => { drag = false; save(); drawPlane(); });
  function move(e: PointerEvent) { const d = toData(e); S.sg = Math.min(-0.02, d.x); S.wd = Math.max(0, Math.abs(d.y)); draw(); }
  const roS = observeResize(svg, drawPlane);
  function draw() {
    const wn = Math.hypot(S.sg, S.wd), sys = { wn, zeta: -S.sg / wn }, m = osc.metrics(sys);
    drawPlane();
    const T = Math.max(S.ts * 1.6, m.settling2 * 1.1, 6 / Math.abs(S.sg) > 50 ? 50 : 0);
    const pts = Array.from({ length: 500 }, (_, i) => { const t = (T * i) / 499; return [t, osc.step(sys, t)] as [number, number]; });
    const osLim = 1 + S.os / 100;
    st.set({ xd: [0, T], yd: [0, Math.max(1.6, osLim + 0.1, Math.max(...pts.map(([, y]) => y)) + 0.05)], xl: 'time (s)', series: [
      { pts: [[0, osLim], [T, osLim]], cls: 'sr dash thin' }, { pts: [[S.ts, 1.02], [T, 1.02]], cls: 'sr dash thin' }, { pts: [[S.ts, 0.98], [T, 0.98]], cls: 'sr dash thin' },
      { pts: [[0, 1], [T, 1]], cls: 'sm dash' }, { pts, cls: 's1' }], vlines: [{ x: S.ts, cls: 'cross', label: 'T<tspan dy="3" font-size="9">s</tspan>' }] });
    const okOs = m.overshoot * 100 <= S.os + 1e-9, okTs = m.settling2 <= S.ts;
    q('.verdict').innerHTML = [
      ['Overshoot', `${(m.overshoot * 100).toFixed(1)} ${okOs ? '✓' : '✗'}`, '%', !okOs],
      ['Settling time (exact)', `${fmtT(m.settling2)} ${okTs ? '✓' : '✗'}`, '', !okTs],
      ['Rise time 10–90 %', fmtT(osc.riseTime(sys)), ''],
      ['ζ and ω<sub>n</sub>', `${sig(sys.zeta, 3)} · ${sig(wn, 3)}`, 'rad/s'],
    ].map(ro).join('');
  }
  draw();
  // the stage replays the response once every 3 s: 85 % of the loop for the move (over the chart's time span), then a pause on target
  const stopAnim = animate(q('.stage'), (ph) => { const wn = Math.hypot(S.sg, S.wd), sys = { wn, zeta: -S.sg / wn }, T = Math.max(S.ts * 1.6, osc.metrics(sys).settling2 * 1.1), f = Math.min(1, ph / (2 * Math.PI) / 0.85), t = f * T; return stageScene(f === 0 ? 0 : osc.step(sys, t), fmtT(t), 1 + S.os / 100); }, 3000);
  return () => { stopAnim(); roS.disconnect(); st.destroy(); };
};
export { minus };
