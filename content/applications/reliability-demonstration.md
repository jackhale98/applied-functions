---
id: reliability-demonstration
title: "Reliability demonstration tests and spares"
short: Reliability tests and spares
glyph: oc-curve
type: application
status: checked
domains: [reliability, electrical]
group: Test planning and spares
summary: "How long must you test to show a 10 000-hour MTBF, or a B10 life of 1000 hours, with 90 % confidence? And how many spares cover a year? Both answers come from the chi-squared and Poisson distributions, which are incomplete gamma functions. A zero-failure test of a design twice as good as required still fails more than two times in three."
keywords: [reliability demonstration test, MTBF, mean time between failures, confidence, chi-squared, zero failure test, success testing, test length, test plan, operating characteristic, producer's risk, consumer's risk, Weibayes, B10 life, Weibull known shape, spares, spare parts, Poisson, stock-out, fill rate, logistics]
facets: { equation: [algebraic] }
relations:
  - { type: uses, target: incomplete-gamma, note: "chi-squared and Poisson probabilities are P and Q" }
  - { type: uses, target: weibull-life, note: "Weibayes: a known Weibull shape turns life data into the exponential case" }
references:
  - { label: "NIST/SEMATECH e-Handbook of Statistical Methods, 8.3.1.1: Exponential life distribution (or HPP model) tests", url: "https://itl.nist.gov/div898/handbook/apr/section3/apr311.htm", kind: other }
  - { label: "Huang & Porter, Lower bound on reliability for Weibull distribution when shape parameter is not estimated accurately (Rocketdyne, NASA NTRS 19910002161)", url: "https://ntrs.nasa.gov/citations/19910002161", kind: other }
  - { label: DLMF 8.4.10, url: "https://dlmf.nist.gov/8.4", kind: dlmf }
verification: "The test-length factors agree with NIST's table to its printed rounding, and with the NIST worked example (400 h MTBF, 80 %, one failure: about 1200 h). The pass probability at the required life equals 1 − C exactly for every plan. Monte Carlo runs of the simulated test bench (6000 each, β from 0.7 to 3, up to 5 failures allowed) agree with the Poisson pass probability within sampling error. The plans, risks and spares quoted below are tested in src/numerics/hertz.test.ts (reliability section)."
---

::widget{name="reliability-test"}

## The question {#problem}

<p class="takeaway">A customer wants an MTBF of 10 000 hours "with 90 % confidence". You cannot run one unit for years, so you run several in parallel for a while and count failures. How long, and how many failures can you allow?</p>

Assume failures arrive at random at a constant rate $1/\theta$, where $\theta$ is the MTBF, and that a failed unit is repaired or replaced so the clock keeps running. With a constant rate, repairing and replacing are the same thing. Over a total of $T$ unit-hours the number of failures $N$ is then Poisson with mean $T/\theta$. One unit for 1000 hours counts the same as ten units for 100 hours each.

## The plan {#plan}

<p class="takeaway">Allow c failures. Test long enough that a product which only just meets the requirement would show c or fewer failures no more than 10 % of the time. Then passing the test is evidence at 90 % confidence.</p>

The chance of passing is the Poisson sum, an [[incomplete-gamma|incomplete gamma function]] ([DLMF 8.4.10](dlmf:8.4.10)):

$$\Pr(\text{pass}) = \Pr(N \le c) = Q\!\left(c + 1,\ \frac{T}{\theta}\right).$$

Setting this to $1 - C$ at $\theta = \theta_{\text{req}}$ gives the test length

$$T = \theta_{\text{req}}\cdot \tfrac12\chi^2_{1-C;\,2c+2},$$

the formula behind NIST's table of test-length factors. Here $\chi^2_{1-C;\,\nu}$ is the value that a chi-squared variable with $\nu$ degrees of freedom exceeds with probability $1 - C$ (an upper-tail point): 4.605 for $C$ = 90 % and $\nu = 2$. The same algebra gives the lower confidence bound after $r$ failures, $\theta_L = 2T/\chi^2_{1-C;\,2r+2}$.

- **NIST's example:** a tool must show 400 h MTBF at 80 %. With one failure allowed the factor is 2.99, so about 1200 hours: 1198 h exactly.
- **10 000 h at 90 %:**
  - **No failures allowed:** 23 026 unit-hours. Twenty units on a rack run 1151 hours each, 48 days round the clock.
  - **One failure allowed:** 38 897 unit-hours.
  - **Two allowed:** 53 223 unit-hours.

## The catch: good designs fail too {#risk}

<p class="takeaway">The confidence protects the customer. The supplier carries a different risk: a design that is genuinely better than required can still fail the test by bad luck. With no failures allowed, that risk is large.</p>

