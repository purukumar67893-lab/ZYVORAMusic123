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

export function Sidebar({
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
  const navItems: Array<{ id: ViewRoute['view']; href: string; label: string; icon: typeof Home }> = [
    { id: 'home', href: '/', label: 'Home', icon: Home },
    { id: 'explore', href: '/explore', label: 'Explore', icon: Compass },
    { id: 'charts', href: '/charts', label: 'Charts', icon: TrendingUp },
    { id: 'moods', href: '/moods', label: 'Moods', icon: Radio },
    { id: 'library', href: '/library', label: 'Library', icon: Library },
    { id: 'ai-studio', href: '/ai-studio', label: 'AI Studio', icon: Sparkles },
  ];

  const handleNav = (nextRoute: ViewRoute) => {
    onNavigate(nextRoute);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-[#0E0E12] border-r border-white/[0.08] w-[240px] select-none">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.06] shrink-0">
        <a
          href="/"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              handleNav({ view: 'home' });
            }
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2D55] rounded-md"
        >
          <img
            src="/favicon.svg"
            alt="ZYVCRAMusic logo"
            width={28}
            height={28}
            className="w-7 h-7 rounded-lg shrink-0"
          />
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            ZYVCRAMusic
          </span>
        </a>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-zinc-400 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            route.view === item.id &&
            !(route.view === 'library' && (route.tab === 'liked' || route.tab === 'recent' || route.playlistId));

          return (
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleNav({ view: item.id } as ViewRoute);
                }
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2D55] ${
                isActive
                  ? 'bg-white/[0.09] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FF2D55]' : ''}`} strokeWidth={1.8} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'ai-studio' && usage && (
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    usage.limitReached ? 'text-[#FF2D55]' : 'text-zinc-400'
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
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-xs font-medium text-zinc-500">Your Collection</div>
          <button
            type="button"
            onClick={() => handleNav({ view: 'library', tab: 'liked' })}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
              route.view === 'library' && route.tab === 'liked'
                ? 'bg-white/[0.09] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <span className="flex items-center gap-3 truncate">
              <Heart className="w-4 h-4 text-[#FF2D55] shrink-0" strokeWidth={1.8} />
              <span className="truncate">Liked Songs</span>
            </span>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{likedCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav({ view: 'library', tab: 'recent' })}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
              route.view === 'library' && route.tab === 'recent'
                ? 'bg-white/[0.09] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <span className="flex items-center gap-3 truncate">
              <History className="w-4 h-4 shrink-0" strokeWidth={1.8} />
              <span className="truncate">Recently Played</span>
            </span>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{recentCount}</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="px-3 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Playlists</span>
            <button
              type="button"
              onClick={onOpenCreatePlaylist}
              aria-label="Create new playlist"
              className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {userPlaylists.length === 0 ? (
            <button
              type="button"
              onClick={onOpenCreatePlaylist}
              className="w-full text-left px-3 py-2 rounded-lg text-xs text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.03] transition-colors"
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
                  onClick={() => handleNav({ view: 'library', tab: 'playlists', playlistId: pl.id })}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <ListMusic className="w-4 h-4 shrink-0 text-zinc-500" strokeWidth={1.8} />
                    <span className="truncate">{pl.name}</span>
                  </span>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                    {pl.tracks.length}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Compact Account & AI Quota Summary */}
      <div className="p-3 border-t border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => handleNav({ view: 'ai-studio' })}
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
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    usage.limitReached ? 'bg-[#FF2D55]' : 'bg-emerald-400'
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
              <span className="text-[#FF2D55] font-medium">Sign in</span>
            </div>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-full">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
