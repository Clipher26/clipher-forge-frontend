import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api';

type SessionStatus = 'pending' | 'success' | 'failed' | 'blocked';

interface SessionRecord {
  id: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  email: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  deviceType: string | null;
  deviceFingerprint: string | null;
  browser: string | null;
  os: string | null;
  timezone: string | null;
  authMethod: string | null;
  stage: string | null;
  status: SessionStatus;
  failureReason: string | null;
  loginTime: string;
  lastActive: string;
}

interface SessionResponse {
  sessions: SessionRecord[];
  total: number;
  page: number;
  pageSize: number;
}

const PAGE_SIZE = 25;

const statusStyles: Record<SessionStatus, string> = {
  success: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300',
  failed: 'border-red-400/40 bg-red-500/10 text-red-300',
  pending: 'border-amber-400/40 bg-amber-500/10 text-amber-300',
  blocked: 'border-slate-400/40 bg-slate-500/10 text-slate-300',
};

const statusLabels: Record<SessionStatus, string> = {
  success: 'Signed in',
  failed: 'Failed',
  pending: 'Pending',
  blocked: 'Cancelled',
};

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString();
};

const compactFingerprint = (value: string | null) => {
  if (!value) return 'Unavailable';
  return value.length > 22 ? `${value.slice(0, 12)}…${value.slice(-8)}` : value;
};