The chart above, the operating characteristic, plots the chance of passing against the true life. At the required life it is exactly $1 - C$ for every plan. Beyond that it depends a lot on $c$:

| Plan at 90 % confidence | Test length | Passes a design 2× better | 3× better |
|---|---|---|---|
| no failures allowed | 2.30 θ | 31.6 % | 46.4 % |
| 5 failures allowed | 9.27 θ | 67.9 % | 90.7 % |

With $c = 0$, a design twice as good as required fails $1 - \sqrt{0.1} = 68$ % of the time. Allowing failures costs test time but makes the test discriminate. This is the usual trade between the consumer's risk (fixed by the confidence) and the producer's risk. The bench drawing runs the plan once with the true life you choose. Press "Run the test again" a few times to see the luck involved.

## Wear-out: Weibull with a known shape {#weibayes}

<p class="takeaway">Bearings, gears and seals wear out, so their failure rate rises (Weibull shape β > 1). If β is known from past data, t<sup>β</sup> behaves like the exponential case, and the same chi-squared plan applies (Weibayes).</p>

Substituting $s = t^\beta$ makes a Weibull life with known β exponential, with mean $\eta^\beta$. With $n$ units each run for $t$ hours and $r$ failures, the lower bound on the characteristic life is then $\eta_L = (2nt^\beta/\chi^2_{1-C;\,2r+2})^{1/\beta}$. Without failures this is exact. With failures, $nt^\beta$ becomes the sum of $t_i^\beta$ over each unit's actual time on test, and the Poisson count needs failed units to be restored to their condition just before failure (see the assumptions). To show reliability $R$ at a mission time $t_m$:

$$t = t_m\left[\frac{\tfrac12\chi^2_{1-C;\,2c+2}}{n\,\ln(1/R)}\right]^{1/\beta}.$$

A gearbox must show a B10 life of 1000 h, meaning 90 % survive 1000 h, at 90 % confidence, with 10 units and no failures.

- **β = 1.5:** each unit must run 1684 h.
- **β = 1:** 2185 h.
- **β = 3:** 1298 h.

The test runs longer than the mission, and a steeper wear-out curve makes each extra hour on test count for more. The plan is only as good as the assumed β: while each unit runs longer than the mission, a true shape lower than assumed makes the bound optimistic. With many units run for less than the mission (more than about 22 at 90 % reliability and 90 % confidence) it is the other way round: then a steeper true shape makes it optimistic, because late wear-out never shows in the test. Huang and Porter show how to allow for an uncertain β.

## How many spares? {#spares}

::widget{name="spares"}

<p class="takeaway">A fleet of N units, each running h hours a year with MTBF θ, uses on average m = N·h·(period)/θ spares per restocking period. The number actually needed is Poisson, so stocking only the average runs out often: nearly half the time when m is large, and about a quarter of the time when m is near 1.</p>

The chance of running out with $s$ spares is $\Pr(N > s) = P(s + 1, m)$. Take 200 pumps running 4000 h a year with an MTBF of 20 000 h, restocked yearly:

- **The average:** 40 failures a year.
- **Stocking 40:** runs out 45.8 % of the time.
- **95 % cover:** 51 spares.
- **99 % cover:** 55.

For a remote station with 12 controllers, about one failure is expected per 6-month resupply, but 4 spares are needed for 99 % cover.

## Assumptions {#assumptions}

- **Constant failure rate, or a known Weibull shape.** An unknown β breaks the plan.
- **Repair, replacement and wear-out:** the test is stopped at its planned time (time-terminated). For β = 1 a failed unit may be repaired or replaced. For β ≠ 1 with failures allowed, the count is Poisson only if a failed unit is restored to the condition it had just before failing (minimal repair). Replacing worn-out units (β > 1) with new ones gives fewer failures than the plan assumes, so its real confidence is lower than stated. The widget warns in that case. Plans with no failures allowed are exact either way. The bench simulation uses minimal repair.
- **Test conditions:** the test environment matches use, or a known acceleration factor converts test hours.
- **Spares:** failures across the fleet are independent and every failure consumes one spare. A repair loop or pooled stock between sites changes the numbers.

## Related {#related}

<ul class="keyline">
<li><b>[[incomplete-gamma|Incomplete gamma functions]]</b>the chi-squared and Poisson probabilities computed here</li>
<li><b>[[weibull-life|Weibull life]]</b>the life distribution whose shape the Weibayes plan assumes</li>
<li><b>[[small-sample-confidence|Small-sample confidence]]</b>the same question when you count parts that pass or fail, not hours</li>
</ul>
