import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CircuitBoard,
  CircleHelp,
  FilePlus2,
  FlaskConical,
  Home,
  Layers3,
  LogIn,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { LEARN_TOPICS, PRESETS, type Theme } from '@/lib/quarks/types';
import { MOTION_DURATION, SPRING_SNAPPY } from '@/lib/quarks/motion';
import { useAuth } from '@/services/auth/AuthProvider';
import { signInHref } from '@/services/auth/pendingAction';

export const PRIMARY_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/editor', label: 'Playground', shortLabel: 'Editor', icon: CircuitBoard },
  { href: '/learn', label: 'Learn', icon: BookOpen },
  { href: '/circuits', label: 'Saved', shortLabel: 'Saved', icon: Layers3 },
  { href: '/lab', label: 'Lab', shortLabel: 'Lab', icon: FlaskConical },
];

export function QuarksLogo() {
  return (
    <div className="flex items-center gap-2" data-testid="brand-quarks">
      <span className="grid h-6 w-6 place-items-center rounded-md bg-foreground text-background">
        <CircuitBoard className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>
      <span className="text-[13px] font-bold tracking-[0.16em] text-foreground">QUARKS</span>
    </div>
  );
}

interface AppShellProps {
  children: ReactNode;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  title: string;
}

export function AppShell({ children, theme, onTheme }: AppShellProps) {
  const [location, setLocation] = useLocation();
  const { user, displayName } = useAuth();
  const basePath = location.split('?')[0];
  const isEditorPage = basePath === '/editor';
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [basePath]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <div className="flex min-h-[100dvh] w-full flex-col bg-background text-foreground">
      {/* Top Navbar: condenses into a floating blurred pill on scroll */}
      <header
        className={`sticky top-0 z-30 flex w-full justify-center transition-all duration-300 ${
          isEditorPage
            ? 'h-12 border-b border-border bg-background/90 backdrop-blur-md px-3'
            : scrolled
              ? 'pt-2.5 px-4 pointer-events-none'
              : 'h-16 px-5 md:px-8 border-b border-transparent'
        }`}
      >
        <div
          className={`pointer-events-auto flex w-full items-center justify-between gap-3 transition-all duration-300 ${
            isEditorPage
              ? 'max-w-full'
              : scrolled
                ? 'h-11 max-w-4xl rounded-full border border-border bg-card/80 px-4 shadow-xl backdrop-blur-xl'
                : 'max-w-6xl'
          }`}
        >
          <div className="flex items-center gap-6">
            <Link href="/" className="outline-none rounded-md shrink-0">
              <QuarksLogo />
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-0.5">
              {PRIMARY_NAV.map(({ href, label }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    data-testid={`nav-${label.toLowerCase().replaceAll(' ', '-')}`}
                    className={`relative rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="c2-nav-active-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 -z-10 rounded-full bg-secondary border border-border"
                      />
                    )}
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            {user ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href="/settings"
                    data-testid="account-chip"
                    title={user.email ?? displayName}
                    className="inline-flex h-8 max-w-[9.5rem] items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 text-[11.5px] font-medium text-foreground transition-colors hover:border-foreground/25"
                  >
                    <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-foreground text-background">
                      <UserRound className="h-2.5 w-2.5" />
                    </span>
                    <span className="truncate">{displayName}</span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent>Account · {user.email}</TooltipContent>
              </Tooltip>
            ) : (
              <Link
                href={signInHref(location)}
                data-testid="link-sign-in"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 text-[11.5px] font-medium text-foreground transition-colors hover:border-[#FF5A36]/50 hover:text-[#FF5A36]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              data-testid="button-open-search"
              className="flex h-8 items-center gap-2 rounded-full border border-border bg-secondary/60 px-2.5 text-[11.5px] text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-background/80 px-1.5 py-0.5 text-[9.5px] text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  data-testid="button-toggle-theme"
                >
                  {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Switch theme</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/settings"
                  data-testid="link-settings"
                  aria-label="Settings"
                  className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    isActive('/settings')
                      ? 'bg-secondary text-foreground border border-border'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Settings className="h-3.5 w-3.5" />
                </Link>
              </TooltipTrigger>
              <TooltipContent>Settings</TooltipContent>
            </Tooltip>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8 rounded-full"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile slide-down drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: MOTION_DURATION.fast }}
            className="md:hidden border-b border-border bg-card px-4 py-3 space-y-1 z-20"
          >
            {[...PRIMARY_NAV, { href: '/settings', label: 'Settings', icon: Settings }].map(
              ({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${
                    isActive(href)
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </Link>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Route Content */}
      <div className="flex-1 min-w-0 flex flex-col pb-14 md:pb-0">{children}</div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-card/95 px-2 py-1.5 backdrop-blur-lg"
      >
        {PRIMARY_NAV.slice(0, 4).map(({ href, label, shortLabel, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              data-testid={`mobile-nav-${label.toLowerCase().replaceAll(' ', '-')}`}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-medium ${
                active ? 'text-[#FF5A36]' : 'text-muted-foreground'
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
          className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-medium ${
            isActive('/settings') ? 'text-[#FF5A36]' : 'text-muted-foreground'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </Link>
      </nav>

      {/* Command Palette (Ctrl/Cmd+K) */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.instant }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[14vh] px-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSearchOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: MOTION_DURATION.fast }}
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            >
              <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
                <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                <input
                  ref={searchRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Jump to pages, examples, or concepts…"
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
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-secondary"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 text-[#FF5A36]" />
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
                    No results found. Try “Bell”, “GHZ”, or “Learn”.
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
