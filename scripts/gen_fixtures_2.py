"""Reference values for the functions added in v0.24 (theta, polylogarithm, incomplete beta, Kummer, sine and cosine
integrals, Hermite, Bernoulli, spheroidal, coalescing saddles), from mpmath with 50 significant digits or, where mpmath
has no routine, from an independent high-precision calculation written out here.

Each sec_* function is one independent part; they run side by side.
Run: python3 scripts/gen_fixtures_2.py [section ...]   (requires: pip install mpmath)
"""
import json, os, sys, time
from multiprocessing import Pool
import mpmath as mp

mp.mp.dps = 50
F = float
FILE = "src/numerics/__fixtures__/reference2.json"

def sec_theta():
    out = {}
    # ---- theta functions: the defining q-series summed at high precision, not the image form ----
    def theta(j, z, s):
        q = mp.exp(-mp.pi * s)
        t = mp.mpf(0) if j < 3 else mp.mpf(1)
        n = 0 if j < 3 else 1
        while True:
            m = n + mp.mpf(1) / 2 if j < 3 else mp.mpf(n)
            w = 2 * q ** (m * m)
            t += (-1 if (j in (1, 4) and n % 2) else 1) * w * (mp.sin(2 * m * z) if j == 1 else mp.cos(2 * m * z))
            if w < mp.mpf(10) ** -(mp.mp.dps - 2):
                return t
            n += 1
    th = []
    for s in [0.005, 0.02, 0.1, 0.3, 0.7, 0.999, 1.0, 1.7, 4]:
        mp.mp.dps = 50 if s > 0.05 else 260   # θ₄(0) at s = 0.005 is 1e-67: the alternating series needs the digits
        for j in (1, 2, 3, 4):
            for z in [0, 0.3, 1.1, 1.5707, 2.9, -4.4]:
                th.append([j, z, s, F(theta(j, mp.mpf(z), mp.mpf(s)))])
    mp.mp.dps = 50
    out["theta"] = th
    V = lambda w: theta(4, 0, w / mp.pi)          # w = π²Fo, q = e^{−w}
    out["flash"] = [[p, F(mp.findroot(lambda w: V(w) - mp.mpf(p) / 100, 1.2) / mp.pi**2)] for p in (10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90)]
    # rear face with loss: Laplace transform inverted numerically (Talbot), independent of the eigenfunction series
    def rear_laplace(Bi, Fo):
        f = lambda p: mp.sqrt(p) / ((p + Bi * Bi) * mp.sinh(mp.sqrt(p)) + 2 * Bi * mp.sqrt(p) * mp.cosh(mp.sqrt(p)))
        return mp.invertlaplace(f, Fo, method="talbot", degree=40)
    out["flashLoss"] = [[Bi, Fo, F(rear_laplace(mp.mpf(Bi), mp.mpf(Fo)))] for Bi in (0.02, 0.1, 0.5, 2) for Fo in (0.03, 0.1, 0.1388, 0.5, 2)]
    return out

