// Shared pieces of Amine's panel: the panel context (language, busy state, API), icons, buttons, Markdown subset, tables.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { icons } from './text.js';

export const PanelCtx = createContext(null);
export const usePanel = () => useContext(PanelCtx);

/** Trusted static icon paths only (text.js); never user or model text. */
export function AIcon({ name }) {
  return <span className="i" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>` }} />;
}

/** A button that runs its handler through the panel's single action queue (one request at a time, errors in the status line). */
export function Btn({ label, onClick, className = 'btn sm', icon, title, keepEnabled, ...rest }) {
  const { action, busy } = usePanel();
  return (
    <button type="button" className={className} title={title} disabled={busy && !keepEnabled} onClick={() => action(onClick)} {...rest}>
      {icon && <AIcon name={icon} />}{label && <span>{label}</span>}
    </button>);
}

export async function api(path, options = {}, fallback = 'Opération impossible') {
  const response = await fetch(path, options);
  let body = {};
  try { body = await response.json(); } catch { /* empty or non-JSON body */ }
  if (!response.ok) throw new Error(body.detail || fallback);
  return body;
}

export const post = (path, body, fallback) =>
  api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, fallback);

export function Inline({ text }) {
  return String(text ?? '').split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : part);
}

const cellText = value => value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);

export function Table({ rows }) {
  if (!rows?.length) return null;
  return (
    <div className="tbl"><table>
      <thead><tr>{rows[0].map((cell, i) => <th key={i} scope="col"><Inline text={cellText(cell)} /></th>)}</tr></thead>
      <tbody>{rows.slice(1).map((values, r) =>
        <tr key={r}>{values.map((value, i) => <td key={i} dir="auto"><Inline text={cellText(value)} /></td>)}</tr>)}</tbody>
    </table></div>);
}

const markdownRows = lines => lines.filter(line => !/^[\s|:\-]+$/.test(line))
  .map(line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));

export function StructuredTable({ content }) {
  if (typeof content === 'string')
    return <Table rows={markdownRows(content.split('\n').map(l => l.trim()).filter(l => l.startsWith('|')))} />;
  if (!Array.isArray(content) || !content.length) return null;
  if (Array.isArray(content[0])) return <Table rows={content} />;
  if (typeof content[0] === 'object') {
    const keys = [...new Set(content.flatMap(row => Object.keys(row || {})))];
    return <Table rows={[keys, ...content.map(row => keys.map(key => row?.[key]))]} />;
  }
  return <Table rows={[[''], ...content.map(value => [value])]} />;
}

/** A small Markdown subset for model narratives: paragraphs, **bold**, lists, headings and pipe tables. */
export function Rich({ text }) {
  const lines = String(text || '').split('\n');
  const out = [];
  let i = 0;
  const collect = test => { const got = []; while (i < lines.length && test(lines[i].trim())) got.push(lines[i++].trim()); return got; };
  while (i < lines.length) {
    const line = lines[i].trim(), key = out.length;
    if (!line) { i++; continue; }
    if (line.startsWith('|')) { out.push(<Table key={key} rows={markdownRows(collect(l => l.startsWith('|')))} />); continue; }
    if (/^[-*•]\s+/.test(line)) {
      out.push(<ul key={key}>{collect(l => /^[-*•]\s+/.test(l)).map((item, n) =>
        <li key={n} dir="auto"><Inline text={item.replace(/^[-*•]\s+/, '')} /></li>)}</ul>);
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      const start = parseInt(line, 10) || 1;
      out.push(<ol key={key} start={start}>{collect(l => /^\d+[.)]\s+/.test(l)).map((item, n) =>
        <li key={n} dir="auto"><Inline text={item.replace(/^\d+[.)]\s+/, '')} /></li>)}</ol>);
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) { out.push(<h4 key={key}><Inline text={line.replace(/^#+\s+/, '')} /></h4>); i++; continue; }
    out.push(<p key={key} dir="auto"><Inline text={line} /></p>); i++;
  }
  return <div className="rich">{out}</div>;
}

/** An inline form (correct a value, ask for a rewrite); Escape or « Annuler » closes it. */
export function InlineForm({ fields, submitLabel, onSubmit, onCancel }) {
  const { t, action, busy } = usePanel();
  const [values, setValues] = useState(fields.map(f => f.value || ''));
  const first = useRef(null);
  useEffect(() => { first.current?.focus(); }, []);
  return (
    <form className="inline" onSubmit={e => { e.preventDefault(); action(() => onSubmit(values.map(v => v.trim()))); }}>
      {fields.map((field, i) =>
        <input key={i} ref={i === 0 ? first : undefined} type="text" dir="auto" value={values[i]} placeholder={field.placeholder || ''}
          aria-label={field.label} required={!!field.required}
          onChange={e => setValues(values.map((v, n) => n === i ? e.target.value : v))} />)}
      <button type="submit" className="btn sm primary" disabled={busy}>{submitLabel}</button>
      <button type="button" className="btn sm ghost" onClick={onCancel}>{t.cancel}</button>
    </form>);
}
