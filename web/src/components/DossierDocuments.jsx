// « Documents et brouillons » (v3): the one place a dossier's documents and drafts are managed. Amine's panel only picks
// documents for the conversation. Pieces from Studio.jsx (expected documents, uploads, values to check, draft tools)
// around the letter sheet (DraftSheet) and the criteria check.
import { useCallback, useEffect, useRef, useState } from 'react';
import { onLive } from '../live.js';
import { Icon, useApp } from '../lib.jsx';
import DraftSheet from './DraftSheet.jsx';
import CriteriaCompare from './CriteriaCompare.jsx';
import { Attendus, Documents, DraftTools, ProposalRow, modeleName } from './Studio.jsx';
import { Btn, PanelCtx, api, post } from './agent/common.jsx';
import { labels, modeles } from './agent/text.js';
import './agent/agent.css';

/** What Amine sees of the open letter, and what it says first when it opens (counted, no model). */
function readingOf(letter, target, j120, lang, title) {
  const left = Object.entries(letter.slots).filter(([k, s]) => !k.startsWith('§') && (!s.confirmed || s.value == null)).length;
  const days = letter.modele === 'prorogation' && j120 && j120.days > 0 ? j120.days : null;
  const note = lang === 'ar'
    ? `${days ? `تنتهي صلوحية العروض بعد ${days} يوما. ` : ''}أعددتُ «${title}»؛ ${left ? `${left} قيم للتحقق، مؤطرة بالبرتقالي.` : 'كل القيم مؤكدة.'}`
    : `${days ? `La validité des offres expire dans ${days} jours. ` : ''}J’ai préparé « ${title} » ; ${left ? `${left} valeur(s) restent à vérifier, encadrées en pointillé orange.` : 'toutes les valeurs sont confirmées.'}`;
  return { draft_id: letter.id, target, title, note };
}

