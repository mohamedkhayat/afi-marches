// Amine's panel: one conversation, global or with a dossier in context (stories 46–47, 135–144, 153).
// v3: one instance, opened on demand from every page; each context keeps its own conversation while the panel is closed,
// and its id survives a reload (sessionStorage), restored from GET /api/chat/{id}. Documents are managed in the dossier.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../lib.jsx';
import { ProposalRow } from './Studio.jsx';
import { AIcon, Btn, PanelCtx, Rich, StructuredTable, Inline, api, post, usePanel } from './agent/common.jsx';
import { articleLabel, humanise, labels, missingNames, suggestions, tools } from './agent/text.js';
import './agent/agent.css';

function ArticleCard({ row }) {
  const { t, lang } = usePanel();
  const [open, setOpen] = useState(false);
  const full = lang === 'ar' && row.text_ar ? row.text_ar : row.text_fr;
  const long = full.length > 420;
  return (
    <article className="art">
      <header><AIcon name="book" /><span>{articleLabel(row.id, lang)}</span><span>{(row.path_fr || []).slice(-1)[0] || ''}</span></header>
      <p dir="auto">{long && !open ? full.slice(0, 420) + '…' : full}</p>
      {long && <button type="button" className="btn sm ghost more" onClick={() => setOpen(!open)}>{open ? t.hideArticle : t.readArticle}</button>}
    </article>);
}

function Citations({ ids }) {
  const { t, lang } = usePanel();
  const [open, setOpen] = useState(null);
  const [article, setArticle] = useState(null);
  const toggle = async id => {
    if (open === id) { setOpen(null); return; }
    setArticle(await api('/api/legal/articles/' + id.split('/').map(encodeURIComponent).join('/')));
    setOpen(id);
  };
  const path = article && (lang === 'ar' ? article.path_ar : article.path_fr);
  return (
    <div>
      <div className="cites">{ids.map(id =>
        <Btn key={id} className="cite" icon="book" label={articleLabel(id, lang)} aria-expanded={open === id} onClick={() => toggle(id)} />)}</div>
      {open && article &&
        <blockquote className="quote"><small>{t.officialText + ((path || []).length ? ' · ' + path.slice(-2).join(' › ') : '')}</small>
          {lang === 'ar' && article.text_ar ? article.text_ar : article.text_fr}</blockquote>}
    </div>);
}

function Trace({ calls, reused }) {
  const { t, li } = usePanel();
  return (
    <details className="trace">
      <summary><AIcon name="check" /><span>{(reused ? t.reused : t.steps) + ' · ' + calls.length}</span></summary>
      <ol>{calls.map((call, i) => {
        const result = call.result || {};
        const tag = result.status === 'unavailable' ? [result.code === 'workstream_a_pending' ? t.toolPending : t.toolDown, 'tag']
          : (result.missing || []).length ? [t.toolMissing, 'tag soon'] : [t.toolOk, 'tag ok'];
        return <li key={i}><span>{(tools[call.name] || [call.name, call.name])[li]}</span><span className={tag[1]}>{tag[0]}</span></li>;
      })}</ol>
      <details className="raw"><summary>{t.rawData}</summary><pre>{JSON.stringify(calls, null, 2)}</pre></details>
    </details>);
}

function Blocks({ blocks, onPick }) {
  const { t } = usePanel();
  return blocks.map((block, i) => {
    let content = null;
    if (block.type === 'table') content = <StructuredTable content={block.content} />;
    else if (block.type === 'steps') content = Array.isArray(block.content)
      ? <ol>{block.content.map((item, n) => <li key={n} dir="auto"><Inline text={typeof item === 'object' ? JSON.stringify(item) : String(item)} /></li>)}</ol>
      : <Rich text={String(block.content ?? '')} />;
    else if (block.type === 'actions') {
      const items = Array.isArray(block.content) ? block.content : String(block.content || '').split('\n').filter(Boolean);
      content = <div className="actions">{items.map(item => String(typeof item === 'object' ? JSON.stringify(item) : item).replace(/^[-*•\d.)\s]+/, ''))
        .filter(Boolean).map((text, n) => <button key={n} type="button" className="chip" dir="auto" title={t.send} onClick={() => onPick(text)}>{text}</button>)}</div>;
    } else if (block.type === 'download' && block.content?.href?.startsWith('/api/'))
      content = <a className="btn sm primary" href={block.content.href} target="_blank" rel="noopener"><AIcon name="file" /><span>{block.content.label || t.docx}</span></a>;
    else if (block.type === 'articles')
      content = <><h4>{t.articles}</h4>{(block.content || []).map(row => <ArticleCard key={row.id} row={row} />)}</>;
    return content && <div key={i} className="blk">{content}</div>;
  });
}

