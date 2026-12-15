/* ==========================================================================
   Kaiser-window FIR low-pass designer: from sample rate, band edges and
   attenuation to β, the number of taps, the window, the impulse response and
   the measured frequency response.
   Numerics: src/numerics/kaiser.ts (I₀ from src/numerics/modbessel.ts)
   ========================================================================== */
import { kaiserFns as K } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, ctlHtml, type CtlSpec, legend, sig } from './chart';
import { scopeScene } from './scenes';

const SPEC: Record<string, CtlSpec> = {
  fs: { key: 'fs', label: 'Sample rate', unit: 'Hz', min: 10, max: 1e6, log: true },
  fp: { key: 'fp', label: 'Pass-band edge', unit: 'Hz', min: 0.1, max: 5e5, log: true },
  fst: { key: 'fst', label: 'Stop-band edge', unit: 'Hz', min: 0.1, max: 5e5, log: true },
  A: { key: 'A', label: 'Stop-band attenuation A', unit: 'dB', min: 21, max: 140, step: 1 },
};
type St = { fs: number; fp: number; fst: number; A: number; margin: boolean };
const PRESETS: Record<string, St & { label: string }> = {
  audio: { label: 'Audio, 96 kHz → 48 kHz', fs: 96000, fp: 20000, fst: 24000, A: 100, margin: false },
  vib: { label: 'Vibration sensor, 2 kHz', fs: 2000, fp: 200, fst: 300, A: 60, margin: false },
  ecg: { label: 'ECG at 500 Hz, below the mains', fs: 500, fp: 40, fst: 48, A: 40, margin: false },
};
const fmtHz = (f: number) => (f >= 1000 ? `${sig(f / 1000, 4)} kHz` : `${sig(f, 4)} Hz`);

