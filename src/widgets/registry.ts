import type { MountFn } from '../app/params';
import type { WidgetName } from './names';

/** Lazy loaders: each widget is a separate chunk, fetched only when a page uses it. */
export const WIDGETS: Record<WidgetName, () => Promise<MountFn>> = {
  conduction: () => import('./conduction').then((m) => m.mount),
  'geometry-compare': () => import('./conduction').then((m) => m.mountCompare),
  'bessel-explorer': () => import('./bessel').then((m) => m.mountExplorer),
  'bessel-zeros': () => import('./bessel').then((m) => m.mountZeros),
  'bessel-orthogonality': () => import('./bessel').then((m) => m.mountOrthogonality),
  'fourier-partial-sums': () => import('./fourier').then((m) => m.mount),
  'mode-stack': () => import('./explainers').then((m) => m.mountModeStack),
  'fo-collapse': () => import('./explainers').then((m) => m.mountFoCollapse),
  truncation: () => import('./explainers').then((m) => m.mountTruncation),
  'mode-gallery': () => import('./explainers').then((m) => m.mountModeGallery),
  'diffusion-demo': () => import('./explainers').then((m) => m.mountDiffusion),
  oscillator: () => import('./oscillator').then((m) => m.mountOscillator),
  'ode2-explorer': () => import('./oscillator').then((m) => m.mountOde2Explorer),
  'exp-explorer': () => import('./oscillator').then((m) => m.mountExpExplorer),
  'dc-motor': () => import('./motor').then((m) => m.mountMotor),
  'step-design': () => import('./motor').then((m) => m.mountStepDesign),
  'kelvin-explorer': () => import('./kelvin').then((m) => m.mountKelvinExplorer),
  'skin-effect': () => import('./kelvin').then((m) => m.mountSkin),
  'elliptic-explorer': () => import('./elliptic').then((m) => m.mountEllipticExplorer),
  'coil-field': () => import('./elliptic').then((m) => m.mountCoilField),
  pendulum: () => import('./elliptic').then((m) => m.mountPendulum),
  'pulsatile-flow': () => import('./womersley').then((m) => m.mountPulsatile),
  'fresnel-explorer': () => import('./fresnel').then((m) => m.mountFresnelExplorer),
  'clothoid-turn': () => import('./fresnel').then((m) => m.mountClothoidTurn),
  'erf-explorer': () => import('./erf').then((m) => m.mountErfExplorer),
  'semi-infinite': () => import('./erf').then((m) => m.mountSemiInfinite),
  'sph-bessel-explorer': () => import('./spherical').then((m) => m.mountSphBesselExplorer),
};
