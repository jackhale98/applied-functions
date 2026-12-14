/* Material presets shared by the widgets: k W/(m K), ρ kg/m³, c_p J/(kg K), E Pa, σ_y yield (0.2 % proof) strength Pa.
   Typical room-temperature values: real grades vary, σ_y most of all (cold work and heat treatment change it several-fold). */
export interface Material { id: string; name: string; k: number; rho: number; cp: number; E: number; sy: number }
export const MATERIALS: Material[] = [
  { id: 'steel', name: 'Carbon steel', k: 45, rho: 7850, cp: 475, E: 200e9, sy: 250e6 },
  { id: 'ss', name: 'Stainless steel 304', k: 15, rho: 8000, cp: 500, E: 193e9, sy: 215e6 },
  { id: 'al', name: 'Aluminium alloy', k: 170, rho: 2700, cp: 900, E: 69e9, sy: 276e6 },
  { id: 'cu', name: 'Copper', k: 400, rho: 8930, cp: 385, E: 117e9, sy: 70e6 },
  { id: 'conc', name: 'Concrete', k: 1.4, rho: 2300, cp: 880, E: 30e9, sy: 0 },
  { id: 'abs', name: 'ABS plastic', k: 0.17, rho: 1050, cp: 1400, E: 2.3e9, sy: 40e6 },
];
