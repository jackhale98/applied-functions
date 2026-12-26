/* ==========================================================================
   Sampling and aliasing widget: a sensor tone (sine or square wave) sampled at
   fs, the samples and the slower wave they actually describe, the spectrum
   folding into 0 … fs/2, and a spoked wheel filmed at fs frames per second.
   Numerics: src/numerics/sampling.ts
   ========================================================================== */
import { samplingFns as SA } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const trim = (v: number) => String(Number(v.toPrecision(4)));
const hz = (f: number) => (f >= 1000 ? `${trim(f / 1000)} kHz` : `${trim(f)} Hz`);

const CS: Record<string, CtlSpec> = {
  f: { key: 'f', label: 'Signal frequency', unit: 'Hz', min: 0.1, max: 100000, log: true },
  fs: { key: 'fs', label: 'Sample rate', unit: 'Hz', min: 1, max: 200000, log: true },
  sp: { key: 'sp', label: 'Spokes (or rotor blades)', unit: '', min: 1, max: 12, step: 1 },
};
type St = { f: number; fs: number; wave: string; sp: number };
const PRE: Record<string, St & { label: string }> = {
  bearing: { label: 'Vibration sensor: a 1.2 kHz bearing tone sampled at 1 kHz', f: 1200, fs: 1000, wave: 'sine', sp: 5 },
  adc: { label: 'The filter page’s ADC: 9 kHz noise sampled at 10 kHz lands on the 1 kHz signal', f: 9000, fs: 10000, wave: 'sine', sp: 5 },
  mains: { label: 'Mains hum: 50 Hz picked up by a sensor read 60 times a second', f: 50, fs: 60, wave: 'sine', sp: 5 },
  square: { label: 'A 300 Hz square wave sampled at 1 kHz: its harmonics fold too', f: 300, fs: 1000, wave: 'square', sp: 5 },
  wheel: { label: 'Wagon wheel: 5 spokes at 4.6 rev/s (23 spokes/s) filmed at 24 frames/s', f: 23, fs: 24, wave: 'sine', sp: 5 },
  rotor: { label: 'Helicopter rotor: 5 blades at 4.8 rev/s filmed at 24 frames/s', f: 24, fs: 24, wave: 'sine', sp: 5 },
};

