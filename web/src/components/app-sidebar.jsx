import {
  BellRing, BookOpenText, CalendarClock, CalendarRange, ChevronsUpDown, FilePlus2, FolderKanban, Languages, LayoutDashboard,
  Moon, Radar, Sparkles, Sun, Timer, Upload, UserRound, Cpu } from 'lucide-react';
import { LOGO } from '@/logo.js';
import { useApp } from '@/lib.jsx';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from '@/components/ui/sidebar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { openAgent } from '@/components/amine.jsx';

export const NAV = [
  { group: 'grp_pilot', items: [
    { href: 'tableau', icon: LayoutDashboard, label: 'nav_home' },
    { href: 'portefeuille', icon: FolderKanban, label: 'nav_plan', match: ['portefeuille', 'dossier'], badge: 'late' },
    { href: 'echeances', icon: CalendarClock, label: 'nav_ech' },
  ] },
  { group: 'grp_planif', items: [
    { href: 'planification/plan', icon: CalendarRange, label: 'nav_plan_annuel' },
    { href: 'planification/preparer', icon: FilePlus2, label: 'nav_prep' },
  ] },
  { group: 'grp_res', items: [
    { href: 'ressources/bibliotheque', icon: BookOpenText, label: 'nav_biblio_long' },
    { href: 'ressources/delais', icon: Timer, label: 'nav_ref' },
    { href: 'ressources/veille', icon: Radar, label: 'nav_veille_long' },
  ] },
  { group: 'grp_admin', items: [
    { href: 'administration', icon: BellRing, label: 'nav_alarmes' },
    { href: 'administration/modeles', icon: Cpu, label: 'nav_modeles' },
    { href: 'ressources/import', icon: Upload, label: 'nav_import' },
  ] },
];

export function isActive(item, here) {
  const [view, sub] = here.split('/');
  if (item.match) return item.match.includes(view);
  const [v, s] = item.href.split('/');
  return v === view && ((!s && !(v === 'administration' && sub === 'modeles')) || s === (sub || (v === 'planification' ? 'plan' : v === 'ressources' ? 'bibliotheque' : undefined)));
}

export function AppSidebar({ here, side, theme, toggleTheme, setLang }) {
  const { t, lang, role, setRole, pf } = useApp();
  const { isMobile, setOpenMobile } = useSidebar();
  const late = pf?.kpi?.late;
  const close = () => isMobile && setOpenMobile(false);
  return (
    <Sidebar collapsible="icon" side={side} variant="sidebar">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-sidebar-accent/60">
              <a href="#tableau" onClick={close}>
                <span className="flex aspect-square size-9 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5">
                  <img src={LOGO} alt="" className="size-full object-contain" />
                </span>
                <span className="grid flex-1 text-start leading-tight">
                  <span className="truncate text-[15px] font-semibold text-white">AFI Marchés</span>
                  <span className="truncate text-xs text-sidebar-foreground/80">{t('app_sub')}</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map(g => (
          <SidebarGroup key={g.group}>
            <SidebarGroupLabel className="text-sidebar-foreground/55">{t(g.group)}</SidebarGroupLabel>
            <SidebarMenu>
              {g.items.map(item => {
                const active = isActive(item, here);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={active} tooltip={t(item.label)}
                      className="relative data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:start-0 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-[#e94e1b]">
                      <a href={`#${item.href}`} onClick={close} aria-current={active ? 'page' : undefined}>
                        <item.icon /><span>{t(item.label)}</span>
                      </a>
                    </SidebarMenuButton>
                    {item.badge === 'late' && late > 0 && (
                      <SidebarMenuBadge className="rounded-full bg-[#e94e1b]/90 px-1.5 text-[11px] font-semibold text-white peer-data-[active=true]/menu-button:text-white">{late}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => { close(); openAgent(); }} tooltip={t('amine_open')} size="lg"
              className="border border-sidebar-border bg-sidebar-accent/50 hover:bg-sidebar-accent">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#17598b] text-white"><Sparkles className="size-4" /></span>
              <span className="grid flex-1 text-start leading-tight">
                <span className="font-semibold text-white">{lang === 'ar' ? 'أمين' : 'Amine'}</span>
                <span className="truncate text-xs text-sidebar-foreground/75">{t('amine_sub')}</span>
              </span>
              <kbd className="ms-auto hidden rounded border border-sidebar-border px-1.5 text-[10px] text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden md:inline">Ctrl J</kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-md">
                    <AvatarFallback className="rounded-md bg-sidebar-accent text-xs font-semibold text-white">{role === 'dg' ? 'DG' : 'SB'}</AvatarFallback>
                  </Avatar>
                  <span className="grid flex-1 text-start leading-tight">
                    <span className="truncate font-semibold text-white">{t(role === 'dg' ? 'dg_name' : 'me')}</span>
                    <span className="truncate text-xs text-sidebar-foreground/75">{t(role === 'dg' ? 'dg_role' : 'me_role')}</span>
                  </span>
                  <ChevronsUpDown className="ms-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60" side={isMobile ? 'bottom' : side === 'right' ? 'left' : 'right'} align="end" sideOffset={8}>
                <DropdownMenuLabel className="flex items-center gap-2"><UserRound className="size-4" />{t('role_view')}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={role} onValueChange={setRole}>
                  <DropdownMenuRadioItem value="chg">{t('role_chg')}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dg">{t('role_dg')}</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onSelect={toggleTheme}>{theme === 'dark' ? <Sun /> : <Moon />}{t(theme === 'dark' ? 'light' : 'dark')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setLang(lang === 'ar' ? 'fr' : 'ar')}><Languages />{lang === 'ar' ? 'Français' : 'العربية'}</DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
