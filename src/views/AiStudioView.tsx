import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Disc3,
  FileText,
  History,
  ListMusic,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  FIXED_DAILY_AI_LIMIT,
  formatCountdownHms,
  formatResetTimestamp,
} from '../lib/dailyReset';
import type {
  AiGenerationMode,
  AiGenerationRecord,
  UsageStatus,
  ViewRoute,
} from '../types/music';

interface AiStudioViewProps {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  usage: UsageStatus | null;
  usageLoading: boolean;
  usageError: string | null;
  countdownMs: number;
  history: AiGenerationRecord[];
  onGenerate: (mode: AiGenerationMode, prompt: string) => Promise<AiGenerationRecord | null>;
  onDeleteHistory: (id: string) => Promise<void>;
  onNavigate: (route: ViewRoute) => void;
}

const MODE_CONFIG: Array<{
  id: AiGenerationMode;
  label: string;
  placeholder: string;
  icon: typeof ListMusic;
  presets: string[];
}> = [
  {
    id: 'playlist',
    label: 'Playlist Curator',
    placeholder: 'e.g. Late-night highway phonk and dark synthwave build-up at 130 BPM...',
    icon: ListMusic,
    presets: [
      'Midnight Tokyo drift phonk & bass-heavy electronics',
      'Rainy evening acoustic neo-soul for deep focus',
      'High-energy gym PR trap and hardstyle warm-up',
    ],
  },
  {
    id: 'lyrics',
    label: 'Lyric Studio',
    placeholder: 'e.g. Write a moody R&B chorus and two verses about chasing neon city lights...',
    icon: FileText,
    presets: [
      'Moody synth-pop verse and chorus about midnight radio signals',
      'Melodic drill hook about overcoming winter setbacks',
      'Dreamy indie chorus set on a coastal train at dawn',
    ],
  },
  {
    id: 'insight',
    label: 'Track Insight',
    placeholder: 'e.g. Break down the production texture, bass design, and mood of Brazilian Phonk...',
    icon: Disc3,
    presets: [
      'Analyze Brazilian Phonk percussion, cowbell melodies, and distortion',
      'Explain why 80s analog chorus guitars feel nostalgic in modern indie pop',
      'Compare Lo-Fi boom-bap swing vs. modern trap hi-hat pockets',
    ],
  },
];