const OutcomeBadge: React.FC<{ session: SessionRecord }> = ({ session }) => (
  <div className="flex flex-col items-start gap-1.5">
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${statusStyles[session.status] || statusStyles.blocked}`}>
      {statusLabels[session.status] || session.status}
    </span>
    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
      {session.authMethod === 'signup' ? 'Signup' : 'Password'} · {session.stage === 'mfa' ? 'MFA' : session.stage === 'signup' ? 'Signup' : 'Password'}
    </span>
    {session.failureReason && (
      <span className="max-w-[180px] break-words text-[10px] text-red-300/80">{session.failureReason.replace(/_/g, ' ')}</span>
    )}
  </div>
);

const UserCell: React.FC<{ session: SessionRecord }> = ({ session }) => (
  <div className="min-w-0">
    <p className="truncate text-xs font-bold text-white" title={session.userName || session.email || 'Unknown user'}>
      {session.userName || session.email || 'Unknown user'}
    </p>
    {session.userEmail && session.userEmail !== session.email && (
      <p className="truncate text-[10px] text-slate-500" title={session.userEmail}>{session.userEmail}</p>
    )}
    <p className="mt-1 truncate font-mono text-[10px] text-slate-400" title={session.userId || 'No verified user ID'}>
      {session.userId || 'No verified user ID'}
    </p>
  </div>
);

const DeviceCell: React.FC<{ session: SessionRecord }> = ({ session }) => (
  <div className="min-w-0">
    <p className="text-xs font-semibold text-slate-200">{session.deviceType || 'Unknown device'}</p>
    <p className="mt-0.5 text-[10px] text-slate-500">{[session.browser, session.os].filter(Boolean).join(' · ') || 'Platform unavailable'}</p>
    {session.userAgent && <p className="mt-1 max-w-[210px] truncate text-[10px] text-slate-600" title={session.userAgent}>{session.userAgent}</p>}
  </div>
);

const AdminSessions: React.FC = () => {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [copiedId, setCopiedId] = useState('');
  const requestSequence = useRef(0);

  const loadSessions = useCallback(async (initial = false) => {
    const sequence = ++requestSequence.current;
    if (initial) setLoading(true);
    else setRefreshing(true);
    try {
      const response = await api.get<SessionResponse>('/api/admin/sessions', {
        params: { page, pageSize: PAGE_SIZE, status: status === 'all' ? undefined : status, search: search || undefined },
      });
      if (sequence !== requestSequence.current) return;
      setSessions(Array.isArray(response.data?.sessions) ? response.data.sessions : []);
      setTotal(Number(response.data?.total) || 0);
      setError('');
    } catch (requestError: any) {
      if (sequence !== requestSequence.current) return;
      setError(requestError?.response?.data?.message || requestError?.message || 'Unable to load session activity.');
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [page, search, status]);

  useEffect(() => {
    void loadSessions(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadSessions();
    }, 30000);
    return () => {
      window.clearInterval(interval);
      requestSequence.current += 1;
    };
  }, [loadSessions, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstResult = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(page * PAGE_SIZE, total);

  const copyFingerprint = async (session: SessionRecord) => {
    if (!session.deviceFingerprint) return;
    try {
      await navigator.clipboard.writeText(session.deviceFingerprint);
      setCopiedId(session.id);
      window.setTimeout(() => setCopiedId((current) => current === session.id ? '' : current), 1500);
    } catch {}
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-[#0a0a0c]" aria-label="Session activity">
      <div className="border-b border-white/10 px-3 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-red-400">Security audit</p>
            <h2 className="mt-1 text-lg font-black uppercase tracking-tight text-white sm:text-xl">Session activity</h2>
            <p className="mt-1 text-xs text-slate-500">Password, signup and MFA outcomes recorded in Supabase.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="font-mono text-xl font-bold text-white">{total.toLocaleString()}</p>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-600">Recorded attempts</p>
            </div>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-bold text-slate-300 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-50"
            >
              <i className={`fa-solid fa-rotate-right ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true"></i>
              Refresh
            </button>
          </div>
        </div>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search session activity</span>
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-600" aria-hidden="true"></i>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search email, user ID, IP or fingerprint"
              className="min-h-11 w-full rounded-lg border border-white/10 bg-black/50 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-red-400/60 focus:ring-1 focus:ring-red-400/30"
            />
          </label>
          <label>
            <span className="sr-only">Filter by outcome</span>
            <select
              value={status}
              onChange={(event) => { setStatus(event.target.value); setPage(1); }}
              className="min-h-11 w-full rounded-lg border border-white/10 bg-black/50 px-3 text-xs font-bold text-slate-300 outline-none focus:border-red-400/60 sm:w-40"
            >
              <option value="all">All outcomes</option>
              <option value="success">Signed in</option>
              <option value="failed">Failed</option>
              <option value="pending">MFA pending</option>
              <option value="blocked">Cancelled</option>
            </select>
          </label>
          <button type="submit" className="min-h-11 rounded-lg bg-red-600 px-4 text-xs font-black uppercase tracking-wider text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300">
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 sm:mx-5" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="font-bold underline">Try again</button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-5" aria-live="polite">
        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-500">
            <i className="fa-solid fa-spinner animate-spin text-red-400" aria-hidden="true"></i>
            Loading session activity…
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
            <i className="fa-solid fa-shield-halved text-2xl text-slate-700" aria-hidden="true"></i>
            <p className="mt-3 text-sm font-bold text-slate-300">{search || status !== 'all' ? 'No matching login attempts' : 'No login attempts recorded yet'}</p>
            <p className="mt-1 max-w-sm text-xs text-slate-600">
              {search || status !== 'all' ? 'Change the filters or search for a different value.' : 'New password, signup and MFA activity will appear here automatically.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-xl border border-white/10 md:block">
              <table className="w-full min-w-[1080px] border-collapse text-left">
                <thead className="bg-white/[0.04]">
                  <tr className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">IP address</th>
                    <th className="px-4 py-3">Device</th>
                    <th className="px-4 py-3">Fingerprint</th>
                    <th className="px-4 py-3">Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sessions.map((session) => (
                    <tr key={session.id} className={`border-l-2 bg-black/20 transition hover:bg-white/[0.04] ${session.status === 'success' ? 'border-l-emerald-400' : session.status === 'failed' ? 'border-l-red-400' : session.status === 'pending' ? 'border-l-amber-400' : 'border-l-slate-500'}`}>
                      <td className="px-4 py-4 align-top"><OutcomeBadge session={session} /></td>
                      <td className="max-w-[220px] px-4 py-4 align-top"><UserCell session={session} /></td>
                      <td className="px-4 py-4 align-top font-mono text-xs text-slate-300">{session.ipAddress || 'Unavailable'}</td>
                      <td className="max-w-[230px] px-4 py-4 align-top"><DeviceCell session={session} /></td>
                      <td className="px-4 py-4 align-top">
                        <button
                          type="button"
                          onClick={() => copyFingerprint(session)}
                          disabled={!session.deviceFingerprint}
                          title={session.deviceFingerprint || 'Device fingerprint unavailable'}
                          className="group inline-flex items-center gap-2 rounded-md px-1 py-1 font-mono text-[10px] text-slate-400 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-default"
                        >
                          <span>{compactFingerprint(session.deviceFingerprint)}</span>
                          {session.deviceFingerprint && <i className={`fa-solid ${copiedId === session.id ? 'fa-check text-emerald-400' : 'fa-copy text-slate-700 group-hover:text-slate-400'}`} aria-hidden="true"></i>}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-300">
                        {formatTime(session.loginTime)}
                        <p className="mt-1 text-[10px] text-slate-600">Last active {formatTime(session.lastActive)}</p>
                        {session.timezone && <p className="mt-1 text-[10px] text-slate-600">{session.timezone}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {sessions.map((session) => (
                <article key={session.id} className={`rounded-xl border border-white/10 border-l-2 bg-black/30 p-4 ${session.status === 'success' ? 'border-l-emerald-400' : session.status === 'failed' ? 'border-l-red-400' : session.status === 'pending' ? 'border-l-amber-400' : 'border-l-slate-500'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <UserCell session={session} />
                    <OutcomeBadge session={session} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/5 pt-3 text-xs">
                    <div><dt className="text-[9px] font-black uppercase tracking-wider text-slate-600">IP address</dt><dd className="mt-1 break-all font-mono text-slate-300">{session.ipAddress || 'Unavailable'}</dd></div>
                    <div><dt className="text-[9px] font-black uppercase tracking-wider text-slate-600">Attempted</dt><dd className="mt-1 text-slate-300">{formatTime(session.loginTime)}<p className="mt-1 text-[10px] text-slate-600">Last active {formatTime(session.lastActive)}</p></dd></div>
                    <div><dt className="text-[9px] font-black uppercase tracking-wider text-slate-600">Device</dt><dd className="mt-1 text-slate-300"><DeviceCell session={session} /></dd></div>
                    <div><dt className="text-[9px] font-black uppercase tracking-wider text-slate-600">Fingerprint</dt><dd className="mt-1"><button type="button" onClick={() => copyFingerprint(session)} disabled={!session.deviceFingerprint} title={session.deviceFingerprint || 'Device fingerprint unavailable'} className="break-all text-left font-mono text-[10px] text-slate-400">{compactFingerprint(session.deviceFingerprint)}</button></dd></div>
                  </dl>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/40 px-3 py-3 sm:px-5">
        <p className="text-[10px] text-slate-500">
          {firstResult}–{lastResult} of {total.toLocaleString()} · Auto-refreshes every 30 seconds
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:bg-white/5 disabled:opacity-30">
            <i className="fa-solid fa-chevron-left" aria-hidden="true"></i> Previous
          </button>
          <span className="px-1 font-mono text-xs text-slate-500">{page} / {totalPages}</span>
          <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:bg-white/5 disabled:opacity-30">
            Next <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </section>
  );
};

export default AdminSessions;
