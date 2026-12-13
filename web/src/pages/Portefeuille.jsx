// Portefeuille: every dossier as a table (search, faceted filters, sort, columns, pagination), a kanban by phase, or the
// plan de lotissement (a treemap whose parcels grow with the amount, coloured by state).
import { useMemo, useState } from 'react';
import {
  flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
} from '@tanstack/react-table';
import {
  ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Columns3, FileDown, KanbanSquare, LayoutGrid, ListFilter,
  PlusCircle, Search, Table2, X,
} from 'lucide-react';
import { ResponsiveContainer, Treemap } from 'recharts';
import { dmy, mdt, squash, useApp } from '@/lib.jsx';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from '@/components/ui/command';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Empty, Loading, PageHeader } from '@/components/page.jsx';
import { CatBadge, PhaseBadge, Pill, RelDays, Swatch } from '@/components/status.jsx';

const STATES = ['late', 'soon', 'ok', 'wait'];
const stateKey = d => (d.provisional ? 'prov' : d.state);

function Faceted({ column, title, options }) {
  const { t } = useApp();
  const selected = new Set(column?.getFilterValue() ?? []);
  const facets = column?.getFacetedUniqueValues?.();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 border-dashed">
          <PlusCircle />{title}
          {selected.size > 0 && <>
            <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
            <Badge variant="secondary" className="rounded-sm px-1 font-normal">{selected.size}</Badge></>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>{t('cmd_empty')}</CommandEmpty>
            <CommandGroup>
              {options.map(o => {
                const on = selected.has(o.value);
                return (
                  <CommandItem key={o.value} onSelect={() => {
                    on ? selected.delete(o.value) : selected.add(o.value);
                    const v = [...selected]; column?.setFilterValue(v.length ? v : undefined);
                  }}>
                    <span className={cn('flex size-4 items-center justify-center rounded-[4px] border', on ? 'border-primary bg-primary text-primary-foreground' : 'opacity-60')}>
                      {on && <Check className="size-3 text-current" />}</span>
                    {o.icon}<span className="truncate">{o.label}</span>
                    {facets?.get(o.value) != null && <span className="num ms-auto text-xs text-muted-foreground">{facets.get(o.value)}</span>}
                  </CommandItem>);
              })}
            </CommandGroup>
            {selected.size > 0 && <>
              <CommandSeparator />
              <CommandGroup><CommandItem onSelect={() => column?.setFilterValue(undefined)} className="justify-center">{t('reset')}</CommandItem></CommandGroup></>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const inSet = (row, id, value) => !value?.length || value.includes(row.getValue(id));

function SortHead({ column, children, className }) {
  const s = column.getIsSorted();
  return (
    <button type="button" onClick={column.getToggleSortingHandler()} className={cn('-mx-2 inline-flex h-8 items-center gap-1 rounded-md px-2 hover:bg-muted', className)}>
      {children}{s === 'asc' ? <ArrowUp className="size-3.5" /> : s === 'desc' ? <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-40" />}
    </button>
  );
}

function DossierTable({ items }) {
  const { t, lang, go } = useApp();
  const [sorting, setSorting] = useState([{ id: 'delay', desc: false }]);
  const [filters, setFilters] = useState([]);
  const [q, setQ] = useState('');
  const [visibility, setVisibility] = useState({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 15 });

  const columns = useMemo(() => [
    { id: 'ref', accessorKey: 'ref', header: ({ column }) => <SortHead column={column}>{t('col_ref')}</SortHead>,
      sortingFn: (a, b) => a.original.ref.slice(-4).localeCompare(b.original.ref.slice(-4)) || a.original.ref.localeCompare(b.original.ref),
      cell: ({ row }) => <div className="flex items-center gap-2.5"><Swatch state={row.original.state} provisional={row.original.provisional} />
        <span className="font-semibold whitespace-nowrap">{row.original.ref}</span></div> },
    { id: 'objet', accessorKey: 'objet', enableSorting: false, header: () => t('col_objet'),
      cell: ({ row }) => <div className="min-w-[260px]">
        <div className="line-clamp-2 leading-snug" dir="auto">{row.original.objet}</div>
        <div className="mt-1 flex flex-wrap gap-1">
          {row.original.hors_plan && <Pill tone="soon">{t('hors_plan')}</Pill>}
          {row.original.infructueux && <Pill tone="late">{t('infructueux')}</Pill>}
          {row.original.j120_expired && <Pill tone="late" className="hatch-late">{t('j120_exp')}</Pill>}
          {row.original.flags > 0 && <Pill tone="info">{t('flags', { n: row.original.flags })}</Pill>}
        </div></div> },
    { id: 'phase', accessorKey: 'phase', filterFn: inSet, header: ({ column }) => <SortHead column={column}>{t('col_phase')}</SortHead>,
      cell: ({ row }) => <PhaseBadge phase={row.original.phase} /> },
    { id: 'amt', accessorFn: d => d.amount ?? -1, header: ({ column }) => <SortHead column={column} className="ms-auto">{t('col_amount')}</SortHead>,
      cell: ({ row }) => <div className="num text-end font-medium">{row.original.amount == null ? <span className="text-muted-foreground">—</span> : mdt(row.original.amount)}</div> },
    { id: 'next', accessorFn: d => d.next?.label_fr ?? '', enableSorting: false, header: () => t('col_next'),
      cell: ({ row }) => { const n = row.original.next; return n ? <div className="min-w-[200px]">
        <div className="line-clamp-1">{lang === 'ar' ? n.label_ar : n.label_fr}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="num">{dmy(n.due)}</span><CatBadge c={n.category} /></div></div>
        : <span className="text-muted-foreground">{t('plan_next')}</span>; } },
    { id: 'cat', accessorFn: d => d.next?.category ?? 'aucune', filterFn: inSet, enableHiding: false, header: () => null, cell: () => null },
    { id: 'state', accessorFn: stateKey, filterFn: inSet, enableHiding: false, header: () => null, cell: () => null },
    { id: 'delay', accessorFn: d => d.next?.days ?? 9999, header: ({ column }) => <SortHead column={column} className="ms-auto">{t('col_delay')}</SortHead>,
      cell: ({ row }) => <div className="text-end"><RelDays days={row.original.next?.days} state={row.original.state} /></div> },
  ], [t, lang]);

  const data = useMemo(() => items.filter(d => !q || squash(`${d.ref} ${d.objet}`).includes(squash(q))), [items, q]);
  const table = useReactTable({
    data, columns, state: { sorting, columnFilters: filters, columnVisibility: { ...visibility, cat: false, state: false }, pagination },
    onSortingChange: setSorting, onColumnFiltersChange: f => { setFilters(f); setPagination(p => ({ ...p, pageIndex: 0 })); },
    onColumnVisibilityChange: setVisibility, onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedUniqueValues: (tbl, id) => () => { const m = new Map(); tbl.getPreFilteredRowModel().flatRows.forEach(r => m.set(r.getValue(id), (m.get(r.getValue(id)) || 0) + 1)); return m; },
  });
  const stateCol = table.getColumn('state');
  const stateSel = stateCol.getFilterValue() ?? [];
  const counts = Object.fromEntries([...STATES, 'prov'].map(s => [s, items.filter(d => stateKey(d) === s).length]));
  const n = table.getFilteredRowModel().rows.length, { pageIndex, pageSize } = table.getState().pagination;
  const from = n ? pageIndex * pageSize + 1 : 0, to = Math.min(n, (pageIndex + 1) * pageSize);
  const filtered = filters.length > 0 || q;

  return (
    <div className="space-y-3">
      <div id="legend" className="flex flex-wrap gap-2" role="group" aria-label={t('filter_state')}>
        {[...STATES, 'prov'].map(s => {
          const on = stateSel.includes(s);
          return (
            <button key={s} type="button" data-s={s} aria-pressed={on}
              onClick={() => { const v = on ? stateSel.filter(x => x !== s) : [...stateSel, s]; stateCol.setFilterValue(v.length ? v : undefined); }}
              className={cn('inline-flex h-8 items-center gap-2 rounded-full border bg-card px-3 text-[13px] transition-colors hover:bg-muted', on && 'border-primary bg-accent text-accent-foreground')}>
              <Swatch state={s === 'prov' ? 'wait' : s} provisional={s === 'prov'} />{t(`lg_${s}`)}<b className="ct num">{counts[s]}</b>
            </button>);
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="q" value={q} onChange={e => { setQ(e.target.value); setPagination(p => ({ ...p, pageIndex: 0 })); }} placeholder={t('pf_search')} className="h-8 bg-card ps-8" type="search" />
        </div>
        <Faceted column={table.getColumn('phase')} title={t('filter_phase')} options={[0, 1, 2, 3, 4, 5].map(p => ({ value: p, label: t(`ph_${p}`) }))} />
        <Faceted column={table.getColumn('cat')} title={t('filter_cat')} options={['reglementaire', 'contractuel', 'interne', 'indicatif'].map(c => ({ value: c, label: t(`cat_${c}`) }))} />
        {filtered && <Button variant="ghost" size="sm" className="h-8" onClick={() => { setFilters([]); setQ(''); }}>{t('reset')}<X /></Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="ms-auto hidden h-8 lg:flex"><Columns3 />{t('columns')}</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>{t('columns')}</DropdownMenuLabel><DropdownMenuSeparator />
            {table.getAllColumns().filter(c => c.getCanHide()).map(c => (
              <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={v => c.toggleVisibility(!!v)}>{t(`col_${c.id === 'amt' ? 'amount' : c.id}`)}</DropdownMenuCheckboxItem>))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <Table>
          <TableHeader id="thead" className="bg-muted/50">
            {table.getHeaderGroups().map(hg => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.filter(h => !['cat', 'state'].includes(h.column.id)).map(h => (
                  <TableHead key={h.id} data-k={h.column.id} className={cn('h-10 text-xs font-semibold text-muted-foreground first:ps-4 last:pe-4', ['amt', 'delay'].includes(h.column.id) && 'text-end')}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>))}
              </TableRow>))}
          </TableHeader>
          <TableBody id="tbody">
            {table.getRowModel().rows.map(row => (
              <TableRow key={row.id} data-ref={row.original.ref} tabIndex={0} className="cursor-pointer"
                onClick={() => go(`dossier/${row.original.id}`)} onKeyDown={e => e.key === 'Enter' && go(`dossier/${row.original.id}`)}>
                {row.getVisibleCells().map(c => <TableCell key={c.id} className="py-2.5 align-top first:ps-4 last:pe-4 whitespace-normal">{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>)}
              </TableRow>))}
            {!n && <TableRow><TableCell colSpan={8}><Empty icon={ListFilter}>{t('no_rows')}</Empty></TableCell></TableRow>}
          </TableBody>
        </Table>
        <div id="pager" className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[13px] text-muted-foreground">
          <span className="ct num">{t('rows_of', { a: from, b: to, n })}</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} aria-label={t('prev')}><ChevronLeft className="rtl:rotate-180" /></Button>
            {Array.from({ length: table.getPageCount() }, (_, i) => (
              <Button key={i} data-pg={i + 1} variant={i === pageIndex ? 'default' : 'ghost'} size="icon" className="num size-8" onClick={() => table.setPageIndex(i)}
                aria-current={i === pageIndex ? 'page' : undefined}>{i + 1}</Button>))}
            <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} aria-label={t('next')}><ChevronRight className="rtl:rotate-180" /></Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Board({ items }) {
  const { t, lang } = useApp();
  return (
    <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
      {[0, 1, 2, 3, 4, 5].map(ph => {
        const rows = items.filter(i => i.phase === ph).sort((a, b) => (a.next?.days ?? 9999) - (b.next?.days ?? 9999));
        const late = rows.filter(r => r.state === 'late').length;
        return (
          <section key={ph} className="flex w-[290px] shrink-0 snap-start flex-col rounded-xl border bg-muted/40">
            <header className="flex items-center gap-2 px-3 py-2.5">
              <PhaseBadge phase={ph} /><span className="num text-[13px] font-semibold">{rows.length}</span>
              {late > 0 && <span className="num ms-auto text-xs font-medium text-late-fg">{late} {t('lg_late').toLowerCase()}</span>}
            </header>
            <div className="flex max-h-[calc(100svh-290px)] min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2">
              {!rows.length && <p className="px-2 py-6 text-center text-xs text-muted-foreground">{t('board_empty')}</p>}
              {rows.map(d => (
                <a key={d.id} href={`#dossier/${d.id}`}
                  className={cn('group rounded-lg border bg-card p-3 shadow-xs transition hover:-translate-y-px hover:border-primary/40 hover:shadow-sm',
                    d.state === 'late' && 'border-late-line/40', d.provisional && 'border-dashed')}>
                  <div className="flex items-center gap-2"><Swatch state={d.state} provisional={d.provisional} /><span className="font-semibold">{d.ref}</span>
                    <span className="num ms-auto text-xs text-muted-foreground">{d.amount == null ? '—' : `${mdt(d.amount)} MDT`}</span></div>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-muted-foreground" dir="auto">{d.objet}</p>
                  {d.next && <div className="mt-2 flex items-center gap-2 border-t pt-2 text-xs">
                    <span className="line-clamp-1 flex-1">{lang === 'ar' ? d.next.label_ar : d.next.label_fr}</span><RelDays days={d.next.days} state={d.state} className="text-xs" /></div>}
                </a>))}
            </div>
          </section>);
      })}
    </div>
  );
}

/** The plan de lotissement: phases are zones, dossiers are parcels whose area grows with the amount (power 0.62, so
 * small dossiers stay clickable), filled with their state tint; late parcels are hatched, provisional ones dashed. */
function LotPlan({ items }) {
  const { t, go } = useApp();
  const data = [0, 1, 2, 3, 4, 5].map(ph => ({
    name: t(`ph_${ph}`), phase: ph,
    children: items.filter(i => i.phase === ph).map(i => ({ name: i.ref, size: Math.max(8, Math.pow(Math.max(i.amount || 0, 20000), 0.62) / 40), d: i })),
  })).filter(z => z.children.length);
  const FILL = { late: 'url(#hatch)', soon: 'var(--soon)', ok: 'var(--ok)', wait: 'var(--wait)' };
  const LINE = { late: 'var(--late-line)', soon: 'var(--soon-line)', ok: 'var(--ok-line)', wait: 'var(--wait-line)' };
  const Cell = props => {
    const { x, y, width, height, depth, name, d } = props;
    if (depth === 1) return (
      <g><rect x={x} y={y} width={width} height={height} fill="none" stroke="var(--primary)" strokeWidth={2} />
        <text x={x + 6} y={y + 15} className="fill-primary text-[11.5px] font-semibold dark:fill-accent-foreground">{name}</text></g>);
    if (depth !== 2 || !d) return null;
    const big = width > 70 && height > 34;
    return (
      <g className="lot cursor-pointer outline-none [&:focus-visible>rect]:stroke-ring [&:focus-visible>rect]:stroke-[3] [&:hover>rect]:stroke-primary [&:hover>rect]:stroke-2" role="button" tabIndex={0}
        aria-label={`${d.ref} · ${t(`lg_${d.state}`)}`} onClick={() => go(`dossier/${d.id}`)} onKeyDown={e => e.key === 'Enter' && go(`dossier/${d.id}`)}>
        <rect x={x + 1.5} y={y + 1.5} width={Math.max(0, width - 3)} height={Math.max(0, height - 3)} fill={FILL[d.state] || 'var(--wait)'}
          stroke={LINE[d.state] || 'var(--wait-line)'} strokeWidth={d.state === 'late' ? 1.5 : 1} strokeDasharray={d.provisional ? '5 3.5' : undefined} />
        {big && <text x={x + 7} y={y + 17} className="pointer-events-none fill-foreground text-[12px] font-semibold">{name}</text>}
        {big && height > 50 && <text x={x + 7} y={y + 32} className="pointer-events-none fill-muted-foreground text-[11px]">{d.amount == null ? '—' : `${mdt(d.amount)} MDT`}</text>}
      </g>);
  };
  return (
    <Card className="gap-3 p-4 shadow-none">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>{t('map_d')}</span>
        <span className="ms-auto flex flex-wrap gap-3">{[...STATES, 'prov'].map(s => <span key={s} className="flex items-center gap-1.5"><Swatch state={s === 'prov' ? 'wait' : s} provisional={s === 'prov'} />{t(`lg_${s}`)}</span>)}</span>
      </div>
      <div className="h-[clamp(420px,62svh,720px)] rounded-md border bg-[linear-gradient(var(--muted)_1px,transparent_1px),linear-gradient(90deg,var(--muted)_1px,transparent_1px)] bg-[size:24px_24px] p-2">
        <svg width="0" height="0" className="absolute"><defs>
          <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="var(--late)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--late-line)" strokeWidth="1.6" strokeOpacity=".5" /></pattern></defs></svg>
        <ResponsiveContainer width="100%" height="100%">
          <Treemap data={data} dataKey="size" aspectRatio={1.4} isAnimationActive={false} content={<Cell />} />
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export default function Portefeuille({ mode }) {
  const { t, pf, todayIso, go } = useApp();
  const view = ['kanban', 'carte'].includes(mode) ? mode : 'tableau';
  if (!pf) return <Loading />;
  const k = pf.kpi;
  return (
    <>
      <PageHeader title={t('pf_title')} description={t('pf_sub', { n: k.total, a: (k.amount / 1e6).toFixed(1).replace('.', ','), d: dmy(todayIso) })}
        actions={<>
          <ToggleGroup id="pfmode" type="single" variant="outline" size="sm" value={view} onValueChange={v => v && go(v === 'tableau' ? 'portefeuille' : `portefeuille/${v}`)}>
            <ToggleGroupItem value="tableau" data-m="table" className="gap-1.5 px-3"><Table2 />{t('view_table')}</ToggleGroupItem>
            <ToggleGroupItem value="kanban" data-m="board" className="gap-1.5 px-3"><KanbanSquare />{t('view_board')}</ToggleGroupItem>
            <ToggleGroupItem value="carte" data-m="plan" className="gap-1.5 px-3"><LayoutGrid />{t('view_map')}</ToggleGroupItem>
          </ToggleGroup>
          <Tooltip><TooltipTrigger asChild><Button variant="outline" size="sm" asChild><a href="/api/portfolio.xlsx" download><FileDown />{t('pf_xlsx')}</a></Button></TooltipTrigger>
            <TooltipContent>XLSX</TooltipContent></Tooltip>
        </>} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['total', k.total, ''], ['late', k.late, 'late'], ['j120', k.j120_expired, 'late'], ['prov', k.provisional, '']].map(([key, v, tone]) => (
          <Card key={key} className="gap-1 px-4 py-3 shadow-none">
            <span className="text-xs text-muted-foreground">{{ total: t('dossiers'), late: t('lg_late'), j120: t('j120_exp'), prov: t('lg_prov') }[key]}</span>
            <span className={cn('num text-2xl font-semibold', tone === 'late' && 'text-late-fg')}>{v}</span>
          </Card>))}
      </div>
      {view === 'tableau' && <DossierTable items={pf.items} />}
      {view === 'kanban' && <Board items={pf.items} />}
      {view === 'carte' && <LotPlan items={pf.items} />}
    </>
  );
}
