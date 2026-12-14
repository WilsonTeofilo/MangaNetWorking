import { useEffect, useRef } from 'react';

export function useDraftFlush(key: string) {
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => {
    const flush = () => pending.current?.();
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
      flush();
      pending.current = null;
    };
  }, [key]);
  return pending;
}
