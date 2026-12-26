---
id: spectrum-windows
title: "Spectrum windows: finding a weak tone next to a strong one"
short: Spectrum windows (FFT)
glyph: spectrum
type: application
status: checked
domains: [control, dynamics]
group: Frequency domain
summary: "An FFT smears every tone over its neighbours, and a strong one can hide a weak one a thousand times smaller. A window fixes that at the cost of a wider peak. Compare the common windows on your own record. The best possible for a given width is a spheroidal wave function."
keywords: [FFT window, window function, spectral leakage, Hann window, Hanning, Blackman–Harris, flat-top window, Kaiser window, Slepian window, DPSS, equivalent noise bandwidth, ENBW, scalloping loss, picket fence, frequency resolution, dynamic range, side lobes, vibration analysis, bearing fault, gear mesh, multitaper]
facets: { equation: [algebraic] }
relations:
  - { type: uses, target: spheroidal-wave-functions, note: "the Slepian window is the sampled version of the first one" }
  - { type: uses, target: modified-bessel, note: "the Kaiser window is a ratio of I₀" }
  - { type: analogous-to, target: kaiser-window-filter, note: "the same trade-off when designing a filter" }
  - { type: uses, target: fourier-series, note: "a tone that does not fit the record a whole number of times is a periodic signal with a jump" }
references:
  - { label: DLMF 30.15.3, url: "https://dlmf.nist.gov/30.15", kind: dlmf }
  - { label: "Heinzel, Rüdiger & Schilling, Spectrum and spectral density estimation by the DFT, including a comprehensive list of window functions (2002)", url: "https://holometer.fnal.gov/GH_FFT.pdf", kind: other }
verification: "Checked in src/numerics/spheroidal.test.ts: Slepian sequences and their leakage to 10⁻¹³ against 50-digit mpmath; the noise bandwidth, half-bin loss and highest side lobe of the standard windows against published figures; that no other window here keeps more energy within its own width than the Slepian window; the FFT against the direct sum; and every number quoted below."
---

::widget{name="spectrum-windows"}

## Why a pure tone does not give a single line {#leakage}

<p class="takeaway">The FFT assumes that your record repeats for ever. If a tone does not fit a whole number of times, the repeat has a jump, and a jump contains all frequencies.</p>

A record of $N$ samples taken at $f_s$ has frequency steps (bins) of $f_s/N$. A tone exactly on a bin gives one clean line. A tone between bins gives a peak with skirts that fall slowly: 10 bins away they are still only about 30 dB down. Any weak tone under the skirts is lost.

A window multiplies the record by a bump that goes smoothly to about zero at both ends, so the jump disappears. The price is a wider peak, because the record is effectively shorter.

**Example.** A motor tone at 1020 Hz and a gear tone 1000 times weaker (−60 dB) at 1400 Hz, sampled 256 times at 10 kHz. The bins are 39 Hz wide and the tones about ten bins apart. Without a window, the gear tone cannot be seen. With any of the good ones it stands clear.

## Choosing one {#choice}

<p class="takeaway">Three questions decide. How close are the tones? How different in size? Do you need the exact height?</p>

| Window | Peak width (−6 dB) | Highest side lobe | Noise bandwidth | Loss half-way between bins | Use it for |
|---|---|---|---|---|---|
| None (rectangular) | 1.21 bins | −13 dB | 1.00 bins | 3.92 dB | Two tones of similar size, very close; a record locked to the signal; a transient that starts and ends at zero |
| Hann | 2.00 bins | −31 dB | 1.50 bins | 1.42 dB | Everyday use |
| Blackman–Harris | 2.67 bins | −92 dB | 2.00 bins | 0.83 dB | A weak tone close to a strong one |
| Flat-top | 4.58 bins | −93 dB | 3.77 bins | 0.01 dB | Reading the height of a tone, as in calibration |
| Kaiser, ±3 bins | 2.40 bins | −70 dB | 1.80 bins | 1.01 dB | An adjustable compromise |
| Slepian, ±3 bins | 2.36 bins | −70 dB | 1.77 bins | 1.05 dB | The least energy outside ±3 bins |

- **Peak width** in hertz is bins × $f_s/N$. If two tones are too close, no window will help: record for longer.
- **Noise bandwidth:** each line of the spectrum collects noise from this many bins. Divide a power spectrum by it (and by the bin width) to get a density in V²/Hz.
- **Heights:** divide the spectrum by the sum of the window samples and multiply by 2 to read amplitudes. The page does this.

## The best possible window {#slepian}

<p class="takeaway">Ask for the window that puts the largest possible share of its energy within ±W. That is a well-posed problem, and its answer is a spheroidal wave function.</p>

Slepian solved it in the 1960s and 70s ([DLMF 30.15.3](dlmf:30.15.3) for continuous time). The result, the *Slepian sequence* or DPSS, is the top eigenvector of a tridiagonal matrix. For a half-width of 3 bins it leaves 1.3 × 10⁻⁷ of its energy outside. The Hann window leaves 6 × 10⁻⁵ outside the same band, and no window at all leaves 3.4 %.

Kaiser found that $I_0\big(\beta\sqrt{1-x^2}\big)$, with a [[modified-bessel|modified Bessel function]], leaves 1.6 times as much outside in this example, and can be written in one line. That is why [[kaiser-window-filter|filter design]] uses it.

The second, third, … [[spheroidal-wave-functions|spheroidal functions]] are also good windows, and independent of the first. Averaging the spectra from several of them gives a steadier estimate from one record: the *multitaper* method.

## Assumptions and range {#range}

- **Steady tones.** If the frequency drifts by more than a bin during the record, the peak spreads whatever the window.
- **Sampled fast enough:** anything above $f_s/2$ appears at a false frequency ([[sampling-aliasing|aliasing]]). A window cannot undo that.
- **The spectrum shown is interpolated** by adding zeros after the record. This draws the curve between the bins. It does not improve the resolution.
- **Noise and resolution of the converter** are not modelled. A 12-bit converter has its own floor near −74 dB relative to full scale, spread over all bins.

## Related {#related}

<ul class="keyline">
<li><b>[[spheroidal-wave-functions|Spheroidal wave functions]]</b>why there is a best window at all</li>
<li><b>[[kaiser-window-filter|Kaiser-window filter design]]</b>the same bump used to cut a filter to length</li>
<li><b>[[trapezoid-rule|The trapezoid rule]]</b>why a record of whole periods needs no window</li>
</ul>
