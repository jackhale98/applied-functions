"""Generate reference values with mpmath (40 significant digits) for the
numerical tests. Output is committed so CI needs no Python.

Run: python3 scripts/gen_fixtures.py   (requires: pip install mpmath)
"""
import json, os
import mpmath as mp

mp.mp.dps = 40
out = {"generator": f"mpmath {mp.__version__}, dps=40", "J": [], "Jp": [], "zeros": [], "gamma": [], "conduction": []}

nus = [0, 0.25, 0.5, 1, 1.5, 2, 2.7, 3, 4.5, 5, 7.3, 9.99, 10, 11]
xs = [round(0.37 * i, 4) for i in range(0, 163)] + [11.999, 12, 12.001, 100, 250, 1000, 5000]
for nu in nus:
    for x in xs:
        out["J"].append([nu, x, float(mp.besselj(nu, x))])
        if x > 0:
            out["Jp"].append([nu, x, float(mp.besselj(nu, x, derivative=1))])
for nu in [0, 0.5, 1, 2.5, 5, 10]:
    out["zeros"].append([nu, [float(mp.besseljzero(nu, m)) for m in range(1, 9)]])
out["j0zeros"] = [[m, float(mp.besseljzero(0, m))] for m in [1, 2, 3, 10, 100, 500, 1000, 2000]]
for z in [0.1, 0.5, 1, 1.5, 2.25, 5, 10.5, 12, -0.5, -1.5]:
    out["gamma"].append([z, float(mp.gamma(z))])

# Conduction series evaluated independently in high precision (mpmath sums).
def theta(g, rho, Fo, N=400):
    s = mp.mpf(0)
    for n in range(1, N + 1):
        if g == "slab":
            l = (n - mp.mpf(1) / 2) * mp.pi; c = 2 * (-1) ** (n + 1) / l; X = mp.cos(l * rho)
        elif g == "cylinder":
            l = mp.besseljzero(0, n); c = 2 / (l * mp.besselj(1, l)); X = mp.besselj(0, l * rho)
        else:
            l = n * mp.pi; c = 2 * (-1) ** (n + 1); X = mp.sinc(l * rho) if rho else mp.mpf(1)
        w = c * mp.e ** (-(l ** 2) * Fo)
        s += w * X
        # stop on the size of the coefficient, not the term: X can vanish (e.g. sin(nπ/2) for even n)
        if abs(w) < mp.mpf(10) ** -30:
            break
    return s

for g in ["slab", "cylinder", "sphere"]:
    for Fo in [0.01, 0.05, 0.2, 1.0]:
        for rho in [0, 0.5, 0.9]:
            out["conduction"].append([g, rho, Fo, float(theta(g, mp.mpf(rho), mp.mpf(Fo), 120 if g == "cylinder" else 400))])

os.makedirs("src/numerics/__fixtures__", exist_ok=True)
with open("src/numerics/__fixtures__/reference.json", "w") as f:
    json.dump(out, f)
print("J:", len(out["J"]), "conduction:", len(out["conduction"]))

# ---- Kelvin functions and skin effect (appended) ----
kel = {"ber": [], "imp": []}
for x in [0, 0.1, 0.5, 1, 2, 3.7, 5, 8, 12, 17.9, 18.1, 25, 25.9, 26.1, 30, 40, 60]:
    X = mp.mpf(x)
    ber = mp.ber(0, X); bei = mp.bei(0, X)
    dber = mp.diff(lambda t: mp.ber(0, t), X); dbei = mp.diff(lambda t: mp.bei(0, t), X)
    kel["ber"].append([x, float(ber), float(bei), float(dber), float(dbei)])
    if x > 0:
        # Independent route: complex Bessel J0/J1 with κ = e^{-iπ/4}-type root of -i
        k = mp.sqrt(-1j) * X           # κa with κ² = -i (ωμσ) a², principal root
        z = (k / 2) * mp.besselj(0, k) / mp.besselj(1, k)   # Z/R_dc = κa J0(κa) / (2 J1(κa))
        kel["imp"].append([x, float(mp.re(z)), float(mp.im(z))])
out["kelvin"] = kel
with open("src/numerics/__fixtures__/reference.json", "w") as f:
    json.dump(out, f)
print("kelvin fixtures:", len(kel["ber"]))

# ---- Complete elliptic integrals (appended). mpmath uses the parameter m = k^2. ----
ell = []
for k in [0, 0.1, 0.3, 0.5, 0.7071067811865476, 0.9, 0.99, 0.999, 0.999999, 1 - 1e-12]:
    m = mp.mpf(k) ** 2
    ell.append([k, float(mp.ellipk(m)), float(mp.ellipe(m))])
out["elliptic"] = ell
with open("src/numerics/__fixtures__/reference.json", "w") as f:
    json.dump(out, f)
print("elliptic fixtures:", len(ell))

# ---- Fresnel integrals (appended). mpmath uses the same normalisation, ∫ cos(πt²/2). ----
fr = []
xs_f = [0, 1e-8, 1e-3, 0.1, 0.25, 0.5, 0.75, 1, 1.2, 1.5, 1.7, 1.79, 1.8, 1.81, 1.9, 2, 2.5, 3, 3.3, 4, 5, 6.5, 8, 10, 15.5,
        30, 50.25, 100, 333.3, 1000, 1000.5, 12345.678, 1e5, 123456.789, 1e6]
