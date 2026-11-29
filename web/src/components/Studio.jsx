// The dossier's documents and drafts in Amine's panel (module 31 studio, stories 43–62, 191–197):
// documents attendus at this phase, uploaded documents, values to check, drafts with their mentions, TUNEPS values and cover mail.
import { useState } from 'react';
import Courriel from './Courriel.jsx';
import { AIcon, Btn, InlineForm, api, post, usePanel } from './agent/common.jsx';
import { MENTION_TAG, STATUS_TAG, articleLabel, fieldNames, humanise, modeles, states } from './agent/text.js';

export function modeleName(catalogue, name, li) {
  const row = (catalogue?.documents || []).find(d => d.modele === name || d.id === name);
  if (modeles[name]) return modeles[name][li];
  return row ? (li ? row.label_ar || row.label_fr : row.label_fr) : humanise(name);
}

export function Attendus({ rows, base }) {
  const { t, li, lang, reload } = usePanel();
  return (
    <>
      <h3>{t.attendus}</h3>
      {!rows.length && <p className="empty">{t.noAttendus}</p>}
      {rows.map(doc => {
        const [key, cls] = STATUS_TAG[doc.status] || ['aProduire', 'tag late'];
        const basis = Array.isArray(doc.basis) ? doc.basis.map(a => articleLabel(a, lang)).join(', ') : doc.basis;
        return (
          <div key={doc.id} className="attendu">
            <AIcon name="file" />
            <div className="grow"><span>{li ? doc.label_ar || doc.label_fr : doc.label_fr}</span>
              <span className="src">{basis}{doc.tuneps_screen ? ' · TUNEPS' : ''}</span></div>
            <span className={cls}>{t[key]}</span>
            {doc.modele && doc.status === 'à produire' &&
              <Btn label={t.create} icon="plus" onClick={async () => { await post(base + '/drafts', { modele: doc.modele }); await reload(); }} />}
          </div>);
      })}
    </>);
}

export function Documents({ documents }) {
  const { t, selected, toggleDocument, reload } = usePanel();
  return (
    <>
      <h3>{t.documents}</h3>
      {!documents.length && <p className="empty">{t.noDocuments}</p>}
      {documents.map(document =>
        <div key={document.id} className="row">
          <label className="grow">
            <input type="checkbox" checked={selected.has(document.id)} aria-label={t.useDoc + ' ' + document.filename}
              onChange={e => toggleDocument(document, e.target.checked)} />
            <AIcon name="file" /><span>{document.filename}</span>
          </label>
          {(document.pages || []).filter(page => page.status && page.status !== 'ok').map((page, i) =>
            <span key={i} className="tag late">{t[page.status] || page.status}</span>)}
          <Btn label={t.extract} onClick={async () => { await post('/api/documents/' + document.id + '/extract', {}); await reload(); }} />
        </div>)}
    </>);
}

export function ProposalRow({ proposal }) {
  const { t, lang, decide } = usePanel();
  const [correcting, setCorrecting] = useState(false);
  const pending = proposal.status === 'pending';
  const actions = pending &&
    <>
      <div className="ea">
        <Btn label={t.accept} icon="check" className="btn sm primary" onClick={() => decide(proposal, 'accept')} />
        <Btn label={t.correct} onClick={() => setCorrecting(true)} />
        <Btn label={t.refuse} onClick={() => decide(proposal, 'refuse')} />
        <Btn label={t.regenerate} icon="refresh" className="btn sm ghost" onClick={() => decide(proposal, 'regenerate')} />
      </div>
      {correcting && <InlineForm submitLabel={t.save} onCancel={() => setCorrecting(false)}
        fields={[{ label: t.value, value: proposal.proposed?.value, placeholder: proposal.kind === 'edit' ? t.value : t.dateFormat, required: true },
                 { label: t.reason, placeholder: t.reason }]}
        onSubmit={async ([value, reason]) => { if (value) { await decide(proposal, 'correct', value, reason || null); setCorrecting(false); } }} />}
    </>;
  const stateLabel = states[lang][proposal.status] || proposal.status;
  const cite = proposal.source?.cite;
  if (proposal.kind === 'edit') return (
    <div className="edit">
      <div className="eh"><AIcon name="file" /><span>{proposal.target?.startsWith('§') ? proposal.target : t.draftEdit + ' · ' + humanise(proposal.target)}</span>
        <span className={pending ? 'tag soon' : ['accepted', 'corrected'].includes(proposal.status) ? 'tag ok' : 'tag'}>{t.logged?.[proposal.status] || stateLabel}</span></div>
      <div className="diff">{proposal.current?.value && <del>{proposal.current.value}</del>}<ins>{proposal.proposed?.value || ''}</ins></div>
      {(cite?.filename || proposal.source?.note) && <div className="cites" style={{ padding: '0 10px 8px' }}>
        {cite?.filename && <span className="cite"><AIcon name="file" /><span>{cite.filename}{cite.page ? ' · p. ' + cite.page : ''}</span></span>}
        {proposal.source?.note && <small className="meta">{proposal.source.note}</small>}</div>}
      {actions}
    </div>);
  const anchor = proposal.source?.anchor === 'document' ? t.wholeDocument : t.page + ' ' + proposal.source?.page;
  const valueClass = pending ? 'value pending' : ['corrected', 'refused', 'regenerated'].includes(proposal.status) ? 'value struck' : 'value done';
  return (
    <div className="prop">
      <div><span>{(fieldNames[lang][proposal.target] || humanise(proposal.target)) + ' · '}</span><span className={valueClass}>{proposal.proposed?.value}</span></div>
      {proposal.source?.quote && <blockquote className="quote">{proposal.source.quote}</blockquote>}
      <div className="meta">{anchor} · {stateLabel}{proposal.actor ? ' · ' + proposal.actor : ''}{proposal.reason ? ' · « ' + proposal.reason + ' »' : ''}</div>
      {actions}
    </div>);
}

