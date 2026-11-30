import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDeviceFingerprint } from '../deviceFingerprint';
import {
  checkInErrorMessage,
  claimCheckInQuest,
  claimDailyCheckIn,
  getCheckInStatus,
  type CheckInStatus,
} from '../checkInApi';

interface DailyCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const formatCountdown = (milliseconds: number) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
};

const formatUtcDate = (value: string) => new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${value}T00:00:00.000Z`));

const LoadingState = () => (
  <div className="flex min-h-[55vh] flex-col items-center justify-center px-6 text-center" role="status">
    <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-[#e9bd52]/25">
      <div className="absolute inset-3 animate-spin rounded-full border border-transparent border-t-[#e9bd52]"></div>
      <i className="fa-solid fa-fire-flame-curved text-3xl text-[#e9bd52]" aria-hidden="true"></i>
    </div>
    <p className="mt-6 text-sm font-black uppercase tracking-[0.2em] text-[#f5e7bc]">Opening your ledger</p>
    <p className="mt-2 text-xs text-[#918b79]">Reading your streak and quest progress from Supabase.</p>
  </div>
);

const DailyCheckInModal: React.FC<DailyCheckInModalProps> = ({ isOpen, onClose }) => {
  const [status, setStatus] = useState<CheckInStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'daily' | string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [rolloverLoading, setRolloverLoading] = useState(false);
  const [rolloverAttempts, setRolloverAttempts] = useState(0);
  const requestSequence = useRef(0);
  const statusDateRef = useRef<string | null>(null);
  const actionLock = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const loadStatus = useCallback(async (initial = false, background = false) => {
    const sequence = ++requestSequence.current;
    const requestedAt = Date.now();
    if (initial) setLoading(true);
    setRolloverLoading(background);
    try {
      const nextStatus = await getCheckInStatus();
      const receivedAt = Date.now();
      if (sequence !== requestSequence.current) return;
      const serverTime = Date.parse(nextStatus.serverTimeUtc);
      if (Number.isFinite(serverTime)) setServerOffsetMs(serverTime - (requestedAt + receivedAt) / 2);
      if (statusDateRef.current && statusDateRef.current !== nextStatus.serverDateUtc) setRolloverAttempts(0);
      statusDateRef.current = nextStatus.serverDateUtc;
      setStatus(nextStatus);
      setClock(receivedAt);
      setError('');
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setError(checkInErrorMessage(requestError, 'Unable to load your check-in progress.'));
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
        setRolloverLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    void loadStatus(true);
    closeButton.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !actionLock.current) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.getAttribute('aria-hidden') !== 'true');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible' && !actionLock.current) void loadStatus();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      requestSequence.current += 1;
      document.body.style.overflow = previousOverflow;
      window.clearInterval(interval);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      if (previousFocus.current?.isConnected) previousFocus.current.focus();
    };
  }, [isOpen, loadStatus, onClose]);

  const activeCycleDay = useMemo(() => {
    if (!status) return 1;
    return status.todayClaim?.streakDay || ((status.stats.currentStreak % 7) + 1);
  }, [status]);

  const nextResetAt = useMemo(() => {
    if (!status) return 0;
    return new Date(`${status.serverDateUtc}T00:00:00.000Z`).getTime() + DAY_MS;
  }, [status]);

  const serverNow = clock + serverOffsetMs;
  const resetReached = Boolean(status && nextResetAt > 0 && serverNow >= nextResetAt);

  useEffect(() => {
    if (!resetReached || loading || busy !== null || rolloverLoading) return;
    const retryDelay = Math.min(1500 * (2 ** rolloverAttempts), 15000);
    const timer = window.setTimeout(() => {
      setRolloverAttempts((attempts) => attempts + 1);
      void loadStatus(false, true);
    }, retryDelay);
    return () => window.clearTimeout(timer);
  }, [resetReached, loading, busy, rolloverLoading, rolloverAttempts, loadStatus]);

  const handleDailyClaim = async () => {
    if (!status || actionLock.current || status.todayClaim || !status.enabled) return;
    actionLock.current = true;
    setBusy('daily');
    setError('');
    setNotice('');
    try {
      const deviceFingerprint = await getDeviceFingerprint().catch(() => null);
      const result = await claimDailyCheckIn(deviceFingerprint);
      await loadStatus();
      setNotice(`+${result.xpAwarded} XP recorded. Your streak is now ${result.stats.currentStreak} ${result.stats.currentStreak === 1 ? 'day' : 'days'}.`);
    } catch (requestError) {
      setError(checkInErrorMessage(requestError, 'Your check-in could not be recorded. Please try again.'));
    } finally {
      actionLock.current = false;
      setBusy(null);
    }
  };

  const handleQuestClaim = async (questKey: string, periodKey: string, rewardXp: number) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(questKey);
    setError('');
    setNotice('');
    try {
      await claimCheckInQuest(questKey, periodKey);
      await loadStatus();
      setNotice(`+${rewardXp} quest XP added to your ledger.`);
    } catch (requestError) {
      setError(checkInErrorMessage(requestError, 'The quest reward could not be claimed. Please try again.'));
    } finally {
      actionLock.current = false;
      setBusy(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div ref={dialogRef} className="fixed inset-0 z-[130] overflow-y-auto bg-[#12110d] text-[#f5e7bc]" role="dialog" aria-modal="true" aria-labelledby="check-in-title">
      <header className="sticky top-0 z-20 flex min-h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between border-b border-white/10 bg-[#12110d]/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur sm:px-6">
        <h1 id="check-in-title" className="sr-only">Daily check-in and streak quests</h1>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e9bd52]/40 text-[#e9bd52]">
            <i className="fa-solid fa-fire-flame-curved" aria-hidden="true"></i>
          </span>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.28em] text-[#e9bd52]">Daily ritual</p>
            <p className="text-[10px] font-bold text-[#918b79]">UTC streak ledger</p>
          </div>
        </div>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          disabled={busy !== null}
          aria-label="Close daily check-in"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-[#c6bfa8] transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9bd52] disabled:opacity-40"
        >
          <i className="fa-solid fa-xmark text-lg" aria-hidden="true"></i>
        </button>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6">
        {loading ? <LoadingState /> : !status ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
            <i className="fa-solid fa-triangle-exclamation text-3xl text-[#e9bd52]" aria-hidden="true"></i>
            <h1 className="mt-5 text-xl font-black">Your ledger is unavailable</h1>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[#a8a18d]">{error || 'Check your connection and try again.'}</p>
            <button type="button" onClick={() => void loadStatus(true)} className="mt-6 min-h-12 rounded-full bg-[#e9bd52] px-6 text-xs font-black uppercase tracking-widest text-[#12110d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Try again</button>
          </div>
        ) : (
          <>
            <section className="relative isolate overflow-hidden border-b border-white/10 py-8 sm:py-10" aria-labelledby="check-in-hero-title">
              <div className="pointer-events-none absolute -right-20 -top-24 -z-10 h-64 w-64 rounded-full border border-[#e9bd52]/10" aria-hidden="true"></div>
              <div className="pointer-events-none absolute -right-10 -top-14 -z-10 h-44 w-44 rounded-full border border-[#e9bd52]/10" aria-hidden="true"></div>
              <div className="pointer-events-none absolute right-2 -top-2 -z-10 h-24 w-24 rounded-full border border-[#e9bd52]/10" aria-hidden="true"></div>
              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.22em] text-[#918b79]">
                <span className={`h-1.5 w-1.5 rounded-full ${status.enabled ? 'bg-[#a9c49d]' : 'bg-[#e9bd52]'}`}></span>
                {status.enabled ? 'Check-in open' : 'Check-in paused'}
                <span className="mx-1 text-white/15">/</span>
                {formatUtcDate(status.serverDateUtc)}
              </div>
              <h2 id="check-in-hero-title" className="mt-4 max-w-lg text-4xl font-black leading-[0.98] tracking-[-0.045em] text-[#f8efd7] sm:text-5xl">
                Keep the<br /><span className="font-serif font-normal italic text-[#e9bd52]">spark alive.</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-[#a8a18d]">Return each UTC day to grow your streak. Miss a day and the next check-in starts a fresh cycle.</p>

              <dl className="mt-7 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.025] py-4">
                <div className="px-3 text-center sm:px-5">
                  <dt className="text-[8px] font-black uppercase tracking-[0.18em] text-[#918b79] sm:text-[9px]">Current streak</dt>
                  <dd className="mt-1.5 font-mono text-2xl font-black text-[#f8efd7] sm:text-3xl">{status.stats.currentStreak}<span className="ml-1 text-[10px] font-bold text-[#918b79]">DAYS</span></dd>
                </div>
                <div className="px-3 text-center sm:px-5">
                  <dt className="text-[8px] font-black uppercase tracking-[0.18em] text-[#918b79] sm:text-[9px]">Best streak</dt>
                  <dd className="mt-1.5 font-mono text-2xl font-black text-[#f8efd7] sm:text-3xl">{status.stats.longestStreak}<span className="ml-1 text-[10px] font-bold text-[#918b79]">DAYS</span></dd>
                </div>
                <div className="px-3 text-center sm:px-5">
                  <dt className="text-[8px] font-black uppercase tracking-[0.18em] text-[#918b79] sm:text-[9px]">Total XP</dt>
                  <dd className="mt-1.5 font-mono text-2xl font-black text-[#e9bd52] sm:text-3xl">{status.stats.totalXp}<span className="ml-1 text-[10px] font-bold text-[#918b79]">XP</span></dd>
                </div>
              </dl>
            </section>

            {(error || notice) && (
              <div className={`mt-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-xs leading-5 ${error ? 'border-red-400/25 bg-red-400/10 text-red-200' : 'border-[#a9c49d]/25 bg-[#a9c49d]/10 text-[#c6dabd]'}`} role={error ? 'alert' : 'status'}>
                <i className={`fa-solid mt-0.5 ${error ? 'fa-circle-exclamation' : 'fa-circle-check'}`} aria-hidden="true"></i>
                <span className="min-w-0 flex-1">{error || notice}</span>
                {error && <button type="button" onClick={() => void loadStatus()} disabled={busy !== null} className="shrink-0 font-black uppercase tracking-wider underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current disabled:opacity-40">Retry</button>}
              </div>
            )}

            <section className="pt-7" aria-labelledby="reward-cycle-title">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.24em] text-[#e9bd52]">Seven-day cycle</p>
                  <h2 id="reward-cycle-title" className="mt-1 text-lg font-black tracking-tight text-[#f8efd7]">Your reward trail</h2>
                </div>
                <p className="font-mono text-[10px] text-[#918b79]">{status.stats.totalCheckins} total check-ins</p>
              </div>

              <ol className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-2">
                {status.xpRewards.map((reward, index) => {
                  const day = index + 1;
                  const isToday = day === activeCycleDay;
                  const isComplete = day < activeCycleDay || (isToday && Boolean(status.todayClaim));
                  const isBonus = day === 7;
                  return (
                    <li
                      key={day}
                      aria-current={isToday ? 'step' : undefined}
                      className={`relative flex min-h-[108px] flex-col items-center justify-between overflow-hidden rounded-xl border px-2 py-3 text-center sm:min-h-[124px] ${
                        isToday
                          ? 'border-[#e9bd52] bg-[#e9bd52] text-[#12110d] shadow-[0_0_30px_rgba(233,189,82,0.12)]'
                          : isComplete
                            ? 'border-[#a9c49d]/35 bg-[#a9c49d]/10 text-[#c6dabd]'
                            : 'border-white/10 bg-white/[0.025] text-[#918b79]'
                      } ${isBonus && !isToday ? 'border-[#e9bd52]/30' : ''}`}
                    >
                      {isBonus && <span className={`absolute right-1.5 top-1.5 text-[7px] font-black uppercase tracking-wider ${isToday ? 'text-[#12110d]/60' : 'text-[#e9bd52]'}`}>Bonus</span>}
                      <span className="text-[8px] font-black uppercase tracking-[0.16em] opacity-70">Day {String(day).padStart(2, '0')}</span>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${isToday ? 'bg-[#12110d]/10' : isComplete ? 'bg-[#a9c49d]/10' : 'bg-white/5'}`}>
                        <i className={`fa-solid ${isComplete ? 'fa-check' : isBonus ? 'fa-crown' : 'fa-fire-flame-curved'} text-xs`} aria-hidden="true"></i>
                      </span>
                      <span className="font-mono text-lg font-black">+{reward}<span className="ml-0.5 text-[8px] font-bold opacity-60">XP</span></span>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-5 rounded-2xl border border-white/10 bg-[#1b1912] p-4 sm:p-5">
                {status.todayClaim ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#a9c49d]/15 text-[#b8cfaa]"><i className="fa-solid fa-check" aria-hidden="true"></i></span>
                      <div>
                        <p className="text-sm font-black text-[#f5e7bc]">Today is secured</p>
                        <p className="mt-0.5 text-[11px] text-[#918b79]">+{status.todayClaim.xpAwarded} XP added to your ledger.</p>
                      </div>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-sm font-bold text-[#e9bd52]">{formatCountdown(nextResetAt - serverNow)}</p>
                      <p className="text-[8px] font-black uppercase tracking-widest text-[#918b79]">Until next UTC day</p>
                    </div>
                  </div>
                ) : status.enabled ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDailyClaim()}
                      disabled={busy !== null}
                      className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#e9bd52] px-4 text-sm font-black uppercase tracking-[0.08em] text-[#12110d] transition hover:bg-[#f3ce73] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1912] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy === 'daily' ? <><i className="fa-solid fa-spinner animate-spin" aria-hidden="true"></i> Recording check-in…</> : <><i className="fa-solid fa-fire-flame-curved" aria-hidden="true"></i> Check in for +{status.nextRewardXp} XP</>}
                    </button>
                    <p className="mt-3 text-center text-[10px] leading-4 text-[#918b79]">One claim per UTC day. Duplicate or concurrent claims are rejected by the server.</p>
                  </>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border border-[#e9bd52]/20 bg-[#e9bd52]/5 px-4 py-3">
                    <i className="fa-solid fa-pause text-[#e9bd52]" aria-hidden="true"></i>
                    <div>
                      <p className="text-xs font-black text-[#e9bd52]">Daily check-in is paused</p>
                      <p className="mt-0.5 text-[10px] text-[#a8a18d]">Your existing streak and XP are safe. Check back when it reopens.</p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="pb-4 pt-9" aria-labelledby="quests-title">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.24em] text-[#a9c49d]">Streak quests</p>
                  <h2 id="quests-title" className="mt-1 text-lg font-black tracking-tight text-[#f8efd7]">Turn consistency into XP</h2>
                </div>
                <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9px] text-[#918b79]">{status.weekKey}</span>
              </div>

              <div className="mt-5 space-y-3">
                {status.quests.map((quest) => {
                  const progress = Math.min(quest.progress, quest.target);
                  const percentage = Math.round((progress / quest.target) * 100);
                  return (
                    <article key={`${quest.key}:${quest.periodKey}`} className={`rounded-2xl border p-4 sm:p-5 ${quest.canClaim ? 'border-[#a9c49d]/45 bg-[#a9c49d]/[0.06]' : 'border-white/10 bg-white/[0.02]'}`}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-black text-[#f5e7bc]">{quest.title}</h3>
                            {quest.periodType === 'iso_week' && <span className="rounded-full bg-white/5 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-[#918b79]">This week</span>}
                          </div>
                          <p className="mt-1 text-[11px] leading-5 text-[#918b79]">{quest.description}</p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-black text-[#e9bd52]">+{quest.rewardXp}<span className="ml-0.5 text-[8px] text-[#918b79]">XP</span></span>
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/5" role="progressbar" aria-label={`${quest.title} progress`} aria-valuemin={0} aria-valuemax={quest.target} aria-valuenow={progress}>
                          <div className={`h-full rounded-full transition-all duration-500 ${quest.claimed ? 'bg-[#918b79]' : 'bg-[#a9c49d]'}`} style={{ width: `${percentage}%` }}></div>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-[#a8a18d]">{progress}/{quest.target}</span>
                      </div>
                      <div className="mt-4 flex justify-end">
                        {quest.claimed ? (
                          <span className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[10px] font-black uppercase tracking-wider text-[#918b79]"><i className="fa-solid fa-check" aria-hidden="true"></i> {quest.periodType === 'iso_week' ? 'Claimed this week' : 'Reward claimed'}</span>
                        ) : quest.canClaim ? (
                          <button type="button" onClick={() => void handleQuestClaim(quest.key, quest.periodKey, quest.rewardXp)} disabled={busy !== null} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#a9c49d] px-4 text-[10px] font-black uppercase tracking-wider text-[#12110d] transition hover:bg-[#bed2b3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50">
                            {busy === quest.key ? <><i className="fa-solid fa-spinner animate-spin" aria-hidden="true"></i> Claiming…</> : <>Claim +{quest.rewardXp} XP <i className="fa-solid fa-arrow-right" aria-hidden="true"></i></>}
                          </button>
                        ) : (
                          <span className="inline-flex min-h-9 items-center gap-2 text-[10px] font-bold text-[#918b79]"><i className="fa-solid fa-lock text-[9px]" aria-hidden="true"></i> {status.enabled ? `${quest.target - progress} more to unlock` : 'Claims paused'}</span>
                        )}
                      </div>
                    </article>
                  );
                })}
                {status.quests.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-[#918b79]">No streak quests are available right now.</div>
                )}
              </div>
            </section>

            <footer className="mt-4 border-t border-white/10 py-5 text-center text-[9px] leading-4 text-[#918b79]">
              XP is a non-withdrawable activity reward. Day boundaries and weekly quests use UTC, not your device time zone.
            </footer>
          </>
        )}
      </main>
    </div>
  );
};

export default DailyCheckInModal;
