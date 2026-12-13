// Fonts and KaTeX styles are bundled so the app works offline after first load.
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/literata/400.css';
import '@fontsource/literata/600.css';
import 'katex/dist/katex.min.css';
import './styles/main.css';
import { boot } from './app/app';

boot();

// Offline support. Skipped in development and where service workers are unavailable (e.g. sandboxed previews).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => { /* no SW here */ });
}
