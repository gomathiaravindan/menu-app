import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api';

/** Loads data, and logs out on an expired session. */
export function useApi<T>(load: () => Promise<T>, deps: unknown[], onAuthError: () => void) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onAuthError();
      setError(e instanceof Error ? e.message : String(e));
    },
    [onAuthError],
  );

  const reload = useCallback(() => {
    setError(null);
    load().then(setData).catch(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(reload, [reload]);
  return { data, error, setError: handle, reload };
}
