// Real time (module 29): the server's event stream; every message, heartbeat included, proves the link.
import { useEffect, useRef, useState } from 'react';

const SILENCE_MS = 35000; // « hors ligne » 15 s after a missed heartbeat (sent every 20 s)

export function useLive(onChange) {
  const [online, setOnline] = useState(false);
  const [at, setAt] = useState(null);
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const es = new EventSource('/api/stream'); // the browser reconnects by itself (retry: 3000 from the server)
    let timer, opened = false;
    // the server closes each stream after a minute: on reopen, refetch whatever changed in the gap
    es.onopen = () => { if (opened) { setAt(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19)); /* local, like the server's */ cb.current({ type: 'reconnect' }); } opened = true; };
    const alive = () => { setOnline(true); clearTimeout(timer); timer = setTimeout(() => setOnline(false), SILENCE_MS); };
    es.onmessage = m => {
      alive();
      const ev = JSON.parse(m.data);
      if (ev.type !== 'ping') { setAt(ev.at); cb.current(ev); }
    };
    es.onerror = () => setOnline(false);
    return () => { clearTimeout(timer); es.close(); };
  }, []);
  return { online, at };
}