function Slot({ draft, name, slot }) {
  const { t, reload } = usePanel();
  const [value, setValue] = useState(slot.value || '');
  const [rewriting, setRewriting] = useState(false);
  const source = typeof slot.source === 'string' ? slot.source : slot.source?.rule_id ? 'règle ' + slot.source.rule_id : JSON.stringify(slot.source);
  return (
    <div className="slot">
      <span>{humanise(name)}</span>
      <div className="line">
        <input type="text" dir="auto" value={value} placeholder={t.unresolved} aria-label={humanise(name)}
          className={!slot.value || !slot.confirmed ? 'todo' : ''} onChange={e => setValue(e.target.value)} />
        <Btn label={t.save} onClick={async () => {
          if (!value.trim()) throw new Error(t.unresolved);
          await post('/api/drafts/' + draft.id + '/edit', { values: { [name]: value } }); await reload();
        }} />
        <Btn label={t.rewrite} className="btn sm ghost" onClick={() => setRewriting(true)} />
      </div>
      <span className="src">{source}</span>
      {rewriting && <InlineForm submitLabel={t.propose} onCancel={() => setRewriting(false)}
        fields={[{ label: t.instruction, placeholder: t.instruction, required: true }]}
        onSubmit={async ([instruction]) => {
          if (!instruction) return;
          await post('/api/drafts/' + draft.id + '/propose-edit', { slot: name, instruction }); setRewriting(false); await reload();
        }} />}
    </div>);
}

function Mentions({ draft }) {
  const { t, lang } = usePanel();
  const [result, setResult] = useState(null);
  return (
    <div className="studio">
      <h4>{t.mentions}</h4>
      {!result
        ? <Btn label={t.checkMentions} icon="check" className="btn sm ghost" onClick={async () => setResult(await api('/api/drafts/' + draft.id + '/mentions'))} />
        : <ul>{result.mentions.length ? result.mentions.map(mention => {
            const [key, cls] = MENTION_TAG[mention.status] || ['absente', 'tag late'];
            return <li key={mention.id}><span className="grow">{mention.text_fr}</span>
              <span className="art">{mention.article ? articleLabel(mention.article, lang) : ''}</span><span className={cls}>{t[key]}</span></li>;
          }) : <li>—</li>}</ul>}
      <p className="note">{t.mentionsNote}</p>
    </div>);
}

function Tuneps({ draft }) {
  const { t } = usePanel();
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(null);
  return (
    <div className="studio">
      <h4>{t.tuneps}{result?.screen ? ' — ' + result.screen : ''}</h4>
      {!result && <Btn label={t.tunepsShow} className="btn sm ghost" onClick={async () => setResult(await api('/api/drafts/' + draft.id + '/tuneps'))} />}
      {result?.fields.map(field =>
        <div key={field.label} className="kv"><b>{field.label}</b><code>{field.value}</code>
          <button type="button" className="btn sm ghost" onClick={async () => { await navigator.clipboard?.writeText(field.value); setCopied(field.label); }}>
            {copied === field.label ? t.copied : t.copy}</button></div>)}
    </div>);
}

const CAHIER = /cahier|cdc|ccap|crit[eè]res/i;

