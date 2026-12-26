/* ==========================================================================
   Bode-plot widget.
   • Servo: a robot joint under proportional position control, L = K/(s(τ_m s+1)(τ_e s+1)):
     gain and phase with asymptotes, gain and phase margins, and the joint itself
     swinging to a step command.
   • Resonance: ω_n²/(s² + 2ζω_n s + ω_n²): the peak, and a mass on a spring mount driven by a force.
   Numerics: src/numerics/bode.ts
   ========================================================================== */
import { bodeFns as BD } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 14) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;
const lt = (v: number) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`);
const D = Math.PI / 180;

const CS: Record<string, CtlSpec> = {
  K: { key: 'K', label: 'Loop gain K', unit: '1/s', min: 0.5, max: 200, log: true },
  tm: { key: 'tm', label: 'Mechanical time constant τₘ', unit: 's', min: 0.005, max: 2, log: true },
  te: { key: 'te', label: 'Electrical / amplifier time constant τₑ', unit: 's', min: 0.0005, max: 0.2, log: true },
  fn: { key: 'fn', label: 'Natural frequency fₙ', unit: 'Hz', min: 0.1, max: 50000, log: true },
  z: { key: 'z', label: 'Damping ratio ζ', unit: '', min: 0.005, max: 2, log: true },
  fd: { key: 'fd', label: 'Shaking frequency (for the drawing)', unit: 'Hz', min: 0.01, max: 500000, log: true },
};
type St = { mode: string; K: number; tm: number; te: number; fn: number; z: number; fd: number };
const PRE: Record<string, St & { label: string }> = {
  calm: { label: 'Robot joint, K = 5: 63° phase margin, a clean step', mode: 'servo', K: 5, tm: 0.1, te: 0.01, fn: 50, z: 0.05, fd: 50 },
  brisk: { label: 'Same joint, K = 10: faster, 47° margin, 21 % overshoot', mode: 'servo', K: 10, tm: 0.1, te: 0.01, fn: 50, z: 0.05, fd: 50 },
  ringy: { label: 'K = 20: 32° margin, rings', mode: 'servo', K: 20, tm: 0.1, te: 0.01, fn: 50, z: 0.05, fd: 50 },
  mount: { label: 'Resonance: a lightly damped mount, ζ = 0.05, peaks at 10× the input', mode: 'res', K: 5, tm: 0.1, te: 0.01, fn: 50, z: 0.05, fd: 49.9 },
  damped: { label: 'Resonance: ζ = 0.75, no peak (flat to near fₙ)', mode: 'res', K: 5, tm: 0.1, te: 0.01, fn: 50, z: 0.75, fd: 50 },
};

export const mountBode: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRE.brisk;
  const S: St = { mode: P.str('mode', d0.mode) === 'res' ? 'res' : 'servo', K: P.num('K', d0.K), tm: P.num('tm', d0.tm), te: P.num('te', d0.te), fn: P.num('fn', d0.fn), z: P.num('z', d0.z), fd: P.num('fd', d0.fd) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span class="cap"></span></figcaption><div class="scene"></div><button type="button" class="ghost again" style="margin-top:6px">Step again</button></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Gain</b> (dB) and <b>phase</b> against frequency</span>${legend([['s1', 'exact'], ['sm dash', 'straight-line asymptotes'], ['sr', 'margins / peak']])}</figcaption><div style="position:relative"><svg class="chart bgm" role="img" aria-label="Bode magnitude plot"></svg><div class="tip"></div></div><div style="position:relative;margin-top:6px"><svg class="chart bgp" role="img" aria-label="Bode phase plot"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig sfig" style="margin-top:18px"><figcaption><span><b>Closed-loop step response</b></span>${legend([['s1', 'joint angle'], ['sm dash', 'command']])}</figcaption><div style="position:relative"><svg class="chart bst" role="img" aria-label="Closed-loop step response"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRE).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="bd-mode"><span>System</span></label><select id="bd-mode"><option value="servo">Position servo (robot joint) under P control</option><option value="res">Second-order resonance</option></select></div>
      <div class="m-servo">${ctlHtml(CS.K, 'bd')}${ctlHtml(CS.tm, 'bd')}${ctlHtml(CS.te, 'bd')}</div>
      <div class="m-res">${ctlHtml(CS.fn, 'bd')}${ctlHtml(CS.z, 'bd')}${ctlHtml(CS.fd, 'bd')}</div>
      <p class="note">Linear models: no saturation, friction or backlash. Frequencies on the charts are in rad/s.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#bd-mode'); mSel.value = S.mode;
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(CS));
  const syncs = Object.values(CS).map((sp) => bindCtl(el, sp, 'bd', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  mSel.addEventListener('change', () => { S.mode = mSel.value; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); mSel.value = S.mode; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRE[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const cm = new Chart(q('.bgm'), { h: 210, xf: lt }, q('.bgm').nextElementSibling as HTMLElement);
  const cp = new Chart(q('.bgp'), { h: 170, xf: lt }, q('.bgp').nextElementSibling as HTMLElement);
  const cs = new Chart(q('.bst'), { h: 190 }, q('.bst').nextElementSibling as HTMLElement);

  // ---- the joint, animated through the step response ----
  let raf = 0, t0 = 0, step: { t: number[]; y: number[] } | null = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const joint = (ang: number) => {
    const W = 560, H = 200, cx = 150, cy = 170, Lr = 120, cmd = 60 * D;
    const arm = (a: number, col: string, wdt: number, dash = '') => `<line x1="${cx}" y1="${cy}" x2="${(cx + Lr * Math.cos(a)).toFixed(1)}" y2="${(cy - Lr * Math.sin(a)).toFixed(1)}" stroke="${col}" stroke-width="${wdt}" stroke-linecap="round" ${dash}/>`;
    let g = `<rect x="${cx - 40}" y="${cy}" width="80" height="22" rx="3" fill="var(--mute)" fill-opacity="0.3"/>`;
    g += arm(cmd, 'var(--mute)', 3, 'stroke-dasharray="6 5"') + arm(ang, 'var(--blue)', 12) + `<circle cx="${cx}" cy="${cy}" r="14" fill="var(--ink)"/>`;
    g += `<circle cx="${(cx + Lr * Math.cos(ang)).toFixed(1)}" cy="${(cy - Lr * Math.sin(ang)).toFixed(1)}" r="8" fill="var(--red)"/>`;
    g += txt(300, 60, `command 60°`, 'start', 'var(--mute)', 15) + txt(300, 90, `joint ${sig(ang / D, 3)}°`, 'start', 'var(--blue)', 18);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-width:560px" role="img" aria-label="A robot joint following a 60 degree step command">${g}</svg>`;
  };
  const animate = () => {
    cancelAnimationFrame(raf);
    if (!step || S.mode !== 'servo') return;
    const s = step, tEnd = s.t[s.t.length - 1];
    if (reduce) { q('.scene').innerHTML = joint(60 * D * s.y[s.y.length - 1]); return; }
    t0 = performance.now();
    const fr = (now: number) => {
      const tt = Math.min(tEnd, ((now - t0) / 1000) * (tEnd / 2.5)); // the whole response in 2.5 s
      const i = Math.max(0, Math.min(s.t.length - 1, Math.round((tt / tEnd) * (s.t.length - 1)))); // the first frame can carry a time just before t0
      q('.scene').innerHTML = joint(60 * D * s.y[i]);
      if (tt < tEnd) raf = requestAnimationFrame(fr);
    };
    raf = requestAnimationFrame(fr);
  };
  q('.again').addEventListener('click', animate);

  const mount = (amp: number, phase: number) => {
    const W = 560, H = 200, bx = 150, base = 175, u = Math.min(12, 60 / amp), m = u * amp, ph = phase;
    let g = `<rect x="${bx - 70}" y="${base}" width="140" height="14" fill="var(--mute)" fill-opacity="0.5"/>`;
    g += `<path d="M${bx},${base} ${Array.from({ length: 9 }, (_, i) => `L${bx + (i % 2 ? 14 : -14)},${base - 12 - i * 9}`).join(' ')} L${bx},${base - 96}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    g += `<rect x="${bx - 40}" y="${base - 146}" width="80" height="50" rx="4" fill="var(--blue)" fill-opacity="0.35" stroke="var(--blue)"/>`;
    g += `<line x1="${bx + 95}" x2="${bx + 95}" y1="${base + 7 - Math.max(1, u)}" y2="${base + 7 + Math.max(1, u)}" stroke="var(--mute)" stroke-width="6"/>` + txt(bx + 110, base + 12, 'force: ±1 static deflection', 'start', 'var(--mute)', 14);
    g += `<line x1="${bx + 95}" x2="${bx + 95}" y1="${base - 121 - m}" y2="${base - 121 + m}" stroke="var(--blue)" stroke-width="6"/>` + txt(bx + 110, base - 116, `mass: ±${sig(amp, 3)}, lagging ${sig(-ph, 3)}°`, 'start', 'var(--blue)', 15);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;max-width:560px" role="img" aria-label="A mass on a spring mount, driven by an oscillating force">${g}</svg>`;
  };

  function update() {
    cancelAnimationFrame(raf);
    (q('.m-servo') as HTMLElement).hidden = S.mode !== 'servo';
    (q('.m-res') as HTMLElement).hidden = S.mode === 'servo';
    (q('.sfig') as HTMLElement).hidden = S.mode !== 'servo';
    (q('.again') as HTMLElement).hidden = S.mode !== 'servo';
    if (S.mode === 'servo') return updateServo();
    updateRes();
  }
  function updateServo() {
    const sv = { K: S.K, tm: S.tm, te: S.te }, mg = BD.servoMargins(sv), stable = BD.servoStable(sv);
    q('.cap').innerHTML = '<b>The joint</b> · commanded to 60°, following the closed-loop step response (slowed to 2.5 s)';
    const lw0 = Math.log10(Math.min(0.1 / S.tm, 0.1 / S.te, 0.3 * mg.wgc)), lw1 = Math.log10(Math.max(30 / S.te, 30 / S.tm, 3 * mg.wgc, 3 * mg.wpc)), lws = Array.from({ length: 300 }, (_, i) => lw0 + ((lw1 - lw0) * i) / 299);
    const mag = lws.map((lw) => [lw, 20 * Math.log10(BD.servoL(sv, 10 ** lw).mag)] as [number, number]);
    const yTop = Math.max(...mag.map((p) => p[1])) + 5, yBot = Math.max(-100, Math.min(...mag.map((p) => p[1])) - 5);
    cm.set({ xd: [lw0, lw1], yd: [yBot, yTop], xl: 'ω (rad/s)', yl: '|L| (dB)', series: [{ pts: lws.map((lw) => [lw, BD.servoAsymptoteDb(sv, 10 ** lw)] as [number, number]), cls: 'sm dash' }, { pts: [[lw0, 0], [lw1, 0]], cls: 'sm' }, { pts: mag, cls: 's1' }, { pts: [[Math.log10(mg.wpc), 0], [Math.log10(mg.wpc), -mg.gmDb]], cls: 'sr' }], vlines: [{ x: Math.log10(mg.wgc), cls: 'cross', label: '|L| = 1' }, { x: Math.log10(mg.wpc), cls: 'cross', label: '−180°' }] });
    cp.set({ xd: [lw0, lw1], yd: [-270, -90], xl: 'ω (rad/s)', yl: '∠L (°)', series: [{ pts: [[lw0, -180], [lw1, -180]], cls: 'sm' }, { pts: lws.map((lw) => [lw, BD.servoL(sv, 10 ** lw).phase] as [number, number]), cls: 's1' }, { pts: [[Math.log10(mg.wgc), -180], [Math.log10(mg.wgc), -180 + mg.pm]], cls: 'sr' }], vlines: [{ x: Math.log10(mg.wgc), cls: 'cross' }, { x: Math.log10(mg.wpc), cls: 'cross' }] });
    const edge = Math.abs(S.K / ((S.tm + S.te) / (S.tm * S.te)) - 1) < 1e-9; // exactly at the limit: a steady oscillation
    const tEnd = Math.min(60, stable && !edge ? Math.max(8 / mg.wgc, 10 * S.te) : (2 * Math.PI * 5) / mg.wgc); // about five swings when it does not settle
    step = BD.servoStep(sv, tEnd, 4000);
    const over = Math.max(...step.y) - 1;
    step.y = step.y.map((v) => Math.max(-3, Math.min(3, v))); // an unstable joint swings to its stops
    cs.set({ xd: [0, tEnd], yd: [stable && !edge ? 0 : Math.max(-1, Math.min(0, ...step.y)), Math.max(1.6, Math.min(3, Math.max(...step.y) * 1.1))], xl: 'time (s)', series: [{ pts: [[0, 1], [tEnd, 1]], cls: 'sm dash' }, { pts: step.t.map((t, i) => [t, Math.max(-1, Math.min(3, step!.y[i]))] as [number, number]), cls: 's1' }] });
    q('.key4').innerHTML = roHtml([
      ['Phase margin', edge ? '0°: on the limit' : stable ? `${sig(mg.pm, 3)}°` : 'negative: unstable', true],
      ['Gain margin', `${sig(mg.gmDb, 3)} dB<small> (gain could rise ${sig(mg.gm, 3)}×)</small>`, true],
      ['Step overshoot', edge ? 'swings for ever' : stable ? `${sig(100 * Math.max(0, over), 3)} %` : 'grows without bound'],
      ['Gain crossover (|L| = 1)', `${sig(mg.wgc, 3)} rad/s (${sig(mg.wgc / (2 * Math.PI), 3)} Hz)`],
    ]);
    q('.rest').innerHTML = roHtml([
      ['Phase crossover (−180°) = 1/√(τₘτₑ)', `${sig(mg.wpc, 4)} rad/s`],
      ['Corner frequencies 1/τₘ, 1/τₑ', `${sig(1 / S.tm, 3)} and ${sig(1 / S.te, 3)} rad/s`],
      ['Gain at which it goes unstable', `K = ${sig((S.tm + S.te) / (S.tm * S.te), 4)} 1/s`],
      ['Rule of thumb ζ ≈ PM/100', stable ? `ζ ≈ ${sig(mg.pm / 100, 2)}` : '—'],
    ]);
    animate();
  }
  function updateRes() {
    const wn = 2 * Math.PI * S.fn, pk = BD.resonancePeak(wn, S.z);
    q('.cap').innerHTML = '<b>A machine on a spring mount</b> · driven by an oscillating force of fixed size at the chosen frequency; the bar beside the floor is the deflection that force would give if it were steady. (An out-of-balance rotor pushes harder the faster it turns: multiply by (f/fₙ)²)';
    const lw0 = Math.log10(wn) - 2, lw1 = Math.log10(wn) + 2, lws = Array.from({ length: 400 }, (_, i) => lw0 + ((lw1 - lw0) * i) / 399);
    const asym = (w: number) => (w < wn ? 0 : -40 * Math.log10(w / wn));
    const mags = lws.map((lw) => [lw, 20 * Math.log10(BD.resonance(wn, S.z, 10 ** lw).mag)] as [number, number]);
    cm.set({ xd: [lw0, lw1], yd: [-80, Math.max(10, ...mags.map((m) => m[1])) + 5], xl: 'ω (rad/s)', yl: '|G| (dB)', series: [{ pts: lws.map((lw) => [lw, asym(10 ** lw)] as [number, number]), cls: 'sm dash' }, { pts: mags, cls: 's1' }], dots: pk ? [{ x: Math.log10(pk.wr), y: 20 * Math.log10(pk.Mr), cls: 'dotr', r: 4.5 }] : [], vlines: [{ x: Math.log10(wn), cls: 'cross', label: 'ωₙ' }, { x: Math.log10(2 * Math.PI * S.fd), cls: 'cross' }] });
    cp.set({ xd: [lw0, lw1], yd: [-180, 0], xl: 'ω (rad/s)', yl: '∠G (°)', series: [{ pts: lws.map((lw) => [lw, BD.resonance(wn, S.z, 10 ** lw).phase] as [number, number]), cls: 's1' }], vlines: [{ x: Math.log10(wn), cls: 'cross' }] });
    const r = BD.resonance(wn, S.z, 2 * Math.PI * S.fd);
    q('.scene').innerHTML = mount(r.mag, r.phase);
    q('.key4').innerHTML = roHtml([
      ['Resonance peak', pk ? `${sig(pk.Mr, 3)}× <small>(${sig(20 * Math.log10(pk.Mr), 3)} dB) at ${sig(pk.wr / (2 * Math.PI), 4)} Hz</small>` : 'none (ζ ≥ 1/√2 ≈ 0.7071)', true],
      ['At the forcing frequency', `${sig(r.mag, 3)}×, lagging ${sig(-r.phase, 3)}°`, true],
      ['Phase at fₙ', '−90° exactly, for any ζ'],
      ['High-frequency roll-off', '−40 dB per decade'],
    ]);
    q('.rest').innerHTML = '';
  }
  update();
  return () => { cancelAnimationFrame(raf); cm.destroy(); cp.destroy(); cs.destroy(); };
};
