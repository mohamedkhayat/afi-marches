import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon, ddmm, fmtAmt, squash, useApp } from '../lib.jsx';

const PER = 15;
const SEV = { late: 0, soon: 1, ok: 2, wait: 3 };
const STATES = ['all', 'late', 'soon', 'ok', 'wait', 'prov'];
const LEGEND = { all: 'f_all', late: 'lg_late', soon: 'lg_soon', ok: 'lg_ok', wait: 'lg_wait', prov: 'lg_prov' };

function squarify(items, x, y, w, h) {
  const out = [], total = items.reduce((s, i) => s + i.v, 0);
  if (!total) return out;
  const k = w * h / total;
  let rest = items.map(i => ({ ...i, a: i.v * k }));
  while (rest.length) {
    const short = Math.min(w, h);
    const worst = r => { const s = r.reduce((a, b) => a + b.a, 0), mx = Math.max(...r.map(q => q.a)), mn = Math.min(...r.map(q => q.a)); return Math.max(short * short * mx / (s * s), (s * s) / (short * short * mn)); };
    let row = [rest[0]], i = 1;
    while (i < rest.length && worst([...row, rest[i]]) <= worst(row)) { row.push(rest[i]); i++; }
    const s = row.reduce((a, b) => a + b.a, 0);
    if (w >= h) { const cw = s / h; let cy = y; row.forEach(r => { const rh = r.a / cw; out.push({ ...r, x, y: cy, w: cw, h: rh }); cy += rh; }); x += cw; w -= cw; }
    else { const rh = s / w; let cx = x; row.forEach(r => { const rw = r.a / rh; out.push({ ...r, x: cx, y, w: rw, h: rh }); cx += rw; }); y += rh; h -= rh; }
    rest = rest.slice(i);
  }
  return out;
}

