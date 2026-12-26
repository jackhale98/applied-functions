# Changelog

What each version added. The newest is first.

## 0.24

- Nine function families, each with an explorer: theta functions (DLMF chapter 20), the zeta function and polylogarithms (25), the incomplete beta function (8), Kummer's confluent hypergeometric function (13), sine and cosine integrals (6), Hermite polynomials (18), Bernoulli numbers and Euler–Maclaurin (24), spheroidal wave functions (30) and the Pearcey integral (36). 22 of the 36 DLMF chapters now have a page; it was 15
- Nine applications of them: laser-flash measurement of thermal diffusivity, thermal cameras and pyrometers, confidence from small samples, heat transfer in laminar pipe flow, the dipole antenna, laser beams, the trapezoid rule and when it is far better than it should be, windows for spectra, and ship wakes
- The eighteen new pages were then read by three independent reviewers, who recomputed them with their own code. Corrected: crests and troughs in the ship wake were swapped, slow ships showed no wake, a laser focus ignored a lens smaller than the beam, two tones that had merged were reported as separate, tones above half the sampling rate were drawn at the wrong place, and an over-long laser-flash pulse gave a meaningless corrected value. The dipole page now shows its simple model beside a full solution, which is 11 to 18 % higher in resistance, and widgets say when a formula stops being valid
- The map keeps its nodes apart now that the library is larger. The full map starts without the cited uses in other fields (the “Other fields” button shows them), and the phone overview shows at most fourteen shared topics
- Long labels in the value boxes wrap on phones instead of squeezing the values
- A review of all 70 pages by four independent readers, who recomputed the examples and compared the plotted curves: about 60 corrections to wording, readouts and figures. The larger ones: rise times of lightly damped systems, the capacitor's polarity, total heat in the diffusion demo, the error column of the root race, what the samples of a square wave describe, and the concrete-in-a-fire example, which now includes radiation
- Widgets for beams and contacts say when the inputs leave the range of the theory behind them
- An audit of the calculations, behaviour and visuals: foundation reactions, motor start-up, stiff servo steps, spares, early-time convection, Kirsch extremes and many edge cases corrected, each with a test
- Links with out-of-range or unknown values open a working page
- Controls keep working while a plot is pinned on a phone
- Scrolling straight after touching a control is no longer undone
- The map shows one problem area at a time, fills its frame on a phone, labels more topics and opens faster
- On a phone the map opens as an overview: the problem areas and the mathematics that joins the most of them. Tapping an area opens its map, and a chosen topic is shown with its connections alone, every label readable without zooming
- The top bar fits phones narrower than 370 px, and large text sizes, without the page sliding sideways
- A map or figure whose download fails is tried again for two seconds, and the page says so if it still fails; one reload is then enough, in Safari too
- Kaiser filters with thousands of taps update about six times faster
- The Sun-synchronous year runs on without a jump, and a sensor placed on a coil's wire is explained
- Every DLMF citation compared again with dlmf.nist.gov (version 1.2.9)

## 0.23

- Mathieu functions (DLMF chapter 28): characteristic values a_n and b_n, ce_n and se_n, the stability chart and the Floquet test
- Parametric resonance — a pendulum held upside down by shaking its pivot (Kapitza), a pendulum pumped at twice its frequency and the damping it has to beat, ships' parametric roll, and the quadrupole mass filter, with the pendulum simulated in full and the ion's path drawn between the rods

## 0.22

- The Struve functions H_ν and L_ν (DLMF chapter 11), computed so the power series' cancellation never shows (Y + K by quadrature for large x)
- Sound from a loudspeaker, a parking sensor or a sonar transducer as a piston in a baffle — radiation resistance and mass, the beam pattern, level and power — with the sound field drawn live, in a new Acoustics group

## 0.21

- The Fourier series, heat equation and separation of variables hub pages, now checked
- Sampling and aliasing (folding, the harmonics of a square wave, a wagon wheel filmed backwards)
- Bode plots for a servo joint (gain and phase margins against the closed-loop step) and for a resonance
- Stress concentration round a hole (Kirsch, with finite-width factors) and thick-walled cylinders and press fits (Lamé), each drawn as a stress map
- The critical speed of a rotating shaft (Jeffcott rotor, Dunkerley and Rayleigh, ISO balance grades)

## 0.20

