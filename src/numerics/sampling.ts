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

/** Apparent rotation of a wheel with `spokes` identical spokes turning at `rps` rev/s, filmed at `fps` frames/s (rev/s; negative = backwards). */
export function apparentWheel(rps: number, spokes: number, fps: number): number {
  return aliasSigned(rps * spokes, fps) / spokes;
}
