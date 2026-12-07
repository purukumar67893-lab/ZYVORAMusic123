import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { ytMusicApi } from '../lib/api';
import type {
  GenreFeedResponse,
  HomeFeedResponse,
  TrackItem,
  UserPlaylist,
  ViewRoute,
} from '../types/music';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';

interface HomeViewProps {
  data: HomeFeedResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  currentTrack: TrackItem | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  userPlaylists: UserPlaylist[];
  onPlayTrack: (track: TrackItem, queue?: TrackItem[]) => void;
  onToggleLike: (track: TrackItem) => void;
  onAddToQueue: (track: TrackItem) => void;
  onAddToPlaylist: (playlistId: string, track: TrackItem) => void;
  onCreatePlaylistWithTrack: (track: TrackItem) => void;
  onNavigate: (route: ViewRoute) => void;
}

const GENRE_TABS: Array<{ slug: string; label: string }> = [
  { slug: 'for-you', label: 'For You' },
  { slug: 'phonk', label: 'Phonk & Drift' },
  { slug: 'hip-hop', label: 'Hip-Hop' },
  { slug: 'electronic', label: 'Electronic' },
  { slug: 'pop', label: 'Pop' },
  { slug: 'lofi', label: 'Lo-Fi' },
  { slug: 'workout', label: 'Workout' },
  { slug: 'desi', label: 'Bollywood & Desi' },
  { slug: 'rock', label: 'Rock' },
  { slug: 'rnb', label: 'R&B' },
];