/** What a draft offers besides its text: values from the offers, legal mentions, TUNEPS values, cover mail. */
export function DraftTools({ draft, catalogue, mails }) {
  const { t, reload, selected } = usePanel();
  // story 199: the PV's « plis reçus » and the report's « tableau comparatif » from the offers selected
  const fromOffers = !draft.status?.startsWith('valid') && ('plis_recus' in (draft.slots || {}) || 'tableau_comparatif' in (draft.slots || {}));
  const validated = draft.status === 'validated';
  const entry = (catalogue?.documents || []).find(d => d.modele === draft.modele);
  const hasMail = (catalogue?.courriels || []).some(c => (c.attaches || []).includes(draft.modele) && c.subject);
  const own = mails.filter(mail => mail.draft_id === draft.id);
  return (
    <>
      {fromOffers && <div className="draft-foot">
        <Btn label={t.fromOffers} icon="spark" onClick={async () => {
          const docs = [...(selected || new Map())];
          const cdc = docs.find(([, name]) => CAHIER.test(name));
          const offers = docs.filter(([id]) => id !== cdc?.[0]).map(([id]) => id);
          if (!offers.length) throw new Error(t.fromOffersHint);
          await post('/api/drafts/' + draft.id + '/propose-from-offers', { offer_ids: offers, cdc_id: cdc ? cdc[0] : null }, t.error);
          await reload();
        }} /><small className="meta">{t.fromOffersHint}</small></div>}
      {entry && <Mentions draft={draft} />}
      {validated && entry?.tuneps_screen && <Tuneps draft={draft} />}
      {validated && hasMail &&
        <div className="studio">
          <h4>{t.mail}</h4>
          {own.map(mail => <Courriel key={mail.id} mail={mail} />)}
          {!own.length && <Btn label={t.coverMail} icon="plus" onClick={async () => { await post('/api/drafts/' + draft.id + '/courriel', {}); await reload(); }} />}
        </div>}
    </>);
}

function DraftCard({ draft, catalogue, mails }) {
  const { t, li, reload } = usePanel();
  const slots = Object.entries(draft.slots || {}).filter(([name]) => !name.startsWith('§'));
  const left = slots.filter(([, slot]) => !slot.value || !slot.confirmed).length;
  const validated = draft.status === 'validated';
  return (
    <details className="draft">
      <summary><AIcon name="file" /><span>{modeleName(catalogue, draft.modele, li)}</span>
        <span className={validated ? 'tag ok' : left ? 'tag late' : 'tag soon'}>{validated ? draft.label : left ? t.slotsLeft.replace('{n}', left) : draft.label}</span></summary>
      {!validated && <div className="band">PROJET À VALIDER</div>}
      {slots.map(([name, slot]) => <Slot key={name + (slot.value || '')} draft={draft} name={name} slot={slot} />)}
      <div className="draft-foot">
        <Btn label={t.validate} icon="check" className="btn sm primary" onClick={async () => { await post('/api/drafts/' + draft.id + '/validate', {}); await reload(); }} />
        {['docx', 'pdf'].map(format =>
          <a key={format} href={'/api/drafts/' + draft.id + '/export?format=' + format} target="_blank" rel="noopener">{t[format]}</a>)}
      </div>
      <DraftTools draft={draft} catalogue={catalogue} mails={mails} />
    </details>);
}

/** The « Documents et brouillons » section of the panel for the dossier in context. */
export default function Studio({ base, data }) {
  const { t, li, reload } = usePanel();
  const { documents, proposals, drafts, attendus, mails, catalogue } = data;
  const choices = [...new Set([...Object.keys(modeles), ...(catalogue?.documents || []).map(d => d.modele).filter(Boolean)])];
  const [modele, setModele] = useState(choices[0]);
  const ordered = [...proposals].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
  return (
    <>
      <Attendus rows={attendus} base={base} />
      <Documents documents={documents} />
      <h3>{t.proposals}</h3>
      {!proposals.length && <p className="empty">{t.noProposals}</p>}
      {ordered.map(proposal => <ProposalRow key={proposal.id} proposal={proposal} />)}
      <h3>{t.drafts}</h3>
      <div className="new-draft">
        <select className="field" aria-label={t.drafts} value={modele} onChange={e => setModele(e.target.value)}>
          {choices.map(name => <option key={name} value={name}>{modeleName(catalogue, name, li)}</option>)}
        </select>
        <Btn label={t.create} icon="plus" onClick={async () => { await post(base + '/drafts', { modele }); await reload(); }} />
      </div>
      {[...drafts].reverse().map(draft => <DraftCard key={draft.id} draft={draft} catalogue={catalogue} mails={mails} />)}
    </>);
}
