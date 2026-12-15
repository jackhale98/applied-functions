import { describe, expect, it } from 'vitest';
import * as D from './diffraction';

// 40-digit mpmath: J(ν) = −20 log₁₀(|∫_ν^∞ e^{iπt²/2} dt| / √2)
const REF: [number, number][] = [[-3, -0.44394328881796733], [-0.78, -0.011137945076424204], [-0.5, 1.8586239616433413], [0, 6.0205999132796239], [0.2, 7.748493441082493], [1, 13.864105413629098], [2.4, 20.61819541200758], [10, 32.953517348068416], [100, 52.953297432524104], [1000, 72.953297410524689]];

describe('knife-edge diffraction', () => {
  it('J(ν) from the auxiliary functions matches 40-digit mpmath to 1e-13 dB for ν from −3 to 1000', () => {
    for (const [nu, J] of REF) expect(Math.abs(D.knifeEdgeLoss(nu) - J), `ν=${nu}`).toBeLessThan(1e-13 * Math.max(1, Math.abs(J)));
  });
  it('the ITU form written with C and S agrees (it subtracts from ½, losing a few digits by ν = 1000)', () => {
    for (const [nu, J] of REF) expect(Math.abs(D.knifeEdgeLossCS(nu) - J), `ν=${nu}`).toBeLessThan(1e-11 * Math.max(1, Math.abs(J)));
  });
  it('grazing incidence halves the field (6.02 dB); the ITU fit is within 0.13 dB of the exact loss for −0.78 < ν < 1000', () => {
    expect(D.knifeEdgeLoss(0)).toBeCloseTo(20 * Math.log10(2), 13);
    let worst = 0; for (let nu = -0.779; nu < 1000; nu += nu < 20 ? 0.001 : 0.5) worst = Math.max(worst, Math.abs(D.knifeEdgeLossITU(nu) - D.knifeEdgeLoss(nu)));
    expect(worst).toBeLessThan(0.13); expect(worst).toBeGreaterThan(0.12);
  });
  it('ν = √2 h/F₁; with 0.6 of the first Fresnel zone clear the edge gives a 0.37 dB gain; the brightest edge fringe is 1.3704 I₀ at ν = −1.2172', () => {
    const F1 = D.fresnelRadius(1, 0.05, 12e3, 18e3);
    expect(D.nuFromHeight(2, 0.05, 12e3, 18e3)).toBeCloseTo((Math.SQRT2 * 2) / F1, 14);
    expect(D.knifeEdgeLoss(-0.6 * Math.SQRT2)).toBeCloseTo(-0.374, 3);
    // golden-section search for the maximum of |E/E₀|² on the lit side
    let a = -2, b = -0.5; const gr = (Math.sqrt(5) - 1) / 2, f = (v: number) => D.knifeEdgeField(v) ** 2;
    for (let i = 0; i < 100; i++) { const c = b - gr * (b - a), d = a + gr * (b - a); if (f(c) > f(d)) b = d; else a = c; }
    expect(-(a + b) / 2).toBeCloseTo(D.EDGE_FIRST_MAX_NU, 7); expect(f((a + b) / 2)).toBeCloseTo(D.EDGE_FIRST_MAX_I, 12);
    expect(D.edgeIntensity(0, 633e-9, 1)).toBeCloseTo(0.25, 14);
    expect(D.EDGE_FIRST_MAX_NU * Math.sqrt(633e-9 / 2) * 1e3).toBeCloseTo(0.685, 3);
  });
  it('page numbers: the microwave, FM and Wi-Fi examples', () => {
    const mw = D.linkBudget({ f: 6e9, d: 30e3, h1: 40, h2: 40, d1: 12e3, ho: 30, k: 4 / 3 });
    const fm = D.linkBudget({ f: 100e6, d: 40e3, h1: 150, h2: 1.5, d1: 20e3, ho: 150, k: 4 / 3 });
    const wf = D.linkBudget({ f: 2.4e9, d: 200, h1: 2, h2: 2, d1: 150, ho: 10, k: Infinity });
    // microwave: bulge 12.7 m lifts the 30 m ridge 2.71 m above the line of sight; F₁ 19.0 m, ν 0.202, 7.77 dB
    expect(mw.bulge).toBeCloseTo(12.71, 2); expect(mw.nu).toBeCloseTo(0.202, 3); expect(mw.fspl).toBeCloseTo(137.55, 2);
    const mw6 = D.linkBudget({ f: 6e9, d: 40e3, h1: 150, h2: 1.5, d1: 20e3, ho: 150, k: 4 / 3 }); expect(mw6.nu).toBeCloseTo(6.19, 2); expect(mw6.J).toBeCloseTo(28.8, 1); expect(mw.h).toBeCloseTo(2.71, 2); expect(mw.F1).toBeCloseTo(18.97, 2); expect(mw.J).toBeCloseTo(7.77, 2);
    // the same link with 60 m towers clears it: h = −17.3 m, 91.1 % of F₁ clear
    const mw60 = D.linkBudget({ f: 6e9, d: 30e3, h1: 60, h2: 60, d1: 12e3, ho: 30, k: 4 / 3 });
    expect(mw60.clearance).toBeCloseTo(0.911, 3); expect(mw60.J).toBeLessThan(0);
    // FM: bulge 23.5 m, h 97.8 m, F₁ 173 m, ν 0.80, 12.5 dB
    expect(fm.bulge).toBeCloseTo(23.54, 2); expect(fm.nu).toBeCloseTo(0.799, 3); expect(fm.h).toBeCloseTo(97.79, 2); expect(fm.F1).toBeCloseTo(173.1, 1); expect(fm.J).toBeCloseTo(12.49, 2);
    // Wi-Fi: 8 m above the line, F₁ 2.16 m, ν 5.23, 27.3 dB on top of 86.1 dB free-space loss
    expect(wf.F1).toBeCloseTo(2.164, 3); expect(wf.nu).toBeCloseTo(5.227, 3); expect(wf.J).toBeCloseTo(27.32, 2); expect(wf.fspl).toBeCloseTo(86.07, 2);
  });
});
