import { useCallback, useEffect, useState } from 'react';

export function useAsync(fn, deps) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', data: null, error: null });
    fn().then(
      (data) => { if (!cancelled) setState({ status: 'ok', data, error: null }); },
      (error) => { if (!cancelled) setState({ status: 'error', data: null, error }); },
    );
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, retry };
}