for x in xs_f:
    X = mp.mpf(x)
    C = mp.fresnelc(X); S = mp.fresnels(X)
    ph = mp.pi * X**2 / 2
    f = (mp.mpf(1)/2 - S) * mp.cos(ph) - (mp.mpf(1)/2 - C) * mp.sin(ph)   # DLMF 7.2.10
    g = (mp.mpf(1)/2 - C) * mp.cos(ph) + (mp.mpf(1)/2 - S) * mp.sin(ph)   # DLMF 7.2.11
    fr.append([x, float(C), float(S), float(f), float(g)])
out["fresnel"] = fr
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("fresnel fixtures:", len(fr))

# ---- Error functions (appended): erf, erfc, erfcx = e^{x²} erfc x, ierfc = ∫ₓ^∞ erfc ----
mp.mp.dps = 60
ef = []
xs_e = [-6, -3, -1.5, -0.5, -1e-3, 0, 1e-10, 1e-3, 0.1, 0.3, 0.5, 0.8, 1, 1.15, 1.2, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20, 26, 27, 50, 100, 1000]
for x in xs_e:
    X = mp.mpf(x)
    e = mp.erf(X); ec = mp.erfc(X); ecx = mp.exp(X**2) * ec
    ie = mp.exp(-X**2) / mp.sqrt(mp.pi) - X * ec   # DLMF 7.18.7 with n = 1 and 7.18.1
    ef.append([x, float(e), float(ec), float(ecx), float(ie)])
out["erf"] = ef
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("erf fixtures:", len(ef))

# ---- Spherical Bessel functions (appended): j_n(x) = sqrt(pi/(2x)) J_{n+1/2}(x), y_n likewise ----
mp.mp.dps = 50
sb = []
for n in [0, 1, 2, 3, 5, 10, 20, 50, 100]:
    for x in [1e-6, 1e-3, 0.1, 0.5, 1, 2, 3.3, 5, 9.9, 10, 10.1, 20, 49, 50, 51, 100, 333.3, 1000]:
        X = mp.mpf(x); f = mp.sqrt(mp.pi / (2 * X))
        jn = f * mp.besselj(n + mp.mpf(1)/2, X); yn = f * mp.bessely(n + mp.mpf(1)/2, X)
        yf = float(yn)
        sb.append([n, x, float(jn), yf if abs(yf) < 1e308 else None])  # y_n overflows a double for large n, tiny x
out["sphbessel"] = sb
# first five positive zeros of j_1, j_2, j_5 (j_1 zeros solve tan x = x)
zs = {}
for n in [1, 2, 5]:
    f = lambda x: mp.besselj(n + mp.mpf(1)/2, x)
    roots = []; x = mp.mpf(n) + 0.5; step = mp.mpf('0.05'); fx = f(x)
    while len(roots) < 5:
        x2 = x + step; f2 = f(x2)
        if fx * f2 < 0: roots.append(float(mp.findroot(f, (x, x2), solver='bisect' if False else 'anderson')))
        x, fx = x2, f2
    zs[str(n)] = roots
out["sphbessel_zeros"] = zs
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("spherical bessel fixtures:", len(sb), {k: v[:2] for k, v in zs.items()})

# ---- Convective-surface eigenvalues (appended): first 3 roots for each geometry and Bi ----
mp.mp.dps = 40
bev = []
for g in ["slab", "cylinder", "sphere"]:
    for Bi in [0.01, 0.1, 1, 10, 100]:
        B = mp.mpf(Bi)
        if g == "slab": f = lambda l: l * mp.sin(l) - B * mp.cos(l); br = lambda n: ((n - 1) * mp.pi, (n - mp.mpf(1)/2) * mp.pi)
        elif g == "sphere": f = lambda l: (1 - B) * mp.sin(l) - l * mp.cos(l); br = lambda n: ((n - 1) * mp.pi, n * mp.pi)
        else:
            f = lambda l: l * mp.besselj(1, l) - B * mp.besselj(0, l)
            br = lambda n: (mp.besseljzero(1, n - 1) if n > 1 else mp.mpf(0), mp.besseljzero(0, n))
        roots = []
        for n in (1, 2, 3):
            lo, hi = br(n)
            lo = lo + mp.mpf('1e-30') if lo == 0 else lo
            flo = f(lo)
            for _ in range(160):  # plain bisection at 40 digits: slow but independent of the library's solver
                mid = (lo + hi) / 2; fm = f(mid)
                if (fm < 0) == (flo < 0): lo, flo = mid, fm
                else: hi = mid
            roots.append(float((lo + hi) / 2))
        bev.append([g, Bi, roots])
out["biot_eigen"] = bev
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("biot eigen fixtures:", len(bev), bev[5])

# ---- Cantilever frequency equation (appended): roots of the RAW form at 60 digits, by bisection ----
mp.mp.dps = 60
cant = {}
for mu in [0, 0.25, 1, 5]:
    M = mp.mpf(mu)
    f = lambda l: 1 + mp.cos(l) * mp.cosh(l) + M * l * (mp.cos(l) * mp.sinh(l) - mp.sin(l) * mp.cosh(l))
    roots = []
    for n in range(1, (12 if mu == 0 else 4) + 1):
        lo, hi = (n - 1) * mp.pi + mp.mpf('1e-40'), n * mp.pi
        flo = f(lo)
        for _ in range(200):
            mid = (lo + hi) / 2; fm = f(mid)
            if (fm < 0) == (flo < 0): lo, flo = mid, fm
            else: hi = mid
        roots.append(float((lo + hi) / 2))
    cant[str(mu)] = roots
