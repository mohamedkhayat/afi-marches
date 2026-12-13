// ⌘K: jump to any dossier, page or decree article, or hand the query to Amine.
import { useEffect, useState } from 'react';
import { BookOpenText, FolderOpen, Languages, MoonStar, Sparkles } from 'lucide-react';
import { api, useApp } from '@/lib.jsx';
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut,
} from '@/components/ui/command';
import { NAV } from '@/components/app-sidebar.jsx';
import { openAgent } from '@/components/amine.jsx';
import { PhaseBadge, Swatch } from '@/components/status.jsx';

export function CommandMenu({ open, setOpen, toggleTheme, setLang }) {
  const { t, lang, pf, go } = useApp();
  const [q, setQ] = useState('');
  const [arts, setArts] = useState([]);
  useEffect(() => {
    const down = e => { if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen(o => !o); } };
    addEventListener('keydown', down);
    return () => removeEventListener('keydown', down);
  }, [setOpen]);
  useEffect(() => {
    if (q.trim().length < 3) { setArts([]); return undefined; }
    const h = setTimeout(() => api(`/api/legal/search?q=${encodeURIComponent(q)}`).then(r => setArts((r.articles || []).slice(0, 5))).catch(() => setArts([])), 220);
    return () => clearTimeout(h);
  }, [q]);
  const run = fn => () => { setOpen(false); setQ(''); fn(); };

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title={t('search')} description={t('search_long')}>
      <CommandInput placeholder={t('search_long')} value={q} onValueChange={setQ} />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>{t('cmd_empty')}</CommandEmpty>
        {q.trim() && (
          <CommandGroup heading={t('cmd_actions')}>
            <CommandItem value={`amine ${q}`} onSelect={run(() => { openAgent(); setTimeout(() => dispatchEvent(new CustomEvent('afi-agent-ask', { detail: q })), 120); })}>
              <Sparkles className="text-primary" />{t('cmd_ask', { q })}
            </CommandItem>
          </CommandGroup>
        )}
        <CommandGroup heading={t('cmd_dossiers')}>
          {(pf?.items || []).map(d => (
            <CommandItem key={d.id} value={`${d.ref} ${d.objet}`} onSelect={run(() => go(`dossier/${d.id}`))}>
              <Swatch state={d.state} provisional={d.provisional} />
              <span className="w-24 shrink-0 font-semibold">{d.ref}</span>
              <span className="truncate text-muted-foreground" dir="auto">{d.objet}</span>
              <PhaseBadge phase={d.phase} className="ms-auto" />
            </CommandItem>
          ))}
        </CommandGroup>
        {arts.length > 0 && (
          <CommandGroup heading={t('cmd_articles')}>
            {arts.map(a => (
              <CommandItem key={a.id} value={`art ${a.article} ${q}`} onSelect={run(() => go(`ressources/bibliotheque/${encodeURIComponent(q)}`))}>
                <BookOpenText />
                <span className="shrink-0 font-semibold">{lang === 'ar' ? `الفصل ${a.article}` : `Art. ${a.article}`}</span>
                <span className="truncate text-muted-foreground" dir="auto">{(lang === 'ar' && a.text_ar ? a.text_ar : a.text_fr).replace(/^Art\.\s*\d+\s*-\s*/, '').slice(0, 110)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandSeparator />
        <CommandGroup heading={t('cmd_pages')}>
          {NAV.flatMap(g => g.items).map(item => (
            <CommandItem key={item.href} value={`page ${t(item.label)}`} onSelect={run(() => go(item.href))}>
              <item.icon />{t(item.label)}
            </CommandItem>
          ))}
          <CommandItem value="amine assistant" onSelect={run(openAgent)}><Sparkles />{t('amine_open')}<CommandShortcut>⌘J</CommandShortcut></CommandItem>
          <CommandItem value="theme dark light" onSelect={run(toggleTheme)}><MoonStar />{t('cmd_theme')}</CommandItem>
          <CommandItem value="langue arabe francais" onSelect={run(() => setLang(lang === 'ar' ? 'fr' : 'ar'))}><Languages />{lang === 'ar' ? 'Français' : 'العربية'}</CommandItem>
          <CommandItem value="dossiers portefeuille" onSelect={run(() => go('portefeuille'))}><FolderOpen />{t('nav_plan')}</CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