/** The « plan de lotissement »: one zone per phase, one parcel per dossier, surface ∝ amount. */
function Board({ lots, visible, query, sel, setSel, open }) {
  const { t, lang, relD } = useApp();
  const box = useRef(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [tip, setTip] = useState(null);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ W: e.contentRect.width, H: e.contentRect.height }));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const { W, H } = size, rtl = lang === 'ar', stacked = W < 600;
  const pad = 18, padB = stacked ? 18 : 50, road = 16, head = 30;
  const zones = [0, 1, 2, 3, 4, 5].map(p => {
    // shortcut: unknown amount drawn at the 50 kDT floor until the annual plan import gives estimates
    const ls = lots.filter(l => l.ph === p).map(l => ({ ...l, v: Math.pow(Math.max(l.amt || 0, 0.05), 0.62) })).sort((a, b) => b.v - a.v);
    return { p, lots: ls, v: ls.reduce((s, l) => s + l.v, 0) };
  });
  const tot = zones.reduce((s, z) => s + z.v, 0);
  const span = (stacked ? H - pad - padB : W - pad * 2) - road * 5, minS = stacked ? 160 : 100;
  const free = Math.max(0, span - minS * 6), sizes = zones.map(z => (free && tot ? minS + free * z.v / tot : span / 6));
  let cur = pad;
  const geom = {};
  const drawn = W > 0 && H > 0 && span > 0 ? zones.map((z, zi) => {
    const zs = sizes[zi];
    let zx, zy, zw, zh;
    if (stacked) { zx = pad; zy = cur; zw = W - pad * 2; zh = zs; } else { zw = zs; zh = H - pad - padB; zy = pad; zx = rtl ? W - cur - zs : cur; }
    cur += zs + road;
    const ip = 6, rects = squarify(z.lots, zx + ip, zy + head + ip, Math.max(0, zw - ip * 2), Math.max(0, zh - head - ip * 2));
    return (
      <g key={z.p}>
        {zi < 5 && (stacked
          ? <line x1={pad} x2={W - pad} y1={zy + zh + road / 2} y2={zy + zh + road / 2} stroke="var(--road-mark)" strokeWidth="1.5" strokeDasharray="8 7" />
          : <line x1={rtl ? zx - road / 2 : zx + zw + road / 2} x2={rtl ? zx - road / 2 : zx + zw + road / 2} y1={pad} y2={H - padB} stroke="var(--road-mark)" strokeWidth="1.5" strokeDasharray="8 7" />)}
        <rect x={zx} y={zy} width={zw} height={zh} fill="var(--plan)" stroke="var(--navy)" strokeWidth="2" />
        <line x1={zx} x2={zx + zw} y1={zy + head} y2={zy + head} stroke="var(--line)" />
        <text x={rtl ? zx + zw - 10 : zx + 10} y={zy + 19} fontSize="12" fontWeight="600" fill="var(--navy)" textAnchor="start" direction={rtl ? 'rtl' : 'ltr'}>{t(`ph_${z.p}`)}</text>
        <text x={rtl ? zx + 10 : zx + zw - 10} y={zy + 19} fontSize="11.5" fill="var(--ink-3)" textAnchor={rtl ? 'start' : 'end'}>{z.lots.length}</text>
        {rects.map(r => {
          const gap = 2.5, x = r.x + gap / 2, y = r.y + gap / 2, w = Math.max(0, r.w - gap), h = Math.max(0, r.h - gap);
          const rx = rtl ? zx + zx + zw - x - w : x;
          geom[r.ref] = { x: rx, y, w, h };
          const fit = r.ref.length * 7.6 + 16, big = w > Math.max(92, fit) && h > 46, mid = w > fit && h > 26;
          const ax = rtl ? rx + w - 9 : rx + 9, large = big && w > 150 && h > 80;
          const amt = `${fmtAmt(r.amt)} ${t('mdt')}`, withD = (r.s === 'late' || r.s === 'soon') && (amt.length + 8) * 6.4 < w - 16;
          return (
            <g key={r.ref} className={`lot${visible(r) ? '' : ' dim'}${query && visible(r) ? ' hit' : ''}`} tabIndex="0" role="button" data-ref={r.ref}
              aria-label={`${r.ref}, ${r.objet}, ${amt}, ${t(`s_${r.s}`)}${r.prov ? `, ${t('prov')}` : ''}`}
              onClick={() => setSel(r.ref)} onDoubleClick={() => open(r)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel === r.ref ? open(r) : setSel(r.ref); } }}
              onMouseMove={e => { const b = box.current.getBoundingClientRect(); let tx = e.clientX - b.left + 14, ty = e.clientY - b.top + 14; if (tx + 270 > b.width) tx -= 290; if (ty + 140 > b.height) ty -= 150; setTip({ l: r, x: tx, y: ty }); }}
              onMouseLeave={() => setTip(null)}>
              <rect className="body" x={rx} y={y} width={w} height={h} fill={r.s === 'late' ? 'url(#hatch)' : `var(--${r.s})`} />
              <rect className="edge" x={rx + 0.5} y={y + 0.5} width={Math.max(0, w - 1)} height={Math.max(0, h - 1)} fill="none" stroke={`var(--${r.s}-line)`} strokeWidth={r.s === 'late' ? 1.5 : 1} strokeDasharray={r.prov ? '5 3.5' : 'none'} />
              {mid ? <>
                <text x={ax} y={y + 18} fontSize={large ? 15 : 12.5} fontWeight="600" fill="var(--ink)" textAnchor={rtl ? 'end' : 'start'}>{r.ref}</text>
                {big && <text x={ax} y={y + (large ? 37 : 33)} fontSize="11.5" fill={`var(--${r.s}-t)`} fontWeight="500" textAnchor="start" direction={rtl ? 'rtl' : 'ltr'}>{amt}{withD ? ` · ${relD(r.d)}` : ''}</text>}
                {big && w > 170 && h > 96 && <text x={ax} y={y + h - 12} fontSize="11.5" fill="var(--ink-2)" textAnchor="start" direction={rtl ? 'rtl' : 'ltr'}>{r.next}</text>}
              </> : h > fit && w > 24 && (
                <text x={rx + w / 2 + 4} y={y + h / 2} transform={`rotate(-90 ${rx + w / 2 + 4} ${y + h / 2})`} fontSize="12" fontWeight="600" fill="var(--ink)" textAnchor="middle">{r.ref}</text>)}
            </g>);
        })}
      </g>);
  }) : null;
  const g = sel && geom[sel];
  return (
    <div className="planbox" ref={box}>
      <svg className="plan" role="group" aria-label="Plan du portefeuille" viewBox={`0 0 ${W || 1} ${H || 1}`}>
        <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="var(--late)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--late-line)" strokeWidth="1.6" strokeOpacity=".5" /></pattern></defs>
        {drawn && <rect x={pad - road / 2} y={pad - road / 2} width={W - pad * 2 + road} height={H - pad - padB + road} fill="var(--road)" rx="2" />}
        {drawn}
      </svg>
      {g && <div className="selbox" style={{ left: g.x - 3, top: g.y - 3, width: g.w + 6, height: g.h + 6 }} />}
      {tip && <div className="tip" style={{ left: tip.x, top: tip.y }}>
        <b>{tip.l.ref}</b><p dir="auto">{tip.l.objet}</p>
        <div className="row"><span>{t('th_phase')}</span><span>{t(`ph_${tip.l.ph}`)}</span></div>
        <div className="row"><span>{t('th_amt')}</span><span>{fmtAmt(tip.l.amt)} {t('mdt')}</span></div>
        <div className="row"><span>{tip.l.next}</span><span className={`st ${tip.l.s}`}>{tip.l.dueLabel}</span></div>
        {tip.l.prov && <div className="row"><span className="muted">{t('lg_prov')}</span><span className="sw prov" /></div>}
      </div>}
      <div className="mark" aria-hidden="true"><svg viewBox="0 0 22 30"><path d="M11 2 18 22 11 17 4 22Z" fill="currentColor" fillOpacity=".85" /><text x="11" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor" fontFamily="IBM Plex Sans,Arial">N</text></svg></div>
    </div>);
}

