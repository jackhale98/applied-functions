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
] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];
