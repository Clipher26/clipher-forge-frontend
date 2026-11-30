import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkInErrorMessage,
  getAdminCheckInOverview,
  updateCheckInSettings,
  type AdminCheckInOverview,
  type CheckInActivity,
} from '../checkInApi';

const PAGE_SIZE = 25;

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString();
};

const compactFingerprint = (value: string | null) => {
  if (!value) return 'Unavailable';
  return value.length > 22 ? `${value.slice(0, 12)}…${value.slice(-8)}` : value;
};

const RiskFlags = ({ flags }: { flags: string[] }) => {
  if (flags.length === 0) return <span className="text-[10px] text-slate-400">None</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((flag) => (
        <span key={flag} className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
          {flag === 'shared_device' ? 'Shared device' : flag === 'shared_ip' ? 'Shared IP' : flag.replace(/_/g, ' ')}
        </span>
      ))}
    </div>
  );
};

const ActivityCards = ({ activity }: { activity: CheckInActivity[] }) => (
  <div className="space-y-3 lg:hidden">
    {activity.map((item) => (
      <article key={item.id} className={`rounded-xl border bg-black/30 p-4 ${item.riskFlags.length ? 'border-l-2 border-l-amber-400 border-white/10' : 'border-white/10'}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="break-words text-xs font-bold text-white">{item.userName || 'Unknown user'}</p>
            <p className="mt-1 break-all font-mono text-[9px] text-slate-400">{item.userEmail || item.userId}</p>
          </div>
          <span className="shrink-0 font-mono text-sm font-black text-emerald-400">+{item.xpAwarded} XP</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/5 pt-3 text-[11px]">
          <div><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">UTC day / streak</dt><dd className="mt-1 text-slate-300">{item.checkinDate} · Day {item.streakDay}</dd></div>
          <div><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">Claimed</dt><dd className="mt-1 text-slate-300">{formatTime(item.claimedAt)}</dd></div>
          <div><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">IP address</dt><dd className="mt-1 break-all font-mono text-slate-300">{item.ipAddress || 'Unavailable'}</dd></div>
          <div><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">Fingerprint</dt><dd className="mt-1 break-all font-mono text-[9px] text-slate-400" title={item.deviceFingerprint || undefined}>{compactFingerprint(item.deviceFingerprint)}</dd></div>
          <div className="col-span-2"><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">User agent</dt><dd className="mt-1 break-all text-[10px] leading-4 text-slate-400">{item.userAgent || 'Unavailable'}</dd></div>
          <div className="col-span-2"><dt className="text-[8px] font-black uppercase tracking-widest text-slate-400">Risk flags</dt><dd className="mt-1"><RiskFlags flags={item.riskFlags} /></dd></div>
        </dl>
      </article>
    ))}
  </div>
);

const AdminCheckIn: React.FC = () => {
  const [overview, setOverview] = useState<AdminCheckInOverview | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [rewards, setRewards] = useState<string[]>(Array(7).fill(''));
  const [page, setPage] = useState(1);
  const [riskOnly, setRiskOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestSequence = useRef(0);
  const settingsDirty = useRef(false);

  const loadOverview = useCallback(async (initial = false) => {
    const sequence = ++requestSequence.current;
    if (initial) setLoading(true);
    else setRefreshing(true);
    try {
      const response = await getAdminCheckInOverview({ page, pageSize: PAGE_SIZE, riskOnly, search: search || undefined });
      if (sequence !== requestSequence.current) return;
      setOverview(response);
      setEnabled(response.settings.enabled);
      if (!settingsDirty.current) setRewards(response.settings.xpRewards.map(String));
      setError('');
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setError(checkInErrorMessage(requestError, 'Unable to load check-in activity.'));
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [page, riskOnly, search]);

  useEffect(() => {
    void loadOverview(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadOverview();
    }, 30000);
    return () => {
      window.clearInterval(interval);
      requestSequence.current += 1;
    };
  }, [loadOverview]);

  const rewardsValid = rewards.length === 7 && rewards.every((value) => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 10000);
  const totalPages = Math.max(1, Math.ceil((overview?.total || 0) / PAGE_SIZE));
  const firstResult = !overview?.total ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(page * PAGE_SIZE, overview?.total || 0);

  const saveSettings = async (nextEnabled: boolean, nextRewards: string[], saveRewardSchedule: boolean) => {
    if (saveRewardSchedule && !nextRewards.every((value) => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 10000)) {
      setError('Enter seven whole-number XP rewards between 0 and 10,000.');
      return;
    }
    const replaceRewardDraft = saveRewardSchedule || !settingsDirty.current;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const settings = await updateCheckInSettings(saveRewardSchedule
        ? { xpRewards: nextRewards.map(Number) }
        : { enabled: nextEnabled });
      if (saveRewardSchedule) settingsDirty.current = false;
      setEnabled(settings.enabled);
      if (replaceRewardDraft) setRewards(settings.xpRewards.map(String));
      setOverview((current) => current ? { ...current, settings } : current);
      setNotice(saveRewardSchedule
        ? 'Reward schedule saved. New claims will use these rewards.'
        : nextEnabled
          ? 'Daily check-in and quest claims are enabled.'
          : 'Daily check-in and quest claims are paused. Existing progress is unchanged.');
      await loadOverview();
    } catch (requestError) {
      setError(checkInErrorMessage(requestError, 'Unable to save check-in settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-[#0a0a0c]" aria-label="Daily check-in administration">
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-400">Engagement control</p>
            <h2 className="mt-1 text-lg font-black uppercase tracking-tight text-white sm:text-xl">Daily check-in &amp; streak quests</h2>
            <p className="mt-1 text-xs text-slate-400">UTC claims, non-withdrawable XP and risk metadata stored in Supabase.</p>
          </div>
          <button type="button" onClick={() => void loadOverview()} disabled={refreshing} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-bold text-slate-300 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50">
            <i className={`fa-solid fa-rotate-right ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true"></i> Refresh
          </button>
        </div>

        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadOverview(true)} className="font-bold underline">Try again</button>
          </div>
        )}
        {notice && <p className="mt-4 rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200" role="status">{notice}</p>}

        {loading && !overview ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400" role="status"><i className="fa-solid fa-spinner animate-spin text-emerald-400" aria-hidden="true"></i> Loading check-in controls…</div>
        ) : !overview ? (
          <div className="mt-5 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-400">Check-in data is unavailable. Use Try again to reload it.</div>
        ) : (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {[
                { label: 'Total check-ins', value: overview.summary.totalCheckins },
                { label: 'Participants', value: overview.summary.participants },
                { label: 'Daily XP issued', value: overview.summary.dailyXp },
                { label: 'Total XP issued', value: overview.summary.totalXp },
                { label: 'Flagged claims', value: overview.summary.flaggedCheckins },
              ].map((metric) => (
                <div key={metric.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:p-4">
                  <dt className="text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">{metric.label}</dt>
                  <dd className={`mt-2 break-all font-mono text-xl font-black sm:text-2xl ${metric.label === 'Flagged claims' && metric.value > 0 ? 'text-amber-300' : 'text-white'}`}>{metric.value.toLocaleString()}</dd>
                </div>
              ))}
            </dl>

            <section className="mt-4 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5" aria-labelledby="check-in-settings-title">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 id="check-in-settings-title" className="text-xs font-black uppercase tracking-wider text-white">Claim controls</h3>
                  <p className="mt-1 max-w-xl text-[11px] leading-5 text-slate-400">Pausing blocks both daily and quest claims. Reward changes apply to future claims and never rewrite the XP ledger.</p>
                </div>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-black/30 px-3">
                  <input type="checkbox" checked={enabled} disabled={saving} onChange={() => void saveSettings(!enabled, [], false)} className="h-4 w-4 accent-emerald-500" />
                  <span className={`text-[10px] font-black uppercase tracking-widest ${enabled ? 'text-emerald-300' : 'text-amber-300'}`}>{enabled ? 'Check-in enabled' : 'Check-in paused'}</span>
                </label>
              </div>

              <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-7">
                {rewards.map((reward, index) => (
                  <label key={index} className="min-w-0">
                    <span className={`mb-1.5 block text-center text-[8px] font-black uppercase tracking-wider ${index === 6 ? 'text-amber-300' : 'text-slate-400'}`}>Day {index + 1}{index === 6 ? ' · Bonus' : ''}</span>
                    <span className="relative block">
                      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">+</span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        step={1}
                        inputMode="numeric"
                        value={reward}
                        disabled={saving}
                        aria-label={`Day ${index + 1} XP reward`}
                        onChange={(event) => {
                          const value = event.target.value;
                          settingsDirty.current = true;
                          setRewards((current) => current.map((item, rewardIndex) => rewardIndex === index ? value : item));
                          setNotice('');
                        }}
                        className="min-h-11 w-full min-w-0 rounded-lg border border-white/10 bg-black/40 pl-5 pr-2 text-center font-mono text-xs font-bold text-white outline-none focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30 disabled:opacity-50"
                      />
                    </span>
                  </label>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-4">
                <p className="text-[10px] text-slate-400">
                  {overview.settings.updatedAt ? `Last saved ${formatTime(overview.settings.updatedAt)}` : 'Settings have not been edited yet.'}
                  {settingsDirty.current ? ' · Unsaved reward changes' : ''}
                </p>
                <button type="button" onClick={() => void saveSettings(enabled, rewards, true)} disabled={saving || !rewardsValid} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">
                  {saving ? <><i className="fa-solid fa-spinner animate-spin" aria-hidden="true"></i> Saving…</> : 'Save reward schedule'}
                </button>
              </div>
            </section>

            <section className="mt-6" aria-labelledby="check-in-activity-title">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 id="check-in-activity-title" className="text-xs font-black uppercase tracking-wider text-white">Claim activity</h3>
                  <p className="mt-1 text-[10px] text-slate-400">Risk flags indicate shared-device or shared-IP patterns; they do not automatically block a claim.</p>
                </div>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[10px] font-bold text-slate-400">
                  <input type="checkbox" checked={riskOnly} onChange={(event) => { setRiskOnly(event.target.checked); setPage(1); }} className="h-4 w-4 accent-amber-500" />
                  Flagged claims only
                </label>
              </div>

              <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search check-in activity</span>
                  <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true"></i>
                  <input type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search name, email, user ID, IP or fingerprint" className="min-h-11 w-full rounded-lg border border-white/10 bg-black/50 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-400 focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30" />
                </label>
                <button type="submit" className="min-h-11 rounded-lg bg-white/10 px-4 text-[10px] font-black uppercase tracking-widest text-slate-300 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">Search</button>
              </form>

              <div className="mt-4" aria-live="polite">
                {overview.activity.length === 0 ? (
                  <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
                    <i className="fa-solid fa-calendar-check text-2xl text-slate-700" aria-hidden="true"></i>
                    <p className="mt-3 text-sm font-bold text-slate-300">{search || riskOnly ? 'No matching claims' : 'No check-ins recorded yet'}</p>
                    <p className="mt-1 text-xs text-slate-400">{search || riskOnly ? 'Change the filters or search for a different value.' : 'New daily claims will appear here automatically.'}</p>
                  </div>
                ) : (
                  <>
                    <ActivityCards activity={overview.activity} />
                    <div className="hidden overflow-x-auto rounded-xl border border-white/10 lg:block">
                      <table className="w-full min-w-[1120px] border-collapse text-left">
                        <thead className="bg-white/[0.04]">
                          <tr className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">
                            <th className="px-4 py-3">User</th>
                            <th className="px-4 py-3">UTC day / streak</th>
                            <th className="px-4 py-3">XP</th>
                            <th className="px-4 py-3">IP address</th>
                            <th className="px-4 py-3">Fingerprint</th>
                            <th className="max-w-[220px] px-4 py-3">User agent</th>
                            <th className="px-4 py-3">Risk flags</th>
                            <th className="whitespace-nowrap px-4 py-3">Claimed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {overview.activity.map((item) => (
                            <tr key={item.id} className={`bg-black/20 transition hover:bg-white/[0.04] ${item.riskFlags.length ? 'border-l-2 border-l-amber-400' : ''}`}>
                              <td className="max-w-[220px] px-4 py-4 align-top">
                                <p className="break-words text-xs font-bold text-white">{item.userName || 'Unknown user'}</p>
                                <p className="mt-1 break-all text-[9px] text-slate-400">{item.userEmail || item.userId}</p>
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-300">{item.checkinDate}<p className="mt-1 text-[9px] text-slate-400">Cycle day {item.streakDay}</p></td>
                              <td className="whitespace-nowrap px-4 py-4 align-top font-mono text-xs font-black text-emerald-400">+{item.xpAwarded}</td>
                              <td className="px-4 py-4 align-top font-mono text-[11px] text-slate-300">{item.ipAddress || 'Unavailable'}</td>
                              <td className="px-4 py-4 align-top font-mono text-[10px] text-slate-400" title={item.deviceFingerprint || undefined}>{compactFingerprint(item.deviceFingerprint)}</td>
                              <td className="max-w-[220px] px-4 py-4 align-top"><p className="truncate text-[10px] text-slate-400" title={item.userAgent || undefined}>{item.userAgent || 'Unavailable'}</p></td>
                              <td className="max-w-[190px] px-4 py-4 align-top"><RiskFlags flags={item.riskFlags} /></td>
                              <td className="whitespace-nowrap px-4 py-4 align-top text-[11px] text-slate-400">{formatTime(item.claimedAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {overview && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/40 px-3 py-3 sm:px-5">
          <p className="text-[10px] text-slate-400">{firstResult}–{lastResult} of {overview.total.toLocaleString()} · Auto-refreshes every 30 seconds</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:bg-white/5 disabled:opacity-30"><i className="fa-solid fa-chevron-left" aria-hidden="true"></i> Previous</button>
            <span className="px-1 font-mono text-xs text-slate-400">{page} / {totalPages}</span>
            <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:bg-white/5 disabled:opacity-30">Next <i className="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
          </div>
        </div>
      )}
    </section>
  );
};

export default AdminCheckIn;