const tagOf = c => (c === 'reglementaire' ? 'r' : c === 'contractuel' ? 'c' : 'i');

function Side({ lots, sel, setSel, open }) {
  const { t, lang, relD, role } = useApp();
  const tag = g => (g === 'r' ? <span className="tag legal">{lang === 'ar' ? 'ترتيبي' : 'réglementaire'}</span> : g === 'c' ? <span className="tag legal">{t('tag_c')}</span> : <span className="tag int">{t('tag_i')}</span>);
  const l = sel && lots.find(x => x.ref === sel);
  if (l) {
    return (
      <aside className="side" aria-live="polite"><div className="insp">
        <button className="btn sm ghost" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => setSel(null)}><Icon name="back" className="i flip" />{t('insp_back')}</button>
        <div><div className="refbig">{l.ref}</div><div className="obj" dir="auto">{l.objet}</div></div>
        <div className="kv">
          <div><small>{t('insp_phase')}</small><b>{t(`ph_${l.ph}`)}</b></div>
          <div><small>{t('insp_amt')}</small><b>{fmtAmt(l.amt)} {t('mdt')}</b></div>
          <div><small>{t('insp_owner')}</small><b>{t('user_chg')}</b></div>
          <div><small>{t('th_state')}</small><b className={`st ${l.s}`}><span className={`sw ${l.s}${l.prov ? ' prov' : ''}`} />{t(`s_${l.s}`)}</b></div>
        </div>
        <div className="nextbox"><small>{t('insp_next')}</small><b>{l.next}</b><span className={`st ${l.s}`}>{l.dueLabel}{l.due ? ` · ${ddmm(l.due)}` : ''}</span>{l.prov && <span className="muted"> · {t('prov')}</span>}</div>
        <button className="btn primary" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => open(l)}>{t('open_dos')}<Icon name="arrow" className="i flip" /></button>
      </div></aside>);
  }
  const todo = lots.filter(x => x.item.next && x.item.next.days != null && (x.s === 'late' || x.s === 'soon')).sort((a, b) => a.d - b.d);
  const items = role === 'dg' ? todo.filter(x => x.s === 'late') : todo;
  return (
    <aside className="side" aria-live="polite">
      <div className="side-h"><h2>{t(role === 'dg' ? 'esc' : 'todo')}</h2><span>{items.length} {t('items')}</span></div>
      <div className="sub">{t(role === 'dg' ? 'esc_s' : 'todo_s')}</div>
      <ul className="todo">{items.map(x => (
        <li key={x.ref} tabIndex="0" onClick={() => setSel(x.ref)} onKeyDown={e => e.key === 'Enter' && setSel(x.ref)}>
          <span className={`sw ${x.s}`} />
          <div><b>{x.ref} · {x.next}</b><p dir="auto">{x.objet} {tag(tagOf(x.item.next.category))}</p></div>
          <div className="d"><span className={`st ${x.s}`}>{relD(x.d)}</span><em>{role === 'dg' ? t('esc_on', { d: ddmm(x.due) }) : ddmm(x.due)}</em></div>
          <div className="act"><button className={`btn sm ${x.item.j120_expired ? 'primary' : ''}`} type="button" onClick={e => { e.stopPropagation(); open(x); }}>{t(x.item.j120_expired ? 'b_relance' : 'b_open')}</button></div>
        </li>))}</ul>
      <div className="foot"><Icon name="info" /><span>{t('foot')}</span></div>
    </aside>);
}

