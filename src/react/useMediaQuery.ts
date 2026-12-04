import { useEffect, useState } from 'react';

/** SSR-safe `matchMedia` hook. Returns `false` on the server and first render. */
export function useMediaQuery(query: string | null): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (!query || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, [query]);
  return matches;
}