- The Jacobian elliptic functions sn, cn, dn (DLMF chapter 22), with real and complex arguments
- Elliptic (Cauer) filters as a third type in the low-pass designer, with notch-biquad stages and poles and zeros checked against an independent design
- The large-swing pendulum now drawn from its exact solution in sn
- Knife-edge diffraction from the Fresnel integrals, for radio links over hills and roofs (Fresnel-zone clearance, the Earth's bulge, ITU-R P.526) and the fringes at the edge of a laser's shadow

## 0.19

- The incomplete gamma functions P and Q (DLMF chapter 8), computed so the small tail is never 1 minus the other, with chi-squared and Poisson readings
- Reliability demonstration tests (test length from an MTBF or B10 requirement, Weibayes for a known Weibull shape, the chance that a good design still fails, and a simulated test bench) and how many spares to stock, in a new problem area, Reliability and testing
- Hertz contact stress for ball bearings, wheels on rails and gear teeth, with the contact ellipse from the complete elliptic integrals, the stresses below the surface, and sections through the contact drawn to scale

## 0.18

- Chebyshev polynomials (DLMF 18 and §3.11) with equal-ripple and minimax properties and a live Runge comparison of Chebyshev against equally spaced interpolation, and low-pass filter design, Butterworth against Chebyshev: order from a spec, Bode plot, step response, poles, and the Sallen–Key op-amp circuit drawn with its capacitor values
- A home page showing four fields at once in a compact grid
- Sliders rebuilt for touch (tap or drag sideways to set, drag up or down to scroll)

## 0.17

- Legendre polynomials (DLMF chapters 14 and 18) with Gauss–Legendre quadrature raced against the trapezium and Simpson rules, and Sun-synchronous orbits from Earth's P₂ bulge (J₂), checked against a direct integration of the orbit
- A home-page showcase from four fields
- Controls that stay put on Safari when the layout above them changes

## 0.16

- The Airy functions Ai and Bi (DLMF chapter 9) with three applications in three fields: the rainbow in Airy's wave theory (coloured for white light, with supernumerary arcs, drop size and the sun's disc), how tall a pole or mast can stand under its own weight (Greenhill) and how much top load it carries below that, and quantum states in a linear potential (neutrons bouncing on a mirror, electrons in a MOSFET inversion layer)
- A new problem area, Light, waves and quantum

## 0.15

- The Lambert W function (both real branches and Wright's ω, accurate right up to the branch point) and the exponential integral E₁, each with the applications that need it: Colebrook pipe friction solved exactly, a diode with a series resistor, drawdown around a pumped well (Theis), and thermal conductivity by needle probe
- A new Groundwater group and a proven well ↔ needle analogy

## 0.14

- Bessel functions of the second kind Y_ν (Temme's series, Steed's continued fractions and Hankel's expansion) with annulus cross products and coaxial-line cut-offs
- Static beam deflection for any pair of clamped, pinned and free ends
- Beams on an elastic (Winkler) foundation, from rails on ballast to floating walkways
- Drawings of the real object beside the plots on every application page (beams, rail, coax, fins coloured by temperature, the column bowing as it nears its critical load, the cantilever swinging in a chosen mode, a cooling body, a heated slab, a batch of units failing, a positioning stage replaying its step response, a filtered signal and the pulsing pipe)
- Pinned plots no longer make the page jump
- The map has about a quarter of the crossing links it had

## 0.13

- The gamma function (with ln Γ and the overflow and cancellation traps), Weibull life and reliability, column buckling (Euler and Johnson, four end conditions) and the vibrating circular membrane
- A map rebuilt on d3-zoom with label-aware layout

## 0.12

- Straight and annular fins, modified Bessel functions I_n and K_n (computed in scaled form), and FIR low-pass design with a Kaiser window, the first signal-processing page
- A redesigned home page and a pop-up search
- An independent audit of every page, with each correction pinned by a test

## 0.11

- The Euler–Bernoulli beam equation, with free vibration for every pair of clamped, pinned and free ends from one numerically stable solver, and the hyperbolic functions with their cancellation and overflow traps shown live

## 0.10

- Root finding (five methods raced on real equations) natural frequencies of a cantilever with a tip payload, a text-size setting
- A full-screen map with about 43 % fewer crossing links

## 0.9

- Cooling with surface convection (finite Biot number) for walls, cylinders and spheres, with an eigenvalue explorer, and lumped-capacitance cooling with its accuracy measured against the full solution

## 0.8

- Spherical Bessel functions (with Miller's downward recurrence and a live demonstration of why upward recurrence fails) and transient conduction in a sphere
- A Digits selector on every function explorer

## 0.7

- The error function and thick-body heating

## 0.6

- Fresnel integrals and clothoid paths
