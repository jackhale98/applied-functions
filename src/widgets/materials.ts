/* Material presets shared by the conduction widgets (k W/(m K), ρ kg/m³, c_p J/(kg K)). */
export interface Material { id: string; name: string; k: number; rho: number; cp: number }
export const MATERIALS: Material[] = [
  { id: 'steel', name: 'Carbon steel', k: 45, rho: 7850, cp: 475 },
  { id: 'ss', name: 'Stainless steel 304', k: 15, rho: 8000, cp: 500 },
  { id: 'al', name: 'Aluminium alloy', k: 170, rho: 2700, cp: 900 },
  { id: 'cu', name: 'Copper', k: 400, rho: 8930, cp: 385 },
  { id: 'conc', name: 'Concrete', k: 1.4, rho: 2300, cp: 880 },
  { id: 'abs', name: 'ABS plastic', k: 0.17, rho: 1050, cp: 1400 },
];
