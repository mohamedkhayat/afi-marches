// Page scaffolding shared by every view: the top bar, page heading, section cards, empty / error / loading states.
import { CircleAlert, Search, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/lib.jsx';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Notifications } from '@/components/notifications.jsx';
import { openAgent } from '@/components/amine.jsx';

export function SiteHeader({ crumbs, live, onSearch }) {
  const { t, lang } = useApp();
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
      <SidebarTrigger className="-ms-1" />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-5" />
      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((c, i) => (
            <span key={i} className="contents">
              {i > 0 && <BreadcrumbSeparator className={cn('rtl:rotate-180', i < crumbs.length - 1 && 'hidden md:inline-flex')} />}
              <BreadcrumbItem className={cn('min-w-0', i < crumbs.length - 1 && 'hidden md:inline-flex')}>
                {i < crumbs.length - 1 && c.href ? <BreadcrumbLink href={`#${c.href}`}>{c.label}</BreadcrumbLink>
                  : <BreadcrumbPage className="truncate font-medium">{c.label}</BreadcrumbPage>}
              </BreadcrumbItem>
            </span>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <Button variant="outline" onClick={onSearch} className="hidden h-8 w-64 justify-start gap-2 bg-card px-2.5 font-normal text-muted-foreground shadow-none lg:flex">
        <Search className="size-4" /><span className="flex-1 text-start">{t('search')}</span>
        <kbd className="rounded border bg-muted px-1.5 font-sans text-[10px] font-medium">Ctrl K</kbd>
      </Button>
      <Button variant="ghost" size="icon" onClick={onSearch} className="lg:hidden" aria-label={t('search')}><Search /></Button>
      <span className={cn('hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs sm:inline-flex', live.live ? 'border-ok-line/40 text-ok-fg' : 'border-late-line/40 text-late-fg')}
        role="status" title={live.last ? t('updated', { h: live.last.toTimeString().slice(0, 5) }) : ''}>
        <span className={cn('size-1.5 rounded-full', live.live ? 'animate-pulse bg-ok-line' : 'bg-late-line')} />{t(live.live ? 'live' : 'offline')}
      </span>
      <Notifications />
      <Button size="sm" onClick={openAgent} className="gap-1.5">
        <Sparkles />{lang === 'ar' ? 'أمين' : 'Amine'}
      </Button>
    </header>
  );
}

export function PageHeader({ title, description, actions, children, className }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="max-w-3xl text-[13.5px] text-pretty text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A titled card section. `flush` drops the content padding (tables, lists that run edge to edge). */
export function Section({ title, description, action, children, className, contentClassName, flush, id }) {
  return (
    <Card className={cn('gap-0 py-0 shadow-none', className)} aria-labelledby={id}>
      {(title || action) && (
        <CardHeader className="border-b px-5 py-3.5 [.border-b]:pb-3.5">
          {title && <CardTitle id={id} className="text-[15px]">{title}</CardTitle>}
          {description && <CardDescription className="text-[12.5px]">{description}</CardDescription>}
          {action && <CardAction className="flex items-center gap-2 self-center">{action}</CardAction>}
        </CardHeader>
      )}
      <CardContent className={cn(flush ? 'p-0' : 'px-5 py-4', contentClassName)}>{children}</CardContent>
    </Card>
  );
}

export function Empty({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      {Icon && <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="size-5" /></span>}
      {title && <div className="font-medium">{title}</div>}
      {children && <div className="max-w-sm text-[13px] text-muted-foreground">{children}</div>}
      {action}
    </div>
  );
}

export function ErrorAlert({ children, title, className }) {
  const { t } = useApp();
  if (!children) return null;
  return (
    <Alert variant="destructive" className={cn('border-late-line/40 bg-late/50 text-late-fg', className)} role="alert">
      <CircleAlert />
      <AlertTitle>{title || t('error')}</AlertTitle>
      <AlertDescription className="text-late-fg/90">{children}</AlertDescription>
    </Alert>
  );
}

export function Loading({ rows = 4, className }) {
  return (
    <div className={cn('space-y-3', className)} aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
    </div>
  );
}

/** A label / value pair in a facts grid. */
export function Fact({ label, children, sub, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-[15px] font-semibold">{children}</div>
      {sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}