function Turn({ turn, name, onPick, onSpeak, proposals = [], onReport }) {
  const { t, lang } = usePanel();
  const [reporting, setReporting] = useState(null);  // null | '' (typing) | 'done'
  const calls = turn.tool_calls?.length ? turn.tool_calls : ((turn.blocks || []).find(block => block.type === 'sources')?.content || []);
  return (
    <div className="msg">
      <div className="w"><span>{name}</span>{turn.refused && <span className="tag soon">{t.outOfScope}</span>}
        <span className="msg-acts">
          {onSpeak && turn.status !== 'unavailable' &&
            <button type="button" className="icon-btn xs" onClick={() => onSpeak(turn)} aria-label={t.listen} title={t.listen}><AIcon name="speaker" /></button>}
          {onReport && reporting === null && <button type="button" className="icon-btn xs" onClick={() => setReporting('')} aria-label={t.report} title={t.report}><AIcon name="alert" /></button>}
        </span></div>
      {typeof reporting === 'string' && reporting !== 'done' &&
        <form className="inline" onSubmit={e => { e.preventDefault(); onReport(reporting).then(() => setReporting('done')); }}>
          <input type="text" dir="auto" autoFocus required minLength={3} placeholder={t.reportPh} aria-label={t.reportPh} value={reporting} onChange={e => setReporting(e.target.value)} />
          <button type="submit" className="btn sm primary">{t.report}</button>
          <button type="button" className="btn sm ghost" onClick={() => setReporting(null)}>{t.cancel}</button></form>}
      {reporting === 'done' && <div className="foot">{t.reported}</div>}
      {turn.status === 'unavailable'
        ? <><div className="notice"><AIcon name="alert" /><div><b>{t.down[turn.unavailable_code] || t.down.default}</b><span>{t.downHint}</span></div></div>
            {(turn.blocks || []).length > 0 && <Rich text={turn.text} />}</>
        : turn.refused ? <div className="notice refused"><AIcon name="alert" /><Rich text={turn.text} /></div>
        : <Rich text={turn.text} />}
      {(turn.missing || []).length > 0 &&
        <div className="actions"><span className="tag soon">{t.toSpecify}</span>
          {turn.missing.map(field => <span key={field} className="tag">{missingNames[lang][field] || humanise(field)}</span>)}</div>}
      <Blocks blocks={turn.blocks || []} onPick={onPick} />
      {(turn.tool_calls || []).filter(call => call.name === 'edit_draft' && call.result?.proposal_id).map(({ result: r }) =>
        // the agent's edit, decided right here; its status follows the stored proposal once decided
        <ProposalRow key={r.proposal_id} proposal={proposals.find(p => p.id === r.proposal_id) || { id: r.proposal_id, kind: 'edit',
          target: r.target, status: 'pending', current: { value: r.current }, proposed: { value: r.proposed }, source: { cite: r.cite, draft_id: r.draft_id } }} />)}
      {(turn.citations || []).length > 0 && <Citations ids={turn.citations} />}
      {calls.length > 0 && <Trace calls={calls} reused={!turn.tool_calls?.length} />}
      {turn.speech_note && <div className="foot">{turn.speech_note}</div>}
    </div>);
}

function Welcome({ persona, context, onAsk }) {
  const { t, lang } = usePanel();
  const asked = (context ? suggestions[lang].dossier.concat(suggestions[lang].global.slice(1, 2)) : suggestions[lang].global).slice(0, 3);
  const greeting = persona?.[lang === 'ar' ? 'greeting_ar' : 'greeting_fr'] || t.welcome;
  const cut = greeting.search(/[.،؛]\s/);
  const [head, rest] = cut > 0 ? [greeting.slice(0, cut + 1), greeting.slice(cut + 2)] : [greeting, ''];
  return (
    <div className="welcome">
      <div className="w-mark" aria-hidden="true"><AIcon name="spark" /></div>
      <h3 dir="auto">{head}</h3>
      {rest && <p dir="auto">{rest}</p>}
      <div className="sugg" role="list">{asked.map(question =>
        <button key={question} type="button" role="listitem" className="sugg-card" dir="auto" onClick={() => onAsk(question)}>
          <span>{question}</span><AIcon name="send" /></button>)}</div>
    </div>);
}