export function HomeView({
  data,
  loading,
  error,
  onRetry,
  currentTrack,
  isPlaying,
  likedIds,
  userPlaylists,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  onNavigate,
}: HomeViewProps) {
  const [selectedGenre, setSelectedGenre] = useState<string>('for-you');
  const [genreFeed, setGenreFeed] = useState<GenreFeedResponse | null>(null);
  const [genreLoading, setGenreLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (selectedGenre === 'for-you') {
      setGenreFeed(null);
      return;
    }

    let cancelled = false;
    setGenreLoading(true);
    ytMusicApi
      .getGenre(selectedGenre)
      .then((res) => {
        if (!cancelled) setGenreFeed(res);
      })
      .catch(() => {
        if (!cancelled) setGenreFeed(null);
      })
      .finally(() => {
        if (!cancelled) setGenreLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGenre]);

  const handleLoadMoreGenre = async () => {
    if (!genreFeed?.nextToken || loadingMore) return;
    setLoadingMore(true);
    try {
      const more = await ytMusicApi.searchMore(genreFeed.nextToken, 'song');
      setGenreFeed((prev) => {
        if (!prev) return prev;
        const existingIds = new Set(prev.tracks.map((t) => t.id));
        const fresh = more.tracks.filter((t) => !existingIds.has(t.id));
        return {
          ...prev,
          tracks: [...prev.tracks, ...fresh],
          nextToken: more.nextToken,
        };
      });
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="flex items-center gap-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-9 w-24 rounded-lg bg-[#141418]" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded-lg bg-[#141418]" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="aspect-[3/4] rounded-xl bg-[#141418]" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="py-20 text-center space-y-4">
        <h1 className="font-display text-xl font-semibold text-zinc-200">Unable to reach Sonora</h1>
        <p className="text-sm text-zinc-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D81B43] text-white text-sm font-medium hover:bg-[#BE123C]"
        >
          <RefreshCw aria-hidden="true" className="w-4 h-4" />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  const sections = data?.sections || [];

  return (
    <div className="space-y-8 pb-8">
      <h1 className="sr-only">Sonora - Discover and Listen to Music</h1>

      {/* Interactive Genre & Phonk Filter Bar */}
      <div
        role="region"
        aria-label="Filter music by genre"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {GENRE_TABS.map((tab) => {
          const active = selectedGenre === tab.slug;
          return (
            <button
              key={tab.slug}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedGenre(tab.slug)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-white text-black border-white'
                  : 'bg-[#141418] text-zinc-300 border-white/[0.08] hover:text-white hover:bg-[#1B1B22]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Selected Genre View (e.g. Phonk & Drift, Hip-Hop, Electronic, etc.) */}
      {selectedGenre !== 'for-you' ? (
        genreLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-7 w-48 bg-[#141418] rounded" />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="h-14 rounded-lg bg-[#141418]" />
              ))}
            </div>
          </div>
        ) : genreFeed ? (
          <div className="space-y-10">
            {genreFeed.tracks.length > 0 && (
              <section aria-labelledby="section-genre-tracks" className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 id="section-genre-tracks" className="font-display text-xl font-semibold text-white">
                      {genreFeed.title} Tracks
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Live songs from Sonora · Auto-queues endless radio
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(genreFeed.tracks[0], genreFeed.tracks)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] transition-colors whitespace-nowrap"
                  >
                    Play All
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-1">
                  {genreFeed.tracks.map((track, idx) => (
                    <TrackRow
                      key={`${track.id}-${idx}`}
                      track={track}
                      index={idx}
                      isCurrent={currentTrack?.id === track.id}
                      isPlaying={isPlaying}
                      isLiked={likedIds.has(track.id)}
                      userPlaylists={userPlaylists}
                      onPlay={(t) => onPlayTrack(t, genreFeed.tracks)}
                      onToggleLike={onToggleLike}
                      onAddToQueue={onAddToQueue}
                      onAddToPlaylist={onAddToPlaylist}
                      onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
                      onNavigate={onNavigate}
                      showAlbum={false}
                    />
                  ))}
                </div>

                {genreFeed.nextToken && (
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={handleLoadMoreGenre}
                      className="h-10 px-5 rounded-lg bg-[#141418] border border-white/[0.1] hover:bg-[#1B1B22] text-xs font-medium text-zinc-200 inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {loadingMore && <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />}
                      <span>{loadingMore ? 'Loading more songs...' : 'Load More Songs'}</span>
                    </button>
                  </div>
                )}
              </section>
            )}

            {genreFeed.playlists.length > 0 && (
              <section aria-labelledby="section-genre-playlists" className="space-y-4">
                <h2 id="section-genre-playlists" className="font-display text-xl font-semibold text-white">
                  {genreFeed.title} Playlists
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {genreFeed.playlists.slice(0, 10).map((card) => (
                    <MediaCard key={card.id} item={card} onNavigate={onNavigate} />
                  ))}
                </div>
              </section>
            )}

            {genreFeed.albums.length > 0 && (
              <section aria-labelledby="section-genre-albums" className="space-y-4">
                <h2 id="section-genre-albums" className="font-display text-xl font-semibold text-white">
                  {genreFeed.title} Albums
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {genreFeed.albums.slice(0, 10).map((card) => (
                    <MediaCard key={card.id} item={card} onNavigate={onNavigate} />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : null
      ) : (
        /* Default For You Feed (including Phonk & Drift Beats + Quick Picks + Releases + Trending) */
        sections.map((section, idx) => {
          if (section.kind === 'tracks' && section.tracks && section.tracks.length > 0) {
            const isQuickPicks = idx === 0;
            const displayTracks = isQuickPicks ? section.tracks.slice(0, 12) : section.tracks.slice(0, 14);

            const headingId = `section-home-${idx}`;
            return (
              <section key={`${section.title}-${idx}`} aria-labelledby={headingId} className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 id={headingId} className="font-display text-xl font-semibold text-white">
                      {section.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {isQuickPicks ? 'Start endless radio from any song' : 'Live from Sonora'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayTrack(displayTracks[0], displayTracks)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] transition-colors whitespace-nowrap"
                  >
                    Play All
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-1">
                  {displayTracks.map((track, trackIdx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      isCurrent={currentTrack?.id === track.id}
                      isPlaying={isPlaying}
                      isLiked={likedIds.has(track.id)}
                      userPlaylists={userPlaylists}
                      onPlay={(t) => onPlayTrack(t, section.tracks)}
                      onToggleLike={onToggleLike}
                      onAddToQueue={onAddToQueue}
                      onAddToPlaylist={onAddToPlaylist}
                      onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
                      onNavigate={onNavigate}
                      showAlbum={false}
                      priority={idx === 0 && trackIdx < 4}
                    />
                  ))}
                </div>
              </section>
            );
          }

          if (section.kind === 'cards' && section.cards && section.cards.length > 0) {
            const headingId = `section-home-${idx}`;
            return (
              <section key={`${section.title}-${idx}`} aria-labelledby={headingId} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 id={headingId} className="font-display text-xl font-semibold text-white">
                    {section.title}
                  </h2>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {section.cards.slice(0, 10).map((card, cardIdx) => (
                    <MediaCard
                      key={card.id}
                      item={card}
                      onNavigate={onNavigate}
                      onPlayTrack={(t) => onPlayTrack(t)}
                      priority={idx <= 1 && cardIdx < 3}
                    />
                  ))}
                </div>
              </section>
            );
          }

          return null;
        })
      )}
    </div>
  );
}
