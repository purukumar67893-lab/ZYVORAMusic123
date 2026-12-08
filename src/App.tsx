import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ytMusicApi, aiStudioApi, getLocalDateKey } from './lib/api';
import { playbackClock } from './lib/playbackClock';
import {
  applyClientSeo,
  buildCollectionPageGraph,
  buildHomeGraph,
  mediaCardToSchemaItem,
  SITE_URL,
} from './lib/seo';
import { registerSonoraWebMcpTools } from './lib/webmcp';
import type { AuthUser } from './lib/firebase';
import { libraryStorage } from './lib/storage';
import type {
  AiGenerationMode,
  AiGenerationRecord,
  ExploreResponse,
  HomeFeedResponse,
  LyricsResponse,
  MoodCategory,
  SearchFilterType,
  TrackItem,
  UsageStatus,
  UserPlaylist,
  ViewRoute,
} from './types/music';
import { PlayerBar } from './components/PlayerBar';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { YouTubeAudioEngine } from './components/YouTubeAudioEngine';
import { HomeView } from './views/HomeView';

type FirebaseModule = typeof import('./lib/firebase');

const CreatePlaylistModal = lazy(() =>
  import('./components/CreatePlaylistModal').then((m) => ({ default: m.CreatePlaylistModal }))
);
const NowPlayingView = lazy(() =>
  import('./components/NowPlayingView').then((m) => ({ default: m.NowPlayingView }))
);
const QueuePanel = lazy(() =>
  import('./components/QueuePanel').then((m) => ({ default: m.QueuePanel }))
);
const AiStudioView = lazy(() =>
  import('./views/AiStudioView').then((m) => ({ default: m.AiStudioView }))
);
const ArtistsView = lazy(() =>
  import('./views/ArtistsView').then((m) => ({ default: m.ArtistsView }))
);
const ChartsView = lazy(() =>
  import('./views/ChartsView').then((m) => ({ default: m.ChartsView }))
);
const DetailView = lazy(() =>
  import('./views/DetailView').then((m) => ({ default: m.DetailView }))
);
const ExploreView = lazy(() =>
  import('./views/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const LibraryView = lazy(() =>
  import('./views/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const MoodsView = lazy(() =>
  import('./views/MoodsView').then((m) => ({ default: m.MoodsView }))
);
const SearchView = lazy(() =>
  import('./views/SearchView').then((m) => ({ default: m.SearchView }))
);
const SongView = lazy(() =>
  import('./views/SongView').then((m) => ({ default: m.SongView }))
);

function ViewFallback() {
  return (
    <div className="space-y-6 animate-pulse py-2" aria-busy="true" aria-label="Loading view">
      <div className="h-8 w-48 rounded bg-[#141418]" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="aspect-[3/4] rounded-xl bg-[#141418]" />
        ))}
      </div>
    </div>
  );
}

function routeFromLocation(pathname: string, search: string): ViewRoute {
  const params = new URLSearchParams(search);
  const query = (params.get('q') || '').trim();
  if (query) {
    return { view: 'search', query, filter: 'all' };
  }
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/song/')) {
    const id = decodeURIComponent(clean.slice('/song/'.length));
    if (id) return { view: 'song', id };
  }
  if (clean.startsWith('/album/')) {
    const id = decodeURIComponent(clean.slice('/album/'.length));
    if (id) return { view: 'album', id };
  }
  if (clean.startsWith('/artist/')) {
    const id = decodeURIComponent(clean.slice('/artist/'.length));
    if (id) return { view: 'artist', id };
  }
  if (clean.startsWith('/playlist/')) {
    const id = decodeURIComponent(clean.slice('/playlist/'.length));
    if (id) return { view: 'playlist', id };
  }

  switch (clean) {
    case '/explore':
      return { view: 'explore' };
    case '/charts':
      return { view: 'charts' };
    case '/songs':
      return { view: 'songs' };
    case '/albums':
      return { view: 'albums' };
    case '/artists':
      return { view: 'artists' };
    case '/playlists':
      return { view: 'playlists' };
    case '/moods':
      return { view: 'moods' };
    case '/library':
      return { view: 'library' };
    case '/ai-studio':
      return { view: 'ai-studio' };
    default:
      return { view: 'home' };
  }
}

function pathnameFromRoute(next: ViewRoute): string | null {
  switch (next.view) {
    case 'home':
      return '/';
    case 'explore':
      return '/explore';
    case 'charts':
      return '/charts';
    case 'songs':
      return '/songs';
    case 'albums':
      return '/albums';
    case 'artists':
      return '/artists';
    case 'playlists':
      return next.selectedMood ? null : '/playlists';
    case 'moods':
      return next.selectedMood ? null : '/moods';
    case 'library':
      return !next.tab && !next.playlistId ? '/library' : null;
    case 'ai-studio':
      return '/ai-studio';
    case 'song':
      return `/song/${encodeURIComponent(next.id)}`;
    case 'album':
      return `/album/${encodeURIComponent(next.id)}`;
    case 'artist':
      return `/artist/${encodeURIComponent(next.id)}`;
    case 'playlist':
      return `/playlist/${encodeURIComponent(next.id)}`;
    default:
      return null;
  }
}