export const mountKaiserFilter: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = PRESETS.vib;
  const S: St = { fs: P.num('fs', d0.fs), fp: P.num('fp', d0.fp), fst: P.num('fst', d0.fst), A: P.num('A', d0.A), margin: P.str('mg', '0') === '1' };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The signal</b> · a wanted tone with interference above the stop band, before and after the filter</span></figcaption><div class="scope"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Frequency response</b> (dB)</span>${legend([['s1', 'designed filter'], ['sr dash', 'specification']])}</figcaption><div style="position:relative"><svg class="chart fr" role="img" aria-label="Magnitude response of the designed filter in decibels"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Kaiser window and impulse response</b></span>${legend([['sm', 'window w[n]'], ['s1', 'taps h[n] (scaled to peak 1)']])}</figcaption><div style="position:relative"><svg class="chart wn" role="img" aria-label="Kaiser window and the filter taps"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(SPEC).map((s) => ctlHtml(s, 'kf')).join('')}
      <label class="chk"><input type="checkbox" id="kf-mg"> Design for 2 dB more than asked (Kaiser's formulas often fall a little short; check the measured attenuation)</label>
      <p class="note">The stop-band edge must lie above the pass-band edge and below half the sample rate. The same δ = 10<sup>−A/20</sup> applies to the pass-band ripple.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as unknown as T;
  const mg = q<HTMLInputElement>('#kf-mg');
  const save = () => P.set({ fs: S.fs, fp: S.fp, fst: S.fst, A: S.A, mg: S.margin ? '1' : '0' });
  const syncs = Object.values(SPEC).map((sp) => bindCtl(el, sp, 'kf', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = v; save(); update(); }));
  mg.addEventListener('change', () => { S.margin = mg.checked; save(); update(); });
  const setAll = (o: St) => { Object.assign(S, o); mg.checked = S.margin; syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = PRESETS[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });

  let cur: K.Design | null = null;
  const MMAX = 2000;
  const fr = new Chart(q('.fr'), { h: 250, hover: (f) => { if (!cur || f < 0) return null; const a = Math.abs(K.amplitude(cur.h, (2 * Math.PI * f) / S.fs)); return { x: f, rows: [fmtHz(f), `${sig(20 * Math.log10(Math.max(a, 1e-300)), 4)} dB`] }; } }, q('.fr').nextElementSibling as HTMLElement);
  const wn = new Chart(q('.wn'), { h: 210 });

  function update() {
    // A stop-band edge at or below the pass-band edge has no filter: keep a transition of 2 % of fs/2 above the pass band.
    const nyq = S.fs / 2, fp = Math.min(S.fp, nyq * 0.98), fst = Math.min(S.fst > fp ? S.fst : fp + 0.02 * nyq, nyq * 0.999);
    const wp = (2 * Math.PI * fp) / S.fs, ws = (2 * Math.PI * fst) / S.fs, Ad = S.margin ? S.A + 2 : S.A;
    const Mneed = K.kaiserOrder(Ad, ws - wp), M = Math.min(MMAX, Mneed); // past MMAX the page would stall; the readouts say so
    const d = (cur = K.designLowpass(wp, ws, S.A, { beta: K.kaiserBeta(Ad), M }));
    const m = K.measure(d), floor = -Math.max(S.A + 40, 80);
    { // a wanted tone at half the pass-band edge plus interference in the middle of the stop band, filtered sample by sample
      const fw = fp / 2, fi = (fst + nyq) / 2, nShow = Math.max(80, Math.min(600, Math.ceil((3 * S.fs) / fw))), N = M + nShow;
      const x = Array.from({ length: N }, (_, n) => Math.sin((2 * Math.PI * fw * n) / S.fs) + 0.8 * Math.sin((2 * Math.PI * fi * n) / S.fs + 0.7));
      const y = x.map((_, n) => { let acc = 0; for (let k = 0; k <= M && k <= n; k++) acc += d.h[k] * x[n - k]; return acc; });
      q('.scope').innerHTML = scopeScene(x.slice(M), y.slice(M), S.fs, `tone ${fmtHz(fw)}, interference ${fmtHz(fi)}`);
    }
    const N = Math.min(4000, Math.max(800, 8 * M)), fs = Array.from({ length: N + 1 }, (_, i) => (nyq * i) / N);
    fr.set({ xd: [0, nyq], yd: [floor, 5], xl: 'frequency (Hz)', yl: 'dB',
      series: [{ pts: fs.map((f) => [f, Math.max(floor, 20 * Math.log10(Math.max(Math.abs(K.amplitude(d.h, (2 * Math.PI * f) / S.fs)), 1e-300)))] as [number, number]), cls: 's1' },
        { pts: [[fst, -S.A], [nyq, -S.A]], cls: 'sr dash' }],
      vlines: [{ x: fp, cls: 'cross' }, { x: fst, cls: 'cross' }] });
    let peak = 0; for (const v of d.h) peak = Math.max(peak, Math.abs(v));
    wn.set({ xd: [0, M], yd: [-0.3, 1.05], xl: 'tap n', series: [{ pts: Array.from(d.w, (v, n) => [n, v] as [number, number]), cls: 'sm' }, { pts: Array.from(d.h, (v, n) => [n, v / peak] as [number, number]), cls: 's1' }] });
    const ok = m.attenuation >= S.A;
    q('.key4').innerHTML = [
      ['Taps (M + 1)', `${M + 1}${Mneed > M ? `<small>capped; the formula asks for ${Mneed + 1}</small>` : ''}`, true],
      ['Shape parameter β', sig(d.beta, 4)],
      ['Measured attenuation', `${sig(m.attenuation, 4)}<small>dB ${ok ? '✓' : `(${sig(S.A - m.attenuation, 2)} dB short)`}</small>`],
      ['Delay (M/2 samples)', `${sig(M / 2 / S.fs * 1000, 3)}<small>ms</small>`],
    ].map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    q('.rest').innerHTML = [
      ['Pass-band ripple', `±${sig(m.passDb, 3)}<small>dB (δ<sub>p</sub> = ${sig(m.passRipple, 3)})</small>`],
      ['Target ripple δ = 10<sup>−A/20</sup>', sig(10 ** (-S.A / 20), 3)],
      ['Cut-off of the ideal filter (ω<sub>p</sub> + ω<sub>s</sub>)/2', fmtHz((fp + fst) / 2)],
      ['Transition width', fmtHz(fst - fp)],
      ['Edges as used', `${fmtHz(fp)} – ${fmtHz(fst)}${fp !== S.fp || fst !== S.fst ? ' <small>(adjusted: the stop-band edge must lie above the pass-band edge, and both below fs/2)</small>' : ''}`],
    ].map(([k, v]) => `<div class="ro"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  setAll({ ...S });
  return () => { fr.destroy(); wn.destroy(); };
};
