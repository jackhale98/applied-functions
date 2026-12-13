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
};