out["cantilever"] = cant
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("cantilever roots:", {k: v[:3] for k, v in cant.items()})

# ---- Beam end conditions (appended): raw frequency equations at 60 digits, plain bisection ----
mp.mp.dps = 60
def bis(f, lo, hi):
    flo = f(lo)
    for _ in range(200):
        mid = (lo + hi) / 2; fm = f(mid)
        if (fm < 0) == (flo < 0): lo, flo = mid, fm
        else: hi = mid
    return float((lo + hi) / 2)
bc = {}
bc["clamped-clamped"] = [bis(lambda l: mp.cos(l) * mp.cosh(l) - 1, n * mp.pi + mp.mpf('1e-9'), (n + 1) * mp.pi) for n in range(1, 9)]      # also free-free
bc["clamped-pinned"] = [bis(lambda l: mp.sin(l) * mp.cosh(l) - mp.cos(l) * mp.sinh(l), n * mp.pi, n * mp.pi + mp.pi / 2) for n in range(1, 9)]  # tan = tanh; also pinned-free
out["beam_bc"] = bc
# ---- Hyperbolic functions ----
hy = []
for x in [1e-10, 1e-5, 1e-3, 0.1, 0.5, 1, 2.5, 5, 10, 20, 50, 100, 300, 700, 710]:
    X = mp.mpf(x)
    hy.append([x, float(mp.sinh(X)), float(mp.cosh(X)), float(mp.tanh(X))])
out["hyperbolic"] = hy
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("beam bc:", {k: v[:2] for k, v in bc.items()}, "hyperbolic:", len(hy))

# ---- erfc at non-round x (audit: round x have exact squares and hid an x² rounding error) ----
import random
rng = random.Random(20261214)
mp.mp.dps = 50
er = []
for lo, hi in [(1, 3), (3, 6), (6, 10), (10, 26.5)]:
    for _ in range(60):
        x = rng.uniform(lo, hi)
        X = mp.mpf(x)
        er.append([x, float(mp.erfc(X)), float(mp.erfc(X) * mp.exp(X * X))])
out["erfc_random"] = er

# ---- Modified Bessel I_n, K_n (scaled), 50 digits ----
mp.mp.dps = 50
mb = []
for n in [0, 1, 2, 3, 5, 10, 20, 50, 100]:
    for x in [1e-6, 1e-3, 0.05, 0.3, 0.9, 1.0, 1.5, 2.0, 2.5, 4, 7, 10, 20, 35, 50, 100, 300, 700, 1000, 5000, 3e4]:
        X = mp.mpf(x)
        iS = mp.besseli(n, X) * mp.exp(-X)
        kS = mp.besselk(n, X) * mp.exp(X)
        f = lambda v: (None if abs(v) > mp.mpf('1.7e308') else float(v))
        mb.append([n, x, f(iS), f(kS)])
out["modbessel"] = mb
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("modbessel:", len(mb))

# ---- Gamma: log-gamma, gamma at negative and large arguments, Weibull coefficient of variation ----
mp.mp.dps = 50
gm = {"lgamma": [], "gamma": [], "weibull_cv": []}
for x in [1e-8, 1e-3, 0.3, 0.5, 0.999, 1, 1.5, 2, 2.5, 7.25, 30, 100, 171.5, 1000, 1e4, 1e6, 1e10]:
    gm["lgamma"].append([x, float(mp.loggamma(x))])
for x in [-0.5, -1.5, -2.5, -10.3, 0.1, 0.5, 1.5, 4.2, 10, 50.5, 100, 170.5]:
    gm["gamma"].append([x, float(mp.gamma(x))])
for b in [0.5, 1, 1.5, 2, 3.5, 10, 50, 1000, 1e5]:
    x = mp.mpf(1) / b
    gm["weibull_cv"].append([b, float(mp.sqrt(mp.gamma(1 + 2 * x) / mp.gamma(1 + x) ** 2 - 1))])
out["gammafn"] = gm
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("gammafn fixtures")

# ---- Bessel Y_nu with J, Y', J' (50 digits), and zeros of the annulus cross product ----
mp.mp.dps = 50
fy = lambda v: (float(v) if abs(v) < mp.mpf('1e300') else None)
by = []
for nu in [0, 1e-9, 0.001, 0.25, 0.5, 0.999, 1, 1.5, 2, 3.7, 5, 10, 20, 35.2, 50]:
    for x in [1e-6, 1e-3, 0.1, 0.5, 1, 1.99, 2, 2.01, 3, 5, 7.5, 10, 15, 24.9, 25, 25.1, 30, 45, 60, 100, 1000, 1e4, 1e5]:
        X = mp.mpf(x)
        by.append([nu, x, fy(mp.bessely(nu, X)), fy(mp.bessely(nu, X, 1)), fy(mp.besselj(nu, X)), fy(mp.besselj(nu, X, 1))])
