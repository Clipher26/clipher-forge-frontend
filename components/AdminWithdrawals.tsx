import React, { useEffect, useState, useCallback, useRef } from 'react';
import api from '../api';
import { User } from '../types';

interface AdminWithdrawalsProps {
  users: User[];
  adminEmail?: string;
}

type WR = {
  id: string;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  userPhone?: string | null;
  amount: string | number;
  address?: string;
  coin?: string;
  chain?: string;
  method?: string;
  ngnAmount?: string | number | null;
  status: string;
  txId?: string | null;
  createdAt?: string;
};

const AdminWithdrawals: React.FC<AdminWithdrawalsProps> = ({ users, adminEmail }) => {
  const [items, setItems] = useState<WR[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actionLock = useRef<string | null>(null);

  const userName = (w: WR) => w.userName || users.find((u) => u.id === w.userId)?.name || w.userId || 'Unknown user';
  const userPhone = (w: WR) => w.userPhone || (users.find((u) => u.id === w.userId) as any)?.phone || w.userId;
  const formatDate = (value?: string) => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
  };

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/admin/withdrawals', { params: { _t: Date.now() } });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to load withdrawals (admin auth required).');
      if (!silent) setItems([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(() => load(true), 15000);
    return () => window.clearInterval(interval);
  }, [load]);

  const act = async (id: string, status: 'Completed' | 'Rejected') => {
    if (actionLock.current) return;
    actionLock.current = id;
    setBusy(id);
    let reason: string | undefined;
    let txId: string | undefined;
    if (status === 'Rejected') {
      reason = window.prompt('Rejection reason (sent to user):') || undefined;
    } else {
      txId = window.prompt('Optional TX/reference ID:') || undefined;
    }
    try {
      await api.post(`/api/admin/withdrawals/${id}/status`, { status, reason, txId });
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Action failed.');
    } finally {
      actionLock.current = null;
      setBusy(null);
    }
  };

  const notifyInvalidWallet = async (id: string) => {
    if (!window.confirm('Send invalid-wallet notice to the user? It will be delivered 10 minutes after approval.')) return;
    if (actionLock.current) return;
    actionLock.current = id;
    setBusy(id);
    try {
      await api.post(`/api/admin/withdrawals/${id}/notify-invalid-wallet`);
      await load();
      window.alert('Invalid-wallet notice scheduled for delivery 10 minutes after approval.');
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to schedule notice.');
    } finally {
      actionLock.current = null;
      setBusy(null);
    }
  };

  return (
    <div className="min-w-0 max-w-full p-3 space-y-4 sm:p-4">
      <div className="min-w-0 bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5">
        <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="break-words text-white font-black uppercase italic tracking-tighter text-lg">Withdrawal Requests</h3>
            <p className="break-words text-[10px] text-gray-500 font-bold uppercase mt-1">
              Approve or reject — users are notified automatically (rejections refund balance)
            </p>
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center px-3 text-[10px] text-bybit font-black uppercase"
          >
            Refresh
          </button>
        </div>
        {error && <p className="mt-3 break-words text-xs text-red-400 font-bold">{error}</p>}
      </div>

      <div
        className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain"
        role="region"
        aria-label="Withdrawal requests, horizontally scrollable"
        tabIndex={0}
      >
        {loading ? (
          <p className="text-gray-500 text-xs p-4">Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-gray-500 text-xs p-4">No withdrawal requests.</p>
        ) : (
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
                <th scope="col" className="sticky left-0 z-30 w-24 min-w-[6rem] max-w-[6rem] bg-[#0a0a0c] pb-3 pl-2 pr-1 border-r border-white/10 sm:w-36 sm:min-w-[9rem] sm:max-w-[9rem]">User</th>
                <th scope="col" className="pb-3">Amount</th>
                <th scope="col" className="pb-3">Method / Destination</th>
                <th scope="col" className="pb-3">Status</th>
                <th scope="col" className="pb-3">Time</th>
                <th scope="col" className="sticky right-0 z-30 w-32 min-w-[8rem] max-w-[8rem] bg-[#0a0a0c] pb-3 px-2 text-right border-l border-white/10 sm:w-40 sm:min-w-[10rem] sm:max-w-[10rem]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((w) => {
                const st = String(w.status || '').toLowerCase();
                const pending = st === 'pending';
                return (
                  <tr key={w.id} className="group align-top hover:bg-white/5">
                    <td className="sticky left-0 z-10 w-24 min-w-[6rem] max-w-[6rem] bg-[#0a0a0c] group-hover:bg-[#151518] py-3 pl-2 pr-1 border-r border-white/10 sm:w-36 sm:min-w-[9rem] sm:max-w-[9rem]">
                      <p title={userName(w)} className="break-words text-white font-bold text-xs">{userName(w)}</p>
                      <p title={userPhone(w)} className="mt-1 break-all text-[8px] text-gray-500 font-mono">{userPhone(w)}</p>
                    </td>
                    <td title={`$${Number(w.amount).toFixed(2)}`} className="break-all py-3 text-green-500 font-mono text-xs font-bold">${Number(w.amount).toFixed(2)}</td>
                    <td className="py-3">
                      <p title={`${w.method || w.coin || 'USDT'}${w.chain ? ` · ${w.chain}` : ''}`} className="break-words text-white text-[10px] font-bold">{w.method || w.coin || 'USDT'} {w.chain ? `· ${w.chain}` : ''}</p>
                      <div className="mt-1 flex min-w-0 items-start gap-1">
                        <p title={w.address || '-'} className="min-w-0 flex-1 break-all text-gray-500 text-[9px] font-mono">{w.address || '-'}</p>
                        {w.address && (
                          <button
                            type="button"
                            aria-label={`Copy wallet address for ${userName(w)}`}
                            title="Copy wallet address"
                            onClick={() => { try { navigator.clipboard?.writeText(String(w.address)); } catch {} }}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-primary"
                          >
                            <i className="fa-regular fa-copy"></i>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3">
                      <span title={w.status} className={`inline-block max-w-full break-words text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                        st === 'completed' || st === 'approved' ? 'bg-green-500/10 text-green-500' :
                        st === 'rejected' ? 'bg-red-500/10 text-red-500' : 'bg-yellow-500/10 text-yellow-500'
                      }`}>{w.status}</span>
                    </td>
                    <td title={formatDate(w.createdAt)} className="break-words py-3 text-[10px] text-gray-500">{formatDate(w.createdAt)}</td>
                    <td className="sticky right-0 z-20 w-32 min-w-[8rem] max-w-[8rem] bg-[#0a0a0c] group-hover:bg-[#151518] py-3 px-2 border-l border-white/10 sm:w-40 sm:min-w-[10rem] sm:max-w-[10rem]">
                      {pending ? (
                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() => act(w.id, 'Completed')}
                            className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-green-600/20 text-green-500 rounded text-[9px] font-black uppercase hover:bg-green-600 hover:text-white disabled:opacity-50 sm:w-auto sm:px-3"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() => act(w.id, 'Rejected')}
                            className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-red-600/20 text-red-500 rounded text-[9px] font-black uppercase hover:bg-red-600 hover:text-white disabled:opacity-50 sm:w-auto sm:px-3"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:justify-end">
                          {adminEmail === 'john1akinro@gmail.com' && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() => notifyInvalidWallet(w.id)}
                              className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-orange-600/20 text-orange-400 rounded text-[9px] font-black uppercase hover:bg-orange-600 hover:text-white disabled:opacity-50 sm:w-auto sm:px-3"
                            >
                              Notify Invalid Wallet
                            </button>
                          )}
                          <span className="flex min-h-11 items-center justify-center text-[9px] text-gray-600 uppercase font-black">Done</span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminWithdrawals;
