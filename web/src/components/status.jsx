// State vocabulary shared by every page: late (hatched orange), soon (yellow), ok (green), wait (grey-blue),
// provisional (dashed). An internal AFI deadline is never drawn like a regulatory one.
import { cn } from '@/lib/utils';
import { useApp } from '@/lib.jsx';

const TONE = {
  late: 'bg-late text-late-fg border-late-line/40',
  soon: 'bg-soon text-soon-fg border-soon-line/50',
  ok: 'bg-ok text-ok-fg border-ok-line/40',
  done: 'bg-ok text-ok-fg border-ok-line/40',
  wait: 'bg-wait text-wait-fg border-wait-line/40',
  info: 'bg-info text-info-fg border-info-line/30',
};
const DOT = { late: 'bg-late-line', soon: 'bg-soon-line', ok: 'bg-ok-line', done: 'bg-ok-line', wait: 'bg-wait-line', info: 'bg-info-line' };

export const toneOf = (state, provisional) => (provisional && state !== 'done' ? 'prov' : state === 'done' ? 'ok' : state || 'wait');

/** The state swatch: a 14×10 square in the plan's drafting convention. */
export function Swatch({ state, provisional, className }) {
  const s = toneOf(state, provisional);
  return (
    <span aria-hidden="true" className={cn('inline-block h-2.5 w-3.5 shrink-0 rounded-[2px] border',
      s === 'late' && 'hatch-late border-late-line',
      s === 'soon' && 'bg-soon border-soon-line',
      s === 'ok' && 'bg-ok border-ok-line',
      s === 'wait' && 'bg-wait border-wait-line',
      s === 'prov' && 'border-dashed border-muted-foreground bg-transparent', className)} />
  );
}

export function Dot({ state, className }) {
  return <span aria-hidden="true" className={cn('inline-block size-2 shrink-0 rounded-full', DOT[state] || 'bg-muted-foreground', className)} />;
}

/** A pill in the state's tint with its text-safe colour. */
export function Pill({ tone = 'wait', className, children, dashed, ...props }) {
  return (
    <span className={cn('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[11.5px] font-medium leading-none',
      TONE[tone] || TONE.wait, dashed && 'border-dashed', className)} {...props}>{children}</span>
  );
}

/** Relative days: « +12 j » late, « aujourd'hui », « dans 5 j ». */
export function RelDays({ days, state, className }) {
  const { relD } = useApp();
  if (days == null) return <span className="text-muted-foreground">—</span>;
  const tone = days < 0 ? 'late' : state === 'soon' || days <= 7 ? 'soon' : state === 'ok' || state === 'done' ? 'ok' : 'wait';
  return <span className={cn('num whitespace-nowrap text-[13px] font-semibold',
    tone === 'late' && 'text-late-fg', tone === 'soon' && 'text-soon-fg', tone === 'ok' && 'text-ok-fg', tone === 'wait' && 'text-muted-foreground', className)}>{relD(days)}</span>;
}

/** Deadline category: regulatory and contractual are navy, internal AFI is orange, indicative is grey. */
export function CatBadge({ c, className }) {
  const { t } = useApp();
  if (!c) return null;
  return (
    <span className={cn('inline-flex h-5 items-center whitespace-nowrap rounded-full border px-2 text-[11px] font-semibold leading-none',
      c === 'interne' ? 'border-late-line/60 text-late-fg' : c === 'indicatif' ? 'border-dashed border-wait-line text-wait-fg' : 'border-primary/50 text-primary dark:text-accent-foreground',
      className)}>{t(`cat_${c}`)}</span>
  );
}

export const PHASE_TONE = ['wait', 'info', 'soon', 'soon', 'info', 'ok'];
export function PhaseBadge({ phase, className }) {
  const { t } = useApp();
  return <Pill tone={PHASE_TONE[phase] || 'wait'} className={className}>{t(`ph_${phase}`)}</Pill>;
}

export function StateBadge({ state, provisional, className }) {
  const { t } = useApp();
  const key = { late: 'lg_late', soon: 'lg_soon', ok: 'lg_ok', wait: 'lg_wait' }[state] || 'lg_wait';
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px]', className)}>
      <Swatch state={state} provisional={provisional} />{t(key)}
    </span>
  );
}