cz = []
for n in [0, 1, 2]:
    for c in [1.1, 1.5, 2, 3.6, 10]:
        F = lambda l: mp.besselj(n, l) * mp.bessely(n, c * l) - mp.besselj(n, c * l) * mp.bessely(n, l)
        zs, l, step = [], mp.mpf('0.001'), mp.mpf(min(0.5, float(mp.pi / (c - 1) / 8)))
        fl = F(l)
        while len(zs) < 6:
            h = l + step; fh = F(h)
            if fl * fh < 0: zs.append(float(mp.findroot(F, (l, h), solver='anderson')))
            l, fl = h, fh
        cz.append([n, c, zs])
cs = []  # zeros of the derivative cross product J'_n(x)Y'_n(cx) - Y'_n(x)J'_n(cx) (DLMF 10.21.49)
for n in [0, 1, 2]:
    for c in [1.1, 1.5, 2, 2.3026, 3.6, 10]:
        G = lambda l: mp.besselj(n, l, 1) * mp.bessely(n, c * l, 1) - mp.bessely(n, l, 1) * mp.besselj(n, c * l, 1)
        zs, l, step = [], mp.mpf('0.0001'), mp.mpf(min(0.25, float(mp.pi / (c - 1) / 10)))
        gl = G(l)
        while len(zs) < 5:
            h = l + step; gh = G(h)
            if gl * gh < 0: zs.append(float(mp.findroot(G, (l, h), solver='anderson')))
            l, gl = h, gh
        cs.append([n, c, zs])
out["besselY"] = {"values": by, "cross": cz, "crossSlope": cs}
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("besselY:", len(by), "cross:", len(cz))

# ---- Lambert W (W0, W-1, Wright omega, offsets from the branch point) and E1, 50 digits ----
mp.mp.dps = 50
lw = {"w0": [], "wm1": [], "omega": [], "offset0": [], "offsetm1": [], "e1": []}
for x in [-0.36787944117144, -0.3678, -0.367, -0.3, -0.2, -0.1, -1e-3, -1e-10, 1e-300, 1e-20, 1e-5, 1e-3, 0.01, 0.5, 1, 2.718281828459045, 3, 10, 100, 1e3, 1.5e3, 1e5, 1e10, 1e20, 1e100, 1e300, 1.7e308]:
    X = mp.mpf(x)
    lw["w0"].append([x, float(mp.lambertw(X, 0).real)])
for x in [-0.36787944117144, -0.3678, -0.36, -0.3, -0.25, -0.2, -0.1, -1e-2, -1e-3, -1e-10, -1e-100, -1e-300]:
    X = mp.mpf(x)
    lw["wm1"].append([x, float(mp.lambertw(X, -1).real)])
for z in [-800, -700, -50, -5, -2, -1, 0, 0.5, 1, 5, 10, 100, 599, 601, 1e3, 1e5, 1e10, 1e100, 1e300]:
    Z = mp.mpf(z)
    om = mp.lambertw(mp.exp(Z)).real if z < 1e4 else mp.findroot(lambda w: w + mp.log(w) - Z, Z - mp.log(Z))
    lw["omega"].append([z, float(om)])
for t in [1e-30, 1e-20, 1e-12, 1e-8, 1e-5, 1e-4, 9.99e-4, 1.001e-3, 0.01, 0.1, 0.5]:
    T = mp.mpf(t); X = (T - 1) / mp.e
    lw["offset0"].append([t, float(mp.lambertw(X, 0).real)])
    lw["offsetm1"].append([t, float(mp.lambertw(X, -1).real)])
# dense just above x = 1, where the continued fraction needs the most terms (90–120)
for x in [1e-300, 1e-100, 1e-10, 1e-5, 1e-3, 0.01, 0.1, 0.5, 0.9, 0.999, 1, 1.001, 1.0018, 1.05, 1.0865, 1.1, 1.1355, 1.158, 1.2, 1.3, 1.4, 1.5, 2, 3, 5, 10, 20, 50, 100, 300, 700, 740, 1000, 1e4, 1e5]:
    X = mp.mpf(x); E = mp.e1(X)
    # DLMF 6.6.4 summed term by term for x ≤ 1 (no cancellation); E₁ + ln x + γ (DLMF 6.2.4) above, where the alternating sum would need far more digits
    Ein = mp.nsum(lambda n: (-1) ** (n - 1) * X ** n / (n * mp.factorial(n)), [1, mp.inf]) if x <= 1 else E + mp.log(X) + mp.euler
    lw["e1"].append([x, float(E) if E > mp.mpf('1e-307') else 0.0, float(E * mp.exp(X)), float(Ein)])
out["lambertExpint"] = lw
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("lambert/expint fixtures")

# ---- Colebrook-White friction factors and diode-resistor currents, solved with findroot at 40 digits ----
mp.mp.dps = 40
cb = []
for Re in [4000, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9]:
    for rr in [0, 1e-6, 1e-4, 1e-3, 0.01, 0.05]:
        F = lambda x: x + 2 * mp.log10(mp.mpf(rr) / mp.mpf('3.7') + mp.mpf('2.51') / (mp.mpf(Re) * 1) * x)
        x = mp.findroot(F, 7)
        cb.append([Re, rr, float(1 / x ** 2)])
