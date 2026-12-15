/* Application shell: routing, sidebar, related panel, search, theme, widget mounting. */
import { keepInPlace } from './anchor';
import { enhanceSliders } from './sliders';
import type { IndexEntry } from '../content/schema';
import { WIDGETS } from '../widgets/registry';
import type { WidgetName } from '../widgets/names';
import { type Library, esc, fmt, label, loadLibrary, loadTopic, topicHref } from './data';
import { ParamStore } from './params';
import { enableDock } from './dock';
import { type NavState, Router, type View } from './router';
import { attachSearch, buildSearch } from './search';
import { buildChapterSearch, chapterHitsHtml, coverageView } from './crossfield';
import { domainView, homeView, libraryView, notFound, relatedHtml, searchView, topicView } from './views';

const $ = (id: string) => document.getElementById(id)!;
let cleanups: (() => void)[] = [];
let router: Router;
let lib: Library;
let current: { view: View; title: string } | null = null;

/* ---------- theme ---------- */
const THEME_KEY = 'af-theme';
function initTheme() {
  const btn = $('themeBtn');
  let mode = 'auto';
  try { mode = localStorage.getItem(THEME_KEY) ?? 'auto'; } catch { /* storage unavailable */ }
  const apply = () => {
    if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = mode;
    btn.setAttribute('aria-label', `Colour theme: ${mode === 'auto' ? 'automatic' : mode}`);
    btn.title = `Theme: ${mode === 'auto' ? 'automatic' : mode}`;
  };
  if (mode !== 'auto') apply();
  btn.addEventListener('click', () => {
    mode = ({ auto: 'light', light: 'dark', dark: 'auto' } as Record<string, string>)[mode];
    try { localStorage.setItem(THEME_KEY, mode); } catch { /* ignore */ }
    apply();
  });
}

/* ---------- text size ----------
   One scale factor for every font size in the stylesheet (--fs), remembered like the theme.
   html[data-ts] lets canvas drawings (the map) and widgets redraw when it changes. */
const TEXT_KEY = 'af-text-size';
const TEXT_SIZES: [number, string][] = [[0.9, 'Smaller'], [1, 'Default'], [1.15, 'Larger'], [1.3, 'Largest']];
function initTextSize() {
  const btn = $('textBtn'), menu = $('textMenu');
  let size = 1;
  try { const v = Number(localStorage.getItem(TEXT_KEY)); if (TEXT_SIZES.some(([s]) => s === v)) size = v; } catch { /* storage unavailable */ }
  const apply = () => {
    document.documentElement.style.setProperty('--fs', String(size));
    document.documentElement.dataset.ts = String(size);
    menu.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.size! === size)));
    const name = TEXT_SIZES.find(([s]) => s === size)![1].toLowerCase();
    btn.setAttribute('aria-label', `Text size: ${name}`); btn.title = `Text size: ${name}`;
  };
  menu.innerHTML = `<span>Text</span>${TEXT_SIZES.map(([s, n]) => `<button type="button" data-size="${s}" aria-label="${n} text" title="${n}" style="font-size:${Math.round(15 * s)}px">A</button>`).join('')}`;
  const open = (on: boolean) => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); open(menu.hidden); });
  menu.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-size]'); if (!b) return;
    size = +b.dataset.size!;
    try { localStorage.setItem(TEXT_KEY, String(size)); } catch { /* ignore */ }
    apply();
  });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target as Node) && e.target !== btn) open(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
  apply();
}

/* ---------- sidebar ---------- */
function sidebar(view: View) {
  const t = view.kind === 'topic' ? lib.byId.get(view.id) : undefined;
  const curDomain = view.kind === 'domain' ? view.id : t?.type === 'application' ? t.domains[0] : null;
  const curType = t && t.type !== 'application' ? t.type : null;
  const link = (e: IndexEntry) => `<a href="${topicHref(e.id)}" ${e.id === t?.id ? 'aria-current="page"' : ''} ${e.live ? '' : 'class="pl"'}><span>${label(e)}</span>${e.live ? '<small>live</small>' : ''}</a>`;
  const apps = lib.index.topics.filter((x) => x.type === 'application');
  const areas = lib.index.taxonomy.domains.map((d) => {
    const inner = d.groups.map((g) => {
      const items = apps.filter((a) => a.domains[0] === d.id && a.group === g).sort((a, b) => Number(b.live) - Number(a.live));
      return items.length ? `<div class="gl">${esc(g)}</div>${items.map(link).join('')}` : '';
    }).join('');
    return `<details ${d.id === curDomain ? 'open' : ''}><summary><span>${esc(d.title)}</span></summary><div class="grp"><a href="#/d/${d.id}" ${view.kind === 'domain' && view.id === d.id ? 'aria-current="page"' : ''}>Overview and filters</a>${inner}</div></details>`;
  }).join('');
  const library = lib.index.taxonomy.library.map((s) => {
    const items = lib.index.topics.filter((x) => x.type === s.type).sort((a, b) => Number(b.live) - Number(a.live));
    return `<details ${s.type === curType ? 'open' : ''}><summary><span>${esc(s.title)}</span><small>${items.filter((x) => x.live).length}/${items.length}</small></summary><div class="grp">${items.map(link).join('')}</div></details>`;
  }).join('');
  $('side').innerHTML = `<h4>Problem areas</h4>${areas}<h4>Explore</h4><a href="#/map" ${view.kind === 'map' ? 'aria-current="page"' : ''}>Map of connections</a><a href="#/coverage" ${view.kind === 'coverage' ? 'aria-current="page"' : ''}>DLMF coverage</a><h4>Mathematics library</h4><a href="#/library" ${view.kind === 'library' ? 'aria-current="page"' : ''}>All topics</a>${library}
    <p class="small mute" style="margin:22px 8px 0">Grey entries are planned topics: their pages show where they fit but have no content yet.</p>`;
}