const SAVED = 'afi-amine';
const savedIds = () => { try { return JSON.parse(sessionStorage.getItem(SAVED)) || {}; } catch { return {}; } };
const remember = (key, id) => { try { sessionStorage.setItem(SAVED, JSON.stringify({ ...savedIds(), [key]: id })); } catch { /* private mode */ } };
const changed = () => dispatchEvent(new CustomEvent('afi-live', { detail: { type: 'agent' } }));

export default function Chat({ dossierRef = null, closable = false, onClose, onChanged, full = false, reading = null }) {
  const { lang } = useApp();
  const uiLang = lang;
  const t = labels[lang] || labels.fr, li = lang === 'ar' ? 1 : 0;
  const [context, setContext] = useState(dossierRef);
  const [conversationId, setConversationId] = useState(null);
  const [convs, setConvs] = useState({});  // context ('' = whole portfolio) → its messages
  const [selected, setSelected] = useState(new Map());
  const [busy, setBusy] = useState(false);
  const [status, setStatusState] = useState({ text: '', info: false });
  const [modelState, setModelState] = useState({ status: 'unknown' });
  const [assistants, setAssistants] = useState({});
  const [portfolio, setPortfolio] = useState([]);
  const [question, setQuestion] = useState('');
  const [docsOpen, setDocsOpen] = useState(false);
  const [data, setData] = useState(null);
  const [recording, setRecording] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [typing, setTyping] = useState(false);
  const [voice, setVoice] = useState(null);
  const busyRef = useRef(false), log = useRef(null), input = useRef(null), fileInput = useRef(null), recorder = useRef(null);
  const catalogue = useRef(null);
  const conversationRef = useRef(null), contextRef = useRef(dossierRef), selectedRef = useRef(selected), handsFreeRef = useRef(false);
  const [handsFree, setHandsFree] = useState(false);
  // « Ce document »: the letter and paragraph open on the dossier page; « Tout le dossier »: every document of it
  const [scope, setScope] = useState('doc');
  const readingRef = useRef(reading), scopeRef = useRef(scope), documentsRef = useRef([]), greeted = useRef(new Set());
  readingRef.current = reading; scopeRef.current = scope;
  contextRef.current = context; selectedRef.current = selected;
  const onChangedRef = useRef(onChanged); onChangedRef.current = onChanged;
  const key = context || '';
  const messages = convs[key] || [];
  const setMessagesFor = (k, fn) => setConvs(c => ({ ...c, [k]: typeof fn === 'function' ? fn(c[k] || []) : fn }));
  const setMessages = fn => setMessagesFor(contextRef.current || '', fn);
  const startOver = () => { conversationRef.current = null; setConversationId(null); remember(key, null); setMessagesFor(key, []); };

  const setStatus = (text, info = false) => setStatusState({ text, info });
  const action = useCallback(async callback => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setStatus('');
    try { await callback(); } catch (error) { setStatus(String(error.message || t.error)); }
    finally { busyRef.current = false; setBusy(false); }
  }, [t]);

  const loadResources = useCallback(async (ref = context) => {
    if (!ref) { setData(null); return; }
    const base = '/api/dossiers/' + encodeURIComponent(ref);
    catalogue.current ||= await api('/api/documents/catalogue').catch(() => null);
    const [documents, proposals, drafts, attendus, mails] = await Promise.all([
      api(base + '/documents'), api(base + '/proposals'), api(base + '/drafts'),
      api(base + '/attendus').catch(() => []), api(base + '/courriels').catch(() => [])]);
    setData({ documents, proposals, drafts, attendus, mails, catalogue: catalogue.current });
    documentsRef.current = documents;
  }, [context]);

  useEffect(() => { setContext(dossierRef); }, [dossierRef]);
  useEffect(() => {
    const k = context || '', id = savedIds()[k] || null;
    conversationRef.current = id; setConversationId(id); setSelected(new Map()); setDocsOpen(false);
    if (id && !convs[k]) {  // after a reload: the conversation comes back from the server
      api('/api/chat/' + encodeURIComponent(id))
        .then(c => setMessagesFor(k, c.turns.flatMap(x => [{ role: 'me', text: x.message }, { role: 'agent', turn: x.response }])))
        .catch(() => { remember(k, null); if (conversationRef.current === id) { conversationRef.current = null; setConversationId(null); } });
    }
    loadResources(context).catch(error => setStatus(error.message));
  }, [context]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api('/api/portfolio').then(d => setPortfolio(d.items || [])).catch(error => setStatus(error.message));
    api('/api/agent/status').then(setModelState).catch(() => setModelState({ status: 'unknown' }));
    api('/api/assistants').then(list => setAssistants(Object.fromEntries(list.map(entry => [entry.id, entry])))).catch(() => {});
    api('/api/agent/voice').then(setVoice).catch(() => setVoice(null));
  }, []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, typing]);
  useEffect(() => {  // Amine speaks first when a letter opens, once per letter (counted on the page, no model call)
    if (!reading?.note || greeted.current.has(reading.draft_id)) return;
    greeted.current.add(reading.draft_id);
    setMessages(list => [...list, { role: 'agent', turn: { text: reading.note, blocks: [], tool_calls: [], handled_by: 'marches' } }]);
  }, [reading?.draft_id, reading?.note]);

  const persona = assistants.marches?.persona || null;
  const personaName = persona ? (lang === 'ar' ? persona.name_ar : persona.name_fr) : t.agent;
  const assistantName = id => {
    const entry = assistants[id];
    const specialist = entry && entry.parent ? (lang === 'ar' ? entry.name_ar : entry.name_fr) : '';
    return specialist ? `${personaName} · ${specialist}` : personaName;
  };

  const send = async (text = question) => {
    const message = text.trim(); if (!message) return;
    const k = contextRef.current || '';
    setMessagesFor(k, list => [...list, { role: 'me', text: message }]);
    setQuestion(''); setTyping(true);
    let turn;
    try {  // refs, not state: the hands-free loop calls send() from an earlier render
      const open = readingRef.current, all = open && scopeRef.current === 'all';
      turn = await post('/api/chat', { message, conversation_id: conversationRef.current, dossier: contextRef.current,
        reading: open && !all ? { draft_id: open.draft_id, target: open.target || '', title: open.title || '' } : null,
        document_ids: all ? documentsRef.current.map(d => d.id) : [...selectedRef.current.keys()] }, t.error);
    } finally { setTyping(false); }
    remember(k, turn.conversation_id);
    if ((contextRef.current || '') === k) { conversationRef.current = turn.conversation_id; setConversationId(turn.conversation_id); }
    setMessagesFor(k, list => [...list, { role: 'agent', turn }]);
    setModelState(state => ({ ...state, status: turn.status === 'unavailable'
      ? (turn.unavailable_code === 'missing_api_key' ? 'unconfigured' : turn.unavailable_code === 'gpu_busy' ? 'busy' : 'unreachable') : 'ready' }));
    await loadResources(contextRef.current); changed();
    return turn;
  };

  const sendRef = useRef(send); sendRef.current = send;
  useEffect(() => {  // ⌘K « Demander à Amine : … » hands its query here
    const ask = e => { if (e.detail) action(() => sendRef.current(e.detail)); };
    addEventListener('afi-agent-ask', ask);
    return () => removeEventListener('afi-agent-ask', ask);
  }, [action]);

  const upload = async file => {
    if (!context) throw new Error(t.needDossier);
    if (!file) return;
    const body = new FormData(); body.append('file', file);
    const saved = await api('/api/dossiers/' + encodeURIComponent(context) + '/documents', { method: 'POST', body }, t.error);
    if (fileInput.current) fileInput.current.value = '';
    setSelected(map => new Map(map).set(saved.id, saved.filename));
    setDocsOpen(true);
    await loadResources(); changed();
  };

  const decide = async (proposal, verb, value = null, reason = null) => {
    await post('/api/proposals/' + proposal.id + '/' + verb, { value, reason, document_ids: [...selected.keys()] }, t.error);
    await loadResources(); changed();
  };

  const dictate = async () => {
    if (recorder.current?.state === 'recording') { recorder.current.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error(t.error);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const chunks = [];
    const rec = new MediaRecorder(stream); recorder.current = rec;
    rec.addEventListener('dataavailable', event => chunks.push(event.data));
    rec.addEventListener('stop', () => {
      stream.getTracks().forEach(track => track.stop()); setRecording(false);
      action(async () => {
        const body = new FormData(); body.append('file', new Blob(chunks, { type: rec.mimeType }), 'audio.webm');
        const result = await api('/api/agent/transcribe', { method: 'POST', body }, t.error);
        if (result.status !== 'ok') throw new Error(result.message);
        if (!handsFreeRef.current) { setQuestion(result.text); setStatus(t.transcript, true); input.current?.focus(); return; }
        // Hands-free (story 155): the transcript is sent, the answer is read aloud, then Amine listens again.
        const turn = await send(result.text);
        if (turn && handsFreeRef.current) await speak(turn, () => { if (handsFreeRef.current) dictate().catch(error => setStatus(error.message)); });
      });
    });
    rec.start(); setRecording(true);
    setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, 60000);
  };

  // « Écouter » (module 26): the server's Piper voice when it is installed, else the browser's own local voice.
  const speak = async (turn, onEnd) => {
    const text = turn.text || '', lang = turn.lang || uiLang;
    if (voice?.server) {
      const response = await fetch('/api/agent/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
      if (response.ok) { const audio = new Audio(URL.createObjectURL(await response.blob())); audio.onended = onEnd; audio.play(); return; }
    }
    const spoken = await post('/api/agent/speakable', { text, lang });
    if (!window.speechSynthesis) throw new Error(t.noVoice);
    const utterance = new SpeechSynthesisUtterance(spoken.text);
    utterance.lang = spoken.lang;
    const voices = window.speechSynthesis.getVoices().filter(v => v.lang.startsWith(spoken.lang.slice(0, 2)));
    utterance.voice = voices.find(v => /male|homme|henri|paul|guy|naayf|hamed|david|mark/i.test(v.name) && !/female/i.test(v.name)) || voices[0] || null;
    utterance.onend = onEnd;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
    if (spoken.note) setStatus(spoken.note, true);
  };

  const toggleDocument = (document, checked) => setSelected(map => {
    const next = new Map(map); if (checked) next.set(document.id, document.filename); else next.delete(document.id); return next;
  });

  const value = { t, li, lang, busy, action, reload: () => loadResources(), selected, toggleDocument, decide };
  const options = [...portfolio.map(d => d.ref)];
  if (context && !options.includes(context)) options.push(context);
  const pending = (data?.proposals || []).filter(p => p.status === 'pending').length;
  const state = modelState.status || 'unknown';
  const dossierId = context && portfolio.find(d => d.ref === context)?.id;

  return (
    <PanelCtx.Provider value={value}>
      <div className={'agent-panel' + (full ? ' full' : '')}>
        <section className={'panel' + (dragging ? ' dragging' : '')} dir={lang === 'ar' ? 'rtl' : 'ltr'} aria-label={t.title}
          onDragEnter={e => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); setDragging(true); } }}
          onDragOver={e => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); setDragging(true); } }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
          onDrop={e => { e.preventDefault(); setDragging(false); const file = e.dataTransfer.files[0]; if (file) action(() => upload(file)); }}>
          <header className="ag-h">
            <span className="avatar" aria-hidden="true"><AIcon name="spark" /></span>
            <div className="ag-id">
              <h2>{persona ? personaName : t.title}</h2>
              <span className={'model ' + state} title={modelState.model || ''}><i /><span>{t.model[state] || t.model.unknown}</span></span>
            </div>
            <div className="ag-acts">
              <button type="button" className="icon-btn" aria-pressed={handsFree} aria-label={t.handsFree} title={`${t.handsFree} · ${t.handsFreeHint}`}
                onClick={() => { const on = !handsFree; handsFreeRef.current = on; setHandsFree(on);
                  if (on && !recording) action(dictate); if (!on) window.speechSynthesis?.cancel(); }}>
                <AIcon name="speaker" /></button>
              <Btn icon="plus" className="icon-btn" aria-label={t.new} title={t.new} disabled={!messages.length} onClick={startOver} />
              {closable && <button type="button" className="icon-btn" aria-label={t.close} title={t.close} onClick={onClose}><AIcon name="x" /></button>}
            </div>
          </header>
          <div className="ctx">
            <div className="pills">
              <label className="pill live"><AIcon name="folder" />
                <select aria-label={t.sees} value={context || ''} disabled={busy} onChange={e => setContext(e.target.value || null)}>
                  <option value="">{t.global}</option>
                  {options.map(ref => <option key={ref} value={ref}>{ref}</option>)}
                </select></label>
              {reading && <span className="seg" role="group" aria-label={t.scope}>{[['doc', t.scDoc], ['all', t.scAll]].map(([k, label]) =>
                <button key={k} type="button" aria-pressed={scope === k} onClick={() => setScope(k)}>{label}</button>)}</span>}
              {reading && scope === 'doc' && <span className="pill live"><AIcon name="eye" /><span>{reading.title}{reading.target ? ' · ' + reading.target : ''}</span></span>}
              {reading && scope === 'all' && <span className="pill"><AIcon name="folder" /><span>{t.allDocs.replace('{n}', (data?.documents || []).length)}</span></span>}
              {!(reading && scope === 'all') && [...selected].map(([id, filename]) =>
                <span key={id} className="pill"><AIcon name="file" /><span>{filename}</span>
                  <button type="button" className="x" aria-label={t.remove + ' ' + filename}
                    onClick={() => setSelected(map => { const next = new Map(map); next.delete(id); return next; })}><AIcon name="x" /></button></span>)}
              {context && <button type="button" className="pill" aria-expanded={docsOpen} onClick={() => setDocsOpen(o => !o)}>
                <AIcon name="plus" /><span>{t.docsPill}{data?.documents?.length ? ' · ' + data.documents.length : ''}</span></button>}
            </div>
            {context && docsOpen && data && <div className="docpick">
              {!data.documents.length ? <p className="empty">{t.noDocuments}</p> : data.documents.map(d =>
                <label key={d.id}><input type="checkbox" checked={selected.has(d.id)} onChange={e => toggleDocument(d, e.target.checked)} />
                  <AIcon name="file" /><span dir="auto">{d.filename}</span></label>)}
              {dossierId && <a href={'#dossier/' + dossierId + '/documents'} onClick={onClose}>{t.manageDocs}</a>}
            </div>}
            {context && pending > 0 && dossierId &&
              <a className="review" href={'#dossier/' + dossierId + '/documents'} onClick={onClose}>
                <AIcon name="alert" /><span>{t.toReviewN.replace('{n}', pending)}</span></a>}
          </div>
          <div className="msgs" ref={log} role="log" aria-live="polite">
            {!messages.length && <Welcome persona={persona} context={context}
              onAsk={q => action(() => send(q))} />}
            {messages.map((m, i) => m.role === 'me'
              ? <div key={i} className="msg me"><div className="w">{t.you}</div><div dir="auto">{m.text}</div></div>
              : <Turn key={i} turn={m.turn} name={assistantName(m.turn.handled_by)}
                  onPick={text => { setQuestion(text); input.current?.focus(); }} onSpeak={turn => action(() => speak(turn))} proposals={data?.proposals}
                  onReport={conversationId && m.turn.conversation_id ? comment => post('/api/chat/' + encodeURIComponent(conversationId) + '/reports',
                    { turn: i, answer: m.turn.text || '', comment }, t.error).catch(error => setStatus(error.message)) : null} />)}
            {typing && <div className="msg typing"><span className="dots"><i /><i /><i /></span><span>{t.thinking}</span></div>}
          </div>
          <div className={'rec' + (recording ? ' on' : '')}><span className="pulse" /><span>{t.recording}</span><span className="lang">{t.recLang}</span></div>
          <p className={status.info ? 'status info' : 'status'} role="status">{status.text}</p>
          <form className="comp" onSubmit={e => { e.preventDefault(); action(() => send()); }}>
            <div className="comp-box">
              <textarea ref={input} rows={2} maxLength={20000} dir="auto" value={question} placeholder={t.placeholder} aria-label={t.placeholder}
                title={t.kbd} disabled={busy} style={{ height: question ? Math.min(52 + 18 * (question.split('\n').length - 1), 180) : undefined }}
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); action(() => send()); } }} />
              <div className="bar">
                <Btn icon="clip" className="icon-btn" aria-label={t.attach} title={context ? t.attach : t.needDossier}
                  onClick={async () => { if (!context) throw new Error(t.needDossier); fileInput.current.click(); }} />
                <button type="button" className="icon-btn mic" aria-pressed={recording} aria-label={recording ? t.stop : t.record} title={recording ? t.stop : t.record}
                  disabled={busy && !recording} onClick={() => action(dictate)}><AIcon name="mic" /></button>
                <input ref={fileInput} type="file" hidden accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={e => action(() => upload(e.target.files[0]))} />
                <span className="sp" />
                <button type="submit" className="send" disabled={busy || !question.trim()} aria-label={t.send} title={`${t.send} · ${t.kbd}`}><AIcon name="send" /></button>
              </div>
            </div>
            <div className="foot">{t.footerShort}</div>
          </form>
          <div className="drop"><span>{t.dropTitle}</span><small>{t.dropSub}</small></div>
        </section>
      </div>
    </PanelCtx.Provider>);
}
