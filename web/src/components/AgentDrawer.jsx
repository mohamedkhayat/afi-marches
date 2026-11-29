import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib.jsx';
import Chat from './Chat.jsx';

/** « Assistant marchés »: a drawer on every page; on a dossier page it opens with that dossier in context. */
export default function AgentDrawer() {
  const { lang } = useApp();
  const dialog = useRef(null);
  const [ref, setRef] = useState(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const onContext = e => setRef(e.detail.ref || null);
    window.addEventListener('afi-dossier-context', onContext);
    return () => window.removeEventListener('afi-dossier-context', onContext);
  }, []);

  const open = () => { setOpened(true); dialog.current.showModal(); setTimeout(() => dialog.current?.querySelector('textarea')?.focus()); };
  const label = lang === 'ar' ? 'مساعد الصفقات' : 'Assistant marchés';
  return (
    <>
      <button type="button" className="agent-launcher" onClick={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>
        <span>{label}</span>
      </button>
      <dialog ref={dialog} className="agent-drawer" aria-label={label} onClick={e => e.target === dialog.current && dialog.current.close()}>
        {opened && <Chat dossierRef={ref} closable onClose={() => dialog.current?.close()} />}
      </dialog>
    </>);
}