export default function DossierDocuments({ d }) {
  const { lang } = useApp();
  const t = labels[lang] || labels.fr, li = lang === 'ar' ? 1 : 0;
  const base = '/api/dossiers/' + encodeURIComponent(d.ref);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(new Map());
  const [sel, setSel] = useState(null);
  const [target, setTarget] = useState('');
  const [modele, setModele] = useState(Object.keys(modeles)[0]);
  const busyRef = useRef(false), file = useRef(null), catalogue = useRef(null);

  const reload = useCallback(async () => {
    catalogue.current ||= await api('/api/documents/catalogue').catch(() => null);
    const [documents, proposals, drafts, attendus, mails] = await Promise.all([
      api(base + '/documents'), api(base + '/proposals'), api(base + '/drafts'),
      api(base + '/attendus').catch(() => []), api(base + '/courriels').catch(() => [])]);
    setData({ documents, proposals, drafts, attendus, mails, catalogue: catalogue.current });
  }, [base]);
  useEffect(() => { reload().catch(e => setError(e.message)); }, [reload]);
  useEffect(() => onLive(() => { reload().catch(() => {}); }), [reload]);
  const action = useCallback(async fn => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(String(e.message || t.error)); } finally { busyRef.current = false; setBusy(false); }
  }, [t]);
  const toggleDocument = (doc, on) => setSelected(m => { const n = new Map(m); if (on) n.set(doc.id, doc.filename); else n.delete(doc.id); return n; });
  const decide = async (p, verb, value = null, reason = null) => {
    await post('/api/proposals/' + p.id + '/' + verb, { value, reason, document_ids: [...selected.keys()] }, t.error); await reload();
  };
  const upload = async f => {
    if (!f) return;
    const body = new FormData(); body.append('file', f);
    const saved = await api(base + '/documents', { method: 'POST', body }, t.error);
    file.current.value = '';
    setSelected(m => new Map(m).set(saved.id, saved.filename));
    await reload();
  };

  const letter = data?.drafts.find(x => x.id === sel);
  const title = letter && modeleName(data.catalogue, letter.modele, li);
  const j120 = d.echeances.find(e => e.rule_id === 'j120');
  useEffect(() => setTarget(''), [sel]);
  // Amine follows the letter on screen (« Ce document »)
  useEffect(() => {
    dispatchEvent(new CustomEvent('afi-reading', { detail: letter ? readingOf(letter, target, j120, lang, title) : null }));
  }, [letter?.id, letter?.slots, target, lang]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => dispatchEvent(new CustomEvent('afi-reading', { detail: null })), []);

  if (!data) return <p className="muted">{error || t.loading || '…'}</p>;
  const pending = data.proposals.filter(p => p.status === 'pending');
  const choices = [...new Set([...Object.keys(modeles), ...(data.catalogue?.documents || []).map(x => x.modele).filter(Boolean)])];
  const value = { t, li, lang, busy, action, reload, selected, toggleDocument, decide };

  return (
    <PanelCtx.Provider value={value}>
      <div className="agent-panel docs-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {error && <div className="notice" role="alert"><Icon name="info" /><div><b>{error}</b></div></div>}
        <div className="docs-grid">
          <aside className="docs-side">
            <section className="box resources">
              <div className="box-h"><h3>{t.documents}</h3>
                <label className="btn sm"><Icon name="upload" /><span>{t.attach}</span>
                  <input ref={file} type="file" hidden accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={e => action(() => upload(e.target.files[0]))} /></label></div>
              <Documents documents={data.documents} />
            </section>
            <section className="box resources">
              <div className="box-h"><h3>{t.drafts}</h3><span className="ct">{data.drafts.length || ''}</span></div>
              {!data.drafts.length && <p className="empty">{t.noDrafts || '—'}</p>}
              <ul className="draft-list">{[...data.drafts].reverse().map(x => {
                const left = Object.entries(x.slots || {}).filter(([k, s]) => !k.startsWith('§') && (!s.value || !s.confirmed)).length;
                return <li key={x.id}><button type="button" aria-current={sel === x.id} onClick={() => setSel(sel === x.id ? null : x.id)}>
                  <Icon name="edit" /><span><b>{modeleName(data.catalogue, x.modele, li)}</b>
                    <small>{x.status === 'validated' ? x.label : left ? t.slotsLeft.replace('{n}', left) : x.label} · #{x.id}</small></span></button></li>;
              })}</ul>
              <div className="new-draft">
                <select className="field" aria-label={t.drafts} value={modele} onChange={e => setModele(e.target.value)}>
                  {choices.map(name => <option key={name} value={name}>{modeleName(data.catalogue, name, li)}</option>)}</select>
                <Btn label={t.create} icon="plus" onClick={async () => { const x = await post(base + '/drafts', { modele }); await reload(); if (x?.id) setSel(x.id); }} />
              </div>
            </section>
            <section className="box resources"><Attendus rows={data.attendus} base={base} /></section>
          </aside>
          <div className="docs-main">
            {pending.length > 0 && <section className="box resources review">
              <div className="box-h"><h3>{t.proposals}</h3><span className="tag soon">{pending.length} {t.toReview}</span></div>
              {pending.map(p => <ProposalRow key={p.id} proposal={p} />)}
            </section>}
            {letter ? <>
              <DraftSheet key={letter.id} draft={letter} lang={lang} onChange={() => reload()} dossierRef={d.ref} docIds={data.documents.map(x => x.id)} onReading={setTarget} />
              <section className="box resources"><DraftTools draft={letter} catalogue={data.catalogue} mails={data.mails} /></section>
            </> : <section className="box hint"><Icon name="file" /><p>{t.pickDraft}</p></section>}
            <CriteriaCompare key={data.documents.length} dossierId={d.id} docs={data.documents} />
            {data.proposals.some(p => p.status !== 'pending') && <details className="box resources">
              <summary><h3>{t.decided}</h3></summary>
              {data.proposals.filter(p => p.status !== 'pending').map(p => <ProposalRow key={p.id} proposal={p} />)}
            </details>}
          </div>
        </div>
      </div>
    </PanelCtx.Provider>);
}