dd = []
VT = mp.mpf('0.025852')
for (V, R, Is, n) in [(5, 1000, 2.5e-9, 1.75), (1, 10, 2.5e-9, 1.75), (0.3, 100, 2.5e-9, 1.75), (-5, 1000, 2.5e-9, 1.75), (12, 470, 1e-14, 1.0), (3.3, 150, 1e-18, 2.0), (0.6, 1e5, 1e-12, 1.2), (50, 1, 1e-9, 1.5)]:
    V, R, Is, n = mp.mpf(V), mp.mpf(R), mp.mpf(Is), mp.mpf(n)
    g = lambda u: (V - u) / R - Is * (mp.exp(u / (n * VT)) - 1)
    lo, hi = -abs(V) - 1, max(V, mp.mpf(0))  # g > 0 at lo, g < 0 at hi; g decreases in u
    for _ in range(220):
        mid = (lo + hi) / 2
        if g(mid) > 0: lo = mid
        else: hi = mid
    u = (lo + hi) / 2
    dd.append([float(V), float(R), float(Is), float(n), float((V - u) / R)])
out["colebrookDiode"] = {"colebrook": cb, "diode": dd, "VT": float(VT)}
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("colebrook/diode fixtures", len(cb), len(dd))

# ---- Airy functions (DLMF ch. 9) at 50 digits; scaled forms for x > 0; zeros; Greenhill's J_{-1/3} root ----
mp.mp.dps = 50
ay = {"vals": [], "scaled": [], "zeros": {}}
XS = [-2800, -1000, -300, -100, -50.5, -20, -11.3, -10, -7.25, -5, -4.0879, -3, -2.338, -2.0001, -2, -1.9999, -1.5, -1, -0.5, -1e-5, 0, 1e-5, 0.3, 0.5, 0.9999, 1, 1.0001, 1.5, 2, 3, 4.5, 6, 9.9999, 10, 10.0001, 15, 25, 50, 100, 103]
for x in XS:
    X = mp.mpf(x)
    ay["vals"].append([x, float(mp.airyai(X)), float(mp.airyai(X, 1)), float(mp.airybi(X)), float(mp.airybi(X, 1))])
for x in [0.5, 1, 1.0001, 2, 5, 10, 10.0001, 30, 100, 104, 200, 1000, 1e4, 1e5]:
    X = mp.mpf(x); Z = mp.mpf(2) / 3 * X ** mp.mpf(1.5)
    ay["scaled"].append([x, float(mp.airyai(X) * mp.exp(Z)), float(mp.airyai(X, 1) * mp.exp(Z)), float(mp.airybi(X) * mp.exp(-Z)), float(mp.airybi(X, 1) * mp.exp(-Z))])
ay["zeros"]["ai"] = [float(mp.airyaizero(k)) for k in range(1, 21)] + [float(mp.airyaizero(100)), float(mp.airyaizero(1000))]
ay["zeros"]["aip"] = [float(mp.airyaizero(k, 1)) for k in range(1, 21)] + [float(mp.airyaizero(100, 1)), float(mp.airyaizero(1000, 1))]
ay["zeros"]["bi"] = [float(mp.airybizero(k)) for k in range(1, 21)] + [float(mp.airybizero(100)), float(mp.airybizero(1000))]
# random oscillatory points, for an error measured against the local amplitude M(x) = sqrt(Ai² + Bi²)
import random
random.seed(9)
ay["rand"] = []
for _ in range(300):
    x = -10 ** random.uniform(-1, 3.4)
    X = mp.mpf(x)
    ay["rand"].append([x, float(mp.airyai(X)), float(mp.airyai(X, 1)), float(mp.airybi(X)), float(mp.airybi(X, 1))])
for _ in range(200):
    x = 10 ** random.uniform(-1, 2.3)
    X = mp.mpf(x); Z = mp.mpf(2) / 3 * X ** mp.mpf(1.5)
    ay["rand"].append([x, float(mp.airyai(X) * mp.exp(Z)), float(mp.airyai(X, 1) * mp.exp(Z)), float(mp.airybi(X) * mp.exp(-Z)), float(mp.airybi(X, 1) * mp.exp(-Z))])
# Greenhill's heavy column: first zero of J_{-1/3}, and y with (2/3) y^{3/2} = j
j = mp.findroot(lambda t: mp.besselj(mp.mpf(-1) / 3, t), 1.87)
yg = (mp.mpf(3) / 2 * j) ** (mp.mpf(2) / 3)
ay["greenhill"] = [float(j), float(yg), float(yg ** 3)]
out["airy"] = ay
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("airy fixtures", float(yg), float(yg ** 3))

# ---- Legendre polynomials and Gauss–Legendre rules at 50 digits ----
mp.mp.dps = 50
lg = {"P": [], "dP": [], "gauss": {}}
for n in [0, 1, 2, 3, 5, 10, 20, 50, 100, 500, 1000]:
    for x in [-1, -0.999, -0.7, -0.3, 0, 1e-5, 0.25, 0.5, 0.9, 0.99999, 1]:
        X = mp.mpf(x)
        lg["P"].append([n, x, float(mp.legendre(n, X))])
        if abs(x) < 1:
            lg["dP"].append([n, x, float(mp.diff(lambda t: mp.legendre(n, t), X))])