def sec_zeta():
    out = {}
    # ---- zeta, polylogarithm, Fermi–Dirac, blackbody bands ----
    out["zeta"] = [[s, F(mp.zeta(s))] for s in (-7.5, -5, -3, -1.5, -1, -0.5, 0.25, 0.5, 0.9, 1.1, 1.5, 2, 2.5, 3, 4, 7.5, 12, 30)]
    pl = []
    for s in (0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10):
        for z in (-1e6, -300, -20, -5.5, -4.9, -2, -1, -0.7, -0.5, -0.2, 0.1, 0.499, 0.501, 0.8, 0.99, 0.9999, 1):
            if z == 1 and s <= 1:
                continue
            pl.append([s, z, F(mp.re(mp.polylog(s, mp.mpf(z)))) if abs(z) <= 1 else F(-mp.quad(lambda t: t ** (mp.mpf(s) - 1) / (mp.exp(t - mp.log(-z)) + 1), [0, 0.5, mp.log(-z), mp.log(-z) + 5, mp.log(-z) + 30, mp.log(-z) + 160]) / mp.gamma(s))])
    out["polylog"] = pl
    out["fermi"] = [[j, x, F(mp.quad(lambda y: 2 * y ** (2 * mp.mpf(j) + 1) / (mp.exp(y * y - x) + 1), [0] + ([mp.sqrt(x) * k / 4 for k in range(1, 5)] if x > 0 else [1]) + [mp.sqrt(max(x, 1)) + 1, mp.sqrt(max(x, 1)) + 4, mp.sqrt(max(x, 1)) + 12]) / mp.gamma(mp.mpf(j) + 1))] for j in (-0.5, 0.5, 1.5) for x in (-5, -0.5, 0, 1.5, 1.7, 4, 12, 25, 39, 41, 200)]
    c2 = mp.mpf("6.62607015e-34") * 299792458 / mp.mpf("1.380649e-23")
    band = lambda lT: mp.quad(lambda t: t**3 / mp.expm1(t), [c2 / lT, c2 / lT + 1, c2 / lT + 5, c2 / lT + 20, c2 / lT + 130]) * 15 / mp.pi**4
    out["band"] = [[lT, F(band(mp.mpf(lT) * mp.mpf(10) ** -6)), F(1 - band(mp.mpf(lT) * mp.mpf(10) ** -6))] for lT in (300, 1000, 2000, 2898, 4107, 6000, 10000, 14000, 14400, 20000, 60000, 1000000)]
    return out

def sec_ibeta():
    out = {}
    # ---- incomplete beta ----
    ib = []
    for a, b in [(0.5, 0.5), (0.5, 5), (2, 0.5), (1, 20), (3, 18), (9.5, 10.5), (40, 7), (250, 300), (5000, 4000), (0.5, 5000), (100000, 0.5)]:
        m = mp.mpf(a) / (a + b); sd = mp.sqrt(m * (1 - m) / (a + b + 1))
        for x in sorted({mp.mpf(round(float(min(max(m + k * sd, sd * mp.mpf("1e-3")), 1 - (1 - m) * mp.mpf("1e-3"))), 15)) for k in (-6, -3, -1, 0, 0.7, 2, 5)}):
            if not 0 < x < 1:
                continue
            # work with the double nearest to x, so the comparison is not about rounding the argument
            X = mp.mpf(float(x))
            mp.mp.dps = 60
            lo = mp.quad(lambda t: t ** (mp.mpf(a) - 1) * (1 - t) ** (mp.mpf(b) - 1), [0, X / 8, X / 2, X]) if a < 60 and b < 60 and a >= 1 else mp.betainc(a, b, 0, X)
            p = lo / mp.beta(a, b)
            q = mp.betainc(b, a, 0, 1 - X) / mp.beta(a, b)
            mp.mp.dps = 50
            ib.append([a, b, float(x), F(p), F(q)])
    out["ibeta"] = ib
    return out

def sec_tfactor():
    out = {}
    tt = []
    for nu in (1, 2, 4, 9, 29, 200):
        for C in (0.5, 0.9, 0.95, 0.99, 0.999):
            # density integrated directly
            dens = lambda t: mp.gamma((nu + 1) / mp.mpf(2)) / (mp.sqrt(nu * mp.pi) * mp.gamma(nu / mp.mpf(2))) * (1 + t * t / nu) ** (-(nu + 1) / mp.mpf(2))
            # start from the closed incomplete-beta form, then confirm with the density
            g = lambda u: mp.log(mp.betainc(mp.mpf(nu) / 2, mp.mpf(1) / 2, 0, nu / (nu + mp.exp(2 * u)), regularized=True) / (1 - mp.mpf(C)))
            a_, b_ = mp.mpf(-3), mp.mpf(8)
            for _ in range(12):
                c_ = (a_ + b_) / 2
                a_, b_ = (c_, b_) if g(c_) > 0 else (a_, c_)
            t = mp.exp(mp.findroot(g, (a_, b_)))
            assert abs(2 * mp.quad(dens, [0, t / 4, t]) - mp.mpf(C)) < mp.mpf(10) ** -20, (nu, C)
            tt.append([nu, C, F(t)])
    out["tfactor"] = tt
    return out

