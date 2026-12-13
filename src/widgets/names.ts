/** Widget names that content may mount with ::widget{name="..."}. Shared by the content build and the app. */
export const WIDGET_NAMES = [
  'conduction',
  'geometry-compare',
  'bessel-explorer',
  'bessel-zeros',
  'bessel-orthogonality',
  'fourier-partial-sums',
  'mode-stack',
  'fo-collapse',
  'truncation',
  'mode-gallery',
  'diffusion-demo',
  'oscillator',
  'ode2-explorer',
  'exp-explorer',
  'dc-motor',
  'step-design',
  'kelvin-explorer',
  'skin-effect',
] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];
