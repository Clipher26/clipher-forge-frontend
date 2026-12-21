
import React, { useEffect, useState } from 'react';
import api from '../api';

interface TeamMember {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  joinedDate?: string;
  rechargedReferrals?: number;
}

interface TeamViewProps {
  onBack: () => void;
}

const TeamView: React.FC<TeamViewProps> = ({ onBack }) => {
  const [activeTier, setActiveTier] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ totalTeamSize: 0, totalCommission: 0, tier1Count: 0, tier2Count: 0, tier3Count: 0 });
  const [tiers, setTiers] = useState<{1:TeamMember[];2:TeamMember[];3:TeamMember[]}>({1:[],2:[],3:[]});

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/api/team');
      const d = res.data || {};
      setStats({ totalTeamSize: Number(d.totalTeamSize||0), totalCommission: Number(d.totalCommission||0), tier1Count: Number(d.tier1Count||0), tier2Count: Number(d.tier2Count||0), tier3Count: Number(d.tier3Count||0) });
      setTiers({ 1: Array.isArray(d.tiers?.[1])?d.tiers[1]:[], 2: Array.isArray(d.tiers?.[2])?d.tiers[2]:[], 3: Array.isArray(d.tiers?.[3])?d.tiers[3]:[] });
    } catch (e:any) { setError(e?.response?.data?.message || 'Failed to load team data'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const renderTierCard = (tier: 1 | 2 | 3, count: number, label: string, desc: string, badge: string) => (
    <button 
      type="button"
      onClick={() => setActiveTier(tier)}
      className={`relative flex min-h-11 w-full min-w-0 flex-col p-3 rounded-2xl border transition-all text-left sm:p-4 ${
        activeTier === tier 
          ? 'bg-white border-primary shadow-md ring-1 ring-primary/20' 
          : 'bg-white border-gray-100 hover:border-gray-200 shadow-sm'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-black text-xs ${
          activeTier === tier ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400'
        }`}>
          T{tier}
        </div>
        <span className="min-w-0 break-words text-right text-[10px] font-black text-primary uppercase tracking-widest">{badge}</span>
      </div>
      <h3 className="break-words text-xs sm:text-sm font-black text-gray-900 uppercase italic tracking-tighter">{label}</h3>
      <p className="text-[10px] text-gray-400 mt-1 leading-tight break-words">{desc}</p>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-1 gap-y-0">
        <span className="break-all text-xl font-black text-gray-800">{count}</span>
        <span className="text-[9px] text-gray-400 font-bold uppercase break-words">Active Nodes</span>
      </div>
      {activeTier === tier && (
        <div className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-primary rounded-full"></div>
      )}
    </button>
  );

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[#f8f9fa] animate-in fade-in duration-300">
      {/* Header */}
      <header className="flex min-h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)] shadow-sm z-20">
        <button type="button" onClick={onBack} aria-label="Back from team" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white hover:opacity-80 transition-opacity">
          <i className="fa-solid fa-arrow-left text-xl" aria-hidden="true"></i>
        </button>
        <h2 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Team Protocol</h2>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {/* Hero Stats */}
        <div className="bg-primary px-4 pb-10 pt-4 grid grid-cols-1 items-end gap-4 sm:px-6 sm:pb-12 min-[380px]:grid-cols-2">
          <div className="min-w-0">
            <p className="text-[10px] text-white/70 font-black uppercase tracking-widest break-words">Total Network Size</p>
            <h1 className="mt-1 break-all text-3xl sm:text-4xl font-black text-white italic tracking-tighter">{stats.totalTeamSize}</h1>
          </div>
          <div className="min-w-0 min-[380px]:text-right">
            <p className="text-[10px] text-white/70 font-black uppercase tracking-widest break-words">Accumulated Rewards</p>
            <h1 className="mt-1 break-all text-xl sm:text-2xl font-black text-white italic">${stats.totalCommission.toFixed(2)}</h1>
          </div>
        </div>

        {/* Tier Selection */}
        <div className="px-4 -mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {renderTierCard(1, stats.tier1Count, "Tier 1: Direct Nodes", "Nodes you personally invited using your referral link.", "COMMISSION")}
            {renderTierCard(2, stats.tier2Count, "Tier 2: Sub-Nodes", "Nodes invited by your Tier 1 members.", "NETWORK")}
            {renderTierCard(3, stats.tier3Count, "Tier 3: Extended Nodes", "Nodes invited by your Tier 2 members.", "NETWORK")}
          </div>
        </div>

        {/* Info Panel */}
        <div className="px-4 mt-6 sm:mt-8">
          <div className="min-w-0 bg-white rounded-2xl border border-gray-100 p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="w-1.5 h-6 shrink-0 bg-primary"></div>
                <h3 className="min-w-0 break-words text-sm font-black text-gray-900 uppercase italic tracking-tighter">Tier {activeTier} Details</h3>
              </div>
              <button type="button" onClick={load} aria-label="Refresh team data" className="inline-flex min-h-11 shrink-0 items-center justify-center px-3 text-[10px] text-primary font-black uppercase rounded-lg active:bg-primary/10">{loading ? 'Loading...' : 'Refresh'}</button>
            </div>
            {error && <p className="text-xs text-red-600 font-bold mb-3 break-words">{error}</p>}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 border-b border-gray-50">
                 <span className="min-w-0 text-xs text-gray-500 break-words">Commission</span>
                 <span className="min-w-0 break-words text-right text-xs font-black text-primary">
                   {activeTier === 1 ? '8% of first confirmed deposit' : 'Direct referrals only'}
                 </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 border-b border-gray-50">
                 <span className="min-w-0 text-xs text-gray-500 break-words">Active Nodes</span>
                 <span className="min-w-0 break-all text-right text-xs font-black text-gray-800">{tiers[activeTier].length}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 border-b border-gray-50">
                 <span className="min-w-0 text-xs text-gray-500 break-words">Data Source</span>
                 <span className="shrink-0 text-[10px] bg-green-500 text-white px-2 py-0.5 rounded font-black uppercase tracking-tighter">Supabase</span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {loading ? <p className="text-xs text-gray-400">Loading team...</p> : tiers[activeTier].length === 0 ? (
                <p className="text-xs text-gray-400 italic">No Tier {activeTier} referrals yet.</p>
              ) : tiers[activeTier].slice(0,50).map(m => (
                <div key={m.id} className="flex items-start justify-between gap-3 py-2 border-b border-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-gray-800 break-all">{m.name || m.id}</p>
                    <p className="text-[10px] text-gray-400 break-all">{m.email || m.phone || m.id}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-black text-primary uppercase">T{activeTier}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">
              <p className="text-[10px] text-gray-400 font-medium italic leading-relaxed break-words">
                * The 8% deposit commission is credited once after a direct referral's first trade settles.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 text-center px-4 pb-8 opacity-20">
           <p className="break-words text-[9px] text-gray-900 font-black uppercase tracking-[0.15em] sm:tracking-[0.4em]">Clipher Forge Network Engine</p>
        </div>
      </div>
    </div>
  );
};

export default TeamView;