def sec_pass_rate():
    out = {}
    cp = []
    for k, n in [(0, 10), (1, 10), (2, 20), (5, 50), (30, 1000), (19, 20)]:
        for C in (0.9, 0.95):
            al = (1 - mp.mpf(C)) / 2
            cdf = lambda kk, p: mp.fsum(mp.binomial(n, i) * p**i * (1 - p) ** (n - i) for i in range(kk + 1))
            hi = mp.findroot(lambda p: cdf(k, p) - al, (mp.mpf(k) / n + 0.001, 0.9999), solver="anderson", tol=1e-60, maxsteps=300)
            lo = mp.mpf(0) if k == 0 else mp.findroot(lambda p: 1 - cdf(k - 1, p) - al, (mp.mpf(10) ** -6, mp.mpf(k) / n), solver="anderson", tol=1e-60, maxsteps=300)
            cp.append([k, n, C, F(lo), F(hi)])
    out["cp"] = cp
    return out


# ---- Kummer's function and the Graetz problem ----
def sec_kummer():
    out = {}
    out["kummer"] = [[a, b, x, F(mp.hyp1f1(mp.mpf(a), mp.mpf(b), mp.mpf(x), zeroprec=400))] for a in (-250.3, -39.2, -19.5, -7, -3.25, -1, -0.4, 0, 0.5, 2, 30) for b in (0.5, 1, 1.5, 4) for x in (-300, -40, -3, -0.2, 0.05, 1, 6, 25, 80, 160, 400)]
    R = lambda l, r: mp.exp(-l * r * r / 2) * mp.hyp1f1(mp.mpf(1) / 2 - l / 4, 1, l * r * r)
    rows = []
    mp.mp.dps = 25
    for n in (0, 1, 2, 9, 39):
        l = mp.findroot(lambda l: R(l, 1), 4 * n + mp.mpf(8) / 3)
        # C from the λ-derivative of R at the wall (Sturm–Liouville identity), not from the integrals the library uses
        Rl, Rr = mp.diff(lambda t: R(t, 1), l), mp.diff(lambda r: R(l, r), 1)
        C = -2 / (l * Rl)
        rows.append([n, F(l), F(C), F(-C * Rr / 2)])
    mp.mp.dps = 50
    out["graetz"] = rows
    return out

# ---- sine and cosine integrals, dipole ----
def sec_sici():
    out = {}
    out["sici"] = [[x, F(mp.si(x)), F(mp.ci(x))] for x in (1e-8, 0.01, 0.3, 1, 2, 3.14159, 3.99, 4.01, 5, 6.2831853, 9.7, 15, 31.4, 100, 1000, 12345.6)]
    eta = mp.mpf("376.730313668")
    # thin dipole, sinusoidal current: the field integrals done by quadrature (no Si or Ci)
    rows = []
    mp.mp.dps = 20
    for L in (0.1, 0.25, 0.47, 0.5, 0.75, 1.25):
        for a in (1e-5, 1e-3, 5e-3):
            k = 2 * mp.pi; h = mp.mpf(L) / 2
            R1 = lambda z: mp.sqrt(a * a + (z - h) ** 2); R2 = lambda z: mp.sqrt(a * a + (z + h) ** 2); r0 = lambda z: mp.sqrt(a * a + z * z)
            E = lambda z: mp.expj(-k * R1(z)) / R1(z) + mp.expj(-k * R2(z)) / R2(z) - 2 * mp.cos(k * h) * mp.expj(-k * r0(z)) / r0(z)
            pts = [0] + [mp.mpf(a) * f for f in (1, 5, 30)] + [h / 2] + [h - mp.mpf(a) * f for f in (30, 5, 1)] + [h]
            pts = sorted(p for p in set(pts) if 0 <= p <= h)
            Z = 1j * eta / (4 * mp.pi) * 2 * mp.quad(lambda z: mp.sin(k * (h - z)) * E(z), pts)
            rows.append([L, a, F(Z.real), F(Z.imag)])
    out["dipole"] = rows
    out["dipolePattern"] = []
    for L in (0.1, 0.5, 1, 1.25):
        f = lambda t: ((mp.cos(mp.pi * L * mp.cos(t)) - mp.cos(mp.pi * L)) / mp.sin(t)) ** 2 if 0 < t < mp.pi else mp.mpf(0)
        P = mp.quad(lambda t: f(t) * mp.sin(t), mp.linspace(0, mp.pi, 7))
        out["dipolePattern"].append([L, F(eta / (2 * mp.pi) * P), F(2 * f(mp.pi / 2) / P)])
    mp.mp.dps = 50
    return out

