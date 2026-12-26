import React, { useMemo } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Library,
  Settings,
  Search,
  LogOut,
  ChevronRight,
  Menu,
  X,
  Sun,
  Moon,
  Sparkles,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Input } from "@/components/ui/input";
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store';
import { logout } from '../store/slices/authSlice';
import { useLogoutServerMutation } from '../store/api/authApi';
import { dashboardApi } from '../store/api/dashboardApi';
import { useTheme } from '../context/ThemeContext';
import { Tooltip } from '../components/ui/Tooltip';
import ReModal from '../components/ui/ReModal';
import UserAvatar from '../components/common/UserAvatar';

const readDensitySetting = (): boolean => {
  try {
    const raw = localStorage.getItem('lexi_settings');
    if (!raw) return false;
    return Boolean(JSON.parse(raw)?.toggles?.density);
  } catch {
    return false;
  }
};

const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { user, refreshToken } = useSelector((state: RootState) => state.auth);
  const [logoutServer, { isLoading: isLoggingOut }] = useLogoutServerMutation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = React.useState(false);
  const [quickSearch, setQuickSearch] = React.useState('');
  const [isCompactDensity, setIsCompactDensity] = React.useState(readDensitySetting);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const mobileDrawerRef = React.useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = React.useRef<HTMLButtonElement>(null);
  const wasMobileMenuOpenRef = React.useRef(false);
  const { isDark, toggleTheme } = useTheme();

  React.useEffect(() => {
    const el = mobileDrawerRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) {
      el.inert = !isMobileMenuOpen;
    }
    if (isMobileMenuOpen) {
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setIsMobileMenuOpen(false);
        }
      };
      window.addEventListener('keydown', handleEscape);
      return () => window.removeEventListener('keydown', handleEscape);
    } else if (wasMobileMenuOpenRef.current) {
      mobileMenuButtonRef.current?.focus();
    }
    wasMobileMenuOpenRef.current = isMobileMenuOpen;
  }, [isMobileMenuOpen]);

  React.useEffect(() => {
    if (isMobileMenuOpen) {
      wasMobileMenuOpenRef.current = true;
    }
  }, [isMobileMenuOpen]);

  React.useEffect(() => {
    const syncSettings = () => setIsCompactDensity(readDensitySetting());
    window.addEventListener('lexi-settings-changed', syncSettings);
    window.addEventListener('storage', syncSettings);
    return () => {
      window.removeEventListener('lexi-settings-changed', syncSettings);
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (window.innerWidth < 768) {
          setIsMobileSearchOpen(true);
        } else {
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    try {
      await logoutServer(refreshToken ? { refreshToken } : undefined).unwrap();
    } catch {
      // Proceed with local logout even if network call fails
    } finally {
      dispatch(logout());
      dispatch(dashboardApi.util.resetApiState());
      navigate('/login', { replace: true });
    }
  };

  const executeQuickSearch = (raw: string) => {
    const value = raw.trim();
    if (!value) return;

    const scopeMatch = value.match(/^(user|users|word|words|deck|decks|audit|mod|moderation|config|trash):\s*(.*)$/i);
    const scope = scopeMatch?.[1]?.toLowerCase();
    const query = (scopeMatch?.[2] ?? value).trim();

    if (scope === 'config' || (!scope && /^config$/i.test(value))) {
      navigate('/dashboard/config');
    } else if (scope === 'trash' || (!scope && /^trash$/i.test(value))) {
      navigate(query && scope ? `/dashboard/trash?search=${encodeURIComponent(query)}` : '/dashboard/trash');
    } else if (scope === 'deck' || scope === 'decks') {
      navigate(query ? `/dashboard/decks?search=${encodeURIComponent(query)}` : '/dashboard/decks');
    } else if (scope === 'audit') {
      navigate(query ? `/dashboard/audit?search=${encodeURIComponent(query)}` : '/dashboard/audit');
    } else if (scope === 'mod' || scope === 'moderation') {
      navigate(query ? `/dashboard/moderation?search=${encodeURIComponent(query)}` : '/dashboard/moderation');
    } else if (scope === 'user' || scope === 'users') {
      navigate(query ? `/dashboard/users?search=${encodeURIComponent(query)}` : '/dashboard/users');
    } else {
      navigate(query ? `/dashboard/words?search=${encodeURIComponent(query)}` : '/dashboard/words');
    }
    setIsMobileSearchOpen(false);
  };

  const handleQuickSearch = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    executeQuickSearch(quickSearch);
  };

  const menuItems = [
    { title: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { title: 'User Management', path: '/dashboard/users', icon: Users },
    { title: 'Word Library', path: '/dashboard/words', icon: BookOpen },
    { title: 'Deck Management', path: '/dashboard/decks', icon: Library },
    { title: 'Moderation Queue', path: '/dashboard/moderation', icon: Sparkles },
    { title: 'Audit Logs', path: '/dashboard/audit', icon: ShieldCheck },
    { title: 'Trash & Recovery', path: '/dashboard/trash', icon: Trash2 },
    { title: 'System Config', path: '/dashboard/config', icon: Settings },
  ];

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const mapping: Record<string, string> = {
      dashboard: 'Overview',
      users: 'User Management',
      words: 'Word Library',
      decks: 'Deck Management',
      moderation: 'Moderation Queue',
      audit: 'Audit Logs',
      trash: 'Trash & Recovery',
      config: 'System Config',
      profile: 'Account Profile',
      settings: 'Environment Settings',
    };
    return parts.map((part, i) => ({
      name: mapping[part] || (part.charAt(0).toUpperCase() + part.slice(1).replace('-', ' ')),
      path: '/' + parts.slice(0, i + 1).join('/'),
    }));
  }, [location.pathname]);

  return (
    <div
      data-density={isCompactDensity ? 'compact' : 'normal'}
      className="flex h-screen overflow-hidden bg-background text-foreground font-sans w-full selection:bg-primary/20 selection:text-primary"
    >
      {/* Mobile Quick Search Modal */}
      <ReModal
        isOpen={isMobileSearchOpen}
        onClose={() => setIsMobileSearchOpen(false)}
        title="Quick Search"
        description="Prefix with user:, word:, deck:, audit:, mod:, trash:, or config:"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
            <Input
              autoFocus
              type="text"
              placeholder="e.g. user:john, deck:ielts, word:apple"
              value={quickSearch}
              onChange={(event) => setQuickSearch(event.target.value)}
              onKeyDown={handleQuickSearch}
              className="pl-9 h-10 text-xs"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">Press Enter to jump directly to matching results.</p>
        </div>
      </ReModal>

      {/* Mobile Sidebar Overlay */}
      <div
        ref={mobileDrawerRef}
        aria-hidden={!isMobileMenuOpen}
        className={`fixed inset-0 bg-background/80 backdrop-blur-sm z-50 transition-opacity lg:hidden ${
          isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMobileMenuOpen(false)}
      >
        <aside
          className={`w-[280px] h-full bg-sidebar border-r border-border shadow-2xl transition-transform duration-300 ${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-6 flex flex-col h-full">
            <div className="flex justify-between items-center mb-8">
              <Link to="/dashboard" className="flex items-center gap-3" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-rose-500 to-purple-600 rounded-xl blur-xs opacity-60 group-hover:opacity-100 transition duration-300"></div>
                  <img src="/admin-logo.png" alt="LexiNote Admin" className="relative w-9 h-9 object-cover rounded-xl border border-primary/20 shadow-md" />
                </div>
                <div className="flex flex-col">
                  <span className="text-base font-bold tracking-tight text-foreground flex items-center gap-1.5">
                    LexiNote <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">PRO</span>
                  </span>
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Command Center</span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="space-y-1.5 flex-1 overflow-y-auto">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">Navigation</div>
              {menuItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => { navigate(item.path); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                    }`}
                  >
                    <item.icon size={18} className={isActive ? 'text-primary' : 'text-muted-foreground'} />
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 mt-auto border-t border-border">
              <button
                type="button"
                onClick={() => { navigate('/dashboard/profile'); setIsMobileMenuOpen(false); }}
                className="flex items-center gap-3 w-full p-2.5 rounded-lg hover:bg-muted transition-colors text-left mb-2"
              >
                <UserAvatar avatar={user?.avatar} fullName={user?.fullName} className="w-8 h-8 rounded-lg text-sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{user?.fullName || 'Administrator'}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{user?.role || 'Super Admin'}</p>
                </div>
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors text-xs font-semibold disabled:opacity-50"
              >
                <LogOut size={16} /> {isLoggingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Desktop Sidebar */}
      <aside className="w-[260px] border-r border-border bg-sidebar hidden lg:flex flex-col h-screen z-30 select-none shrink-0">
        <div className="p-6 pb-4 flex-1 overflow-y-auto">
          <Link to="/dashboard" className="flex items-center gap-3 mb-8 group">
            <div className="relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-rose-500 to-purple-600 rounded-xl blur-xs opacity-60 group-hover:opacity-100 transition duration-300"></div>
              <img src="/admin-logo.png" alt="LexiNote Admin" className="relative w-9 h-9 object-cover rounded-xl border border-primary/20 shadow-md group-hover:scale-105 transition-transform duration-200" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-foreground flex items-center gap-1.5">
                LexiNote <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">PRO</span>
              </span>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Command Center</span>
            </div>
          </Link>

          <nav className="space-y-1">
            <div className="px-3 py-2 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.15em] mb-1">Menu</div>
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`flex items-center gap-3 w-full px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all group cursor-pointer ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  <item.icon
                    size={18}
                    className={`transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`}
                  />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="mt-auto p-4 border-t border-border bg-muted/20">
          <button
            type="button"
            onClick={() => navigate('/dashboard/profile')}
            className="flex items-center gap-3 w-full p-2.5 rounded-lg hover:bg-muted/60 transition-all text-left mb-1.5 group cursor-pointer"
          >
            <div className="relative">
              <UserAvatar avatar={user?.avatar} fullName={user?.fullName} className="w-8 h-8 rounded-lg text-xs font-bold" />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-sidebar"></span>
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                {user?.fullName || 'Super Admin'}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">{user?.role || 'Administrator'}</p>
            </div>
          </button>

          <button
            type="button"
            disabled={isLoggingOut}
            className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors text-xs font-medium cursor-pointer disabled:opacity-50"
            onClick={handleLogout}
          >
            <LogOut size={15} /> {isLoggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Header - Glassmorphism */}
        <header className="h-16 shrink-0 border-b border-border/60 flex items-center justify-between px-6 lg:px-8 bg-background/80 backdrop-blur-md z-20">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open mobile navigation menu"
              className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
            >
              <Menu size={18} />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs font-medium shrink-0">
              <Link to="/dashboard" className="text-muted-foreground hover:text-foreground transition-colors">Home</Link>
              {breadcrumbs.map((crumb, i) => {
                const isLast = i === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.path}>
                    <ChevronRight size={14} className="text-muted-foreground/40" />
                    {isLast ? (
                      <span className="text-foreground font-semibold">{crumb.name}</span>
                    ) : (
                      <Link to={crumb.path} className="text-muted-foreground hover:text-foreground transition-colors">
                        {crumb.name}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            {/* Quick Search (Desktop) */}
            <div className="relative max-w-sm w-full hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
              <Input
                ref={searchInputRef}
                type="text"
                aria-label="Quick search users, words, decks, audit, or config"
                placeholder="Search (user:, word:, deck:, audit:, config:)"
                value={quickSearch}
                onChange={(event) => setQuickSearch(event.target.value)}
                onKeyDown={handleQuickSearch}
                className="bg-muted/40 border-border/60 rounded-lg h-8 pl-9 pr-12 text-xs focus-visible:ring-1 focus-visible:ring-primary w-full transition-all placeholder:text-muted-foreground/70"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] font-mono font-medium text-muted-foreground/80 bg-background/80 border border-border px-1.5 py-0.5 rounded shadow-2xs">
                ⌘K
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Mobile Quick Search Trigger */}
            <Tooltip content="Quick Search (⌘K)" side="bottom">
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen(true)}
                aria-label="Quick Search"
                className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg border border-border/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              >
                <Search size={17} />
              </button>
            </Tooltip>

            {/* Theme Toggle (Dark / Light) */}
            <Tooltip content={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"} side="bottom">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-border/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              >
                {isDark ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} />}
              </button>
            </Tooltip>

            {/* Environment Settings Quick Access */}
            <Tooltip content="Environment Settings" side="bottom">
              <button
                type="button"
                onClick={() => navigate('/dashboard/settings')}
                aria-label="Environment Settings"
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-border/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              >
                <Settings size={17} />
              </button>
            </Tooltip>

            <div className="h-5 w-px bg-border/80 mx-1 hidden sm:block"></div>

            {/* Profile Pill */}
            <button
              type="button"
              onClick={() => navigate('/dashboard/profile')}
              aria-label="Account Profile"
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-muted/60 transition-colors cursor-pointer"
            >
              <UserAvatar avatar={user?.avatar} fullName={user?.fullName} className="w-7 h-7 rounded-md text-xs" />
              <div className="hidden sm:flex flex-col items-start text-left">
                <span className="text-xs font-semibold text-foreground leading-none">{user?.fullName || 'Super Admin'}</span>
                <span className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                  {user?.role || 'Administrator'}
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Page Area */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 relative custom-scrollbar bg-background">
          <div className="max-w-7xl mx-auto pb-6 animate-in fade-in-50 duration-200">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
