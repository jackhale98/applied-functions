---
id: sampling-aliasing
title: "Sampling and aliasing: what a sampled signal can and cannot show"
short: Sampling and aliasing
glyph: sampled
type: application
status: checked
domains: [control, electrical]
group: Filtering and sampling
summary: "A sensor read f_s times a second cannot tell a tone at f from one at f ± f_s. Anything above f_s/2 folds back into the band below it, which is why a 1.2 kHz bearing fault shows up at 200 Hz, mains hum turns into a slow 10 Hz wobble, and wagon wheels turn backwards on film."
keywords: [sampling, aliasing, Nyquist frequency, Nyquist rate, sample rate, ADC, folding, Nyquist zone, undersampling, anti-aliasing filter, wagon-wheel effect, stroboscopic effect, encoder, accelerometer, vibration monitoring, mains hum, harmonics, Fourier series]
facets: { equation: [algebraic], geometry: [lumped] }
relations:
  - { type: uses, target: fourier-series, note: "a square wave's odd harmonics each fold separately" }
references:
  - { label: "W. Kester, MT-002: What the Nyquist criterion means to your sampled data system design, Analog Devices", url: "https://www.analog.com/media/en/training-seminars/tutorials/MT-002.pdf", kind: other }
  - { label: "Maxim Integrated (Analog Devices), Tutorial 928: Filter basics: anti-aliasing (the wagon-wheel example)", url: "https://www.analog.com/en/resources/technical-articles/guide-to-antialiasing-filter-basics.html", kind: other }
  - { label: DLMF 1.8.1, url: "https://dlmf.nist.gov/1.8", kind: dlmf }
verification: "The folding rule is tested by checking that 50 samples of f and of its computed alias agree (sine with the signed alias, cosine with the folded one) for five pairs of f and f_s. The bearing, mains, ADC, square-wave and wagon-wheel numbers below are tested in src/numerics/sampling.test.ts."
---

::widget{name="aliasing"}

## The rule {#rule}

<p class="takeaway">Samples taken every 1/f<sub>s</sub> seconds see a tone at f exactly as they see one at f + f<sub>s</sub>, or at f<sub>s</sub> − f (with its phase reversed). So every frequency lands somewhere between 0 and f<sub>s</sub>/2, folding back and forth like a strip of paper creased at every multiple of f<sub>s</sub>/2.</p>

At the sample times $t_n = n/f_s$,

$$\cos\big(2\pi(f + kf_s)\,t_n\big) = \cos(2\pi f t_n + 2\pi kn) = \cos(2\pi f t_n),$$

for any whole number $k$, and $\cos$ is even, so $-f$ looks the same as $f$. The samples therefore show the folded frequency $|f - f_s\,\mathrm{round}(f/f_s)|$, which lies in $[0, f_s/2]$. The band from 0 to $f_s/2$ is the first Nyquist zone; $f_s/2$ is the Nyquist frequency. A tone in an even-numbered zone arrives with its spectrum reversed: as it rises, its alias falls.

- **Bearing fault:** a vibration sensor read at 1 kHz sees a 1.2 kHz bearing tone at **200 Hz**.
- **Mains hum:** 50 Hz pickup read 60 times a second turns into a slow **10 Hz** wobble.
- **The filter page's ADC:** sampling at 10 kHz, noise at 9 kHz lands exactly on the 1 kHz signal. That is the job of the [[lowpass-filters|anti-aliasing filter]].

## Harmonics fold too {#harmonics}

<p class="takeaway">A square wave is a sum of odd harmonics at f, 3f, 5f… with amplitudes 4/(πn) (its Fourier series). Each one folds on its own, so a signal whose fundamental is safely below f<sub>s</sub>/2 can still put harmonics back into the band, on top of real signals.</p>

A 300 Hz square wave sampled at 1 kHz has its fundamental where it belongs. Its 3rd harmonic (900 Hz, a third of the fundamental's amplitude) folds to **100 Hz**, below the fundamental, the 5th (1.5 kHz) lands exactly at **500 Hz** = f<sub>s</sub>/2, where how big it looks depends on its phase, and the 7th and 9th fold onto 100 Hz and onto the 300 Hz fundamental itself, changing its apparent size. Every harmonic lands on 100, 300 or 500 Hz. The chart's red stems show where each harmonic ends up; see [[fourier-series|Fourier series]] for why the amplitudes fall as 1/n.

## The wagon wheel {#wheel}

<p class="takeaway">A film camera is a sampler. A wheel with N identical spokes repeats its picture N times per turn, so the camera sees the spoke-passing rate folded into ±f<sub>s</sub>/2, and a negative result means the wheel seems to turn backwards.</p>

A five-spoke wheel at 4.6 rev/s passes 23 spokes a second; at 24 frames a second each frame shows the spokes slightly *behind* where they were, so on film it creeps **backwards at 0.2 rev/s**. At 4.8 rev/s (exactly 24 spokes a second) every frame is identical and the wheel, or a five-bladed helicopter rotor, appears to **stand still**. The drawing above advances one photograph at a time.

## Sampling fast enough {#nyquist}

- **The criterion:** to see a tone correctly it must lie below $f_s/2$, so sample at more than twice the highest frequency present, not just the highest one you care about.
- **Filter before sampling:** anything above $f_s/2$ that reaches the ADC cannot be removed afterwards, because it is indistinguishable from a real low-frequency signal. Hence the analog anti-aliasing filter in front of almost every ADC (sigma-delta converters oversample and do most of this filtering digitally).
- **Undersampling on purpose:** a narrow-band signal in a higher Nyquist zone can be sampled slowly and recovered from its alias, if a band-pass filter removes everything else that would fold onto it. Radio receivers do this (Kester, MT-002).

## Assumptions {#assumptions}

- **Ideal samples:** instantaneous and evenly spaced. Real ADCs average over a short aperture and have timing jitter, which matters at high frequencies.
- **Steady tones:** a signal whose frequency changes during the record smears across the folded spectrum.

## Related {#related}

<ul class="keyline">
<li><b>[[lowpass-filters|Low-pass filters]]</b>the anti-aliasing filter that keeps folded noise out</li>
<li><b>[[fourier-series|Fourier series]]</b>the harmonics that fold</li>
<li><b>[[spectrum-windows|Spectrum windows]]</b>the other thing that goes wrong with an FFT: strong tones leaking over weak ones</li>
</ul>
