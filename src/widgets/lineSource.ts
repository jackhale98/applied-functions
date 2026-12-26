/* ==========================================================================
   Line-source widgets built on the exponential integral E₁:
     • Theis: drawdown around a pumped well in a confined aquifer, with the
       Cooper–Jacob straight line;
     • needle probe: the temperature of a heated needle in soil, and the
       thermal conductivity read from its slope against ln t.
   Numerics: src/numerics/expint.ts
   ========================================================================== */
import { expintFns as E } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, css, ctlHtml, type CtlSpec, legend, onTheme, rampAt, readColours, minus, sig, finder } from './chart';

const DAY = 86400;
const fmtT = (s: number) => (s < 120 ? `${sig(s, 3)} s` : s < 7200 ? `${sig(s / 60, 3)} min` : s < 3 * DAY ? `${sig(s / 3600, 3)} h` : `${sig(s / DAY, 3)} days`);
const logTicks = (v: number) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`);

/* ---------------- Theis well ---------------- */
const WS: Record<string, CtlSpec> = {
  Q: { key: 'Q', label: 'Pumping rate Q', unit: 'L/s', min: 0.01, max: 500, log: true },
  T: { key: 'T', label: 'Transmissivity T', unit: 'm²/day', min: 0.01, max: 1e5, log: true },
  S: { key: 'S', label: 'Storativity S', unit: '', min: 1e-7, max: 0.3, log: true },
  r: { key: 'r', label: 'Distance to the observation well r', unit: 'm', min: 0.1, max: 1e4, log: true },
  t: { key: 't', label: 'Time since pumping began t', unit: 'days', min: 1e-4, max: 3650, log: true },
};
type WSt = { Q: number; T: number; S: number; r: number; t: number };
const WP: Record<string, WSt & { label: string }> = {
  town: { label: 'Town supply well, sandstone (illustrative)', Q: 20, T: 500, S: 1e-4, r: 100, t: 1 },
  farm: { label: 'Small well in fractured rock (illustrative)', Q: 1, T: 10, S: 5e-4, r: 30, t: 3 },
  early: { label: 'Same town well, first 10 minutes', Q: 20, T: 500, S: 1e-4, r: 100, t: 10 / 1440 },
};

/** The aquifer in section: ground, confining clay, the aquifer, the pumped well and the cone of depression of the pressure head. */
function wellScene(sOf: (r: number) => number, rObs: number, rMax: number, sObs: number): string {
  const W = 640, H = 260, cx = 320, g0 = 40, h0 = 70, clayT = 92, clayB = 124, aqB = 214, scaleR = (W / 2 - 30) / rMax;
  const sMax = Math.max(1e-9, sOf(rMax / 40)); // the cone's depth a little way from the well sets the drawing scale
  const drop = (s: number) => (Math.min(s, sMax) / sMax) * 46; // drawn drop below the static level, px: kept above the top of the aquifer (y = 124), since a confined aquifer stays full
  let g = `<rect x="0" y="${g0}" width="${W}" height="${clayT - g0}" fill="var(--panel)"/>`;
  g += `<rect x="0" y="${clayT}" width="${W}" height="${clayB - clayT}" fill="var(--mute)" opacity="0.35"/><text x="8" y="${clayB - 10}" fill="var(--ink)" font-size="13" font-family="var(--sans)">clay (confining)</text>`;
  g += `<rect x="0" y="${clayB}" width="${W}" height="${aqB - clayB}" fill="var(--blue)" opacity="0.18"/><text x="8" y="${aqB - 10}" fill="var(--ink)" font-size="13" font-family="var(--sans)">aquifer</text>`;
  g += `<rect x="0" y="${aqB}" width="${W}" height="${H - aqB}" fill="var(--mute)" opacity="0.35"/>`;
  g += `<line x1="0" x2="${W}" y1="${g0}" y2="${g0}" stroke="var(--ink)" stroke-width="1.5"/>`;
  // static and pumped pressure head (potentiometric surface)
  g += `<line x1="0" x2="${W}" y1="${h0}" y2="${h0}" stroke="var(--blue)" stroke-width="1" stroke-dasharray="6 5"/>`;
  const pts: string[] = [];
  for (let i = 0; i <= 120; i++) { const X = 10 + ((W - 20) * i) / 120, r = Math.max(0.2, Math.abs(X - cx) / scaleR); pts.push(`${X.toFixed(1)},${(h0 + drop(sOf(r))).toFixed(1)}`); }
  g += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`;
  // the pumped well and the observation well
  g += `<rect x="${cx - 6}" y="${g0 - 22}" width="12" height="${aqB - g0 + 22}" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5"/><rect x="${cx - 14}" y="${g0 - 34}" width="28" height="14" rx="3" fill="var(--ink)"/><text x="${cx - 20}" y="${g0 - 23}" text-anchor="end" fill="var(--ink)" font-size="13" font-family="var(--sans)">pump</text>`;
  const ox = cx + rObs * scaleR;
  if (ox < W - 8) {
    g += `<rect x="${ox - 4}" y="${g0 - 10}" width="8" height="${clayB - g0 + 40}" fill="var(--bg)" stroke="var(--ink)" stroke-width="1"/><rect x="${ox - 3}" y="${h0 + drop(sObs)}" width="6" height="${clayB + 30 - (h0 + drop(sObs))}" fill="var(--blue)" opacity="0.6"/>`;
    g += `<text x="${Math.max(cx + 122, Math.min(ox, W - 118))}" y="${g0 - 16}" text-anchor="middle" fill="var(--ink)" font-size="13" font-family="var(--sans)">observation well: ${sig(sObs, 3)} m down</text>`;
  }
  g += `<text x="8" y="${h0 - 6}" fill="var(--blue)" font-size="13" font-family="var(--sans)">water level before pumping</text>`;
  g += `<text x="8" y="${H - 8}" fill="var(--mute)" font-size="13" font-family="var(--sans)">${sig(2 * rMax, 3)} m across; drawdown exaggerated; the cone carries on beyond the edges</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Section through the aquifer with the pumped well and the cone of depression" style="display:block">${g}</svg>`;
}

