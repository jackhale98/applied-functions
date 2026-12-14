/**
 * Independent check for beam frequencies: Hermite-cubic finite elements with consistent mass,
 * EI = ρA = L = 1, optional tip point mass μ at x = 1. Each end is 'clamped' (both dofs fixed),
 * 'pinned' (displacement fixed) or 'free'. Returns λ = ω^{1/2} for the elastic modes, ascending
 * (rigid-body modes, with ω² ≈ 0, are dropped).
 */
export type FeEnd = 'clamped' | 'pinned' | 'free';
export function feBeam(ne: number, left: FeEnd, right: FeEnd, mu = 0): number[] {
  const N = 2 * (ne + 1), h = 1 / ne;
  const K = Array.from({ length: N }, () => new Float64Array(N)), M = Array.from({ length: N }, () => new Float64Array(N));
  const ke = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]].map((r) => r.map((v) => v / h ** 3));
  const me = [[156, 22 * h, 54, -13 * h], [22 * h, 4 * h * h, 13 * h, -3 * h * h], [54, 13 * h, 156, -22 * h], [-13 * h, -3 * h * h, -22 * h, 4 * h * h]].map((r) => r.map((v) => (v * h) / 420));
  for (let e = 0; e < ne; e++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { K[2 * e + i][2 * e + j] += ke[i][j]; M[2 * e + i][2 * e + j] += me[i][j]; }
  M[N - 2][N - 2] += mu;
  const fixed = new Set<number>();
  if (left === 'clamped') { fixed.add(0); fixed.add(1); } else if (left === 'pinned') fixed.add(0);
  if (right === 'clamped') { fixed.add(N - 2); fixed.add(N - 1); } else if (right === 'pinned') fixed.add(N - 2);
  const keep = [...Array(N).keys()].filter((i) => !fixed.has(i)), n = keep.length;
  const k = keep.map((i) => keep.map((j) => K[i][j])), m = keep.map((i) => keep.map((j) => M[i][j]));
  // Cholesky of M, C = L⁻¹ K L⁻ᵀ, cyclic Jacobi
  const L = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = m[i][j]; for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  const solveL = (b: ArrayLike<number>) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let q = 0; q < i; q++) s -= L[i][q] * x[q]; x[i] = s / L[i][i]; } return x; };
  const Y = Array.from({ length: n }, (_, j) => solveL(k.map((row) => row[j])));
  const C = Array.from({ length: n }, (_, i) => solveL(Y.map((col) => col[i])));
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += C[p][q] ** 2;
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(C[p][q]) < 1e-300) continue;
      const th = (C[q][q] - C[p][p]) / (2 * C[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let r = 0; r < n; r++) { const a = C[r][p], b = C[r][q]; C[r][p] = c * a - s * b; C[r][q] = s * a + c * b; }
      for (let r = 0; r < n; r++) { const a = C[p][r], b = C[q][r]; C[p][r] = c * a - s * b; C[q][r] = s * a + c * b; }
    }
  }
  return Array.from({ length: n }, (_, i) => C[i][i]).filter((w2) => w2 > 1e-6).sort((a, b) => a - b).map((w2) => Math.sqrt(Math.sqrt(w2)));
}

/**
 * Independent check for buckling: Hermite-cubic elements, elastic stiffness K and geometric stiffness Kg
 * (EI = L = 1), smallest P with det(K − P Kg) = 0, found as the largest eigenvalue of Kg v = μ K v (μ = 1/P)
 * through the same Cholesky + Jacobi route.
 */
export function feBuckling(ne: number, left: FeEnd, right: FeEnd): number {
  const N = 2 * (ne + 1), h = 1 / ne;
  const K = Array.from({ length: N }, () => new Float64Array(N)), Kg = Array.from({ length: N }, () => new Float64Array(N));
  const ke = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]].map((r) => r.map((v) => v / h ** 3));
  const kg = [[36, 3 * h, -36, 3 * h], [3 * h, 4 * h * h, -3 * h, -h * h], [-36, -3 * h, 36, -3 * h], [3 * h, -h * h, -3 * h, 4 * h * h]].map((r) => r.map((v) => v / (30 * h)));
  for (let e = 0; e < ne; e++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { K[2 * e + i][2 * e + j] += ke[i][j]; Kg[2 * e + i][2 * e + j] += kg[i][j]; }
  const fixed = new Set<number>();
  if (left === 'clamped') { fixed.add(0); fixed.add(1); } else if (left === 'pinned') fixed.add(0);
  if (right === 'clamped') { fixed.add(N - 2); fixed.add(N - 1); } else if (right === 'pinned') fixed.add(N - 2);
  const keep = [...Array(N).keys()].filter((i) => !fixed.has(i)), n = keep.length;
  const k = keep.map((i) => keep.map((j) => K[i][j])), g = keep.map((i) => keep.map((j) => Kg[i][j]));
  const L = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = k[i][j]; for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  const solveL = (b: ArrayLike<number>) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let q = 0; q < i; q++) s -= L[i][q] * x[q]; x[i] = s / L[i][i]; } return x; };
  const Y = Array.from({ length: n }, (_, j) => solveL(g.map((row) => row[j])));
  const C = Array.from({ length: n }, (_, i) => solveL(Y.map((col) => col[i])));
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += C[p][q] ** 2;
    if (off < 1e-26) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(C[p][q]) < 1e-300) continue;
      const th = (C[q][q] - C[p][p]) / (2 * C[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let r = 0; r < n; r++) { const a = C[r][p], b = C[r][q]; C[r][p] = c * a - s * b; C[r][q] = s * a + c * b; }
      for (let r = 0; r < n; r++) { const a = C[p][r], b = C[q][r]; C[p][r] = c * a - s * b; C[q][r] = s * a + c * b; }
    }
  }
  return 1 / Math.max(...Array.from({ length: n }, (_, i) => C[i][i]));
}