export default function Portfolio() {
  const { t, lang, relD, pf, today, go } = useApp();
  const [mode, setMode] = useState('plan');
  const [state, setState] = useState('all');
  const [phase, setPhase] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ k: 'd', dir: 1 });
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState(null);
  const qref = useRef(null);
  const query = squash(q);

  const lots = useMemo(() => (pf?.items ?? []).map(i => {
    const n = i.next;
    return { id: i.id, ref: i.ref, ph: i.phase, amt: i.amount == null ? null : i.amount / 1e6, s: i.state, prov: i.provisional, objet: i.objet, item: i,
      d: n && n.days != null ? n.days : 0, due: n?.due, next: n ? (lang === 'ar' ? n.label_ar : n.label_fr) : t('plan_next'),
      dueLabel: n && n.days != null ? relD(n.days) : '—' };
  }), [pf, lang, t, relD]);

  useEffect(() => { setPage(1); }, [state, phase, q, sort, mode]);
  useEffect(() => {
    const k = e => {
      if (e.key === '/' && !e.target.closest('input,textarea,[contenteditable="true"]')) { e.preventDefault(); qref.current?.focus(); }
      if (e.key === 'Escape') setSel(null);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  const matchQ = l => !query || squash([l.ref, l.objet, t(`ph_${l.ph}`), l.next, t(`s_${l.s}`)].join(' ')).includes(query);
  const matchS = (l, st = state) => st === 'all' || (st === 'prov' ? l.prov : l.s === st);
  const visible = l => matchS(l) && matchQ(l) && (mode !== 'table' || phase === 'all' || l.ph === phase);
  const open = l => go(`dossier/${l.id}`);
  const clear = () => { setState('all'); setPhase('all'); setQ(''); };
  const base = lots.filter(matchQ), inS = base.filter(l => matchS(l));

  const key = { ref: l => l.ref, obj: l => l.objet, ph: l => l.ph, amt: l => l.amt || 0, d: l => l.d, s: l => SEV[l.s] * 1000 + l.d }[sort.k];
  const all = lots.filter(visible).sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y, lang, { numeric: true }) : x - y) * sort.dir; });
  const pages = Math.max(1, Math.ceil(all.length / PER)), pg = Math.min(page, pages), first = (pg - 1) * PER, rows = all.slice(first, first + PER);
  const th = (k, label, cls) => (
    <th className={cls} data-k={k} aria-sort={sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSort(s => ({ k, dir: s.k === k ? -s.dir : 1 }))}>{t(label)}</button></th>);
  const k = pf?.kpi;

  return (
    <div className="pf">
      <div className="pf-main">
        <div className="cart">
          <div><h1>{t('cart_title')}</h1><div className="sub">{t('cart_sub2', { d: today.toLocaleDateString('fr-FR') })}</div></div>
          <div><small>{t('k_late')}</small><span className="n late" id="k-late">{k?.late ?? '–'}</span></div>
          <div><small>{t('k_soon')}</small><span className="n soon">{k?.soon ?? '–'}</span></div>
          <div><small>{t('k_prov')}</small><span className="n">{k?.provisional ?? '–'}</span></div>
          <div><small>{t('k_amt')}</small><span className="n">{fmtAmt((k?.amount ?? 0) / 1e6)}<em>{t('mdt')}</em></span></div>
        </div>
        <div className="tools">
          <div className="seg" role="group" aria-label="Affichage" id="pfmode">
            <button type="button" data-m="plan" aria-pressed={mode === 'plan'} onClick={() => setMode('plan')}><Icon name="plan" /><span>{t('seg_plan')}</span></button>
            <button type="button" data-m="table" aria-pressed={mode === 'table'} onClick={() => setMode('table')}><Icon name="table" /><span>{t('seg_table')}</span></button>
          </div>
          <label className="fsearch"><Icon name="search" /><span className="sr">{t('search_ph')}</span>
            <input ref={qref} id="q" type="search" placeholder={t('search_ph')} autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /><kbd aria-hidden="true">/</kbd></label>
          {(state !== 'all' || phase !== 'all' || q) && <button type="button" className="btn sm ghost" onClick={clear}><Icon name="x" /><span>{t('clear')}</span></button>}
          <a className="btn sm ghost" href="/api/portfolio.xlsx" download><Icon name="down" /><span>{t('pf_xlsx')}</span></a>
          <div className="legend" id="legend" role="group" aria-label="Filtrer par état">
            {STATES.map(s => (
              <button key={s} type="button" data-s={s} aria-pressed={state === s} onClick={() => setState(state === s ? 'all' : s)}>
                {s !== 'all' && <span className={`sw ${s}`} />}<span>{t(LEGEND[s])}</span><b className="ct">{base.filter(l => matchS(l, s)).length}</b></button>))}
            {mode === 'plan' && <span className="note">{t('lg_note')}</span>}
          </div>
        </div>
        {mode === 'plan' ? <Board lots={lots} visible={visible} query={query} sel={sel} setSel={setSel} open={open} /> : (
          <div className="tblwrap">
            <div className="tabs" role="tablist" aria-label="Phase">
              {['all', 0, 1, 2, 3, 4, 5].map(p => (
                <button key={p} type="button" role="tab" aria-selected={p === phase} onClick={() => setPhase(p)}>
                  {p === 'all' ? t('f_all') : t(`ph_${p}`)}<span className="ct">{(p === 'all' ? inS : inS.filter(l => l.ph === p)).length}</span></button>))}
            </div>
            <div className="tscroll"><table className="data">
              <thead id="thead"><tr>{th('ref', 'th_ref')}{th('obj', 'th_obj')}{th('ph', 'th_phase')}{th('amt', 'th_amt', 'num')}{th('d', 'th_next')}{th('s', 'th_state')}</tr></thead>
              <tbody id="tbody">{!rows.length
                ? <tr className="empty"><td colSpan="6">{t('empty')}<button className="btn sm" type="button" onClick={clear}>{t('clear')}</button></td></tr>
                : rows.map(l => (
                  <tr key={l.ref} data-ref={l.ref} tabIndex="0" onClick={() => setSel(l.ref)} onDoubleClick={() => open(l)} onKeyDown={e => e.key === 'Enter' && open(l)}>
                    <td className="ref">{l.ref}</td><td dir="auto">{l.objet}</td><td>{t(`ph_${l.ph}`)}</td><td className="num">{fmtAmt(l.amt)}</td>
                    <td>{l.next}{l.prov && <> <span className="sw prov" title={t('prov')} /></>}</td>
                    <td><span className={`st ${l.s}`}><span className={`sw ${l.s}`} />{l.dueLabel}</span></td></tr>))}</tbody>
            </table></div>
            {all.length > PER && <nav className="pager" id="pager" aria-label="Pagination">
              <span className="ct">{t('pg_of', { a: first + 1, b: first + rows.length, n: all.length })}</span>
              <button className="btn sm ghost" type="button" aria-label={t('pg_prev')} disabled={pg === 1} onClick={() => setPage(pg - 1)}><Icon name="back" className="i flip" /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).map(n => (
                <button key={n} data-pg={n} className={`btn sm ${n === pg ? 'primary' : 'ghost'}`} type="button" aria-current={n === pg ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>))}
              <button className="btn sm ghost" type="button" aria-label={t('pg_next')} disabled={pg === pages} onClick={() => setPage(pg + 1)}><Icon name="back" className="i nx" /></button>
            </nav>}
          </div>)}
      </div>
      <Side lots={lots} sel={sel} setSel={setSel} open={open} />
    </div>);
}
