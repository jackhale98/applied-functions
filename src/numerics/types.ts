/**
 * Shared result type for numerical routines. Every evaluator reports which
 * algorithm produced the value so the UI can show it and tests can target it.
 */
export interface EvalResult {
  value: number;
  /** Short algorithm name, e.g. "power series". */
  method: string;
  /** Human-readable detail: equation references, term counts. */
  detail: string;
}
