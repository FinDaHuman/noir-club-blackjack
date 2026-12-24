import { useEffect, useState } from 'react';
import type { Settings } from './settings';

/**
 * Mobile browsers only collapse their address bar and floating menu while the *page* scrolls.
 * A table locked to the viewport therefore leaves Opera GX's round menu parked over the
 * controls. On these browsers the document gets spare scroll height behind a fixed table.
 */
export function browserChrome(ua: string, touch: boolean, standalone: boolean) {
  const android = /Android/i.test(ua);
  // Opera GX (OPX), Opera Touch (OPT) and Opera for Android (OPR) can float a menu button.
  const opera = /\bOP[XTR]\/|Opera/i.test(ua) && (android || /iPhone|iPad|iPod/i.test(ua));
  const tab = touch && !standalone;
  return { scrollable: tab && (android || opera), floatingMenu: tab && opera };
}
const standaloneQuery = '(display-mode: standalone), (display-mode: fullscreen)';
export const isTouch = () =>
  matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/** Returns whether space must be kept free for a browser menu floating over the page. */
export function useBrowserChrome(menuSpace: Settings['menuSpace'], fullscreen: boolean) {
  const [collapsed, setCollapsed] = useState(false);
  const [standalone, setStandalone] = useState(() => matchMedia(standaloneQuery).matches);
  const found = browserChrome(navigator.userAgent, isTouch(), standalone || fullscreen);
  const scrollable = found.scrollable || (menuSpace === 'on' && !standalone && !fullscreen);
  const floatingMenu = menuSpace === 'on' ? scrollable : menuSpace === 'auto' && found.floatingMenu;
  useEffect(() => {
    const media = matchMedia(standaloneQuery);
    const update = () => setStandalone(media.matches);
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('page-scroll', scrollable);
    if (!scrollable) {
      setCollapsed(false);
      return;
    }
    history.scrollRestoration = 'manual';
    let width = innerWidth;
    let shortest = innerHeight;
    // The bars are gone once the page gains height after a scroll. If a browser never reports
    // that, the reserved space simply stays: a button is never left underneath the menu.
    const measure = () => {
      if (innerWidth !== width) {
        width = innerWidth;
        shortest = innerHeight;
      }
      // A bigger drop is the on-screen keyboard, which says nothing about the bars.
      if (shortest - innerHeight > 150) return;
      // Likewise, a page that opened with the keyboard showing had no useful height yet.
      if (innerHeight - shortest > 150) shortest = innerHeight;
      shortest = Math.min(shortest, innerHeight);
      setCollapsed(scrollY > 0 && innerHeight - shortest > 24);
    };
    addEventListener('resize', measure);
    addEventListener('scroll', measure, { passive: true });
    return () => {
      removeEventListener('resize', measure);
      removeEventListener('scroll', measure);
      document.documentElement.classList.remove('page-scroll');
    };
  }, [scrollable]);
  return floatingMenu && !collapsed;
}

/** Keeps the installed or reopened table playable offline. */
export function registerOffline(artwork: string[] = []) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then(async () => {
        const cache = await caches.open('noir-club-v1');
        const page = new URL('./', location.href).href;
        const response = await fetch(page, { cache: 'no-cache' });
        const html = await response.clone().text();
        // Save the page only once every file it needs is saved, so an update that is cut
        // short leaves the previous version working offline.
        const needed = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map(
          (match) => new URL(match[1], page).href,
        );
        if (!response.ok || !needed.length) return;
        await Promise.all(
          needed.map(
            async (url) => (await cache.match(url, { ignoreVary: true })) ?? cache.add(url),
          ),
        );
        await cache.put(page, response);
        const extras = [
          ...artwork,
          ...performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((url) => url.startsWith(page) && /\.(css|js|webp|svg|woff2|png)$/.test(url))
            .filter((url) => !url.endsWith('/sw.js')),
        ];
        await Promise.all([...new Set(extras)].map((url) => cache.add(url).catch(() => {})));
        // Hashed files from earlier releases are no longer reachable.
        const current = [...needed, ...extras];
        for (const request of await cache.keys())
          if (/\/assets\/index-/.test(request.url) && !current.includes(request.url))
            await cache.delete(request);
      })
      .catch(() => {
        /* Offline play is optional. */
      });
  });
}