/* ---------- widgets ---------- */
async function mountWidgets(root: HTMLElement, params: ParamStore) {
  const els = [...root.querySelectorAll<HTMLElement>('.widget[data-widget]')];
  await Promise.all(els.map(async (el) => {
    const name = el.dataset.widget as WidgetName;
    try {
      const mount = await WIDGETS[name]();
      el.innerHTML = '';
      const props = JSON.parse(el.dataset.props ?? '{}');
      const c = mount(el, props, { params, go: navigate });
      if (c) cleanups.push(c);
      cleanups.push(enableDock(el)); // pinned plots while scrolling through controls on narrow screens
      cleanups.push(keepInPlace(el)); // a control the reader is using stays where it is when the layout above it changes
      cleanups.push(enhanceSliders(el)); // finger-sized sliders: tap or drag anywhere on the track
    } catch (e) {
      el.innerHTML = `<p class="warn">This interactive figure failed to load (${esc((e as Error).message)}).</p>`;
    }
  }));
}

/* ---------- navigation ---------- */
function navigate(hash: string) {
  const from = current && current.view.kind === 'topic' ? { hash: location.hash, title: current.title } : undefined;
  router.go(hash, from);
}

let renderGen = 0;
async function render(view: View, state: NavState) {
  // A slower, older render (still fetching its page) must not overwrite a newer one.
  const gen = ++renderGen;
  const stale = () => gen !== renderGen;
  for (const c of cleanups.reverse()) c();
  cleanups = [];
  const main = $('main');
  const rel = $('rel');
  rel.innerHTML = '';
  $('shell').classList.toggle('wide', view.kind !== 'topic');
  sidebar(view);
  closeSide();
  let title = 'Applied Functions';

  if (view.kind === 'home') {
    main.innerHTML = homeView(lib);
    attachSearch($('q2') as HTMLInputElement, $('qres2'), search, lib, navigate);
    main.querySelectorAll<HTMLButtonElement>('[data-try]').forEach((b) => b.addEventListener('click', () => {
      const i = $('q2') as HTMLInputElement; i.value = b.dataset.try!; i.dispatchEvent(new Event('input')); i.focus();
    }));
    import('../widgets/hero').then((m) => { const c = m.heroShowcase($('heroGrid')); if (c) cleanups.push(c); });
  } else if (view.kind === 'domain') {
    main.innerHTML = domainView(lib, view.id, view.params);
    title = lib.index.taxonomy.domains.find((d) => d.id === view.id)?.title ?? title;
    main.querySelectorAll<HTMLButtonElement>('[data-facet]').forEach((b) => b.addEventListener('click', () => {
      const p = new URLSearchParams(view.params);
      if (b.dataset.v) p.set(b.dataset.facet!, b.dataset.v); else p.delete(b.dataset.facet!);
      router.replaceQuery(p);
      render({ ...view, params: p }, { scroll: window.scrollY });
    }));
  } else if (view.kind === 'library') {
    main.innerHTML = libraryView(lib);
    title = 'Mathematics library';
  } else if (view.kind === 'map') {
    const { mapShell, mountMap } = await import('./map');
    if (stale()) return;
    main.innerHTML = mapShell(lib);
    title = 'Map of connections';
    const here = location.hash.split('?')[0];
    cleanups.push(mountMap(main, lib, view.params.get('focus'), (id) => {
      const p = new URLSearchParams(view.params);
      if (id) p.set('focus', id); else p.delete('focus');
      router.replaceQuery(p, here);
    }));
  } else if (view.kind === 'coverage') {
    main.innerHTML = coverageView(lib);
    title = 'DLMF coverage';
    const ch = view.params.get('ch');
    if (ch && !state.scroll) requestAnimationFrame(() => document.getElementById(`ch-${ch}`)?.scrollIntoView({ block: 'center' }));
  } else if (view.kind === 'search') {
    const hits = search(view.q);
    main.innerHTML = searchView(lib, view.q, hits, view.params.get('type')) + chapterHitsHtml(chapterSearch(view.q).filter((c) => !c.topics.some((id) => lib.byId.get(id)?.live)));
    title = `Search: ${view.q}`;
    main.querySelectorAll<HTMLButtonElement>('[data-type]').forEach((b) => b.addEventListener('click', () => {
      const p = new URLSearchParams(view.params);
      if (b.dataset.type) p.set('type', b.dataset.type); else p.delete('type');
      router.replaceQuery(p);
      render({ ...view, params: p }, { scroll: window.scrollY });
    }));
  } else {
    const t = lib.byId.get(view.id);
    if (!t) { main.innerHTML = notFound(`No topic “${esc(view.id)}”.`); }
    else {
      title = t.short ?? t.title;
      let page = null;
      if (t.live) {
        try { page = await loadTopic(t.id); } catch (e) { if (stale()) return; main.innerHTML = notFound(`Could not load this page (${esc((e as Error).message)}). If you are offline, it may not have been cached yet.`); return; }
      }
      if (stale()) return;
      main.innerHTML = topicView(lib, t, page, state);
      rel.innerHTML = page ? relatedHtml(lib, t) : '';
      main.querySelector('[data-back]')?.addEventListener('click', () => history.back());
      main.querySelectorAll<HTMLButtonElement>('.toc [data-sec]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.sec!)?.scrollIntoView({ block: 'start' })));
      const here = location.hash.split('?')[0];
      const params = new ParamStore(view.params, (p) => router.replaceQuery(p, here));
      await mountWidgets(main, params);
      if (stale()) return;
      const sec = view.params.get('sec');
      current = { view, title: fmt(title) };
      document.title = `${title} · Applied Functions`;
      requestAnimationFrame(() => {
        if (sec && document.getElementById(sec) && !state.scroll) document.getElementById(sec)!.scrollIntoView({ block: 'start' });
        else window.scrollTo(0, state.scroll ?? 0);
      });
      return;
    }
  }
  current = { view, title: esc(title) };
  document.title = view.kind === 'home' ? 'Applied Functions' : `${title} · Applied Functions`;
  requestAnimationFrame(() => window.scrollTo(0, state.scroll ?? 0));
}

/* ---------- drawer ---------- */
function closeSide() { $('side').classList.remove('open'); $('menuBtn').setAttribute('aria-expanded', 'false'); }
function initDrawer() {
  $('menuBtn').addEventListener('click', () => {
    const o = $('side').classList.toggle('open');
    $('menuBtn').setAttribute('aria-expanded', String(o));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSide(); });
  document.addEventListener('pointerdown', (e) => {
    if ($('side').classList.contains('open') && !(e.target as HTMLElement).closest('#side,#menuBtn')) closeSide();
  });
}

let search: ReturnType<typeof buildSearch>;
let chapterSearch: ReturnType<typeof buildChapterSearch>;

export async function boot() {
  initTheme();
  initTextSize();
  initDrawer();
  try { lib = await loadLibrary(); } catch (e) {
    $('main').innerHTML = notFound(`The content index could not be loaded (${esc((e as Error).message)}).`);
    return;
  }
  search = buildSearch(lib);
  chapterSearch = buildChapterSearch(lib);
  router = new Router(render);
  const closeSearch = initSearchPopup();
  attachSearch($('q') as HTMLInputElement, $('qres'), search, lib, (h) => { closeSearch(); navigate(h); });
  // Intercept in-app links so navigation records where the user came from.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a[href^="#/"]') as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(a.getAttribute('href')!);
  });
  router.start();
}

/** Header search: an icon button that opens a dialog with the search box. "/" or Ctrl/⌘-K opens it; Esc, the close
 *  button, a tap outside the panel or choosing a result closes it. */
function initSearchPopup(): () => void {
  const pop = $('searchPop'), btn = $('searchBtn'), input = $('q') as HTMLInputElement;
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  const open = () => {
    if (!pop.hidden) return;
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.documentElement.classList.add('noscroll');
    input.focus(); input.select();
    if (input.value.trim()) input.dispatchEvent(new Event('input'));
  };
  const close = () => {
    if (pop.hidden) return;
    pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.documentElement.classList.remove('noscroll');
  };
  btn.addEventListener('click', open);
  $('searchClose').addEventListener('click', () => { close(); btn.focus(); });
  pop.addEventListener('pointerdown', (e) => { if (e.target === pop) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); close(); btn.focus(); }
    else if (pop.hidden && ((e.key === '/' && !typing(e.target)) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'))) { e.preventDefault(); open(); }
  });
  window.addEventListener('hashchange', close);
  return close;
}
