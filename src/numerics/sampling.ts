/* ==========================================================================
   Sampling and aliasing.
   Samples taken every 1/fs cannot tell f from f + k·fs (any integer k), nor
   f from k·fs − f: cos(2π(f + k fs) n/fs) = cos(2π f n/fs + 2πkn).
   So every input frequency lands somewhere in 0 … fs/2 (the first Nyquist
   zone), folding back and forth like a paper strip creased at multiples
   of fs/2. For a rotating pattern the sign matters too: the apparent rate
   lies in (−fs/2, fs/2], and a negative value means backwards (the
   wagon-wheel effect).
   ========================================================================== */

/** Signed alias in (−fs/2, fs/2]: the frequency the samples actually show, with its direction. */
export function aliasSigned(f: number, fs: number): number {
  let a = f - fs * Math.round(f / fs);
  if (a <= -fs / 2) a += fs;
  return a;
}
/** Folded alias in [0, fs/2]: where a real signal at f appears in the spectrum of the samples. */
export const aliasFolded = (f: number, fs: number) => Math.abs(aliasSigned(f, fs));
/** Nyquist zone (1 = baseband 0 … fs/2, 2 = fs/2 … fs, …) and whether the spectrum is inverted there. */
export function nyquistZone(f: number, fs: number): { zone: number; inverted: boolean } {
  const zone = Math.floor(f / (fs / 2)) + 1;
  return { zone, inverted: zone % 2 === 0 };
}

/** Odd harmonics of a square wave of fundamental f and peak 1: frequency n·f, amplitude 4/(πn). */
export function squareHarmonics(f: number, nmax: number): { n: number; f: number; amp: number }[] {
  const out: { n: number; f: number; amp: number }[] = [];
  for (let n = 1; n <= nmax; n += 2) out.push({ n, f: n * f, amp: 4 / (Math.PI * n) });
  return out;
}

/**
 * The tones between 0 and fs/2 that the samples of a square wave of frequency f describe (signed as sines).
 * When f/fs = p/q in lowest terms the samples repeat every q, and a discrete sine transform gives the tones exactly:
 * infinitely many harmonics fold on to each. Otherwise the first 100 odd harmonics are folded one by one.
 * A tone at exactly fs/2 is zero at every sample, so the samples say nothing about it and it is left out.
 */
export function squareAlias(f: number, fs: number): { a: number; amp: number }[] {
  let q = 0;
  for (let n = 1; n <= 1000 && !q; n++) if (Math.abs((f / fs) * n - Math.round((f / fs) * n)) < 1e-9 * n) q = n;
  if (!q) return squareHarmonics(f, 199).map((h) => ({ a: aliasSigned(h.f, fs), amp: h.amp }));
  const p = Math.round((f / fs) * q), x = Array.from({ length: q }, (_, k) => { const m = (2 * ((k * p) % q)) / q; return m === 0 || m === 1 ? 0 : m < 1 ? 1 : -1; });
  const out: { a: number; amp: number }[] = [];
  for (let m = 1; 2 * m < q; m++) {
    let b = 0;
    for (let k = 0; k < q; k++) b += x[k] * Math.sin((2 * Math.PI * ((m * k) % q)) / q);
    if (Math.abs(b) > 1e-9 * q) out.push({ a: (m * fs) / q, amp: (2 * b) / q });
  }
  return out;
}

/** Apparent rotation of a wheel with `spokes` identical spokes turning at `rps` rev/s, filmed at `fps` frames/s (rev/s; negative = backwards). */
export function apparentWheel(rps: number, spokes: number, fps: number): number {
  return aliasSigned(rps * spokes, fps) / spokes;
}
