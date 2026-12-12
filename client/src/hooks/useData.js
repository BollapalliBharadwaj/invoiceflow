import { useCallback, useEffect, useState } from 'react';
import { api, errorText } from '../services/api';
export function useData(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true, path: null }),
    [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState((s) => ({ ...s, path, loading: true, error: '' }));
    api
      .get(path, { signal: controller.signal })
      .then(({ data }) => setState({ data, path, error: '', loading: false }))
      .catch((e) => {
        if (!controller.signal.aborted) setState({ data: null, path, error: errorText(e), loading: false });
      });
    return () => controller.abort();
  }, [path, revision]);
  return { ...state, loading: Boolean(path) && (state.path !== path || state.loading), reload };
}
export function useDebounced(value, delay = 200) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return settled;
}