export const mountAliasing: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRE.bearing;
  const S: St = { f: P.num('f', d0.f), fs: P.num('fs', d0.fs), wave: P.str('wave', d0.wave) === 'square' ? 'square' : 'sine', sp: Math.round(P.num('sp', d0.sp)) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>What a camera sees</b> · a wheel whose spokes pass at the signal frequency, photographed at the sample rate (slowed down)</span></figcaption>
        <div class="wheelrow" style="display:flex;gap:12px;align-items:center"><svg class="wheel" viewBox="-110 -110 220 220" style="width:min(42%,190px);flex:none" role="img" aria-label="A spoked wheel as photographed frame by frame"></svg><div class="wtxt" style="flex:1;font-size:15px"></div></div>
        <button type="button" class="ghost wplay" style="margin-top:6px">Pause</button></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>The samples</b> and the wave they actually describe</span>${legend([['sm', 'the real signal'], ['dot1', 'samples'], ['sr dash', 'what the samples describe: every component moved below fₛ/2']])}</figcaption><div style="position:relative"><svg class="chart sat" role="img" aria-label="A signal, its samples, and the slower alias that fits them"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Spectrum</b> · every component folds into 0 … f<sub>s</sub>/2</span>${legend([['sm', 'real frequency'], ['sr', 'where it appears after sampling']])}</figcaption><div style="position:relative"><svg class="chart saf" role="img" aria-label="Spectrum before and after folding"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRE).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${ctlHtml(CS.f, 'sa')}${ctlHtml(CS.fs, 'sa')}
      <div class="c"><label for="sa-w"><span>Waveform</span></label><select id="sa-w"><option value="sine">sine (one tone)</option><option value="square">square wave (odd harmonics)</option></select></div>
      ${ctlHtml(CS.sp, 'sa')}
      <p class="note">Ideal, instantaneous samples. A real ADC also has an anti-aliasing filter in front of it: see the low-pass filter page.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const wSel = q<HTMLSelectElement>('#sa-w'); wSel.value = S.wave;
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(CS));
  const syncs = Object.values(CS).map((sp) => bindCtl(el, sp, 'sa', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'sp' ? Math.round(v) : v; save(); update(); }));
  wSel.addEventListener('change', () => { S.wave = wSel.value; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); syncs.forEach((f) => f()); wSel.value = S.wave; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRE[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ct = new Chart(q('.sat'), { h: 220 }, q('.sat').nextElementSibling as HTMLElement);
  const cf = new Chart(q('.saf'), { h: 200 }, q('.saf').nextElementSibling as HTMLElement);
  // A square-wave sample that lands exactly on a jump takes the midpoint, 0 (DLMF 1.8.11), as the Fourier sum does.
  const sig1 = (t: number, f: number) => { const s = Math.sin(2 * Math.PI * f * t); return S.wave === 'square' ? (Math.abs(s) < 1e-9 ? 0 : Math.sign(s)) : s; };

  // ---- the wheel, advanced one photograph at a time ----
  let frame = 0, raf = 0, last = 0, acc = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const drawWheel = () => {
    const turn = (S.f / S.sp / S.fs) * frame; // revolutions at this photograph
    const a0 = 2 * Math.PI * (turn - Math.floor(turn));
    let g = `<circle r="100" fill="none" stroke="var(--ink)" stroke-width="6"/><circle r="12" fill="var(--ink)"/>`;
    for (let i = 0; i < S.sp; i++) { const a = a0 + (2 * Math.PI * i) / S.sp; g += `<line x1="0" y1="0" x2="${(96 * Math.sin(a)).toFixed(1)}" y2="${(-96 * Math.cos(a)).toFixed(1)}" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>`; }
    q('.wheel').innerHTML = g;
  };
  const stepAnim = (now: number) => {
    acc += now - last; last = now;
    if (acc > 220) { frame++; acc = 0; drawWheel(); }
    raf = requestAnimationFrame(stepAnim);
  };
  const play = () => { if (raf) return; last = performance.now(); raf = requestAnimationFrame(stepAnim); q('.wplay').textContent = 'Pause'; playing = true; };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; q('.wplay').textContent = 'Play'; playing = false; };
  q('.wplay').addEventListener('click', () => (raf ? stop() : play()));

  function update() {
    const a = SA.aliasSigned(S.f, S.fs), af = Math.abs(a), z = SA.nyquistZone(S.f, S.fs);
    // time plot: 14 sample intervals
    const T = 14 / S.fs, n = 1400, ts = Array.from({ length: n + 1 }, (_, i) => (T * i) / n);
    const samples = Array.from({ length: 15 }, (_, k) => k / S.fs);
    const show = S.f / S.fs < 40; // beyond that the real signal is a grey blur
    // the slow wave the samples describe: each component moved to its signed alias (for a square wave, the folded harmonics summed)
    const hs = S.wave === 'square' ? SA.squareAlias(S.f, S.fs) : [{ a, amp: 1 }];
    const aliasWave = (t: number) => hs.reduce((s, h) => s + h.amp * Math.sin(2 * Math.PI * h.a * t), 0);
    ct.set({ xd: [0, T * 1000], yd: S.wave === 'square' ? [-1.7, 1.7] : [-1.3, 1.3], xl: 'time (ms)', series: [...(show ? [{ pts: ts.map((t) => [t * 1000, sig1(t, S.f)] as [number, number]), cls: 'sm' }] : []), { pts: ts.map((t) => [t * 1000, aliasWave(t)] as [number, number]), cls: 'sr dash' }], dots: samples.map((t) => ({ x: t * 1000, y: sig1(t, S.f), cls: 'dot1', r: 4.5 })) });
    // spectrum: stems before (grey) and after folding (red)
    const comps = S.wave === 'square' ? SA.squareHarmonics(S.f, 15) : [{ n: 1, f: S.f, amp: 1 }];
    const fMax = Math.max(S.fs * 1.1, ...comps.map((c) => c.f * 1.05));
    const stems = comps.flatMap((c) => [{ pts: [[c.f, 0], [c.f, c.amp]] as [number, number][], cls: 'sm' }, { pts: [[SA.aliasFolded(c.f, S.fs), 0], [SA.aliasFolded(c.f, S.fs), c.amp]] as [number, number][], cls: 'sr' }]);
    cf.set({ xd: [0, fMax], yd: [0, S.wave === 'square' ? 1.4 : 1.15], xl: 'frequency (Hz)', yl: 'amplitude', series: stems, vlines: [{ x: S.fs / 2, cls: 'cross', label: 'fₛ/2' }, ...(S.fs < fMax ? [{ x: S.fs, cls: 'cross', label: 'fₛ' }] : [])] });
    const edge = Math.abs(af - S.fs / 2) < 1e-9 * S.fs;
    const rps = S.f / S.sp, app = a / S.sp;
    q('.wtxt').innerHTML = `Turning at <b>${sig(rps, 3)} rev/s</b>, filmed at ${sig(S.fs, 3)} frames/s.<br>On film it ${Math.abs(app) < 1e-9 ? '<b>stands still</b>' : `${Math.abs(Math.abs(app) - S.fs / (2 * S.sp)) < 1e-9 * S.fs ? '<b>flickers between two positions</b>: it could be turning either way' : `turns <b>${app < 0 ? 'backwards' : 'forwards'}</b> at <b>${sig(Math.abs(app), 3)} rev/s</b>`}`}.`;
    q('.key4').innerHTML = roHtml([
      ['The samples show', edge ? `nothing: every sample is 0<small> (${hz(S.f)} folds to exactly fₛ/2, where this sine crosses zero at every sample)</small>` : `${hz(af)}<small>${Math.abs(af - S.f) < 1e-9 * S.f ? ' (correct: below fₛ/2)' : ` instead of ${hz(S.f)}`}</small>`, true],
      ['Nyquist zone', `${z.zone}${z.zone > 1 ? (z.inverted ? ' (folded: spectrum reversed)' : ' (shifted down)') : ' (baseband)'}`, true],
      ['Highest frequency the samples can show', hz(S.fs / 2)],
      ['Sample rate needed to see it correctly', `more than ${hz(2 * S.f)}${S.wave === 'square' ? ' for the fundamental; the harmonics need far more' : ''}`],
    ]);
    frame = 0; drawWheel();
  }
  update();
  if (playing) play(); else q('.wplay').textContent = 'Play';
  return () => { stop(); ct.destroy(); cf.destroy(); };
};