export const mountTheis: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = WP.town;
  const S: WSt = { Q: P.num('Q', d0.Q), T: P.num('T', d0.T), S: P.num('S', d0.S), r: P.num('r', d0.r), t: P.num('t', d0.t) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The well and the aquifer</b> · the pressure head drawn down into a cone</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Drawdown at the observation well</b> against time (log scale)</span>${legend([['s1', 'Theis: (Q/4πT) W(u)'], ['sr dash', 'Cooper–Jacob straight line'], ['dotr', 'now']])}</figcaption><div style="position:relative"><svg class="chart st" role="img" aria-label="Drawdown against log time"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Drawdown against distance</b> at time t (log scale)</span></figcaption><div style="position:relative"><svg class="chart dist" role="img" aria-label="Drawdown against log distance"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(WP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(WS).map((s) => ctlHtml(s, 'tw')).join('')}
      <p class="note">Confined, uniform aquifer of unlimited extent, a fully penetrating well of negligible radius, constant pumping. Values are illustrative: transmissivity and storativity come from a pumping test, often by fitting exactly this curve.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(WS));
  const syncs = Object.values(WS).map((sp) => bindCtl(el, sp, 'tw', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const setAll = (o: WSt) => { Object.assign(S, o); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = WP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const si = () => ({ Q: S.Q / 1000, T: S.T / DAY }); // SI units
  const run = (r: number, t: number) => { const { Q, T } = si(); return E.theis(Q, T, S.S, r, t); };
  const st = new Chart(q('.st'), { h: 240, xf: logTicks, hover: (lt) => { const t = 10 ** lt, r = run(S.r, t); return { x: lt, pts: [{ y: r.s, cls: 'dot1' }], rows: [fmtT(t), `<i>s</i> ${sig(r.s, 3)} m`, `<i>u</i> ${sig(r.u, 3)}`] }; } }, q('.st').nextElementSibling as HTMLElement);
  const sr = new Chart(q('.dist'), { h: 220, xf: logTicks, hover: (lr) => { const r = 10 ** lr, x = run(r, S.t * DAY); return { x: lr, pts: [{ y: x.s, cls: 'dot1' }], rows: [`r = ${sig(r, 3)} m`, `<i>s</i> ${sig(x.s, 3)} m`] }; } }, q('.dist').nextElementSibling as HTMLElement);

  function update() {
    const t = S.t * DAY, now = run(S.r, t), { Q, T } = si();
    // the distance within which the drawdown exceeds 1 cm (bisection on log r)
    let lo = -2, hi = 6; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (run(10 ** m, t).s > 0.01) lo = m; else hi = m; }
    const reached = run(0.1, t).s > 0.01, r1cm = reached ? 10 ** lo : 0;
    q('.scene').innerHTML = wellScene((r) => run(r, t).s, S.r, Math.max(1.6 * S.r, Math.min(r1cm, 3 * S.r)), now.s);
    const lt0 = Math.log10(Math.max(1, t / 1e4)), lt1 = Math.log10(t * 30), lts = Array.from({ length: 200 }, (_, i) => lt0 + ((lt1 - lt0) * i) / 199);
    const theis = lts.map((v) => [v, run(S.r, 10 ** v).s] as [number, number]), jac = lts.map((v) => [v, run(S.r, 10 ** v).sJacob] as [number, number]).filter(([, y]) => y > 0);
    const top = Math.max(...theis.map(([, y]) => y)) * 1.1 || 1;
    st.set({ xd: [lt0, lt1], yd: [0, top], xl: 'time since pumping began (s, log scale)', yl: 'drawdown (m)', series: [{ pts: jac, cls: 'sr dash' }, { pts: theis, cls: 's1' }], dots: [{ x: Math.log10(t), y: now.s, cls: 'dotr' }] });
    const lr0 = -1, lr1 = Math.log10(Math.max(10 * S.r, r1cm * 2)), lrs = Array.from({ length: 200 }, (_, i) => lr0 + ((lr1 - lr0) * i) / 199);
    const sp = lrs.map((v) => [v, run(10 ** v, t).s] as [number, number]);
    sr.set({ xd: [lr0, lr1], yd: [0, sp[0][1] * 1.05 || 1], xl: 'distance from the pumped well (m, log scale)', yl: 'drawdown (m)', series: [{ pts: sp, cls: 's1' }], vlines: [{ x: Math.log10(S.r), cls: 'cross', label: 'r' }] });
    q('.key4').innerHTML = [
      ['Drawdown at r', `${sig(now.s, 3)}<small>m</small>`, true],
      ['u = r²S/(4Tt)', sig(now.u, 3), true],
      ['Well function W(u) = E₁(u)', sig(now.W, 5)],
      ['Cooper–Jacob line', now.u <= 0.1 ? `${sig(now.sJacob, 3)} m (${now.jacobError >= 0 ? '+' : '−'}${sig(Math.abs(100 * now.jacobError), 2)} %)` : 'not valid yet (u > 0.1)'],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Drawdown exceeds 1 cm out to', reached ? `${sig(r1cm, 3)}<small>m</small>` : 'nowhere yet'],
      ['Rise per tenfold time on the straight line, 2.303Q/(4πT)', `${sig((2.303 * Q) / (4 * Math.PI * T), 3)}<small>m</small>`],
      ['Time when u = 0.01 at r (line within 0.25 %)', fmtT((S.r * S.r * S.S) / (4 * T * 0.01))],
      ['Q in m³/day, T in m²/s', `${sig(S.Q * 86.4, 4)} m³/day, ${sig(T, 3)} m²/s`],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  update();
  return () => { st.destroy(); sr.destroy(); };
};

/* ---------------- Needle probe ---------------- */
const NS: Record<string, CtlSpec> = {
  q: { key: 'q', label: 'Heater power q', unit: 'W/m', min: 0.5, max: 100, log: true },
  k: { key: 'k', label: 'True conductivity k', unit: 'W/(m K)', min: 0.03, max: 10, log: true },
  rc: { key: 'rc', label: 'Volumetric heat capacity ρc', unit: 'MJ/(m³ K)', min: 0.1, max: 5, log: true },
  a: { key: 'a', label: 'Needle radius a', unit: 'mm', min: 0.1, max: 5, log: true },
  t1: { key: 't1', label: 'Fit from', unit: 's', min: 0.1, max: 1000, log: true },
  t2: { key: 't2', label: 'Fit to', unit: 's', min: 0.5, max: 3000, log: true },
};
type NSt = { q: number; k: number; rc: number; a: number; t1: number; t2: number };
const NP: Record<string, NSt & { label: string }> = {
  sand: { label: 'Moist sand (illustrative)', q: 5, k: 1.5, rc: 2.5, a: 0.6, t1: 20, t2: 60 },
  dry: { label: 'Dry soil (illustrative)', q: 2, k: 0.3, rc: 1.3, a: 0.6, t1: 20, t2: 60 },
  early: { label: 'Moist sand, fitted too early', q: 5, k: 1.5, rc: 2.5, a: 0.6, t1: 0.2, t2: 2 },
};

/** The probe in a cup of soil: a needle with its heater, the soil coloured by the temperature rise at the end of the fit. */
function probeScene(C: ReturnType<typeof readColours>, dTof: (r: number) => number, a: number, rView: number, dTmax: number): string {
  const W = 640, H = 240, cx = 200, top = 40, bot = 220, half = 150, id = `pr${Math.round(rView * 1e9)}`;
  const stops = Array.from({ length: 21 }, (_, i) => { const r = Math.max(a, (rView * i) / 20); return `<stop offset="${i / 20}" stop-color="${css(rampAt(C, dTof(r) / (dTmax || 1)))}"/>`; }).join('');
  let g = `<defs><radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5">${stops}</radialGradient></defs>`;
  // the cup in side view, with the heated cylinder of soil around the needle shown as horizontal colour bands
  g += `<path d="M${cx - half},${top} L${cx - half + 14},${bot} L${cx + half - 14},${bot} L${cx + half},${top}" fill="${css(rampAt(C, 0))}" stroke="var(--ink)" stroke-width="1.5"/>`;
  const strip = `<linearGradient id="${id}s">${Array.from({ length: 21 }, (_, i) => { const r = Math.max(a, (rView * Math.abs(i - 10)) / 10); return `<stop offset="${i / 20}" stop-color="${css(rampAt(C, dTof(r) / (dTmax || 1)))}"/>`; }).join('')}</linearGradient>`;
  g += `<defs>${strip}</defs><rect x="${cx - half + 16}" y="${top + 20}" width="${2 * half - 32}" height="${bot - top - 36}" fill="url(#${id}s)" opacity="0.9"/>`;
  g += `<rect x="${cx - 3}" y="${top - 26}" width="6" height="${bot - top + 6}" fill="var(--ink)"/><rect x="${cx - 12}" y="${top - 40}" width="24" height="16" rx="3" fill="var(--ink)"/><text x="${cx + 18}" y="${top - 28}" fill="var(--ink)" font-size="13" font-family="var(--sans)">needle: heater wire + thermistor</text>`;
  // end view of the heated region
  const ex = 500, ey = 130, R = 90;
  g += `<circle cx="${ex}" cy="${ey}" r="${R}" fill="url(#${id})" stroke="var(--ink)" stroke-width="1"/><circle cx="${ex}" cy="${ey}" r="${Math.max(2, (a / rView) * R)}" fill="var(--ink)"/>`;
  g += `<text x="${ex}" y="${ey + R + 18}" text-anchor="middle" fill="var(--mute)" font-size="13" font-family="var(--sans)">end view, ${sig(2 * rView * 1000, 2)} mm across</text>`;
  g += `<text x="${ex}" y="${ey - R - 8}" text-anchor="middle" fill="var(--ink)" font-size="13" font-family="var(--sans)">needle up by ${sig(dTmax, 3)} K</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="A needle probe in a cup of soil and an end view of the warmed region" style="display:block">${g}</svg>`;
}

export const mountNeedleProbe: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = NP.sand;
  const S: NSt = { q: P.num('q', d0.q), k: P.num('k', d0.k), rc: P.num('rc', d0.rc), a: P.num('a', d0.a), t1: P.num('t1', d0.t1), t2: P.num('t2', d0.t2) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The probe in the soil</b> · temperature rise at the end of the fit</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Needle temperature against log time</b> and the straight line fitted to it</span>${legend([['s1', 'temperature rise (E₁)'], ['sr', 'least-squares line over the fit window'], ['sm dash', 'the ideal slope q/(4πk)']])}</figcaption><div style="position:relative"><svg class="chart pt" role="img" aria-label="Probe temperature against the logarithm of time with the fitted line"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(NP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(NS).map((s) => ctlHtml(s, 'np')).join('')}
      <p class="note">An ideal line source: the needle's own heat capacity and the contact resistance between needle and soil, which distort the first seconds of a real test, are not modelled. That is the other reason early data are discarded.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(NS));
  const syncs = Object.values(NS).map((sp) => bindCtl(el, sp, 'np', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  const setAll = (o: NSt) => { Object.assign(S, o); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = NP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  let C = readColours();
  const alpha = () => S.k / (S.rc * 1e6), a = () => S.a / 1000;
  const dT = (r: number, t: number) => E.lineSource(S.q, S.k, alpha(), r, t).dT;
  const pt = new Chart(q('.pt'), { h: 250, xf: logTicks, hover: (lt) => { const t = 10 ** lt; return { x: lt, pts: [{ y: dT(a(), t), cls: 'dot1' }], rows: [fmtT(t), `<i>ΔT</i> ${sig(dT(a(), t), 4)} K`] }; } }, q('.pt').nextElementSibling as HTMLElement);

  function update() {
    if (S.t1 > S.t2 / 1.5) { S.t1 = +(S.t2 / 1.5).toPrecision(3); syncs[4](); } // the fit needs a window: the start gives way
    const t1 = S.t1, t2 = S.t2;
    // least-squares line through 60 readings spaced evenly in ln t over the window
    const ts = Array.from({ length: 60 }, (_, i) => t1 * (t2 / t1) ** (i / 59)), xs = ts.map(Math.log), ys = ts.map((t) => dT(a(), t));
    const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
    const slope = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / xs.reduce((s, v) => s + (v - mx) ** 2, 0), icpt = my - slope * mx;
    const kEst = S.q / (4 * Math.PI * slope), err = kEst / S.k - 1, u1 = (a() ** 2) / (4 * alpha() * t1);
    const rView = Math.max(3 * a(), 2 * Math.sqrt(4 * alpha() * t2)), dTmax = dT(a(), t2);
    q('.scene').innerHTML = probeScene(C, (r) => dT(r, t2), a(), rView, dTmax);
    const lt0 = Math.log10(Math.min(t1 / 10, 0.1)), lt1 = Math.log10(t2 * 3), lts = Array.from({ length: 200 }, (_, i) => lt0 + ((lt1 - lt0) * i) / 199);
    const curve = lts.map((v) => [v, dT(a(), 10 ** v)] as [number, number]);
    const ideal = S.q / (4 * Math.PI * S.k), L10 = Math.LN10;
    pt.set({ xd: [lt0, lt1], yd: [0, Math.max(...curve.map(([, y]) => y)) * 1.1], xl: 'time since heating began (s, log scale)', yl: 'needle temperature rise (K)',
      series: [{ pts: [[lt0, ideal * (lt0 * L10) + (dT(a(), t2) - ideal * Math.log(t2))], [lt1, ideal * (lt1 * L10) + (dT(a(), t2) - ideal * Math.log(t2))]], cls: 'sm dash' },
        { pts: curve, cls: 's1' }, { pts: [Math.log10(t1), Math.log10(t2)].map((v) => [v, slope * v * L10 + icpt] as [number, number]), cls: 'sr' }],
      vlines: [{ x: Math.log10(t1), cls: 'cross' }, { x: Math.log10(t2), cls: 'cross' }] });
    q('.key4').innerHTML = [
      ['Conductivity from the slope', `${sig(kEst, 4)}<small>W/(m K)</small>`, true],
      ['Error against the true k', `${err >= 0 ? '+' : '−'}${sig(Math.abs(100 * err), 2)} %`, true],
      ['Slope of ΔT against ln t', `${sig(slope, 4)}<small>K</small>`],
      ['u = a²/(4αt) at the start of the fit', sig(u1, 3)],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Ideal slope q/(4πk)', `${sig(ideal, 4)}<small>K</small>`],
      ['Thermal diffusivity α = k/ρc', `${sig(alpha() * 1e6, 3)}<small>mm²/s</small>`],
      ['Temperature rise at the end of the fit', `${sig(dTmax, 3)}<small>K</small>`],
      ['Heat has reached about √(4αt) =', `${sig(Math.sqrt(4 * alpha() * t2) * 1000, 3)}<small>mm from the needle</small>`],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  update();
  const offTheme = onTheme(() => { C = readColours(); update(); });
  return () => { offTheme(); pt.destroy(); };
};
