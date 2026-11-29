import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib.jsx';
import Chat from './Chat.jsx';

/** Any page can open Amine: openAgent() (the « Demander à Amine » buttons, the old #assistant link). */
export const openAgent = () => dispatchEvent(new CustomEvent('afi-agent-open'));

/** Amine on demand: a wide sheet over the page. Mounted once, so closing it keeps the conversation and its context.
 * On a dossier page it opens with that dossier selected; the letter open there is sent as « reading ». */
export default function AgentDrawer({ dossierRef }) {
  const { lang } = useApp();
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const [context, setContext] = useState(dossierRef);
  const [reading, setReading] = useState(null);

  useEffect(() => { if (dossierRef) setContext(dossierRef); }, [dossierRef]);  // other pages keep the last context
  useEffect(() => {
    const onReading = e => setReading(e.detail);
    const onOpen = () => open();
    addEventListener('afi-reading', onReading);
    addEventListener('afi-agent-open', onOpen);
    return () => { removeEventListener('afi-reading', onReading); removeEventListener('afi-agent-open', onOpen); };
  }, []);

  const open = () => {
    setOpened(true);
    if (!dialog.current.open) dialog.current.showModal();
    setTimeout(() => dialog.current?.querySelector('textarea')?.focus());
  };
  const label = lang === 'ar' ? 'أمين، مساعد الصفقات' : 'Amine, assistant marchés';
  return (
    <>
      <button type="button" className="agent-launcher" onClick={open} aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>
        <span>{lang === 'ar' ? 'أمين' : 'Amine'}</span>
      </button>
      <dialog ref={dialog} className="agent-drawer" aria-label={label} onClick={e => e.target === dialog.current && dialog.current.close()}>
        {opened && <Chat dossierRef={context} reading={dossierRef && dossierRef === context ? reading : null} closable full
          onClose={() => dialog.current?.close()} />}
      </dialog>
    </>);
}
