---
id: weibull-life
title: Weibull life and reliability
short: Weibull life
glyph: gamma
type: application
status: checked
domains: [structures, electrical, reliability]
group: Fatigue and life
summary: "How long parts last when their lives scatter: bearings, gears, fatigue specimens, electronics. A Weibull distribution's mean life is ηΓ(1 + 1/β), and the shape β tells you whether failures come early, at random or from wear-out."
keywords: [Weibull distribution, reliability, B10 life, L10, mean time to failure, MTTF, hazard rate, bathtub curve, fatigue life, bearing life, Weibull slope, survival function]
facets: { equation: [algebraic], geometry: [lumped] }
relations:
  - { type: uses, target: gamma-function }
  - { type: uses, target: exponential-function, note: "β = 1 is the exponential distribution" }
references:
  - { label: DLMF 5.2.1, url: "https://dlmf.nist.gov/5.2", kind: dlmf }
  - { label: DLMF 5.7.3, url: "https://dlmf.nist.gov/5.7", kind: dlmf }
verification: Mean, standard deviation, median, B10 and B1 checked against their definitions (survival at B10 = 0.9 and at B1 = 0.99, the mean and the second moment from integrals of the survival curve); the coefficient of variation against 50-digit mpmath to 1e-15 for β from 0.5 to 10⁵, with the cancellation in the direct formula measured; the worked ratios tested in src/numerics/gammafn.test.ts.
---

::widget{name="weibull-life"}

## The distribution {#definition}

<p class="takeaway">The fraction of parts still working after time t falls as exp(−(t/η)<sup>β</sup>). η is the time by which 63.2 % have failed; β, the Weibull slope, sets how the failures are spread.</p>

$$R(t) = e^{-(t/\eta)^\beta}, \qquad F(t) = 1 - R(t), \qquad h(t) = \frac{\beta}{\eta}\left(\frac{t}{\eta}\right)^{\beta - 1}$$

$h(t)$ is the hazard rate, the failure rate among the survivors. It falls with age for $\beta < 1$ (early failures), is constant for $\beta = 1$ (random failures: the [[exponential-function|exponential]] distribution), and rises for $\beta > 1$ (wear-out, such as fatigue). These are the three parts of the familiar bathtub curve.

## Mean life and spread {#mean}

<p class="takeaway">The mean life is ηΓ(1 + 1/β), from the gamma function. Engineers usually quote a B10 life instead, the time by which 10 % have failed, because with real scatter the mean is far longer than most users can count on.</p>

$$\bar t = \int_0^\infty R(t)\,dt = \eta\,\Gamma\!\left(1 + \tfrac1\beta\right), \qquad \sigma^2 = \eta^2\left[\Gamma\!\left(1 + \tfrac2\beta\right) - \Gamma\!\left(1 + \tfrac1\beta\right)^2\right], \qquad B_{10} = \eta\,(-\ln 0.9)^{1/\beta}$$

The integral is [DLMF 5.2.1](dlmf:5.2.1) after substituting $u = (t/\eta)^\beta$. How far the mean sits above B10 depends only on β:

| Weibull slope β | Mean ÷ B10 |
|---|---|
| 1 (random) | 9.49 |
| 1.5 | 4.05 |
| 3.5 | 1.71 |

At $\beta = 1.5$ the mean life is $0.903\,\eta$. Rolling-bearing life is rated the same way: L10 is the B10 life, and a catalogue's dynamic load rating C is the load that gives an L10 of one million revolutions.

## A numerical trap in the spread {#computing}

<p class="takeaway">For a steep distribution the variance is the small difference of two numbers close to 1. Written with ln Γ and summed from its series, it keeps full precision for β of about 2 and more, where the trap is. The series only converges for β > 1; for smaller β the two gammas are far apart, and direct subtraction is safe.</p>

With $x = 1/\beta$, $\sigma^2/\bar t^2 = \exp(D) - 1$ with $D = \ln\Gamma(1 + 2x) - 2\ln\Gamma(1 + x)$. From [DLMF 5.7.3](dlmf:5.7.3), the terms linear in $x$ cancel exactly, leaving

$$D = \ln\!\left(1 + \frac{x^2}{1 + 2x}\right) + \sum_{k\ge2} (-1)^k\,\frac{(\zeta(k) - 1)(2^k - 2)}{k}\,x^k,$$

which is evaluated with `log1p` and `expm1`, so nothing cancels. The direct formula's relative error in the coefficient of variation is $2\times10^{-13}$ at $\beta = 50$, $10^{-10}$ at $\beta = 1000$ and $3\times10^{-6}$ at $\beta = 10^5$; this form stays within $10^{-15}$. Real Weibull slopes are rarely large enough for this to matter, but the stable form costs nothing.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Two-parameter Weibull</b>failures can start at t = 0. A failure-free period needs a third parameter, a location γ that shifts t</li>
<li><b>One failure mode</b>competing failure modes multiply survival curves (R = R₁R₂…), and sub-populations such as a defective batch give a mixture. Neither is a single Weibull unless the β values match</li>
<li><b>Fitted parameters are uncertain</b>β and η come from test data with confidence intervals. With a handful of failures, B10 can be uncertain by a large factor</li>
<li><b>Same conditions as the test</b>load, temperature and lubrication change η, and often β</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[small-sample-confidence|Confidence from small samples]]</b>how far to trust a mean or a failure rate from a few tests</li>
<li><b>[[reliability-demonstration|Reliability demonstration]]</b>how many parts to test, and for how long, to prove a life</li>
</ul>
