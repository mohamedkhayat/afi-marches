// Real time (SPEC module 29): one EventSource on /api/stream for the whole app.
// The server sends a ping every 20 s; after 15 s without any message the app shows « hors ligne » and keeps the last data.
import { useEffect, useRef, useState } from 'react';

const SILENCE_MS = 35000; // « hors ligne » 15 s after a missed heartbeat (sent every 20 s); 15 s alone flickers between pings

export function useLive(onEvent) {
  const [state, setState] = useState({ live: false, last: null, everConnected: false });
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    let source; let retryTimer; let watchdog; let closed = false; let backoff = 1000;
    const alive = () => {
      setState({ live: true, last: new Date(), everConnected: true });
      clearTimeout(watchdog);
      watchdog = setTimeout(() => setState(s => ({ ...s, live: false })), SILENCE_MS);
    };
    const open = () => {
      source = new EventSource('/api/stream');
      source.onopen = () => { backoff = 1000; alive(); };
      source.addEventListener('ping', alive);
      source.onmessage = e => {
        alive();
        try { handler.current(JSON.parse(e.data)); } catch { /* a malformed event is ignored */ }
      };
      source.onerror = () => {
        source.close();  // the server ends each stream after a minute: the watchdog, not this, says « hors ligne »
        if (!closed) { retryTimer = setTimeout(open, backoff); backoff = Math.min(backoff * 2, 30000); }
      };
    };
    open();
    return () => { closed = true; source?.close(); clearTimeout(retryTimer); clearTimeout(watchdog); };
  }, []);
  return state;
}

// Pages that show their own data listen to this event and refetch.
export const onLive = fn => {
  const listener = e => fn(e.detail);
  addEventListener('afi-live', listener);
  return () => removeEventListener('afi-live', listener);
};
