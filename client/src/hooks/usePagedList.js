import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Server-side pagination for a list.
 *
 *   fetchPage(page, pageSize) → Promise<{ items, total, extra? }>
 *
 * Two modes:
 *   infinite = false → numbered pages: `items` holds only the current page (desktop).
 *   infinite = true  → `loadMore()` appends the next page to `items` (phones).
 *
 * Changing `resetKey` (e.g. a filter or the mode) reloads from page 1.
 * `setItems` lets the caller patch loaded items in place (e.g. a like toggle).
 */
export default function usePagedList(fetchPage, { pageSize, infinite, resetKey = '', onError }) {
  const [items, setItems]         = useState([]);
  const [total, setTotal]         = useState(0);
  const [extra, setExtra]         = useState(null);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Latest callbacks without re-triggering effects.
  const fetchRef = useRef(fetchPage);
  const errorRef = useRef(onError);
  fetchRef.current = fetchPage;
  errorRef.current = onError;

  // Only the newest request may write state (filters can change mid-flight).
  const requestId = useRef(0);

  const load = useCallback(async (p, append) => {
    const id = ++requestId.current;
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const res = await fetchRef.current(p, pageSize);
      if (id !== requestId.current) return;
      setItems(prev => {
        if (!append) return res.items;
        // A post added meanwhile shifts offsets by one: skip items already shown.
        const seen = new Set(prev.map(i => i.id));
        return [...prev, ...res.items.filter(i => !seen.has(i.id))];
      });
      setTotal(res.total);
      setExtra(res.extra ?? null);
      setPage(p);
    } catch (err) {
      if (id === requestId.current) errorRef.current?.(err);
    } finally {
      if (id === requestId.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [pageSize]);

  useEffect(() => { load(1, false); }, [load, resetKey, infinite]);

  const hasMore = infinite && items.length < total;

  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) load(page + 1, true);
  }, [loading, loadingMore, hasMore, page, load]);

  const goToPage = useCallback((p) => load(p, false), [load]);
  const reload   = useCallback(() => load(1, false), [load]);

  return {
    items, setItems, total, extra, page, pageSize,
    loading, loadingMore, hasMore,
    loadMore, goToPage, reload,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Calls `onVisible` when the returned ref's element scrolls near the viewport.
 * Pass the loaded item count as `watch` so the check repeats after each page.
 */
export function useInfiniteScroll(onVisible, enabled, watch) {
  const ref = useRef(null);
  const cb  = useRef(onVisible);
  cb.current = onVisible;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    // A fresh observer reports the current state at once, so if the sentinel is
    // still on screen after a page loads, the next page loads straight away.
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) cb.current(); },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, watch]);

  return ref;
}
