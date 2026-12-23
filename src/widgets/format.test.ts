import { describe, expect, it } from 'vitest';
import { scripts } from '../content/notation';
import { beamScene } from './beamScene';
import { clampTo, niceTicks, sig, tickLabels } from './chart';

describe('numbers as the reader sees them', () => {
  it('sig decides on the rounded value and keeps the trailing zeros that state the precision', () => {
    expect(sig(999.6)).toBe('1000'); expect(sig(9.999)).toBe('10.0'); expect(sig(1)).toBe('1.00'); expect(sig(5720.4)).toBe('5720');
    expect(sig(0)).toBe('0'); expect(sig(NaN)).toBe('—'); expect(sig(-0.5)).toBe('−0.500');
  });
  it('powers of ten are Unicode, because the same text goes into SVG drawings', () => {
    expect(sig(2.06115e-9, 6)).toBe('2.06115 × 10⁻⁹'); expect(sig(999999.9, 3)).toBe('1.00 × 10⁶');
    expect(sig(1e-12)).not.toContain('<');
  });
  it('axis ticks: zero is exactly zero, and tiny or huge ranges share one power of ten', () => {
    expect(niceTicks(-0.3, 0.3, 5)).toContain(0);
    const small = tickLabels([0, 2e-9, 4e-9]); expect(small.text).toEqual(['0', '2', '4']); expect(small.factor).toBe('×10⁻⁹');
    expect(tickLabels([0, 50, 100])).toEqual({ text: ['0', '50', '100'], factor: '' });
  });
  it('plain-text notation becomes subscripts and superscripts', () => {
    expect(scripts('J_ν')).toBe('J<sub>ν</sub>'); expect(scripts('H_{ν+1}')).toBe('H<sub>ν+1</sub>'); expect(scripts('e^{−βx}')).toBe('e<sup>−βx</sup>');
  });
});

describe('values that arrive in a link', () => {
  it('are brought inside the range of their slider, and whole-number controls get whole numbers', () => {
    const S = { a: 1e9, b: -5, n: 2.6, c: 0 };
    clampTo(S, [{ key: 'a', label: '', unit: '', min: 1, max: 100 }, { key: 'b', label: '', unit: '', min: 1, max: 100 }, { key: 'n', label: '', unit: '', min: 0, max: 9, step: 1 }, { key: 'c', label: '', unit: '', min: 1e-4, max: 10, log: true, zero: true }]);
    expect(S).toEqual({ a: 100, b: 1, n: 3, c: 0 });
  });
  it('cannot put markup into a drawing', () => {
    const p = { L: 1, left: 'clamped', right: 'free', points: [], udl: null, v: () => 0, label: '<img src=x onerror=alert(1)>' } as unknown as Parameters<typeof beamScene>[0];
    expect(beamScene(p).svg).not.toContain('<img');
  });
});
