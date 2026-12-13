// Amine, docked at the inline end: non-modal, so the page stays usable while he reads it. Mounted on first open and only
// hidden afterwards, so each conversation survives closing. ⌘J / Ctrl+J toggles it from anywhere.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib.jsx';
import { cn } from '@/lib/utils';
import Chat from '@/components/Chat.jsx';

export const openAgent = () => dispatchEvent(new CustomEvent('afi-agent-open'));
export const toggleAgent = () => dispatchEvent(new CustomEvent('afi-agent-toggle'));

export function Amine({ dossierRef, onOpenChange }) {
  const { lang, t } = useApp();
  const panel = useRef(null);
  const opener = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState(dossierRef);
  const [reading, setReading] = useState(null);

  useEffect(() => { if (dossierRef) setContext(dossierRef); }, [dossierRef]);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  useEffect(() => {
    const show = () => { opener.current = document.activeElement; setMounted(true); setOpen(true); };
    const toggle = () => setOpen(o => { if (!o) { opener.current = document.activeElement; setMounted(true); } return !o; });
    const onReading = e => setReading(e.detail);
    const key = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); toggle(); } };
    addEventListener('afi-agent-open', show); addEventListener('afi-agent-toggle', toggle);
    addEventListener('afi-reading', onReading); addEventListener('keydown', key);
    return () => {
      removeEventListener('afi-agent-open', show); removeEventListener('afi-agent-toggle', toggle);
      removeEventListener('afi-reading', onReading); removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => { if (open) setTimeout(() => panel.current?.querySelector('textarea')?.focus(), 80); }, [open]);
  const close = () => { setOpen(false); opener.current?.focus?.(); };

  return (
    <aside ref={panel} aria-label={t('amine_desc')} hidden={!mounted}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}
      className={cn('legacy fixed inset-y-0 end-0 z-40 flex w-full flex-col border-s bg-card shadow-float transition-transform duration-200 ease-out sm:w-[440px]',
        open ? 'translate-x-0' : 'pointer-events-none ltr:translate-x-full rtl:-translate-x-full')}>
      {mounted && <Chat dossierRef={context} reading={dossierRef && dossierRef === context ? reading : null} closable full onClose={close} />}
    </aside>
  );
}
