'use client';

import { useSyncExternalStore } from 'react';
import { asset } from '@/lib/asset';

const changed = 'mv:season';
function subscribe(fn: () => void) {
  window.addEventListener(changed, fn);
  window.addEventListener('popstate', fn);
  return () => {
    window.removeEventListener(changed, fn);
    window.removeEventListener('popstate', fn);
  };
}
export function useSeasonQuery() {
  const search = useSyncExternalStore(subscribe, () => location.search, () => '');
  return new URLSearchParams(search);
}
export type View = 'races' | 'standings' | 'compare';

export function seasonHref(query: URLSearchParams, year?: number) {
  const path = year ? `/seasons/${year}/` : '/';
  return path + (query.size ? '?' + query.toString() : '') + '#race-centre';
}
export function navigate(query: URLSearchParams, options: { replace?: boolean; scroll?: boolean } = {}) {
  const url = new URL(location.href);
  url.search = query.toString();
  url.hash = 'race-centre';
  if (url.href !== location.href) {
    if (options.replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
    window.dispatchEvent(new Event(changed));
  }
  if (options.scroll) document.getElementById('race-centre')?.scrollIntoView?.();
}

export function goToSeason(year: number, query: URLSearchParams) {
  location.assign(asset(seasonHref(query, year)));
}

export function section(query: URLSearchParams, view: View, series?: string) {
  const next = new URLSearchParams(query);
  next.delete('race');
  next.delete('session');
  next.delete('mode');
  if (series && series !== query.get('series')) {
    next.set('series', series);
    for (const key of ['scope', 'left', 'right']) next.delete(key);
  }
  if (view === 'races') next.delete('view');
  else next.set('view', view);
  return next;
}
