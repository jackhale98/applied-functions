/**
 * Hash router: #/, #/d/<domain>, #/t/<topic>?<params>, #/search?q=, #/library.
 * Hash routes work on any static host and inside embedded previews. Each
 * history entry stores its scroll position and the page the user came from.
 */
export type View =
  | { kind: 'home' }
  | { kind: 'domain'; id: string; params: URLSearchParams }
  | { kind: 'topic'; id: string; params: URLSearchParams }
  | { kind: 'search'; q: string; params: URLSearchParams }
  | { kind: 'library'; params: URLSearchParams };

export interface NavState { scroll?: number; from?: { hash: string; title: string } }

export function parse(hash: string): View {
  const [path, qs = ''] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(qs);
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 't' && parts[1]) return { kind: 'topic', id: parts[1], params };
  if (parts[0] === 'd' && parts[1]) return { kind: 'domain', id: parts[1], params };
  if (parts[0] === 'search') return { kind: 'search', q: params.get('q') ?? '', params };
  if (parts[0] === 'library') return { kind: 'library', params };
  return { kind: 'home' };
}

export class Router {
  private rendered = '';
  private scrollT = 0;
  constructor(private render: (v: View, s: NavState) => Promise<void>) {}

  start() {
    history.scrollRestoration = 'manual';
    window.addEventListener('popstate', () => this.show((history.state as NavState) ?? {}));
    window.addEventListener('hashchange', () => { if (location.hash !== this.rendered) this.show({}); });
    window.addEventListener('scroll', () => {
      clearTimeout(this.scrollT);
      this.scrollT = window.setTimeout(() => history.replaceState({ ...(history.state ?? {}), scroll: window.scrollY }, ''), 150);
    }, { passive: true });
    this.show((history.state as NavState) ?? {});
  }

  /** Push a new entry. `from` records the current page for the back bar. */
  go(hash: string, from?: NavState['from']) {
    history.replaceState({ ...(history.state ?? {}), scroll: window.scrollY }, '');
    const state: NavState = { scroll: 0, from };
    history.pushState(state, '', hash);
    this.show(state);
  }

  /** Update query parameters of the current entry without adding history. */
  replaceQuery(p: URLSearchParams) {
    const [path] = location.hash.split('?');
    const qs = p.toString();
    const hash = qs ? `${path}?${qs}` : path;
    history.replaceState(history.state, '', hash);
    this.rendered = location.hash;
  }

  private show(state: NavState) {
    this.rendered = location.hash;
    return this.render(parse(location.hash), state);
  }
}
