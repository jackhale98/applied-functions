/* ==========================================================================
   Pipe friction: the Colebrook–White friction factor solved exactly with
   Wright's ω (Lambert W), on a Moody chart, with the pressure drop it gives.
   Numerics: src/numerics/colebrook.ts
   ========================================================================== */
import { colebrookFns as Cb } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';

const SPEC: Record<string, CtlSpec> = {
  D: { key: 'D', label: 'Inside diameter D', unit: 'mm', min: 1, max: 2000, log: true },
  v: { key: 'v', label: 'Mean velocity v', unit: 'm/s', min: 0.001, max: 50, log: true },
  L: { key: 'L', label: 'Length L', unit: 'm', min: 0.1, max: 10000, log: true },
  e: { key: 'e', label: 'Wall roughness ε', unit: 'mm', min: 0.0001, max: 10, log: true, zero: true },
};
// absolute roughness: Hydraulic Institute table (new, clean pipe)
const WALLS: [string, string, number][] = [['drawn', 'Drawn tubing, plastic', 0.0015], ['steel', 'Commercial steel', 0.0457], ['galv', 'Galvanized iron', 0.152], ['cast', 'Cast iron, uncoated', 0.26], ['conc', 'Concrete (rough end)', 3.05]];
// kinematic viscosity and density near 20 °C
const FLUIDS: Record<string, { name: string; nu: number; rho: number }> = {
  water: { name: 'Water, 20 °C', nu: 1.0e-6, rho: 998 },
  air: { name: 'Air, 20 °C, 1 atm', nu: 1.5e-5, rho: 1.2 },
  oil: { name: 'Hydraulic oil (ISO VG 46, 40 °C)', nu: 4.6e-5, rho: 870 },
};
type St = { fl: string; D: number; v: number; L: number; e: number };
const PRESETS: Record<string, St & { label: string }> = {
  main: { label: 'Water main, 150 mm steel', fl: 'water', D: 154, v: 1.5, L: 100, e: 0.0457 },
  copper: { label: 'Copper tube in a house, 15 mm', fl: 'water', D: 13.6, v: 1, L: 10, e: 0.0015 },
  duct: { label: 'Air in a galvanized duct, 300 mm', fl: 'air', D: 300, v: 8, L: 20, e: 0.152 },
};

/** A pipe drawn in section: rough walls, flow arrows, and a gauge at each end reading the pressure drop. */
function pipeScene(f: number, dp: number, Re: number, epsD: number, regime: string): string {
  const W = 640, H = 210, x0 = 40, x1 = W - 40, yt = 70, yb = 150, cy = (yt + yb) / 2;
  const bumps = Math.min(14, 3 + 60 * Math.sqrt(epsD)); // drawn roughness, exaggerated
  const wall = (y: number, dir: number) => { let d = `M${x0},${y}`; for (let x = x0; x <= x1; x += 8) d += ` L${x + 4},${y + dir * ((x * 7919) % 13 / 13) * bumps} L${x + 8},${y}`; return `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`; };
  let g = `<rect x="${x0}" y="${yt - 18}" width="${x1 - x0}" height="18" fill="var(--panel)"/><rect x="${x0}" y="${yb}" width="${x1 - x0}" height="18" fill="var(--panel)"/>`;
  g += wall(yt, 1) + wall(yb, -1);
  const turb = regime !== 'laminar';
  for (let i = 0; i < 7; i++) {
    const y = yt + ((yb - yt) * (i + 1)) / 8, s = (y - cy) / ((yb - yt) / 2), len = turb ? 60 * (1 - Math.abs(s) ** 7) : 60 * (1 - s * s);
    g += `<line x1="${200}" x2="${200 + len - 6}" y1="${y}" y2="${y}" stroke="var(--blue)" stroke-width="2"/><path d="M${200 + len},${y} l-8,-4 v8 z" fill="var(--blue)"/>`;
  }
  const gauge = (x: number, label: string) => `<line x1="${x}" x2="${x}" y1="${yt - 18}" y2="${yt - 34}" stroke="var(--ink)" stroke-width="2"/><circle cx="${x}" cy="${yt - 50}" r="16" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5"/><line x1="${x}" x2="${x + 9}" y1="${yt - 50}" y2="${yt - 58}" stroke="var(--red)" stroke-width="2"/><text x="${x + 24}" y="${yt - 46}" fill="var(--ink)" font-size="15" font-family="var(--sans)">${label}</text>`;
  g += gauge(x0 + 40, 'p₁') + gauge(x1 - 110, `p₂ = p₁ − ${dp >= 1e5 ? `${sig(dp / 1e5, 3)} bar` : dp >= 1e3 ? `${sig(dp / 1e3, 3)} kPa` : `${sig(dp, 3)} Pa`}`);
  g += `<text x="${x0}" y="${H - 12}" fill="var(--mute)" font-size="14" font-family="var(--sans)">Re = ${sig(Re, 3)} (${regime}) · f = ${sig(f, 4)} · velocity profile ${regime === 'transitional' ? 'unsettled (transitional)' : turb ? 'flat (turbulent)' : 'parabolic (laminar)'}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The pipe with its rough wall, the flow, and gauges showing the pressure drop" style="display:block">${g}</svg>`;
}