def gl_nodes(n):
    xs = []
    for k in range(1, n // 2 + 1):
        th = mp.pi * (4 * k - 1) / (4 * n + 2)
        z0 = (1 - mp.mpf(1) / (8 * n * n) + mp.mpf(1) / (8 * n ** 3)) * mp.cos(th)
        z = mp.findroot(lambda t: mp.legendre(n, t), z0)
        dp = mp.diff(lambda t: mp.legendre(n, t), z)
        xs.append([float(z), float(2 / ((1 - z * z) * dp * dp))])
    return xs
for n in [2, 3, 5, 10, 20, 64]:
    lg["gauss"][str(n)] = gl_nodes(n)
out["legendre"] = lg
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("legendre fixtures")

# ---- Chebyshev polynomials T_n, U_n at 50 digits, inside and outside [-1, 1] ----
mp.mp.dps = 50
cb = {"T": [], "U": []}
for n in [0, 1, 2, 3, 5, 8, 13, 50, 200, 1000]:
    for x in [-1, -0.999999, -0.5, 0, 0.3, 0.9, 0.999999, 1, 1.0001, 1.5, 3, -2.5, 10]:
        X = mp.mpf(x)
        # closed forms at 50 digits (DLMF 18.5.1-18.5.2): cos(n acos x), cosh(n acosh|x|); U from sin((n+1)t)/sin t
        if abs(X) <= 1:
            th = mp.acos(X); t = mp.cos(n * th)
            u = (n + 1) * (1 if X > 0 or n % 2 == 0 else -1) if abs(X) == 1 else mp.sin((n + 1) * th) / mp.sin(th)
            cb["U"].append([n, x, float(u)])
        else:
            t = mp.cosh(n * mp.acosh(abs(X))) * (-1 if (X < 0 and n % 2) else 1)
        if abs(t) < mp.mpf('1e300'):
            cb["T"].append([n, x, float(t)])
out["chebyshev"] = cb
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("chebyshev fixtures")

# ---------------- incomplete gamma (DLMF 8.2.4) ----------------
mp.mp.dps = 60
def igPQ(A, X):
    if A < 1000:
        return mp.gammainc(A, 0, X, regularized=True), mp.gammainc(A, X, mp.inf, regularized=True)
    with mp.workdps(400):  # Kummer: P = x^a e^-x / Gamma(a+1) * 1F1(1; a+1; x)
        P = mp.exp(A * mp.log(X) - X - mp.loggamma(A + 1)) * mp.hyp1f1(1, A + 1, X, maxterms=10**7)
        return +P, 1 - P
ig = {"PQ": [], "inv": []}
for a in ["1e-3", "0.01", "0.1", "0.5", "1", "1.5", "2.5", "5", "10", "17.5", "50", "100", "1000", "1e4", "1e5"]:
    A = mp.mpf(a)
    for r in ["1e-6", "0.01", "0.1", "0.5", "0.9", "0.99", "1", "1.01", "1.1", "1.5", "2", "3", "5"]:
        X = A * mp.mpf(r)
        if float(A) >= 100 and r not in ["0.5", "0.9", "0.99", "1", "1.01", "1.1", "1.5"]:
            continue
        P, Q = igPQ(A, X)
        if P > mp.mpf('1e-300') and Q > mp.mpf('1e-300'):
            ig["PQ"].append([float(A), float(X), float(P), float(Q)])
    for x in ["0.001", "0.3", "1", "1.4", "4", "20", "60"]:
        X = mp.mpf(x)
        if float(A) > 100: continue
        P = mp.gammainc(A, 0, X, regularized=True); Q = mp.gammainc(A, X, mp.inf, regularized=True)
        if P > mp.mpf('1e-300') and Q > mp.mpf('1e-300'):
            ig["PQ"].append([float(A), float(X), float(P), float(Q)])
# chi-squared upper-tail percentage points: x with Q(nu/2, x/2) = q
for nu in [1, 2, 3, 4, 6, 10, 20, 50, 200]:
    for q in ["0.5", "0.1", "0.05", "0.01", "1e-6"]:
        Qt = mp.mpf(q); a = mp.mpf(nu) / 2
        x = mp.findroot(lambda t: mp.log(mp.gammainc(a, t, mp.inf, regularized=True)) - mp.log(Qt), (mp.mpf('1e-6'), mp.mpf(nu) * 20 + 100), solver='illinois')
        ig["inv"].append([nu, float(Qt), float(2 * x)])
out["incgamma"] = ig
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("incgamma fixtures", len(ig["PQ"]), len(ig["inv"]))

# ---------------- Hertz contact (complete elliptic integrals; Boussinesq on the axis) ----------------
mp.mp.dps = 30
hz = {"shape": [], "axis": []}
for kp_ in ['0.999', '0.9', '0.7', '0.5', '0.3', '0.1', '0.01', '0.001']:
    kp_ = mp.mpf(kp_); m_ = 1 - kp_**2; K_ = mp.ellipk(m_); E_ = mp.ellipe(m_)
    hz["shape"].append([float(kp_), float((E_/(1-m_) - K_)/(K_ - E_)), float((K_ - E_)/m_), float(K_), float(E_)])
def hz_axis(a, b, nu, z):
    def f(u, ph, which):
        x = a*mp.sin(u)*mp.cos(ph); y = b*mp.sin(u)*mp.sin(ph)
        F = a*b*mp.sin(u)*mp.cos(u)**2*4
        rho2 = x*x+y*y; r = mp.sqrt(rho2+z*z)
        c2 = (x*x-y*y)/rho2; sx2 = x*x/rho2; sy2 = y*y/rho2
        k1 = (1-2*nu)/(r*(r+z))
        if which == 0: return F/(2*mp.pi)*(k1*c2 + (1-2*nu)*z*sy2/r**3 - 3*z*x*x/r**5)
        if which == 1: return F/(2*mp.pi)*(-k1*c2 + (1-2*nu)*z*sx2/r**3 - 3*z*y*y/r**5)
        return -3*F*z**3/(2*mp.pi*r**5)
    return [float(mp.quad(lambda u, ph: f(u, ph, w), [0, mp.pi/4, mp.pi/2], [0, mp.pi/2])) for w in range(3)]
for z_ in ['0.05', '0.15', '0.3', '0.6']:
    hz["axis"].append([1.0, 0.3, 0.3, float(z_)] + hz_axis(mp.mpf(1), mp.mpf('0.3'), mp.mpf('0.3'), mp.mpf(z_)))
out["hertz"] = hz
mp.mp.dps = 40
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("hertz fixtures")

# ---------------- Jacobian elliptic functions (DLMF ch 22) and the elliptic-filter prototype ----------------
mp.mp.dps = 40
jf = {"real": [], "complex": [], "F": [], "nome": [], "ellip": []}
# moduli and arguments are taken as the exact values of the doubles the code receives (k near 1 is ill-conditioned in k)
for k_ in ['0', '0.1', '0.5', '0.8', '0.95', '0.999', '0.999999', '1']:
    K_ = mp.mpf(float(k_)); m_ = K_**2
    for x_ in ['0', '0.01', '0.3', '1', '1.7', '2.5', '-3.3', '7.77', '25', '100']:
        X_ = mp.mpf(float(x_))
        jf["real"].append([float(X_), float(K_), float(mp.ellipfun('sn', X_, m=m_)), float(mp.ellipfun('cn', X_, m=m_)), float(mp.ellipfun('dn', X_, m=m_))])
    if K_ < 1:
        Kc = mp.ellipk(m_)
        for f_ in ['0.25', '0.5', '0.75', '0.999', '1', '1.001', '2.5', '3.999']:   # around the quarter periods, x = f K
            X_ = mp.mpf(float(mp.mpf(f_) * Kc))
            jf["real"].append([float(X_), float(K_), float(mp.ellipfun('sn', X_, m=m_)), float(mp.ellipfun('cn', X_, m=m_)), float(mp.ellipfun('dn', X_, m=m_))])
for k_ in ['0.3', '0.8', '0.99']:
    m_ = mp.mpf(float(k_))**2
    for (x_, y_) in [('0.4', '0.7'), ('1.2', '-0.5'), ('0.1', '2.2'), ('2', '1')]:
        Z_ = mp.mpc(float(x_), float(y_))
        jf["complex"].append([float(mp.mpf(x_)), float(mp.mpf(y_)), float(mp.mpf(k_))] + [float(v) for f in ('sn', 'cn', 'dn') for v in (mp.re(mp.ellipfun(f, Z_, m=m_)), mp.im(mp.ellipfun(f, Z_, m=m_)))])
for (p_, k_) in [('0.3', '0.5'), ('1', '0.8'), ('1.5', '0.99'), ('1.5707', '0.999999'), ('0.7', '0.001')]:
    jf["F"].append([float(p_), float(k_), float(mp.ellipf(mp.mpf(float(p_)), mp.mpf(float(k_))**2))])
for k_ in ['1e-6', '0.01', '0.3', '0.7', '0.95', '0.9999', '0.99999999']:
    q_ = mp.qfrom(m=mp.mpf(float(k_))**2)
    jf["nome"].append([float(mp.mpf(k_)), float(q_)])
try:
    import numpy as _np, scipy.signal as _ss  # independent reference for the elliptic prototype (scipy's ellipap)
    from scipy.special import ellipk as _K
    for (n_, Ap_, sel_) in [(2, 1.0, 0.5), (3, 1.0, 0.5), (4, 0.5, 0.8), (5, 0.1, 0.9), (6, 0.1, 0.5), (8, 1.0, 0.95)]:
        # the stopband attenuation that this n, Ap and selectivity reach, from the nome form of the degree equation (40 digits)
        kk = mp.mpf(float(sel_)); q1 = mp.qfrom(m=kk**2)**n_; k1 = mp.sqrt(mp.mfrom(q=q1)); ep2 = mp.mpf(10)**(mp.mpf(Ap_)/10) - 1
        As_ = 10*mp.log10(1 + ep2/k1**2)
        z, p, g = _ss.ellipap(n_, Ap_, float(As_))
        jf["ellip"].append({"n": n_, "Ap": Ap_, "sel": sel_, "As": float(As_), "zeros": sorted(float(abs(v.imag)) for v in z if v.imag > 0),
                            "poles": sorted([[float(v.real), float(v.imag)] for v in p if v.imag >= -1e-14], key=lambda t: t[1])})
except ImportError:
    print("scipy not available: elliptic-filter reference skipped")
out["jacobi"] = jf
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("jacobi fixtures", len(jf["real"]), len(jf["ellip"]))

# ---- Struve functions (DLMF ch 11) and the baffled piston ----
st = {"H": [], "L": [], "piston": [], "dir": []}
for nu_ in ['0', '0.25', '0.5', '1', '1.5', '2', '3.7', '5', '10']:
    nu = mp.mpf(float(nu_))
    for x_ in ['0.001', '0.1', '0.5', '1', '2', '3', '4.5', '6', '8', '10', '12.5', '15', '20', '25', '30', '40', '60', '100', '200', '500']:
        x = mp.mpf(float(x_))
        st["H"].append([float(nu), float(x), float(mp.struveh(nu, x)), float(mp.bessely(nu, x))])
    for x_ in ['0.001', '0.1', '1', '3', '7', '15', '30', '60', '120', '300', '600']:
        x = mp.mpf(float(x_))
        st["L"].append([float(nu), float(x), float(mp.struvel(nu, x))])
for ka_ in ['0.001', '0.01', '0.05', '0.1185', '0.3', '0.5', '1', '1.5', '1.9', '2.5', '3.5', '5', '7.5', '10', '20', '50', '100']:
    ka = mp.mpf(float(ka_)); x = 2*ka
    st["piston"].append([float(ka), float(1 - 2*mp.besselj(1, x)/x), float(2*mp.struveh(1, x)/x)])
for lev_ in ['0.7071067811865476', '0.5', '0.1']:
    lev = mp.mpf(float(lev_))
    u = mp.findroot(lambda u: 2*mp.besselj(1, u)/u - lev, 2.0)
    st["dir"].append([float(lev), float(u)])
out["struve"] = st
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("struve fixtures", len(st["H"]), len(st["L"]), len(st["piston"]))

# ---- Mathieu (DLMF ch 28): characteristic values and Fourier coefficients from mpmath's own symmetric
# eigensolver at 30 digits (independent of the bisection in mathieu.ts), Floquet traces from mpmath's ODE solver ----
mt = {"char": [], "fn": [], "floquet": []}
with mp.workdps(30):
    def fam_matrix(fam, q, N):
        M = mp.zeros(N, N)
        for m in range(N):
            k = 2*m if fam == 'ae' else (2*m+2 if fam == 'be' else 2*m+1)
            M[m, m] = k*k
            if m+1 < N: M[m, m+1] = M[m+1, m] = q
        if fam == 'ae': M[0, 1] = M[1, 0] = mp.sqrt(2)*q
        if fam == 'ao': M[0, 0] += q
        if fam == 'bo': M[0, 0] -= q
        return M
    def fam_eigs(fam, q, N=70):
        E_, Q_ = mp.eigsy(fam_matrix(fam, q, N))
        idx = sorted(range(N), key=lambda i: E_[i])
        return [E_[i] for i in idx], [[Q_[r, i] for r in range(N)] for i in idx]
    for q_ in ['0', '0.1', '1', '5', '10', '25', '50', '100', '-1', '-5']:
        q = mp.mpf(float(q_))
        ev = {f: fam_eigs(f, q) for f in ('ae', 'ao', 'bo', 'be')}
        A_ = [ev['ae'][0][n//2] if n % 2 == 0 else ev['ao'][0][(n-1)//2] for n in range(9)]
        B_ = [ev['bo'][0][(n-1)//2] if n % 2 == 1 else ev['be'][0][n//2-1] for n in range(1, 9)]
        mt["char"].append([float(q)] + [float(v) for v in A_] + [float(v) for v in B_])
        if q_ in ('1', '5', '25'):
            for (kind, n) in [('ce', 0), ('ce', 1), ('ce', 2), ('ce', 5), ('se', 1), ('se', 2), ('se', 4)]:
                fam = ('ae' if n % 2 == 0 else 'ao') if kind == 'ce' else ('bo' if n % 2 else 'be')
                j = n//2 if kind == 'ce' else ((n-1)//2 if n % 2 else n//2-1)
                vec = ev[fam][1][j]
                ks = [2*m if fam == 'ae' else (2*m+2 if fam == 'be' else 2*m+1) for m in range(len(vec))]
                co = list(vec)
                if fam == 'ae': co[0] = co[0]/mp.sqrt(2)
                s0 = sum(co) if kind == 'ce' else sum(k*c for k, c in zip(ks, co))
                if s0 < 0: co = [-c for c in co]
                for z_ in ['0', '0.3', '0.785', '1.2', '1.5707963267948966', '2.9']:
                    z = mp.mpf(float(z_))
                    val = sum(c*(mp.cos(k*z) if kind == 'ce' else mp.sin(k*z)) for c, k in zip(co, ks))
                    mt["fn"].append([kind, n, float(q), float(z), float(val)])
    for (a_, q_) in [('1', '0.1'), ('1.2', '0.3'), ('-0.002', '0.1'), ('-0.002', '0.05'), ('0.3', '0.5'), ('4', '1'), ('10', '3'), ('-5', '8'), ('25', '10'), ('0.5', '0.95')]:
        a = mp.mpf(float(a_)); q = mp.mpf(float(q_))
        sol = mp.odefun(lambda z, y: [y[1], -(a - 2*q*mp.cos(2*z))*y[0]], 0, [1, 0])
        mt["floquet"].append([float(a), float(q), float(sol(mp.pi)[0])])
out["mathieu"] = mt
with open("src/numerics/__fixtures__/reference.json", "w") as f_:
    json.dump(out, f_)
print("mathieu fixtures", len(mt["char"]), len(mt["fn"]), len(mt["floquet"]))
