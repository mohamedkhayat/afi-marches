import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib.jsx';
import Chat from './Chat.jsx';

/** Any page can open Amine: openAgent() (the sidebar entry, « Demander à Amine », the old #assistant link). */
export const openAgent = () => dispatchEvent(new CustomEvent('afi-agent-open'));

/** Amine on demand: a panel on the right, beside the page (wide screens make room for it; narrower ones lay it over the
 * page). Mounted once and only hidden when closed, so the conversation and its context survive closing and reopening.
 * On a dossier page it opens with that dossier selected; the letter open there is sent as « reading ». */
export default function AgentDrawer({ dossierRef }) {
  const { lang } = useApp();
  const panel = useRef(null);
  const opener = useRef(null);
  const [opened, setOpened] = useState(false);  // mounted once, on first use
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState(dossierRef);
  const [reading, setReading] = useState(null);

  useEffect(() => { if (dossierRef) setContext(dossierRef); }, [dossierRef]);  // other pages keep the last context
  useEffect(() => {
    const onReading = e => setReading(e.detail);
    const onOpen = () => { opener.current = document.activeElement; setOpened(true); setOpen(true); };
    addEventListener('afi-reading', onReading);
    addEventListener('afi-agent-open', onOpen);
    return () => { removeEventListener('afi-reading', onReading); removeEventListener('afi-agent-open', onOpen); };
  }, []);
  useEffect(() => {
    document.body.classList.toggle('agent-open', open);
    if (open) setTimeout(() => panel.current?.querySelector('textarea')?.focus(), 60);
    return () => document.body.classList.remove('agent-open');
  }, [open]);
  const close = () => { setOpen(false); opener.current?.focus?.(); };

  const label = lang === 'ar' ? 'أمين، مساعد الصفقات' : 'Amine, assistant marchés';
  return (
    <>
      {!open && <button type="button" className="agent-launcher" onClick={() => { opener.current = document.activeElement; setOpened(true); setOpen(true); }}
        aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
        <span>{lang === 'ar' ? 'أمين' : 'Amine'}</span>
      </button>}
      <aside ref={panel} className={`agent-side${open ? ' open' : ''}`} aria-label={label} hidden={!open}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        {opened && <Chat dossierRef={context} reading={dossierRef && dossierRef === context ? reading : null} closable full onClose={close} />}
      </aside>
    </>);
}
