import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowRight,
  BookOpen,
  CircuitBoard,
  FlaskConical,
  HardDrive,
  Home,
  Layers3,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
  FilePlus2,
  CircleHelp,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PRESETS, LEARN_TOPICS, type Theme } from '@/lib/quarks/types';

export const PRIMARY_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/editor', label: 'Circuit Playground', shortLabel: 'Playground', icon: CircuitBoard },
  { href: '/learn', label: 'Learn', icon: BookOpen },
  { href: '/circuits', label: 'Saved Circuits', shortLabel: 'Saved', icon: Layers3 },
  { href: '/lab', label: 'Advanced Lab', shortLabel: 'Lab', icon: FlaskConical },
];

export function QuarksLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" data-testid="brand-quarks">
      <div className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-primary/40 bg-primary/15 text-primary">
        <CircuitBoard className="h-4.5 w-4.5" strokeWidth={2} />
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="text-[15px] font-extrabold tracking-[0.14em] text-foreground">QUARKS</div>
          <div className="mt-0.5 text-[9.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Quantum Studio
          </div>
        </div>
      )}
    </div>
  );
}

interface AppShellProps {
  children: ReactNode;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  title: string;
}

export function AppShell({ children, theme, onTheme, title }: AppShellProps) {
  const [location, setLocation] = useLocation();
  const basePath = location.split('?')[0];
  const isEditorPage = basePath === '/editor';
  const [sidebarCollapsed, setSidebarCollapsed] = useState(isEditorPage);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSidebarCollapsed(isEditorPage);
    setMobileMenuOpen(false);
  }, [isEditorPage, basePath]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
  }, [searchOpen]);

  const commandItems = [
    ...PRIMARY_NAV.map((n) => ({ href: n.href, label: n.label, group: 'Navigate', icon: n.icon })),
    { href: '/settings', label: 'Settings', group: 'Navigate', icon: Settings },
    { href: '/editor?new=1', label: 'Create a new blank circuit', group: 'Action', icon: FilePlus2 },
    ...PRESETS.map((p) => ({
      href: `/editor?example=${p.id}`,
      label: `Example: ${p.name}`,
      group: 'Example',
      icon: CircuitBoard,
    })),
    ...LEARN_TOPICS.map((t) => ({
      href: '/learn',
      label: `Concept: ${t.title}`,
      group: 'Learn',
      icon: CircleHelp,
    })),
  ];

  const filteredCommands = commandItems.filter(
    (item) =>
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.group.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const isActive = (href: string) =>
    href === '/' ? basePath === '/' : basePath === href || basePath.startsWith(`${href}/`);

  const toggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    onTheme(isCurrentlyDark ? 'light' : 'dark');
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r border-border bg-card/80 backdrop-blur-sm transition-[width] duration-200 sticky top-0 h-[100dvh] z-30 ${
          sidebarCollapsed ? 'w-[64px]' : 'w-[232px]'
        }`}
      >
        <div className={`flex items-center h-14 border-b border-border ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <Link href="/" className="outline-none rounded-md">
            <QuarksLogo compact={sidebarCollapsed} />
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
          {!sidebarCollapsed && (
            <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Workspace
            </div>
          )}
          {PRIMARY_NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            const navEl = (
              <Link
                key={href}
                href={href}
                data-testid={`nav-${label.toLowerCase().replaceAll(' ', '-')}`}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  sidebarCollapsed ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-primary/14 text-primary border border-primary/25'
                    : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{label}</span>}
              </Link>
            );
            if (!sidebarCollapsed) return navEl;
            return (
              <Tooltip key={href}>
                <TooltipTrigger asChild>{navEl}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            );
          })}

          <div className="pt-4">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                System
              </div>
            )}
            {(() => {
              const settingsLink = (
                <Link
                  href="/settings"
                  data-testid="nav-settings"
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                    sidebarCollapsed ? 'justify-center' : ''
                  } ${
                    isActive('/settings')
                      ? 'bg-primary/14 text-primary border border-primary/25'
                      : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground border border-transparent'
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span>Settings</span>}
                </Link>
              );
              if (!sidebarCollapsed) return settingsLink;
              return (
                <Tooltip>
                  <TooltipTrigger asChild>{settingsLink}</TooltipTrigger>
                  <TooltipContent side="right">Settings</TooltipContent>
                </Tooltip>
              );
            })()}
          </div>
        </nav>

        <div className="border-t border-border p-2.5 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-lg border border-border bg-secondary/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
              <div className="flex items-center gap-1.5 font-semibold text-foreground mb-0.5">
                <HardDrive className="h-3.5 w-3.5 text-primary" />
                Local C++ / WASM
              </div>
              Circuits stay in your browser and run locally via QuantumLab.
            </div>
          )}
          <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-1' : 'justify-between gap-1'}`}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  data-testid="button-toggle-theme"
                >
                  {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Switch light / dark theme</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  data-testid="button-toggle-editor-navigation"
                >
                  {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            <div className="md:hidden">
              <QuarksLogo />
            </div>
            <div className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="text-muted-foreground font-medium">QUARKS</span>
              <span className="text-border">/</span>
              <span className="font-semibold text-foreground truncate" data-testid="text-page-title">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              data-testid="button-open-search"
              className="flex h-8 items-center gap-2 rounded-lg border border-border bg-secondary/50 px-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search or jump to…</span>
              <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </button>
            <Link
              href="/settings"
              data-testid="link-settings"
              aria-label="Settings"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-border bg-card px-3 py-2 space-y-1 z-20">
            {[...PRIMARY_NAV, { href: '/settings', label: 'Settings', icon: Settings }].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(href)
                    ? 'bg-primary/14 text-primary'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            ))}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span>Toggle theme</span>
            </button>
          </div>
        )}

        {/* Active route view */}
        <div className="flex-1 min-w-0 flex flex-col pb-14 md:pb-0">{children}</div>
      </div>

      {/* Mobile bottom quick navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-card/95 px-1 py-1.5 backdrop-blur-md"
      >
        {PRIMARY_NAV.slice(0, 4).map(({ href, label, shortLabel, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              data-testid={`mobile-nav-${label.toLowerCase().replaceAll(' ', '-')}`}
              className={`flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1 text-[10px] font-medium ${
                active ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{shortLabel ?? label}</span>
            </Link>
          );
        })}
        <Link
          href="/settings"
          data-testid="mobile-nav-settings"
          className={`flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1 text-[10px] font-medium ${
            isActive('/settings') ? 'text-primary' : 'text-muted-foreground'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </Link>
      </nav>

      {/* Command Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 pt-[12vh] px-4 backdrop-blur-xs"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search QUARKS"
            className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-3">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                ref={searchRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages, examples, quantum concepts…"
                data-testid="input-command-search"
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
              />
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
              {filteredCommands.map(({ href, label, group, icon: Icon }) => (
                <button
                  key={`${href}:${label}`}
                  type="button"
                  onClick={() => {
                    setLocation(href);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  data-testid={`search-result-${label.toLowerCase().replaceAll(' ', '-')}`}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-secondary"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">{label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {group}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
              {filteredCommands.length === 0 && (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  No matching items. Try “Hadamard”, “Bell”, or “Learn”.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
