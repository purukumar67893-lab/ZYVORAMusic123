import { memo, useEffect } from 'react';
import {
  Compass,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  Plus,
  Radio,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { UsageStatus, UserPlaylist, ViewRoute } from '../types/music';

interface SidebarProps {
  route: ViewRoute;
  onNavigate: (route: ViewRoute) => void;
  userPlaylists: UserPlaylist[];
  likedCount: number;
  recentCount: number;
  usage: UsageStatus | null;
  userDisplayName: string | null;
  onOpenCreatePlaylist: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar = memo(function Sidebar({
  route,
  onNavigate,
  userPlaylists,
  likedCount,
  recentCount,
  usage,
  userDisplayName,
  onOpenCreatePlaylist,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navItems: Array<{ id: ViewRoute['view']; href: string; label: string; icon: typeof Home }> = [
    { id: 'home', href: '/', label: 'Home', icon: Home },
    { id: 'explore', href: '/explore', label: 'Explore', icon: Compass },
    { id: 'songs', href: '/songs', label: 'Songs', icon: TrendingUp },
    { id: 'artists', href: '/artists', label: 'Artists', icon: Radio },
    { id: 'library', href: '/library', label: 'Library', icon: Library },
    { id: 'ai-studio', href: '/ai-studio', label: 'AI Studio', icon: Sparkles },
  ];

  const handleNav = (nextRoute: ViewRoute) => {
    onNavigate(nextRoute);
    onCloseMobile();
  };

  const renderContent = (scope: 'desktop' | 'mobile') => (
    <div className="flex flex-col h-full bg-[#0E0E12] border-r border-white/[0.08] w-[240px] select-none">
      {/* Brand Wordmark */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
        <a
          href="/"
          aria-label="ZYVCRAMusic home"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              handleNav({ view: 'home' });
            }
          }}
          className="flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D6D] rounded-md"
        >
          <img
            src="/assets/aistudio/ZYVCRA_Music_Neon_Logo_f6850633.png"
            alt="ZYVCRAMusic logo"
            width={40}
            height={40}
            className="w-10 h-10 rounded-xl object-cover shrink-0 bg-[#141418] ring-1 ring-white/10"
          />
          <span className="font-display text-[17px] font-bold tracking-tight text-white whitespace-nowrap truncate">
            ZYVCRAMusic
          </span>
        </a>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-zinc-400 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label={scope === 'mobile' ? 'Mobile navigation' : 'Primary navigation'} className="px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            route.view === item.id &&
            !(route.view === 'library' && (route.tab === 'liked' || route.tab === 'recent' || route.playlistId));

          return (
            <a
              key={item.id}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleNav({ view: item.id } as ViewRoute);
                }
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D6D] ${
                isActive
                  ? 'bg-white/[0.09] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FF4D6D]' : ''}`}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'ai-studio' && usage && (
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    usage.limitReached ? 'text-[#FF4D6D]' : 'text-zinc-400'
                  }`}
                >
                  {usage.remainingCredits}/{usage.dailyLimit}
                </span>
              )}
            </a>
          );
        })}
      </nav>

      <div className="mx-5 border-t border-white/[0.08]" />

      {/* Quick Collection & Playlists */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <section aria-labelledby={`sidebar-collection-${scope}`} className="space-y-1">
          <div id={`sidebar-collection-${scope}`} className="px-3 pb-1.5 text-xs font-medium text-zinc-400">
            Your Collection
          </div>
          <button
            type="button"
            onClick={() => handleNav({ view: 'library', tab: 'liked' })}
            aria-current={route.view === 'library' && route.tab === 'liked' ? 'page' : undefined}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
              route.view === 'library' && route.tab === 'liked'
                ? 'bg-white/[0.09] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <span className="flex items-center gap-3 truncate">
              <Heart className="w-4 h-4 text-[#FF4D6D] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className="truncate">Liked Songs</span>
            </span>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">{likedCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav({ view: 'library', tab: 'recent' })}
            aria-current={route.view === 'library' && route.tab === 'recent' ? 'page' : undefined}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
              route.view === 'library' && route.tab === 'recent'
                ? 'bg-white/[0.09] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <span className="flex items-center gap-3 truncate">
              <History className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className="truncate">Recently Played</span>
            </span>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">{recentCount}</span>
          </button>
        </section>

        <section aria-labelledby={`sidebar-playlists-${scope}`} className="space-y-1.5">
          <div className="px-3 flex items-center justify-between">
            <span id={`sidebar-playlists-${scope}`} className="text-xs font-medium text-zinc-400">
              Playlists
            </span>
            <button
              type="button"
              onClick={onOpenCreatePlaylist}
              aria-label="Create new playlist"
              className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {userPlaylists.length === 0 ? (
            <button
              type="button"
              onClick={onOpenCreatePlaylist}
              className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03] transition-colors"
            >
              Create your first playlist
            </button>
          ) : (
            userPlaylists.map((pl) => {
              const active = route.view === 'library' && route.playlistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleNav({ view: 'library', tab: 'playlists', playlistId: pl.id })}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <ListMusic className="w-4 h-4 shrink-0 text-zinc-400" strokeWidth={1.8} aria-hidden="true" />
                    <span className="truncate">{pl.name}</span>
                  </span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                    {pl.tracks.length}
                  </span>
                </button>
              );
            })
          )}
        </section>
      </div>

      {/* Compact Account & AI Quota Summary */}
      <div className="p-3 border-t border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => handleNav({ view: 'ai-studio' })}
          aria-label={
            usage
              ? `${userDisplayName || 'AI Credits'}: ${usage.remainingCredits} of ${usage.dailyLimit} remaining. Open AI Studio`
              : 'AI Daily Credits: Sign in via AI Studio'
          }
          className="w-full text-left rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] px-3 py-2.5 transition-colors cursor-pointer"
        >
          {usage ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white truncate max-w-[125px]">
                  {userDisplayName || 'AI Credits'}
                </span>
                <span className="font-mono text-zinc-300 tabular-nums">
                  {usage.remainingCredits}/{usage.dailyLimit}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Daily AI credits used"
                aria-valuenow={usage.usedCredits}
                aria-valuemin={0}
                aria-valuemax={Math.max(1, usage.dailyLimit)}
                className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    usage.limitReached ? 'bg-[#FF4D6D]' : 'bg-emerald-400'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.round((usage.usedCredits / Math.max(1, usage.dailyLimit)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>AI Daily Credits</span>
              <span className="text-[#FF4D6D] font-medium">Sign in</span>
            </div>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside aria-label="Sidebar navigation and library" className="hidden lg:block shrink-0 h-full">
        {renderContent('desktop')}
      </aside>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-10 h-full">{renderContent('mobile')}</div>
        </div>
      )}
    </>
  );
});