export const mountPipeFriction: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.main;
  const S: St = { fl: P.str('fl', d0.fl), D: P.num('D', d0.D), v: P.num('v', d0.v), L: P.num('L', d0.L), e: P.num('e', d0.e) };
  if (!FLUIDS[S.fl]) S.fl = 'water';
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The pipe</b> · roughness drawn exaggerated</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Moody chart</b> · Colebrook solved exactly, f against Re</span>${legend([['s1', 'this pipe\'s ε/D'], ['sm', 'other ε/D'], ['sm dash', 'laminar 64/Re'], ['dotr', 'operating point']])}</figcaption><div style="position:relative"><svg class="chart md" role="img" aria-label="Moody chart with this pipe's curve and operating point"></svg><div class="tip"></div></div></figure>
      <p class="warn rgh" hidden></p>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="pf-fl"><span>Fluid</span></label><select id="pf-fl">${Object.entries(FLUIDS).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join('')}</select></div>
      <div class="c"><label for="pf-wall"><span>Wall</span></label><select id="pf-wall"><option value="">Custom ε below</option>${WALLS.map(([k, n, e]) => `<option value="${k}">${n} (ε = ${e} mm)</option>`).join('')}</select></div>
      ${['e', 'D', 'v', 'L'].map((k) => ctlHtml(SPEC[k], 'pf')).join('')}
      <p class="note">Colebrook–White is fitted to turbulent flow (Re above about 4000). Below 2300 the flow is laminar (f = 64/Re); between, it is uncertain and may switch.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const fSel = q<HTMLSelectElement>('#pf-fl'), wSel = q<HTMLSelectElement>('#pf-wall');
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(SPEC));
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'pf', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; if (sp.key === 'e') showWall(); save(); update(); }));
  const showWall = () => { const w = WALLS.find(([, , e]) => Math.abs(e - S.e) < 1e-9); wSel.value = w ? w[0] : ''; fSel.value = S.fl; };
  fSel.addEventListener('change', () => { S.fl = fSel.value; save(); update(); });
  wSel.addEventListener('change', () => { const w = WALLS.find(([k]) => k === wSel.value); if (w) { S.e = w[2]; syncs.forEach((f) => f()); save(); update(); } });
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); showWall(); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  const fOf = (Re: number, rr: number) => (Re < 2300 ? Cb.laminar(Re) : Cb.colebrook(Re, rr));
  const md = new Chart(q('.md'), {
    h: 280, ylog: true,
    xf: (v) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`),
        hover: (lr) => { const Re = 10 ** lr, rr = S.e / S.D, f = fOf(Re, rr); return { x: lr, pts: [{ y: f, cls: 'dot1' }], rows: [`Re = ${sig(Re, 3)}`, `<i>f</i> ${sig(f, 4)}${Re >= 2300 && Re < 4000 ? ' (transitional)' : ''}`] }; },
  }, q('.md').nextElementSibling as HTMLElement);

  function update() {
    const fl = FLUIDS[S.fl], D = S.D / 1000, Re = (S.v * D) / fl.nu, rr = S.e / S.D, reg = Cb.regime(Re), wild = rr > 0.2, f = wild ? NaN : fOf(Re, rr);
    q('.rgh').hidden = rr <= 0.05;
    q('.rgh').textContent = wild ? `ε/D = ${sig(rr, 2)}: the bumps fill the pipe, so a friction factor for a rough wall means nothing here.` : `ε/D = ${sig(rr, 2)} is beyond 0.05, the roughest pipe Colebrook–White is fitted to. Take the figures as a guide only.`;
    const dp = Cb.pressureDrop(f, S.L, D, fl.rho, S.v), Q = (S.v * Math.PI * D * D) / 4;
    q('.scene').innerHTML = pipeScene(f, dp, Re, rr, reg);
    const lr = Array.from({ length: 161 }, (_, i) => 3 + (5 * i) / 160);
    const fam = [0, 1e-5, 1e-4, 1e-3, 1e-2, 5e-2].map((r) => ({ pts: lr.filter((v) => v >= Math.log10(2300)).map((v) => [v, Cb.colebrook(10 ** v, r)] as [number, number]), cls: 'sm thin' }));
    md.set({ xd: [3, 8], yd: [0.006, 0.1], xl: 'Reynolds number Re = vD/ν', yl: 'friction factor f',
      series: [...fam, { pts: lr.filter((v) => v <= Math.log10(4000)).map((v) => [v, 64 / 10 ** v] as [number, number]), cls: 'sm dash' },
        ...(wild ? [] : [{ pts: lr.filter((v) => v >= Math.log10(2300)).map((v) => [v, Cb.colebrook(10 ** v, rr)] as [number, number]), cls: 's1' }])],
      texts: [...([[1e-5, '10⁻⁵'], [1e-4, '10⁻⁴'], [1e-3, '0.001'], [1e-2, '0.01'], [5e-2, 'ε/D = 0.05']] as [number, string][]).map(([r, s]) => ({ x: 7.96, y: Cb.colebrook(1e8, r) * 1.05, s, anchor: 'end' as const })), { x: 6.6, y: Cb.colebrook(10 ** 6.6, 0) * 0.86, s: 'smooth', anchor: 'end' as const }],
      dots: Re >= 1000 && Re <= 1e8 ? [{ x: Math.log10(Re), y: f, cls: 'dotr' }] : [] });
    const h = Cb.haaland(Re, rr), sj = Cb.swameeJain(Re, rr), pct = (a: number) => `${a >= f ? '+' : '−'}${sig(Math.abs(100 * (a / f - 1)), 2)} %`;
    const fmtP = (p: number) => (p >= 1e5 ? `${sig(p / 1e5, 3)}<small>bar</small>` : p >= 1e3 ? `${sig(p / 1e3, 3)}<small>kPa</small>` : `${sig(p, 3)}<small>Pa</small>`);
    q('.key4').innerHTML = [
      ['Friction factor f', `${sig(f, 4)}${reg === 'laminar' ? ' <small>(64/Re)</small>' : reg === 'transitional' ? ' <small>(uncertain here)</small>' : ''}`, true],
      ['Pressure drop', `${fmtP(dp)}${reg === 'transitional' ? ' <small>(uncertain)</small>' : ''}`, true],
      ['Reynolds number', `${sig(Re, 3)} <small>${reg}</small>`],
      ['Relative roughness ε/D', sig(rr, 3)],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Haaland (explicit)', reg === 'laminar' ? '—' : `${sig(h, 4)} (${pct(h)})`],
      ['Swamee–Jain (explicit)', reg === 'laminar' ? '—' : `${sig(sj, 4)} (${pct(sj)})`],
      ['Head loss Δp/ρg', `${sig(dp / (fl.rho * 9.81), 3)}<small>m</small>`],
      ['Flow rate', Q >= 1e-3 ? `${sig(Q * 1000, 3)}<small>L/s</small>` : `${sig(Q * 6e4, 3)}<small>L/min</small>`],
      ['Hydraulic power (before pump efficiency)', `${sig(dp * Q, 3)}<small>W</small>`],
      ['Fully rough limit (Re → ∞)', rr > 0 ? sig(1 / (2 * Math.log10(3.7 / rr)) ** 2, 4) : '— (smooth)'],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  showWall(); update();
  return () => md.destroy();
};
