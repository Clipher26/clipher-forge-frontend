import React, { useState, useEffect } from 'react';
import api from '../api';

interface Props { users?: any[] }

const AdminInvestments: React.FC<Props> = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/api/admin/investments');
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to load investments');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const act = async (id: string, action: 'suspend'|'resume'|'freeze'|'remove') => {
    const label = action === 'remove' ? 'remove this VIP and unfreeze funds' : `${action} this VIP`;
    if (!window.confirm(`Confirm: ${label}?`)) return;
    setBusy(id + ':' + action);
    try {
      await api.patch(`/api/admin/investments/${id}`, { action });
      await load();
    } catch (e: any) {
      alert(e?.response?.data?.message || e?.message || 'Action failed');
    } finally { setBusy(null); }
  };

  const filtered = items.filter(i => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return [i.userName, i.userEmail, i.userPhone, i.userId, i.tierName, i.status].some(v => String(v||'').toLowerCase().includes(q));
  });

  const statusCls = (s: string) => {
    const v = String(s||'').toLowerCase();
    if (v === 'active') return 'bg-green-500/10 text-green-500';
    if (v === 'suspended') return 'bg-yellow-500/10 text-yellow-500';
    if (v === 'frozen') return 'bg-blue-500/10 text-blue-400';
    if (v === 'cancelled' || v === 'removed') return 'bg-red-500/10 text-red-500';
    return 'bg-gray-500/10 text-gray-400';
  };

  return (
    <div className="min-w-0 max-w-full p-3 sm:p-4">
      <div className="flex min-w-0 flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="break-words text-white font-black uppercase italic tracking-tighter text-sm">VIP Investments</h3>
          <p className="break-words text-[10px] text-gray-500">Manage user VIP tiers, suspend daily payouts, freeze or remove VIP (Supabase-backed).</p>
        </div>
        <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <input
            value={filter}
            onChange={e=>setFilter(e.target.value)}
            aria-label="Search VIP investments"
            placeholder="Search user/tier/status"
            className="min-h-11 w-full min-w-0 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none"
          />
          <button type="button" onClick={load} className="min-h-11 w-full shrink-0 px-3 py-2 bg-white/10 text-white rounded-lg text-[10px] font-black uppercase sm:w-auto">{loading ? 'Loading...' : 'Refresh'}</button>
        </div>
      </div>
      {error && <p className="break-words text-xs text-red-500 mb-3">{error}</p>}
      <div
        className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain"
        role="region"
        aria-label="VIP investments, horizontally scrollable"
        tabIndex={0}
      >
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
              <th scope="col" className="sticky left-0 z-30 w-24 min-w-[6rem] max-w-[6rem] bg-[#0a0a0c] pb-3 pl-2 pr-1 border-r border-white/10 sm:w-36 sm:min-w-[9rem] sm:max-w-[9rem]">User</th>
              <th scope="col" className="pb-3">Tier</th>
              <th scope="col" className="pb-3">Frozen/Price</th>
              <th scope="col" className="pb-3">Daily</th>
              <th scope="col" className="pb-3">Earned</th>
              <th scope="col" className="pb-3">Last Payout</th>
              <th scope="col" className="pb-3">Status</th>
              <th scope="col" className="sticky right-0 z-30 w-32 min-w-[8rem] max-w-[8rem] bg-[#0a0a0c] pb-3 px-2 text-right border-l border-white/10 sm:w-40 sm:min-w-[10rem] sm:max-w-[10rem]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map(inv => {
              const st = String(inv.status||'').toLowerCase();
              const isActive = st === 'active';
              const isCancelled = st === 'cancelled' || st === 'removed';
              const userLabel = inv.userName || inv.userId || 'Unknown user';
              const userContact = inv.userEmail || inv.userPhone || inv.userId || '-';
              const tierLabel = inv.tierName || `VIP${inv.tierLevel}`;
              return (
                <tr key={inv.id} className="group align-top hover:bg-white/5">
                  <td className="sticky left-0 z-10 w-24 min-w-[6rem] max-w-[6rem] bg-[#0a0a0c] group-hover:bg-[#151518] py-3 pl-2 pr-1 border-r border-white/10 sm:w-36 sm:min-w-[9rem] sm:max-w-[9rem]">
                    <p title={userLabel} className="break-words text-white font-bold text-xs">{userLabel}</p>
                    <p title={userContact} className="mt-1 break-all text-[8px] text-gray-500 font-mono">{userContact}</p>
                  </td>
                  <td title={tierLabel} className="break-words py-3 text-white text-xs font-bold">{tierLabel}</td>
                  <td title={`$${Number(inv.price||0).toFixed(2)}`} className="break-all py-3 text-xs text-gray-300">${Number(inv.price||0).toFixed(2)}</td>
                  <td title={`$${Number(inv.dailyEarning||0).toFixed(2)}/day`} className="break-all py-3 text-xs text-green-400 font-bold">${Number(inv.dailyEarning||0).toFixed(2)}/day</td>
                  <td title={`$${Number(inv.totalEarned||0).toFixed(2)}`} className="break-all py-3 text-xs text-blue-400 font-bold">${Number(inv.totalEarned||0).toFixed(2)}</td>
                  <td title={inv.lastPayout ? new Date(inv.lastPayout).toLocaleString() : '-'} className="break-words py-3 text-[10px] text-gray-400">{inv.lastPayout ? new Date(inv.lastPayout).toLocaleString() : '-'}</td>
                  <td className="py-3"><span title={inv.status || 'Unknown'} className={`inline-block max-w-full break-words text-[9px] font-black uppercase px-2 py-0.5 rounded ${statusCls(inv.status)}`}>{inv.status || 'Unknown'}</span></td>
                  <td className="sticky right-0 z-20 w-32 min-w-[8rem] max-w-[8rem] bg-[#0a0a0c] group-hover:bg-[#151518] py-3 px-2 border-l border-white/10 sm:w-40 sm:min-w-[10rem] sm:max-w-[10rem]">
                    <div className="flex flex-col items-stretch gap-2">
                      {isActive ? (
                        <button type="button" disabled={busy!=null} onClick={()=>act(inv.id,'suspend')} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-yellow-600/20 text-yellow-400 rounded text-[9px] font-black uppercase hover:bg-yellow-600 hover:text-white disabled:opacity-40">Suspend Payout</button>
                      ) : !isCancelled ? (
                        <button type="button" disabled={busy!=null} onClick={()=>act(inv.id,'resume')} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-green-600/20 text-green-400 rounded text-[9px] font-black uppercase hover:bg-green-600 hover:text-white disabled:opacity-40">Resume</button>
                      ) : null}
                      {!isCancelled && st !== 'frozen' && <button type="button" disabled={busy!=null} onClick={()=>act(inv.id,'freeze')} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-blue-600/20 text-blue-400 rounded text-[9px] font-black uppercase hover:bg-blue-600 hover:text-white disabled:opacity-40">Freeze</button>}
                      {!isCancelled && <button type="button" disabled={busy!=null} onClick={()=>act(inv.id,'remove')} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center break-words px-2 py-2 bg-red-600/20 text-red-400 rounded text-[9px] font-black uppercase hover:bg-red-600 hover:text-white disabled:opacity-40">Remove VIP</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && !loading && (
              <tr><td colSpan={8} className="py-8 text-center text-gray-500 text-xs">No VIP investments found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminInvestments;