# ---- Hermite, Bernoulli ----
def sec_hermite():
    out = {}
    out["hermite"] = [[n, x, F(mp.hermite(n, mp.mpf(x)) * mp.exp(-mp.mpf(x) ** 2 / 2) / mp.sqrt(mp.mpf(2) ** n * mp.factorial(n) * mp.sqrt(mp.pi)))] for n in (0, 1, 2, 3, 7, 20, 60, 100) for x in (0, 0.3, 1.1, 2.9, 5, 9.3, 13.9, 16)]
    out["bernpoly"] = [[n, x, F(mp.bernpoly(n, mp.mpf(x)))] for n in (0, 1, 2, 3, 4, 7, 12, 20, 21, 30, 41) for x in (0, 0.1, 0.25, 0.5, 0.77, 1, 1.6, -0.4)]
    return out

# ---- spheroidal functions and Slepian's concentration ratio ----
def sec_spheroidal():
    out = {"prolate": [], "dpss": []}
    mp.mp.dps = 30
    for c in (0.5, 2, 5, 10, 20):
        for n in (0, 1, 2, 5, 9):
            K = 40
            par = n % 2
            ks = [par + 2 * i for i in range(K)]
            A = mp.zeros(K)
            for i, k in enumerate(ks):   # (1 − x²)w″ − 2xw′ − c²x²w = −χw in normalized Legendre polynomials
                A[i, i] = k * (k + 1) + mp.mpf(c) ** 2 * mp.mpf(2 * k * (k + 1) - 1) / ((2 * k + 3) * (2 * k - 1))
                if i + 1 < K:
                    A[i, i + 1] = A[i + 1, i] = mp.mpf(c) ** 2 * (k + 2) * (k + 1) / ((2 * k + 3) * mp.sqrt((2 * k + 1) * mp.mpf(2 * k + 5)))
            E, Q = mp.eigsy(A)
            i = (n - par) // 2
            v = Q[:, i]
            f = lambda x: mp.fsum(v[j] * mp.sqrt(mp.mpf(2 * k + 1) / 2) * mp.legendre(k, x) for j, k in enumerate(ks))
            # concentration: ∫∫ kernel, through |∫ e^{icxt} f dt|² at x = 1
            m = mp.quad(lambda t: (mp.cos(c * t) if par == 0 else mp.sin(c * t)) * f(t), mp.linspace(-1, 1, 9))
            Lam = c / (2 * mp.pi) * (m / f(mp.mpf(1))) ** 2
            s = mp.sign(f(mp.mpf("0.999999")))
            out["prolate"].append([c, n, F(E[i]), F(Lam), F(s * f(mp.mpf("0.3")) * mp.sqrt(mp.mpf(2) / (2 * n + 1))), F(s * f(1) * mp.sqrt(mp.mpf(2) / (2 * n + 1)))])
    # discrete windows: top eigenvector of the full sinc matrix (not the tridiagonal one the library uses)
    for N, NW in ((8, 2), (17, 3), (24, 4)):
        W = mp.mpf(NW) / N
        M = mp.matrix(N, N)
        for i in range(N):
            for j in range(N):
                M[i, j] = 2 * W if i == j else mp.sin(2 * mp.pi * W * (i - j)) / (mp.pi * (i - j))
        E, Q = mp.eigsy(M)
        v = Q[:, N - 1]
        top = max((abs(t), t) for t in v)[1]
        out["dpss"].append([N, NW, F(1 - E[N - 1]), [F(t / top) for t in v][: (N + 1) // 2]])
    mp.mp.dps = 50
    return out

# ---- Pearcey's integral and the ship wake ----
def sec_saddles():
    out = {"pearcey": [], "wake": []}
    mp.mp.dps = 30
    w = mp.expjpi(mp.mpf(1) / 8)
    for x, y in [(0, 0), (1, 0), (0, 2), (3, -2), (0, -4), (6, -6), (2.5, -7.5), (10, 3), (14, -9), (0, 8)]:
        g = lambda u: mp.exp(-u**4 + 1j * (y * w**2 * u * u + x * w * u))
        v = w * mp.quad(g, mp.linspace(-6, 6, 25))
        out["pearcey"].append([x, y, F(v.real), F(v.imag)])
    # DLMF 36.13.1 with θ = arctan s, path turned into the half-plane where the integrand decays
    for rho, deg in [(2, 0), (10, 0), (10, 10), (30, 5), (30, 17), (30, 19.47), (30, 22), (60, 15)]:
        phi = mp.radians(mp.mpf(deg))
        f = lambda s: mp.exp(1j * rho * (mp.cos(phi) - s * mp.sin(phi)) * mp.sqrt(1 + s * s)) / (1 + s * s)
        ph = lambda s: rho * (mp.cos(phi) - s * mp.sin(phi)) * mp.sqrt(1 + s * s)
        if deg == 0:
            # exponent iρ√(1+s²): turn both arms by +30° beyond |s| = 0
            r = mp.expjpi(mp.mpf(1) / 6)
            v = 2 * mp.quad(lambda t: f(t * r) * r, [0, 0.1, 0.3, 1, 2, 4, 9, 20, 60])
        else:
            S = 1 / mp.tan(phi) / 4 + 1  # beyond the outer stationary point region turn off the real axis
            S = max(S, mp.mpf(3) / mp.tan(phi) / 2)
            r = mp.expjpi(-mp.mpf(1) / 8); q = mp.expjpi(-mp.mpf(1) / 8)  # exponent ≈ −iρ sinφ s|s|
            n_ = int(abs(ph(S) - ph(0)) / 3) + int(abs(ph(-S) - ph(0)) / 3) + 12
            v = mp.quad(f, mp.linspace(-S, S, min(n_, 400)))
            v += mp.quad(lambda t: f(S + t * r) * r, [0, 0.02, 0.1, 0.3, 1, 3, 8, 20])
            v += mp.quad(lambda t: f(-S - t * mp.conj(q)) * mp.conj(q), [0, 0.02, 0.1, 0.3, 1, 3, 8, 20])
        out["wake"].append([rho, deg, F(v.real)])
    # the pressure patch: the angular integral of the moving-load solution, by adaptive quadrature in θ
    out["patch"] = []
    for X, Y, k in [(5, 0, 0.5), (20, 3, 0.5), (20, 12, 0.5), (40, 13, 0.25), (15, 2, 2), (30, 5, 0.1)]:
        f = lambda t: mp.exp(-(k / mp.cos(t) ** 2) ** 2 / 2) / mp.cos(t) ** 4 * mp.sin((X * mp.cos(t) + Y * mp.sin(t)) / mp.cos(t) ** 2)
        T = mp.acos(mp.sqrt(mp.mpf(k) / 11))
        out["patch"].append([X, Y, k, F(mp.quad(f, mp.linspace(-T, T, 160)))])
    mp.mp.dps = 50
    return out

def run(name):
    t0 = time.time(); r = globals()["sec_" + name]()
    print(f"{name}: {time.time() - t0:.0f} s", {k: len(v) for k, v in r.items()}, flush=True)
    return r

if __name__ == "__main__":
    names = sys.argv[1:] or [k[4:] for k in globals() if k.startswith("sec_")]
    out = json.load(open(FILE)) if sys.argv[1:] and os.path.exists(FILE) else {}
    out["generator"] = f"mpmath {mp.__version__}, dps=50"
    with Pool(int(os.environ.get("JOBS", "2"))) as p:
        for r in p.imap(run, names):
            out.update(r)
    with open(FILE, "w") as f:
        json.dump(out, f)
