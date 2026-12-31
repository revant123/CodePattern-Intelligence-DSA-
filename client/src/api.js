import { useCallback, useEffect, useState } from 'react';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export async function api(method, path, body) {
  let r;
  try {
    r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', 'X-Timezone': timezone }, body: body && JSON.stringify(body) });
  } catch { throw new Error('Could not reach the server. Check your connection and try again.'); }
  const data = await r.json().catch(() => null);
  if (r.ok && data) {
    if (method !== 'GET') dispatchEvent(new Event('data-changed'));
    return data;
  }
  if (r.status === 401 && !path.startsWith('/auth/')) dispatchEvent(new Event('session-ended'));
  throw new Error(data?.error ?? 'The server is not responding. Try again in a minute.');
}

// Loads a path (null loads nothing), keeps previous data while reloading, ignores late answers,
// and reloads after any saved change. Pass { fixed: true } for dataset content that never changes.
export function useApi(path, { fixed } = {}) {
  const [state, set] = useState({ loading: true });
  const [n, bump] = useState(0);
  const reload = useCallback(() => bump(x => x + 1), []);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    set(s => ({ ...s, loading: true }));
    api('GET', path).then(data => live && set({ data, path }), e => live && set({ error: e.message, path }));
    return () => { live = false; };
  }, [path, n]);
  useEffect(() => {
    if (fixed) return;
    addEventListener('data-changed', reload);
    return () => removeEventListener('data-changed', reload);
  }, [fixed]);
  return { ...state, reload };
}
