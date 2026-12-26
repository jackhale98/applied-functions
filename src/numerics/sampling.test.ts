import { describe, expect, it } from 'vitest';
import * as S from './sampling';

describe('aliasing', () => {
  it('the samples of f and of its alias are identical (sin with the signed alias, cos with the folded one)', () => {
    for (const [f, fs] of [[1200, 1000], [50, 60], [0.9, 1], [7777, 1000], [333, 1000]]) {
      const a = S.aliasSigned(f, fs), af = S.aliasFolded(f, fs);
      expect(Math.abs(a)).toBeLessThanOrEqual(fs / 2);
      for (let n = 0; n < 50; n++) {
        expect(Math.sin((2 * Math.PI * f * n) / fs)).toBeCloseTo(Math.sin((2 * Math.PI * a * n) / fs), 9);
        expect(Math.cos((2 * Math.PI * f * n) / fs)).toBeCloseTo(Math.cos((2 * Math.PI * af * n) / fs), 9);
      }
    }
  });
  it('page numbers: a 1.2 kHz bearing tone sampled at 1 kHz shows at 200 Hz; 50 Hz mains sampled at 60 Hz shows at 10 Hz; 9 kHz at 10 kHz lands on 1 kHz', () => {
    expect(S.aliasFolded(1200, 1000)).toBeCloseTo(200, 9);
    expect(S.aliasFolded(50, 60)).toBeCloseTo(10, 9);
    expect(S.aliasFolded(9000, 10000)).toBeCloseTo(1000, 9);
    expect(S.nyquistZone(1200, 1000)).toEqual({ zone: 3, inverted: false });
    expect(S.nyquistZone(9000, 10000)).toEqual({ zone: 2, inverted: true });
  });
  it('wagon wheel: 5 spokes at 4.6 rev/s filmed at 24 fps appear to turn backwards at 0.2 rev/s; at 4.8 rev/s they stand still', () => {
    expect(S.apparentWheel(4.6, 5, 24)).toBeCloseTo(-0.2, 12);
    expect(S.apparentWheel(4.8, 5, 24)).toBeCloseTo(0, 12);
    expect(S.apparentWheel(1, 5, 24)).toBeCloseTo(1, 12);
  });
  it('a 300 Hz square wave sampled at 1 kHz: its 3rd harmonic (900 Hz, a third of the fundamental) lands at 100 Hz, the 5th (1.5 kHz) on 500 Hz', () => {
    const h = S.squareHarmonics(300, 5);
    expect(h.map((x) => S.aliasFolded(x.f, 1000))).toEqual([300, 100, 500].map((v) => expect.closeTo(v, 9)));
    expect(h[1].amp / h[0].amp).toBeCloseTo(1 / 3, 14);
  });
});

describe('what the samples of a square wave describe', () => {
  const sq = (t: number, f: number) => { const s = Math.sin(2 * Math.PI * f * t); return Math.abs(s) < 1e-9 ? 0 : Math.sign(s); };
  it('300 Hz at 1 kHz is exactly two tones, −0.291 at 100 Hz and 1.231 at 300 Hz; the harmonics at fs/2 are zero at every sample', () => {
    const c = S.squareAlias(300, 1000);
    expect(c.map((h) => h.a)).toEqual([100, 300]);
    expect(c[0].amp).toBeCloseTo(-0.290617, 6); expect(c[1].amp).toBeCloseTo(1.231073, 6);
  });
  it('the tones pass through every sample', () => {
    for (const [f, fs] of [[300, 1000], [123, 1000], [17, 24], [440, 8000]]) {
      const c = S.squareAlias(f, fs);
      for (let k = 0; k < 40; k++) expect(c.reduce((s, h) => s + h.amp * Math.sin((2 * Math.PI * h.a * k) / fs), 0)).toBeCloseTo(sq(k / fs, f), 8);
    }
  });
});
