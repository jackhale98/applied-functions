---
id: plane-wall-conduction
title: Transient conduction in a plane wall
short: Plane-wall conduction
glyph: cos
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A plate or wall whose faces are suddenly held at a new temperature. How long the middle takes to follow, and why the answer is a cosine series.
keywords: [plate cooling, quenching, heat treatment, slab, wall heating, thermal soak, mould wall, Fourier number, Heisler]
facets: { equation: [diffusion], geometry: [slab] }
relations:
  - { type: uses, target: heat-equation }
  - { type: uses, target: separation-of-variables }
  - { type: uses, target: fourier-series }
  - { type: uses, target: exponential-function }
  - { type: analogous-to, target: cylinder-conduction }
  - { type: analogous-to, target: sphere-conduction }
verification: Series checked against 40-digit mpmath sums (agreement 1e-12) and an independent finite-volume Crank–Nicolson solver (agreement 5e-4, the solver's discretisation error). Initial, boundary, symmetry and energy checks, and the truncation numbers quoted below, in src/numerics/conduction.test.ts.
---
::widget{name="conduction" geometry="slab"}

## A sum of shapes that fade {#modes}

<p class="takeaway">The temperature is a stack of cosine shapes. Each keeps its shape and shrinks; higher ones shrink much faster, so soon only the first is left.</p>

$$\theta(\xi,\mathrm{Fo}) = \sum_{n=1}^{\infty} \underbrace{\frac{2(-1)^{n+1}}{\lambda_n}}_{\text{how much}}\;\underbrace{\cos(\lambda_n \xi)}_{\text{shape}}\;\underbrace{e^{-\lambda_n^2\,\mathrm{Fo}}}_{\text{fade}}, \qquad \lambda_n = \big(n - \tfrac12\big)\pi$$

::widget{name="mode-stack" geometry="slab"}

<details class="maths"><summary>Show the model and derivation</summary>

Half the wall is enough by symmetry: $x = 0$ is the mid-plane, $x = L$ the surface. The [[heat-equation]] $\partial T/\partial t = \alpha\,\partial^2 T/\partial x^2$ holds with $T(x,0) = T_i$, $T(L,t) = T_s$ and $\partial T/\partial x = 0$ at $x = 0$.

With $\theta = (T - T_s)/(T_i - T_s)$, $\xi = x/L$ and $\mathrm{Fo} = \alpha t/L^2$, [[separation-of-variables|separation of variables]] gives modes $\cos(\lambda\xi)\,e^{-\lambda^2\mathrm{Fo}}$. Zero slope at the centre allows only cosines; $\theta = 0$ at the surface allows only $\cos\lambda = 0$. The amounts come from [[orthogonality]] of the cosines on $[0, 1]$, as in a [[fourier-series|Fourier cosine series]].

</details>

## Size and material only change the clock {#fourier-number}

<p class="takeaway">Against time, copper and concrete differ by a factor of about 170. Against the Fourier number Fo = αt/L² they are the same curve. Doubling the thickness quadruples every time.</p>

::widget{name="fo-collapse" geometry="slab"}

## How many terms you need {#truncation}

<p class="takeaway">At t = 0 no finite sum can match the jump at the surface: past the first couple of terms it overshoots by about 18 % of T<sub>i</sub> − T<sub>s</sub> however many terms you add (the series sees a jump of twice that, so this is the usual 9 % Gibbs overshoot). Soon after, the high terms fade: at Fo = 0.002 about 15 terms are needed for 0.1 %, by Fo = 0.02 five are enough.</p>

::widget{name="truncation" geometry="slab"}

## Other shapes {#geometries}

<p class="takeaway">Same method, different shapes: a [[cylinder-conduction|cylinder]] needs Bessel J₀, a [[sphere-conduction|sphere]] needs sin x/x. More surface per volume means faster cooling.</p>

::widget{name="geometry-compare"}

## Assumptions {#limits}

<ul class="keyline">
<li><b>One-dimensional</b>wide plate, edges ignored</li>
<li><b>Constant properties</b>k, ρ, c<sub>p</sub> fixed</li>
<li><b>Faces held at T<sub>s</sub></b>an infinite Biot number hL/k. At Bi = 10 the true decay rate is still 17 % slower and at Bi = 100 about 2 %, so use this only for Bi ≳ 50–100; otherwise see [[convective-cooling-biot|convective cooling]]</li>
<li><b>No generation</b>uniform start, no phase change</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[laser-flash|Laser flash]]</b>the same sum with insulated faces, used backwards: heat one face, time the other, and read off the diffusivity</li>
<li><b>[[theta-functions|Theta functions]]</b>the closed form of the sum, and the fast way to compute it at short times</li>
</ul>
