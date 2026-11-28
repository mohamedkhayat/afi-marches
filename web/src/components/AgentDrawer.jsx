import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib.jsx';
// B's panel (a web component, same file as /assistant.html uses); React owns the launcher, the drawer and the dossier context.
import '../../../afi/static/js/agent-panel.js';

/** « Assistant marchés »: a drawer on every page; on a dossier page it opens with that dossier in context. */
export default function AgentDrawer() {
  const { lang } = useApp();
  const dialog = useRef(null);
  const panel = useRef(null);
  const [ref, setRef] = useState(null);

  useEffect(() => {
    const onContext = e => setRef(e.detail.ref || null);
    window.addEventListener('afi-dossier-context', onContext);
    return () => window.removeEventListener('afi-dossier-context', onContext);
  }, []);
  useEffect(() => { panel.current?.setDossier?.(ref); }, [ref]);
  useEffect(() => {
    const p = panel.current, close = () => dialog.current?.close();
    p.addEventListener('afi-agent-close', close);
    return () => p.removeEventListener('afi-agent-close', close);
  }, []);

  const open = () => { dialog.current.showModal(); panel.current.shadowRoot?.querySelector('textarea')?.focus(); };
  const label = lang === 'ar' ? 'مساعد الصفقات' : 'Assistant marchés';
  return (
    <>
      <button type="button" className="agent-launcher" onClick={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>
        <span>{label}</span>
      </button>
      <dialog ref={dialog} className="agent-drawer" aria-label={label} onClick={e => e.target === dialog.current && dialog.current.close()}>
        <afi-agent-panel ref={panel} closable="" />
      </dialog>
    </>);
}