export function AiStudioView({
  user,
  authReady,
  authBusy,
  authError,
  onSignIn,
  onSignOut,
  usage,
  usageLoading,
  usageError,
  countdownMs,
  history,
  onGenerate,
  onDeleteHistory,
  onNavigate,
}: AiStudioViewProps) {
  const [mode, setMode] = useState<AiGenerationMode>('playlist');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<AiGenerationRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeRecord && history.length > 0) {
      setActiveRecord(history[0]);
    }
  }, [history, activeRecord]);

  const activeModeConfig = useMemo(
    () => MODE_CONFIG.find((m) => m.id === mode) || MODE_CONFIG[0],
    [mode]
  );

  const dailyTotal = usage?.dailyLimit ?? FIXED_DAILY_AI_LIMIT;
  const usedCredits = usage?.usedCredits ?? 0;
  const remainingCredits = usage?.remainingCredits ?? Math.max(0, dailyTotal - usedCredits);
  const usagePercent = dailyTotal > 0 ? Math.min(100, Math.round((usedCredits / dailyTotal) * 100)) : 0;
  const remainingPercent = Math.max(0, 100 - usagePercent);
  const limitReached = Boolean(usage?.limitReached || remainingCredits <= 0);
  const countdownFormatted = formatCountdownHms(countdownMs);
  const nextResetFormatted = usage
    ? formatResetTimestamp(usage.nextResetAtMs, usage.timezone)
    : '12:00 AM';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || generating || limitReached) return;
    setGenError(null);
    setGenerating(true);
    try {
      const record = await onGenerate(mode, trimmed);
      if (record) {
        setActiveRecord(record);
        setPrompt('');
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to complete generation.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteHistory(id);
      if (activeRecord?.id === id) {
        setActiveRecord(history.find((h) => h.id !== id) || null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="py-12 space-y-6 pb-32">
        <div className="h-8 w-56 rounded-lg bg-white/[0.06] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-[#141418] border border-white/[0.08] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-8 pb-32 space-y-6">
        <section
          aria-labelledby="ai-studio-signin-heading"
          className="rounded-2xl bg-[#141418] border border-white/[0.08] p-6 md:p-8 max-w-3xl"
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-[#FF4D6D]">
                <Sparkles aria-hidden="true" className="w-4 h-4" />
                <span>ZYVCRAMusic AI Studio</span>
              </div>
              <h1
                id="ai-studio-signin-heading"
                className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white"
              >
                AI Music Creation &amp; Daily Credit Dashboard
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Sign in with your Google account to unlock {FIXED_DAILY_AI_LIMIT} daily AI generations
                for custom playlist curation, original lyrics, and production breakdowns. Usage is
                tracked securely across devices and restores automatically to 100% every night at
                12:00 AM.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#1C1C22] border border-white/[0.06] p-4">
              <div className="text-xs text-zinc-400">Daily Allowance</div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                {FIXED_DAILY_AI_LIMIT} Credits
              </div>
              <div className="mt-1 text-xs text-zinc-400">Per registered account</div>
            </div>
            <div className="rounded-xl bg-[#1C1C22] border border-white/[0.06] p-4">
              <div className="text-xs text-zinc-400">Automatic Reset</div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                12:00 AM
              </div>
              <div className="mt-1 text-xs text-zinc-400">Resets even while offline</div>
            </div>
            <div className="rounded-xl bg-[#1C1C22] border border-white/[0.06] p-4">
              <div className="text-xs text-zinc-400">Server-Verified</div>
              <div className="mt-1 font-mono text-xl font-semibold text-white">Synced</div>
              <div className="mt-1 text-xs text-zinc-400">Consistent across devices</div>
            </div>
          </div>

          {authError && (
            <div role="alert" className="mt-5 rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-sm text-red-200">
              {authError}
            </div>
          )}

          <div className="mt-6 flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-lg bg-[#D81B43] hover:bg-[#BE123C] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ShieldCheck aria-hidden="true" className="w-4 h-4" />
              <span>{authBusy ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
            </button>
            <span className="text-xs text-zinc-400">
              Unlimited music streaming remains open whether signed in or browsing as a guest.
            </span>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="py-4 pb-32 space-y-6">
      {/* Studio Header */}
      <section
        aria-labelledby="ai-studio-heading"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/[0.08] pb-5"
      >
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-[#FF4D6D]" />
            <span>ZYVCRAMusic AI Studio</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{usage?.timezone || 'America/Los_Angeles'}</span>
          </div>
          <h1 id="ai-studio-heading" className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
            Daily AI Quota &amp; Studio
          </h1>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="text-right">
            <div className="text-sm font-medium text-white">
              {user.displayName || 'ZYVCRAMusic Member'}
            </div>
            <div className="text-xs text-zinc-400">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            disabled={authBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut aria-hidden="true" className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </section>

      {/* Auto-Reset Confirmation or Usage Error */}
      {usage?.wasAutoReset && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-3 flex items-center gap-3 text-sm text-emerald-200"
        >
          <RotateCcw aria-hidden="true" className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            New day started — your daily AI allowance was automatically restored to 100% ({dailyTotal}/{dailyTotal} credits).
          </span>
        </div>
      )}

      {usageError && (
        <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-sm text-red-200">
          {usageError}
        </div>
      )}

      {/* Limit Reached Banner */}
      {limitReached && (
        <div
          role="alert"
          className="rounded-xl bg-[#FF4D6D]/10 border border-[#FF4D6D]/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden="true" className="w-5 h-5 text-[#FF4D6D] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Daily AI Generation Limit Reached ({usedCredits}/{dailyTotal} Used)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-300">
                Additional AI generations are paused for today. Your credits will automatically reset
                to 100% at 12:00 AM ({nextResetFormatted}) without needing to refresh or log out.
              </p>
            </div>
          </div>
          <div className="font-mono text-sm font-semibold text-white tabular-nums shrink-0 bg-[#141418] border border-white/[0.08] rounded-lg px-3 py-2">
            Resets in {countdownFormatted}
          </div>
        </div>
      )}

      {/* 4-Metric Live Dashboard Grid */}
      <section aria-label="Daily usage metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-5">
          <div className="text-xs font-medium text-zinc-400">Daily Total Credits</div>
          <div className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
            {usageLoading && !usage ? '—' : dailyTotal}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">Fixed 24-hour allowance</div>
        </div>

        <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-5">
          <div className="text-xs font-medium text-zinc-400">Used Credits</div>
          <div className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
            {usageLoading && !usage ? '—' : usedCredits}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            Lifetime total: {usage?.totalLifetimeGenerations ?? 0}
          </div>
        </div>

        <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-5">
          <div className="text-xs font-medium text-zinc-400">Remaining Credits</div>
          <div
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              limitReached ? 'text-[#FF4D6D]' : 'text-emerald-400'
            }`}
          >
            {usageLoading && !usage ? '—' : remainingCredits}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 tabular-nums">
            {remainingPercent}% of daily quota left
          </div>
        </div>

        <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">Next Reset Time</span>
            <Clock className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
            {countdownFormatted}
          </div>
          <div className="mt-1.5 text-xs text-zinc-400 truncate" title={nextResetFormatted}>
            {nextResetFormatted}
          </div>
        </div>
      </section>

      {/* Daily Usage Progress Bar */}
      <section
        aria-label="Daily usage progress"
        className="rounded-xl bg-[#141418] border border-white/[0.08] p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Daily Usage Progress</h2>
            <p className="text-xs text-zinc-400">
              Automatically resets to 0 used ({dailyTotal} credits) at 12:00 AM {usage?.timezone || 'America/Los_Angeles'}, even while offline.
            </p>
          </div>
          <div className="font-mono text-sm text-white tabular-nums shrink-0">
            {usedCredits} / {dailyTotal} used ({usagePercent}%)
          </div>
        </div>

        <div
          role="progressbar"
          aria-valuenow={usedCredits}
          aria-valuemin={0}
          aria-valuemax={dailyTotal}
          aria-label="Daily AI credits used"
          className="h-2.5 w-full rounded-full bg-[#1E1E26] overflow-hidden"
        >
          <div
            className={`h-full transition-all duration-300 ${
              limitReached ? 'bg-[#FF4D6D]' : usagePercent >= 75 ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
            style={{ width: `${usagePercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
          <span>Period: {usage?.periodKey || '—'}</span>
          <span>Auto-restore in {countdownFormatted}</span>
        </div>
      </section>

      {/* Studio Workspace + Saved History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Generator Form + Active Output */}
        <section aria-labelledby="ai-create-heading" className="xl:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#141418] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 id="ai-create-heading" className="font-display text-base font-semibold text-white">
                Create with ZYVCRAMusic AI
              </h2>
              <div role="group" aria-label="AI creation mode" className="flex items-center gap-1.5 overflow-x-auto">
                {MODE_CONFIG.map((item) => {
                  const Icon = item.icon;
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMode(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#D81B43] text-white'
                          : 'bg-[#1C1C22] text-zinc-400 hover:text-white border border-white/[0.06]'
                      }`}
                    >
                      <Icon aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="ai-studio-prompt" className="sr-only">
                Prompt
              </label>
              <textarea
                id="ai-studio-prompt"
                rows={4}
                maxLength={500}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={limitReached || generating}
                placeholder={
                  limitReached
                    ? 'Daily limit reached. Generation unlocks automatically at 12:00 AM.'
                    : activeModeConfig.placeholder
                }
                className="w-full rounded-xl bg-[#0E0E12] border border-white/[0.08] focus:border-[#FF4D6D]/70 focus:outline-none px-4 py-3 text-sm text-white placeholder:text-zinc-400 disabled:opacity-50 resize-y"
              />
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span>1 credit per generation</span>
                <span className="font-mono tabular-nums">{prompt.length} / 500</span>
              </div>
            </div>

            {/* Quick Prompt Ideas */}
            <div className="space-y-1.5">
              <div className="text-xs text-zinc-400">Quick prompts</div>
              <div className="flex flex-wrap gap-2">
                {activeModeConfig.presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={limitReached || generating}
                    onClick={() => setPrompt(preset)}
                    className="text-left text-xs px-3 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-white/[0.08] border border-white/[0.06] text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {genError && (
              <div role="alert" className="rounded-lg bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 text-xs text-red-200">
                {genError}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-zinc-400 font-mono tabular-nums">
                {limitReached
                  ? `0/${dailyTotal} remaining`
                  : `${remainingCredits} of ${dailyTotal} remaining today`}
              </span>
              <button
                type="submit"
                disabled={limitReached || generating || !prompt.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D81B43] hover:bg-[#BE123C] disabled:bg-zinc-800 disabled:text-zinc-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles aria-hidden="true" className="w-4 h-4" />
                <span>
                  {generating
                    ? 'Generating...'
                    : limitReached
                      ? 'Daily Limit Reached'
                      : 'Generate (1 Credit)'}
                </span>
              </button>
            </div>
          </form>

          {/* Active Generation Result */}
          {activeRecord && (
            <article className="rounded-xl bg-[#141418] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-zinc-400">
                    <span className="uppercase font-mono text-[#FF4D6D]">{activeRecord.mode}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{new Date(activeRecord.createdAtIso).toLocaleString()}</span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">
                    {activeRecord.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeRecord.id, `${activeRecord.title}\n\n${activeRecord.content}`)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-white/[0.08] border border-white/[0.06] text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedId === activeRecord.id ? (
                      <>
                        <Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy aria-hidden="true" className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        view: 'search',
                        query: activeRecord.prompt.slice(0, 60),
                        filter: 'all',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-white/[0.08] border border-white/[0.06] text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <Search aria-hidden="true" className="w-3.5 h-3.5" />
                    <span>Find Tracks</span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-zinc-400 border-b border-white/[0.06] pb-3">
                Prompt: {activeRecord.prompt}
              </p>

              <div className="whitespace-pre-wrap text-sm text-zinc-200 leading-relaxed font-sans max-h-[420px] overflow-y-auto pr-1">
                {activeRecord.content}
              </div>
            </article>
          )}
        </section>

        {/* Right: Synced History */}
        <aside
          aria-labelledby="saved-generations-heading"
          className="xl:col-span-5 rounded-xl bg-[#141418] border border-white/[0.08] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History aria-hidden="true" className="w-4 h-4 text-zinc-400" />
              <h2 id="saved-generations-heading" className="font-display text-base font-semibold text-white">
                Saved Generations
              </h2>
            </div>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              {history.length}
            </span>
          </div>

          {history.length === 0 ? (
            <div className="rounded-lg bg-[#0E0E12] border border-white/[0.06] p-5 text-xs text-zinc-400">
              Your AI playlist concepts, lyric sheets, and track insights are saved to your account
              and appear here automatically across devices.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {history.map((item) => {
                const isSelected = activeRecord?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#1C1C22] border-[#FF4D6D]/60'
                        : 'bg-[#0E0E12] border-white/[0.06] hover:border-white/[0.14]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveRecord(item)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-[11px] font-mono text-zinc-400">
                          <span className="uppercase text-[#FF4D6D]">{item.mode}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{item.periodKey}</span>
                        </div>
                        <div className="mt-0.5 text-sm font-medium text-white truncate">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-400 line-clamp-2">
                          {item.prompt}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 text-zinc-400 hover:text-red-400 rounded-md transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
