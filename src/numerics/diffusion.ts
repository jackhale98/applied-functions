/**
 * Explicit finite-difference step for u_t = u_xx on a uniform grid with
 * insulated ends (zero flux). r = Δt/Δx² must be ≤ 1/2 for stability; with
 * r ≤ 1/2 the scheme conserves the total and obeys a discrete maximum
 * principle, which the tests check. Used by the heat-equation demo.
 */
export function diffuseStep(u: Float64Array, r: number, out = new Float64Array(u.length)): Float64Array {
  if (!(r > 0 && r <= 0.5)) throw new RangeError('r must be in (0, 0.5]');
  const n = u.length;
  for (let i = 0; i < n; i++) {
    const l = i === 0 ? u[1] : u[i - 1]; // mirror at the ends: zero gradient
    const rr = i === n - 1 ? u[n - 2] : u[i + 1];
    out[i] = u[i] + r * (l - 2 * u[i] + rr);
  }
  return out;
}

/** Trapezoid-weighted total consistent with the mirrored boundaries. */
export function total(u: Float64Array): number {
  let s = 0;
  for (let i = 0; i < u.length; i++) s += (i === 0 || i === u.length - 1 ? 0.5 : 1) * u[i];
  return s;
}