export default function App() {
  // Navigation history stack initialized from current URL path
  const [history, setHistory] = useState<ViewRoute[]>(() => [
    routeFromLocation(
      typeof window !== 'undefined' ? window.location.pathname : '/',
      typeof window !== 'undefined' ? window.location.search : ''
    ),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const route = history[historyIndex];

  const navigate = useCallback(
    (next: ViewRoute) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, next];
      });
      setHistoryIndex((i) => i + 1);
      const nextPath = pathnameFromRoute(next);
      if (nextPath && typeof window !== 'undefined' && (window.location.pathname !== nextPath || window.location.search)) {
        window.history.pushState(null, '', nextPath);
      }
    },
    [historyIndex]
  );

  useEffect(() => {
    const onPopState = () => {
      const next = routeFromLocation(window.location.pathname, window.location.search);
      setHistory([next]);
      setHistoryIndex(0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const goBack = useCallback(() => {
    setHistoryIndex((i) => Math.max(0, i - 1));
  }, []);

  // API Data
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [exploreData, setExploreData] = useState<ExploreResponse | null>(null);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreError, setExploreError] = useState<string | null>(null);
  const exploreStartedRef = useRef(false);
  const hasHomeDataRef = useRef(false);
  const hasExploreDataRef = useRef(false);
  const lastHomeMetaRef = useRef<{ dateKey: string; fetchedAt: number } | null>(null);
  const lastExploreMetaRef = useRef<{ dateKey: string; fetchedAt: number } | null>(null);

  const loadHome = useCallback((force = false) => {
    const dateKey = getLocalDateKey();
    if (!hasHomeDataRef.current) {
      setHomeLoading(true);
    }
    setHomeError(null);
    ytMusicApi
      .getHome(dateKey, force)
      .then((res) => {
        hasHomeDataRef.current = true;
        lastHomeMetaRef.current = { dateKey: res.updatedDate || dateKey, fetchedAt: Date.now() };
        setHomeData(res);
      })
      .catch((err) => setHomeError(err instanceof Error ? err.message : 'Failed to load Home'))
      .finally(() => setHomeLoading(false));
  }, []);

  const loadExplore = useCallback((force = false) => {
    exploreStartedRef.current = true;
    const dateKey = getLocalDateKey();
    if (!hasExploreDataRef.current) {
      setExploreLoading(true);
    }
    setExploreError(null);
    ytMusicApi
      .getExplore(dateKey, force)
      .then((res) => {
        hasExploreDataRef.current = true;
        lastExploreMetaRef.current = { dateKey: res.updatedDate || dateKey, fetchedAt: Date.now() };
        setExploreData(res);
      })
      .catch((err) => setExploreError(err instanceof Error ? err.message : 'Failed to load Explore'))
      .finally(() => setExploreLoading(false));
  }, []);

  const retryHome = useCallback(() => loadHome(true), [loadHome]);
  const retryExplore = useCallback(() => loadExplore(true), [loadExplore]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  useEffect(() => {
    const FEED_STALE_MS = 15 * 60 * 1000;

    const refreshFeedsIfNeeded = (forceOnDayChange = true) => {
      const todayKey = getLocalDateKey();
      const now = Date.now();
      const homeMeta = lastHomeMetaRef.current;
      const homeDayChanged = !homeMeta || homeMeta.dateKey !== todayKey;
      const homeStale = !homeMeta || now - homeMeta.fetchedAt > FEED_STALE_MS;

      if (homeDayChanged || homeStale) {
        loadHome(forceOnDayChange && homeDayChanged);
      }

      if (exploreStartedRef.current) {
        const expMeta = lastExploreMetaRef.current;
        const expDayChanged = !expMeta || expMeta.dateKey !== todayKey;
        const expStale = !expMeta || now - expMeta.fetchedAt > FEED_STALE_MS;
        if (expDayChanged || expStale) {
          loadExplore(forceOnDayChange && expDayChanged);
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFeedsIfNeeded(true);
      }
    };
    const handleFocus = () => {
      refreshFeedsIfNeeded(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    let midnightTimer: number | undefined;
    const scheduleMidnightRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        2
      );
      const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
      midnightTimer = window.setTimeout(() => {
        refreshFeedsIfNeeded(true);
        scheduleMidnightRefresh();
      }, delayMs);
    };
    scheduleMidnightRefresh();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      if (midnightTimer !== undefined) {
        window.clearTimeout(midnightTimer);
      }
    };
  }, [loadHome, loadExplore]);

  useEffect(() => {
    const needsExploreNow =
      route.view === 'explore' ||
      route.view === 'albums' ||
      route.view === 'charts' ||
      route.view === 'songs' ||
      route.view === 'moods' ||
      route.view === 'playlists';

    if (needsExploreNow && !exploreStartedRef.current) {
      loadExplore();
      return;
    }

    if (!homeLoading && !exploreStartedRef.current) {
      const timer = window.setTimeout(() => {
        if (!exploreStartedRef.current) {
          loadExplore();
        }
      }, 1500);
      return () => window.clearTimeout(timer);
    }
  }, [route.view, homeLoading, loadExplore]);

  // Firebase Auth, Daily AI Limit & Automatic Midnight Reset State (loaded lazily on demand/idle)
  const firebaseModRef = useRef<FirebaseModule | null>(null);
  const firebasePromiseRef = useRef<Promise<FirebaseModule> | null>(null);
  const loadFirebase = useCallback((): Promise<FirebaseModule> => {
    if (firebaseModRef.current) {
      return Promise.resolve(firebaseModRef.current);
    }
    if (!firebasePromiseRef.current) {
      firebasePromiseRef.current = import('./lib/firebase').then((mod) => {
        firebaseModRef.current = mod;
        return mod;
      });
    }
    return firebasePromiseRef.current;
  }, []);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<AiGenerationRecord[]>([]);
  const [countdownMs, setCountdownMs] = useState(0);

  const clockOffsetRef = useRef(0);
  const midnightSyncedKeyRef = useRef<string | null>(null);

  const syncServerUsage = useCallback(
    async (forceTokenRefresh = false) => {
      const fb = await loadFirebase();
      const token = await fb.getFreshIdToken(forceTokenRefresh);
      if (!token) return;
      setUsageLoading(true);
      setUsageError(null);
      try {
        const fresh = await aiStudioApi.getUsage(token);
        clockOffsetRef.current = fresh.serverNowMs - Date.now();
        setUsage(fresh);
      } catch (err) {
        setUsageError(err instanceof Error ? err.message : 'Unable to sync daily AI quota.');
      } finally {
        setUsageLoading(false);
      }
    },
    [loadFirebase]
  );

  const [firebaseInitTriggered, setFirebaseInitTriggered] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (route.view === 'ai-studio') return true;
    try {
      return localStorage.getItem('sonora_auth_hint') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (route.view === 'ai-studio' && !firebaseInitTriggered) {
      setFirebaseInitTriggered(true);
    }
  }, [route.view, firebaseInitTriggered]);

  useEffect(() => {
    if (firebaseInitTriggered) return;
    const timer = window.setTimeout(() => {
      setFirebaseInitTriggered(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [firebaseInitTriggered]);

  useEffect(() => {
    if (!firebaseInitTriggered) return;
    let active = true;
    let unsubAuth: (() => void) | undefined;

    loadFirebase().then((fb) => {
      if (!active) return;
      unsubAuth = fb.subscribeAuthState((nextUser) => {
        setAuthUser(nextUser);
        setAuthReady(true);
        setAuthError(null);
        midnightSyncedKeyRef.current = null;
        try {
          if (nextUser) {
            localStorage.setItem('sonora_auth_hint', '1');
          } else {
            localStorage.removeItem('sonora_auth_hint');
          }
        } catch {
          // Ignore storage errors
        }
        if (!nextUser) {
          setUsage(null);
          setAiHistory([]);
          setUsageError(null);
          setCountdownMs(0);
        }
      });
    });

    return () => {
      active = false;
      unsubAuth?.();
    };
  }, [firebaseInitTriggered, loadFirebase]);

  useEffect(() => {
    if (!authUser) return;
    let active = true;
    let unsubUsage: (() => void) | undefined;
    let unsubHistory: (() => void) | undefined;

    void syncServerUsage();

    loadFirebase().then((fb) => {
      if (!active) return;
      unsubUsage = fb.subscribeUserUsage(authUser.uid, (snapUsage) => {
        if (!snapUsage) return;
        setUsage((prev) => {
          if (!prev) return snapUsage;
          const keepAutoResetBanner =
            snapUsage.usedCredits === 0 &&
            (snapUsage.wasAutoReset ||
              (prev.wasAutoReset && prev.periodKey === snapUsage.periodKey));
          return {
            ...snapUsage,
            wasAutoReset: keepAutoResetBanner,
          };
        });
      });

      unsubHistory = fb.subscribeAiHistory(authUser.uid, (records) => {
        setAiHistory(records);
      });
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncServerUsage();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      unsubUsage?.();
      unsubHistory?.();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authUser, syncServerUsage, loadFirebase]);

  // Live 1-second countdown + automatic midnight DB sync without refresh or logout
  useEffect(() => {
    if (!authUser || !usage) {
      setCountdownMs(0);
      return;
    }

    const tick = () => {
      const serverNowEstimate = Date.now() + clockOffsetRef.current;
      const diff = Math.max(0, usage.nextResetAtMs - serverNowEstimate);
      setCountdownMs(diff);

      if (diff <= 0 && midnightSyncedKeyRef.current !== usage.periodKey) {
        midnightSyncedKeyRef.current = usage.periodKey;
        void syncServerUsage();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [authUser, usage, syncServerUsage]);

  const handleSignIn = useCallback(async () => {
    setFirebaseInitTriggered(true);
    setAuthBusy(true);
    setAuthError(null);
    try {
      const fb = await loadFirebase();
      await fb.signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  }, [loadFirebase]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      const fb = await loadFirebase();
      await fb.signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, [loadFirebase]);

  const handleGenerateAi = useCallback(
    async (mode: AiGenerationMode, prompt: string): Promise<AiGenerationRecord | null> => {
      const fb = await loadFirebase();
      const token = await fb.getFreshIdToken();
      if (!token) {
        throw new Error('Please sign in with Google to generate.');
      }
      try {
        const res = await aiStudioApi.generate(token, { mode, prompt });
        clockOffsetRef.current = res.usage.serverNowMs - Date.now();
        setUsage(res.usage);
        setAiHistory((prev) => {
          const filtered = prev.filter((item) => item.id !== res.generation.id);
          return [res.generation, ...filtered];
        });
        return res.generation;
      } catch (err) {
        const maybeUsage = (err as { usage?: UsageStatus })?.usage;
        if (maybeUsage) {
          clockOffsetRef.current = maybeUsage.serverNowMs - Date.now();
          setUsage(maybeUsage);
        }
        throw err;
      }
    },
    [loadFirebase]
  );

  const handleDeleteAiHistory = useCallback(
    async (id: string) => {
      const fb = await loadFirebase();
      await fb.deleteAiGenerationDoc(id);
    },
    [loadFirebase]
  );

  // Persistent User Library State
  const [likedTracks, setLikedTracks] = useState<TrackItem[]>(() => libraryStorage.getLikedTracks());
  const [recentTracks, setRecentTracks] = useState<TrackItem[]>(() => libraryStorage.getRecentTracks());
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>(() => libraryStorage.getPlaylists());

  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);

  const toggleLike = useCallback((track: TrackItem) => {
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
      libraryStorage.saveLikedTracks(next);
      return next;
    });
  }, []);

  const recordRecent = useCallback((track: TrackItem) => {
    setRecentTracks((prev) => {
      const next = [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 50);
      libraryStorage.saveRecentTracks(next);
      return next;
    });
  }, []);

  // Playlist Modal & Mutations
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<TrackItem | null>(null);

  const handleCreatePlaylist = useCallback(
    (name: string, description: string, coverUrl: string, initialTrack: TrackItem | null) => {
      const newPl: UserPlaylist = {
        id: `pl_${Date.now()}`,
        name,
        description,
        coverUrl,
        createdAt: new Date().toISOString(),
        tracks: initialTrack ? [initialTrack] : [],
      };
      setUserPlaylists((prev) => {
        const next = [newPl, ...prev];
        libraryStorage.savePlaylists(next);
        return next;
      });
    },
    []
  );

  const handleAddToPlaylist = useCallback((playlistId: string, track: TrackItem) => {
    setUserPlaylists((prev) => {
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        return { ...pl, tracks: [...pl.tracks, track] };
      });
      libraryStorage.savePlaylists(next);
      return next;
    });
  }, []);

  const handleRemoveFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setUserPlaylists((prev) => {
      const next = prev.map((pl) =>
        pl.id === playlistId ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) } : pl
      );
      libraryStorage.savePlaylists(next);
      return next;
    });
  }, []);

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setUserPlaylists((prev) => {
        const next = prev.filter((pl) => pl.id !== playlistId);
        libraryStorage.savePlaylists(next);
        return next;
      });
      navigate({ view: 'library', tab: 'playlists' });
    },
    [navigate]
  );

  // Player & Queue State
  const initialPrefs = useMemo(() => libraryStorage.getPrefs(), []);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolume] = useState(initialPrefs.volume);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(initialPrefs.shuffle);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>(initialPrefs.repeat);
  const [seekRequest, setSeekRequest] = useState<{ seconds: number; nonce: number } | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [queuePanelOpen, setQueuePanelOpen] = useState(false);
  const [activePanelTab, setActivePanelTab] = useState<'queue' | 'lyrics'>('queue');

  const [lyricsData, setLyricsData] = useState<LyricsResponse | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Sleep Timer State
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  useEffect(() => {
    libraryStorage.savePrefs({ volume, shuffle, repeat });
  }, [volume, shuffle, repeat]);

  // Countdown tick for sleep timer
  useEffect(() => {
    if (sleepEndAt === null) {
      setSleepRemainingSec(null);
      return;
    }

    const updateCountdown = () => {
      const diffSec = Math.ceil((sleepEndAt - Date.now()) / 1000);
      if (diffSec <= 0) {
        setSleepEndAt(null);
        setSleepRemainingSec(null);
        setSleepEndOfTrack(false);
        setIsPlaying(false);
      } else {
        setSleepRemainingSec(diffSec);
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [sleepEndAt]);

  const handleSetSleepTimer = useCallback((minutes: number) => {
    const safeMinutes = Math.max(1, Math.min(480, minutes));
    setSleepEndOfTrack(false);
    setSleepEndAt(Date.now() + safeMinutes * 60 * 1000);
    setSleepRemainingSec(safeMinutes * 60);
  }, []);

  const handleToggleSleepEndOfTrack = useCallback(() => {
    setSleepEndAt(null);
    setSleepRemainingSec(null);
    setSleepEndOfTrack((prev) => !prev);
  }, []);

  const handleCancelSleepTimer = useCallback(() => {
    setSleepEndAt(null);
    setSleepRemainingSec(null);
    setSleepEndOfTrack(false);
  }, []);

  // Fetch lyrics whenever current track changes & lyrics tab or Now Playing view requests it
  const lastLyricsIdRef = useRef<string | null>(null);
  const fetchLyricsForCurrent = useCallback(() => {
    if (!currentTrack) return;
    if (lastLyricsIdRef.current === currentTrack.id) return;
    lastLyricsIdRef.current = currentTrack.id;
    setLyricsLoading(true);
    ytMusicApi
      .getLyrics(currentTrack.id)
      .then((res) => setLyricsData(res))
      .catch(() => setLyricsData({ videoId: currentTrack.id, lyrics: null }))
      .finally(() => setLyricsLoading(false));
  }, [currentTrack]);

  useEffect(() => {
    if (!currentTrack) {
      setLyricsData(null);
      return;
    }
    if (queuePanelOpen && activePanelTab === 'lyrics') {
      fetchLyricsForCurrent();
    }
  }, [currentTrack, queuePanelOpen, activePanelTab, fetchLyricsForCurrent]);

  // Auto-replenish queue for unlimited continuous radio playback
  const replenishingForRef = useRef<string | null>(null);
  useEffect(() => {
    if (queue.length === 0 || queueIndex < 0 || repeat === 'one' || sleepEndOfTrack) return;
    const remaining = queue.length - 1 - queueIndex;
    const seedTrack = queue[queue.length - 1];
    if (remaining <= 2 && seedTrack && replenishingForRef.current !== seedTrack.id) {
      replenishingForRef.current = seedTrack.id;
      ytMusicApi
        .getUpNext(seedTrack.id)
        .then((res) => {
          if (!res.tracks?.length) return;
          setQueue((prev) => {
            const existingIds = new Set(prev.map((t) => t.id));
            const fresh = res.tracks.filter((t) => !existingIds.has(t.id));
            return fresh.length > 0 ? [...prev, ...fresh] : prev;
          });
        })
        .catch(() => {
          // Ignore transient radio fetch error
        });
    }
  }, [queue, queueIndex, repeat, sleepEndOfTrack]);

  // Play track + populate Up Next radio if single track or short list
  const playTrack = useCallback(
    (track: TrackItem, list?: TrackItem[]) => {
      setPlaybackError(null);

      if (currentTrack?.id === track.id) {
        setIsPlaying((p) => !p);
        return;
      }

      recordRecent(track);
      playbackClock.reset(track.durationSeconds || 0);
      setIsPlaying(true);

      if (list && list.length > 0) {
        const foundIdx = list.findIndex((t) => t.id === track.id);
        if (foundIdx >= 0) {
          setQueue(list);
          setQueueIndex(foundIdx);
        } else {
          setQueue([track, ...list]);
          setQueueIndex(0);
        }
      } else {
        setQueue([track]);
        setQueueIndex(0);
        // Fetch live YouTube Music Up Next Radio
        ytMusicApi
          .getUpNext(track.id)
          .then((res) => {
            if (res.tracks && res.tracks.length > 0) {
              const radio = res.tracks.filter((t) => t.id !== track.id);
              setQueue((prev) => {
                if (prev[0]?.id !== track.id) return prev;
                return [track, ...radio];
              });
            }
          })
          .catch(() => {
            // Single track queue fallback
          });
      }
    },
    [currentTrack?.id, recordRecent]
  );
  const playTrackRef = useRef(playTrack);
  playTrackRef.current = playTrack;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    return registerSonoraWebMcpTools({
      onNavigate: (nextRoute) => navigateRef.current(nextRoute),
      onPlayTrack: (track, list) => playTrackRef.current(track, list),
    });
  }, []);

  const handleAddToQueue = useCallback((track: TrackItem) => {
    setQueue((prev) => {
      if (prev.length === 0) {
        setQueueIndex(0);
        setIsPlaying(true);
        return [track];
      }
      return [...prev, track];
    });
  }, []);

  const handleNext = useCallback(() => {
    setPlaybackError(null);
    if (queue.length === 0) return;

    if (repeat === 'one') {
      setSeekRequest({ seconds: 0, nonce: Date.now() });
      setIsPlaying(true);
      return;
    }

    if (shuffle && queue.length > 1) {
      let randomIdx = Math.floor(Math.random() * queue.length);
      if (randomIdx === queueIndex) randomIdx = (queueIndex + 1) % queue.length;
      setQueueIndex(randomIdx);
      recordRecent(queue[randomIdx]);
      setIsPlaying(true);
      return;
    }

    if (queueIndex + 1 < queue.length) {
      const nextIdx = queueIndex + 1;
      setQueueIndex(nextIdx);
      recordRecent(queue[nextIdx]);
      setIsPlaying(true);
    } else if (repeat === 'all') {
      setQueueIndex(0);
      recordRecent(queue[0]);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [queue, queueIndex, repeat, shuffle, recordRecent]);

  const handlePrev = useCallback(() => {
    setPlaybackError(null);
    if (queue.length === 0) return;
    if (playbackClock.get().currentTime > 4) {
      setSeekRequest({ seconds: 0, nonce: Date.now() });
      return;
    }
    if (queueIndex > 0) {
      const prevIdx = queueIndex - 1;
      setQueueIndex(prevIdx);
      recordRecent(queue[prevIdx]);
      setIsPlaying(true);
    } else {
      setSeekRequest({ seconds: 0, nonce: Date.now() });
    }
  }, [queue, queueIndex, recordRecent]);

  const handleOpenCreatePlaylist = useCallback(() => {
    setPlaylistModalTrack(null);
    setPlaylistModalOpen(true);
  }, []);

  const handleCreatePlaylistWithTrack = useCallback((track: TrackItem) => {
    setPlaylistModalTrack(track);
    setPlaylistModalOpen(true);
  }, []);

  const handlePlaySingleTrack = useCallback(
    (track: TrackItem) => {
      playTrack(track);
    },
    [playTrack]
  );

  const handleSelectMood = useCallback(
    (mood?: MoodCategory) => {
      navigate({ view: 'moods', selectedMood: mood });
    },
    [navigate]
  );

  const handleSelectLibraryTab = useCallback(
    (tab: 'liked' | 'playlists' | 'recent', playlistId?: string) => {
      navigate({ view: 'library', tab, playlistId });
    },
    [navigate]
  );

  const handleSearchFilterChange = useCallback(
    (filter: SearchFilterType) => {
      if (route.view === 'search') {
        navigate({ view: 'search', query: route.query, filter });
      }
    },
    [navigate, route]
  );

  const handleSearchSubmit = useCallback(
    (query: string) => {
      navigate({ view: 'search', query, filter: 'all' });
    },
    [navigate]
  );

  const handleToggleQueueDrawer = useCallback(() => {
    if (queuePanelOpen && activePanelTab === 'queue') {
      setQueuePanelOpen(false);
    } else {
      setActivePanelTab('queue');
      setQueuePanelOpen(true);
    }
  }, [queuePanelOpen, activePanelTab]);

  const handleTogglePlay = useCallback(() => setIsPlaying((p) => !p), []);
  const handleSeek = useCallback((sec: number) => {
    playbackClock.set(sec, playbackClock.get().duration);
    setSeekRequest({ seconds: sec, nonce: Date.now() });
  }, []);
  const handleVolumeChange = useCallback(
    (v: number) => {
      setVolume(v);
      if (v > 0 && muted) setMuted(false);
    },
    [muted]
  );
  const handleToggleMute = useCallback(() => setMuted((m) => !m), []);
  const handleToggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const handleCycleRepeat = useCallback(
    () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    []
  );
  const handleToggleVideo = useCallback(() => setShowVideo((v) => !v), []);
  const handleOpenPanelTab = useCallback(
    (tab: 'queue' | 'lyrics') => {
      if (queuePanelOpen && activePanelTab === tab) {
        setQueuePanelOpen(false);
      } else {
        setActivePanelTab(tab);
        setQueuePanelOpen(true);
      }
    },
    [queuePanelOpen, activePanelTab]
  );
  const handleOpenNowPlaying = useCallback(() => {
    if (currentTrack) setNowPlayingOpen(true);
  }, [currentTrack]);

  const fallbackTriedRef = useRef<Set<string>>(new Set());

  const handlePlaybackError = useCallback(
    (code: number) => {
      if (!currentTrack) {
        setIsPlaying(false);
        setIsBuffering(false);
        return;
      }

      const failedId = currentTrack.id;
      if (!fallbackTriedRef.current.has(failedId)) {
        fallbackTriedRef.current.add(failedId);
        const primaryArtist = currentTrack.artists[0]?.name || '';
        setPlaybackError('Finding playable audio stream...');

        ytMusicApi
          .getFallback(currentTrack.title, primaryArtist, failedId)
          .then((res) => {
            const replacement = res.tracks?.find((t) => !fallbackTriedRef.current.has(t.id));
            if (replacement) {
              setPlaybackError(null);
              setQueue((prev) =>
                prev.map((item, idx) =>
                  idx === queueIndex
                    ? { ...currentTrack, id: replacement.id, duration: replacement.duration || currentTrack.duration }
                    : item
                )
              );
              setIsPlaying(true);
            } else {
              setPlaybackError(
                code === 101 || code === 150
                  ? 'This recording blocks embedded playback.'
                  : 'Track unavailable to stream here.'
              );
              setIsPlaying(false);
              setIsBuffering(false);
            }
          })
          .catch(() => {
            setPlaybackError('Track unavailable to stream here.');
            setIsPlaying(false);
            setIsBuffering(false);
          });
        return;
      }

      setPlaybackError(
        code === 101 || code === 150
          ? 'This recording blocks embedded playback.'
          : 'Track unavailable to stream here.'
      );
      setIsPlaying(false);
      setIsBuffering(false);
    },
    [currentTrack, queueIndex]
  );

  const pageTitle = useMemo(() => {
    switch (route.view) {
      case 'home':
        return 'Home';
      case 'explore':
        return 'Explore';
      case 'charts':
        return 'Trending Charts';
      case 'songs':
        return 'Songs';
      case 'albums':
        return 'Albums';
      case 'artists':
        return 'Artists';
      case 'playlists':
        return route.selectedMood ? route.selectedMood.title : 'Playlists';
      case 'moods':
        return route.selectedMood ? route.selectedMood.title : 'Moods & Genres';
      case 'library':
        return 'Library';
      case 'search':
        return `Search: ${route.query}`;
      case 'song':
        return 'Song';
      case 'album':
        return 'Album';
      case 'playlist':
        return 'Playlist';
      case 'artist':
        return 'Artist';
      case 'ai-studio':
        return 'AI Studio';
    }
  }, [route]);

  const mainScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
    const currentPath = pathnameFromRoute(route) || '/';

    if (route.view === 'song' || route.view === 'album' || route.view === 'artist' || route.view === 'playlist') {
      applyClientSeo({
        title: `${pageTitle} | ZYVCRAMusic`,
        description: 'Explore music on ZYVCRAMusic. Search songs, discover albums and artists, create playlists and enjoy your favorite music.',
        canonicalPath: currentPath,
        schema: buildHomeGraph(),
      });
      return;
    }

    const homeTracks =
      homeData?.sections.flatMap((s) => s.tracks || []).slice(0, 12) || [];
    const homeCards =
      homeData?.sections.flatMap((s) => s.cards || []) || [];
    const albumCards = [
      ...(exploreData?.newReleases || []),
      ...homeCards.filter((c) => c.itemType === 'album'),
    ].slice(0, 12);
    const playlistCards = homeCards.filter((c) => c.itemType === 'playlist').slice(0, 12);
    const trendingTracks = (exploreData?.trending || homeTracks).slice(0, 12);

    const trackToSchemaItem = (t: TrackItem) => ({
      type: 'MusicRecording' as const,
      name: t.title,
      url: `${SITE_URL}/song/${encodeURIComponent(t.id)}`,
      image: t.thumbnail,
    });

    const seoByView: Record<
      Exclude<ViewRoute['view'], 'song' | 'album' | 'artist' | 'playlist'>,
      { title: string; description: string; ogDescription?: string; robots?: string; schema: Record<string, unknown> | null }
    > = {
      home: {
        title: 'ZYVCRAMusic - Discover and Listen to Music',
        description:
          'Explore music on ZYVCRAMusic. Search songs, discover albums and artists, create playlists and enjoy your favorite music.',
        ogDescription: 'Discover songs, albums, artists and playlists on ZYVCRAMusic.',
        schema: buildHomeGraph(),
      },
      songs: {
        title: 'Songs - Listen to Top Tracks | ZYVCRAMusic',
        description:
          'Stream trending songs and popular music tracks on ZYVCRAMusic. Listen instantly and build your playlists.',
        schema: buildCollectionPageGraph({
          name: 'Songs on ZYVCRAMusic',
          description: 'Stream trending songs and popular music tracks on ZYVCRAMusic. Listen instantly and build your playlists.',
          path: '/songs',
          items: homeTracks.map(trackToSchemaItem),
        }),
      },
      albums: {
        title: 'Albums - Discover New Music Releases | ZYVCRAMusic',
        description:
          'Browse new album releases, singles, and complete tracklists on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Albums on ZYVCRAMusic',
          description: 'Browse new album releases, singles, and complete tracklists on ZYVCRAMusic.',
          path: '/albums',
          items: albumCards.map(mediaCardToSchemaItem),
        }),
      },
      artists: {
        title: 'Artists - Explore Top Musicians | ZYVCRAMusic',
        description:
          'Discover popular artists, top songs, albums, and discographies on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Artists on ZYVCRAMusic',
          description: 'Discover popular artists, top songs, albums, and discographies on ZYVCRAMusic.',
          path: '/artists',
        }),
      },
      playlists: {
        title: 'Playlists - Curated Moods & Mixes | ZYVCRAMusic',
        description:
          'Explore curated playlists, moods, workout mixes, and radio stations on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Playlists on ZYVCRAMusic',
          description: 'Explore curated playlists, moods, workout mixes, and radio stations on ZYVCRAMusic.',
          path: '/playlists',
          items: playlistCards.map(mediaCardToSchemaItem),
        }),
      },
      explore: {
        title: 'Explore Music, Albums & Genres | ZYVCRAMusic',
        description:
          'Explore new music releases, trending tracks, featured genres, and curated playlists on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Explore Music on ZYVCRAMusic',
          description: 'Explore new music releases, trending tracks, featured genres, and curated playlists on ZYVCRAMusic.',
          path: '/explore',
          items: (exploreData?.newReleases || []).slice(0, 12).map(mediaCardToSchemaItem),
        }),
      },
      charts: {
        title: 'Trending Music Charts & Top Songs | ZYVCRAMusic',
        description:
          'Listen to the latest top charts, viral songs, and trending music videos worldwide on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Trending Music Charts on ZYVCRAMusic',
          description: 'Listen to the latest top charts, viral songs, and trending music videos worldwide on ZYVCRAMusic.',
          path: '/charts',
          items: trendingTracks.map(trackToSchemaItem),
        }),
      },
      moods: {
        title: 'Moods, Genres & Curated Radio Mixes | ZYVCRAMusic',
        description:
          'Browse mood playlists, workout beats, chill vibes, phonk, lo-fi, and music genres on ZYVCRAMusic.',
        schema: buildCollectionPageGraph({
          name: 'Moods & Genres on ZYVCRAMusic',
          description: 'Browse mood playlists, workout beats, chill vibes, phonk, lo-fi, and music genres on ZYVCRAMusic.',
          path: '/moods',
        }),
      },
      'ai-studio': {
        title: 'AI Music Studio & Lyrics Generator | ZYVCRAMusic',
        description:
          'Create playlists, lyrics, and song concepts with daily credits in the ZYVCRAMusic AI Studio.',
        schema: buildHomeGraph(),
      },
      library: {
        title: 'Your Music Library | ZYVCRAMusic',
        description: 'Access your liked songs, listening history, and custom playlists on ZYVCRAMusic.',
        robots: 'noindex, follow',
        schema: null,
      },
      search: {
        title: `${pageTitle} | ZYVCRAMusic`,
        description: 'Search songs, albums, artists, and playlists on ZYVCRAMusic.',
        robots: 'noindex, follow',
        schema: null,
      },
    };

    const cfg = seoByView[route.view];
    applyClientSeo({
      title: cfg.title,
      description: cfg.description,
      ogDescription: cfg.ogDescription,
      canonicalPath: currentPath,
      robots: cfg.robots || 'index, follow',
      schema: cfg.schema,
    });
  }, [route, pageTitle, homeData, exploreData]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0B0E] text-[#F4F4F6]">
      <div className="flex-1 min-h-0 flex">
        <Sidebar
          route={route}
          onNavigate={navigate}
          userPlaylists={userPlaylists}
          likedCount={likedTracks.length}
          recentCount={recentTracks.length}
          usage={usage}
          userDisplayName={authUser?.displayName || null}
          onOpenCreatePlaylist={handleOpenCreatePlaylist}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopBar
            pageTitle={pageTitle}
            canGoBack={historyIndex > 0}
            onGoBack={goBack}
            searchQuery={route.view === 'search' ? route.query : ''}
            onSearchSubmit={handleSearchSubmit}
            mobileNavOpen={mobileNavOpen}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            queueOpen={queuePanelOpen}
            onToggleQueue={handleToggleQueueDrawer}
            queueCount={Math.max(0, queue.length - Math.max(0, queueIndex + 1))}
          />

          <div className="flex-1 min-h-0 flex">
            <main
              id="main-content"
              tabIndex={-1}
              ref={mainScrollRef}
              className="flex-1 min-w-0 overflow-y-auto px-4 md:px-8 pt-6"
            >
              <div className="max-w-[1280px] mx-auto">
                {route.view === 'home' && (
                  <HomeView
                    data={homeData}
                    loading={homeLoading}
                    error={homeError}
                    onRetry={retryHome}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    userPlaylists={userPlaylists}
                    onPlayTrack={playTrack}
                    onToggleLike={toggleLike}
                    onAddToQueue={handleAddToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onNavigate={navigate}
                  />
                )}

                {route.view !== 'home' && (
                  <Suspense fallback={<ViewFallback />}>
                    {(route.view === 'explore' || route.view === 'albums') && (
                      <ExploreView
                        data={exploreData}
                        loading={exploreLoading}
                        error={exploreError}
                        onRetry={retryExplore}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        userPlaylists={userPlaylists}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                        onSelectMood={handleSelectMood}
                      />
                    )}

                    {(route.view === 'charts' || route.view === 'songs') && (
                      <ChartsView
                        data={exploreData}
                        loading={exploreLoading}
                        error={exploreError}
                        onRetry={retryExplore}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        userPlaylists={userPlaylists}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                      />
                    )}

                    {route.view === 'artists' && <ArtistsView onNavigate={navigate} />}

                    {(route.view === 'moods' || route.view === 'playlists') && (
                      <MoodsView
                        moods={exploreData?.moods || []}
                        selectedMood={route.selectedMood}
                        onSelectMood={handleSelectMood}
                        onNavigate={navigate}
                        onPlayTrack={handlePlaySingleTrack}
                      />
                    )}

                    {route.view === 'song' && (
                      <SongView
                        id={route.id}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        userPlaylists={userPlaylists}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                      />
                    )}

                    {route.view === 'search' && (
                      <SearchView
                        query={route.query}
                        filter={route.filter}
                        onFilterChange={handleSearchFilterChange}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        userPlaylists={userPlaylists}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                      />
                    )}

                    {(route.view === 'album' || route.view === 'playlist' || route.view === 'artist') && (
                      <DetailView
                        mode={route.view}
                        id={route.id}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        userPlaylists={userPlaylists}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                      />
                    )}

                    {route.view === 'library' && (
                      <LibraryView
                        tab={route.tab || 'liked'}
                        selectedPlaylistId={route.playlistId}
                        likedTracks={likedTracks}
                        recentTracks={recentTracks}
                        userPlaylists={userPlaylists}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                        likedIds={likedIds}
                        onSelectTab={handleSelectLibraryTab}
                        onPlayTrack={playTrack}
                        onToggleLike={toggleLike}
                        onAddToQueue={handleAddToQueue}
                        onAddToPlaylist={handleAddToPlaylist}
                        onRemoveFromPlaylist={handleRemoveFromPlaylist}
                        onDeletePlaylist={handleDeletePlaylist}
                        onOpenCreatePlaylist={handleOpenCreatePlaylist}
                        onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                        onNavigate={navigate}
                      />
                    )}

                    {route.view === 'ai-studio' && (
                      <AiStudioView
                        user={authUser}
                        authReady={authReady}
                        authBusy={authBusy}
                        authError={authError}
                        onSignIn={handleSignIn}
                        onSignOut={handleSignOut}
                        usage={usage}
                        usageLoading={usageLoading}
                        usageError={usageError}
                        countdownMs={countdownMs}
                        history={aiHistory}
                        onGenerate={handleGenerateAi}
                        onDeleteHistory={handleDeleteAiHistory}
                        onNavigate={navigate}
                      />
                    )}
                  </Suspense>
                )}
              </div>
            </main>

            {queuePanelOpen && (
              <Suspense fallback={null}>
                <QueuePanel
                  open={queuePanelOpen}
                  activeTab={activePanelTab}
                  onTabChange={setActivePanelTab}
                  onClose={() => setQueuePanelOpen(false)}
                  currentTrack={currentTrack}
                  queue={queue}
                  queueIndex={queueIndex}
                  onPlayFromQueue={(idx) => {
                    setQueueIndex(idx);
                    recordRecent(queue[idx]);
                    setIsPlaying(true);
                  }}
                  onRemoveFromQueue={(idx) => {
                    setQueue((prev) => prev.filter((_, i) => i !== idx));
                    if (idx < queueIndex) setQueueIndex((i) => i - 1);
                  }}
                  onClearUpcoming={() => {
                    setQueue((prev) => (queueIndex >= 0 ? prev.slice(0, queueIndex + 1) : []));
                  }}
                  lyricsData={lyricsData}
                  lyricsLoading={lyricsLoading}
                />
              </Suspense>
            )}
          </div>
        </div>
      </div>

      <YouTubeAudioEngine
        videoId={currentTrack?.id || null}
        isPlaying={isPlaying}
        volume={volume}
        muted={muted}
        seekRequest={seekRequest}
        showVideoFrame={showVideo}
        onCloseVideoFrame={() => setShowVideo(false)}
        onProgress={(cur, dur) => {
          playbackClock.set(cur, dur);
        }}
        onPlaybackStateChange={(playing, buffering) => {
          setIsPlaying(playing);
          setIsBuffering(buffering);
        }}
        onEnded={() => {
          if (sleepEndOfTrack) {
            setSleepEndOfTrack(false);
            setIsPlaying(false);
          } else {
            handleNext();
          }
        }}
        onPlaybackError={handlePlaybackError}
        trackTitle={currentTrack?.title}
      />

      <PlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
        showVideo={showVideo}
        queueOpen={queuePanelOpen}
        activePanelTab={activePanelTab}
        playbackError={playbackError}
        sleepRemainingSec={sleepRemainingSec}
        sleepEndOfTrack={sleepEndOfTrack}
        onSetSleepTimer={handleSetSleepTimer}
        onToggleSleepEndOfTrack={handleToggleSleepEndOfTrack}
        onCancelSleepTimer={handleCancelSleepTimer}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onToggleMute={handleToggleMute}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onToggleLike={toggleLike}
        onToggleVideo={handleToggleVideo}
        onOpenPanelTab={handleOpenPanelTab}
        onOpenNowPlaying={handleOpenNowPlaying}
        onNavigate={navigate}
      />

      {nowPlayingOpen && (
        <Suspense fallback={null}>
          <NowPlayingView
            open={nowPlayingOpen}
            track={currentTrack}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            volume={volume}
            muted={muted}
            shuffle={shuffle}
            repeat={repeat}
            isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
            showVideo={showVideo}
            sleepRemainingSec={sleepRemainingSec}
            sleepEndOfTrack={sleepEndOfTrack}
            queue={queue}
            queueIndex={queueIndex}
            lyricsData={lyricsData}
            lyricsLoading={lyricsLoading}
            onClose={() => setNowPlayingOpen(false)}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={handleSeek}
            onVolumeChange={handleVolumeChange}
            onToggleMute={handleToggleMute}
            onToggleShuffle={handleToggleShuffle}
            onCycleRepeat={handleCycleRepeat}
            onToggleLike={toggleLike}
            onToggleVideo={handleToggleVideo}
            onSetSleepTimer={handleSetSleepTimer}
            onToggleSleepEndOfTrack={handleToggleSleepEndOfTrack}
            onCancelSleepTimer={handleCancelSleepTimer}
            onPlayFromQueue={(idx) => {
              setQueueIndex(idx);
              recordRecent(queue[idx]);
              setIsPlaying(true);
            }}
            onRequestLyrics={fetchLyricsForCurrent}
            onNavigate={navigate}
          />
        </Suspense>
      )}

      {playlistModalOpen && (
        <Suspense fallback={null}>
          <CreatePlaylistModal
            open={playlistModalOpen}
            initialTrack={playlistModalTrack}
            onClose={() => setPlaylistModalOpen(false)}
            onCreate={handleCreatePlaylist}
          />
        </Suspense>
      )}
    </div>
  );
}
