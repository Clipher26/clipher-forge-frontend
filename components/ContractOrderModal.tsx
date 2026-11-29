
import React, { useEffect, useState } from 'react';
import api from '../api';
import { Investment, TradeRecord } from '../types';

interface ContractOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  trades: TradeRecord[];
}

const formatPlanDate = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';

const ContractOrderModal: React.FC<ContractOrderModalProps> = ({ isOpen, onClose, trades }) => {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loadingInvestments, setLoadingInvestments] = useState(false);
  const [investmentError, setInvestmentError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingInvestments(true);
    setInvestmentError('');
    api.get('/api/vip/investments')
      .then((res) => {
        if (cancelled) return;
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        const now = Date.now();
        setInvestments(data.filter((inv: Investment) =>
          inv.status === 'Active' && (!inv.expiresAt || new Date(inv.expiresAt).getTime() > now),
        ));
      })
      .catch(() => {
        if (!cancelled) setInvestmentError('Unable to load the active investment plan.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInvestments(false);
      });
    return () => { cancelled = true; };
  }, [isOpen]);

  if (!isOpen) return null;

  const now = Date.now();
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  const weeklyTrades = trades.filter(t => t.timestamp != null && (now - t.timestamp) < oneWeekMs);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md" onClick={onClose}></div>
      
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-bottom-4 duration-300 md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-lg">
        {/* Uniform Header */}
        <header className="flex min-h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)] shadow-sm">
          <button type="button" onClick={onClose} aria-label="Close contract orders" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white hover:opacity-80 transition-opacity">
            <i className="fa-solid fa-arrow-left text-xl" aria-hidden="true"></i>
          </button>
          <h2 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Contract Order</h2>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white">
          <div className="bg-[#f8f8f8] border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4">
            <span className="inline-block max-w-full break-words text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-black uppercase tracking-widest leading-relaxed">ACTIVE INVESTMENT PLAN</span>
          </div>

          <div className="border-b border-gray-100 bg-white">
            {loadingInvestments ? (
              <div className="px-4 py-5 text-xs text-gray-400 break-words sm:px-6">Loading investment plan...</div>
            ) : investmentError ? (
              <div className="px-4 py-5 text-xs text-red-500 break-words sm:px-6">{investmentError}</div>
            ) : investments.length === 0 ? (
              <div className="px-4 py-5 text-xs text-gray-400 break-words sm:px-6">No active investment plan.</div>
            ) : investments.map((investment) => (
              <div key={investment.id} className="px-4 py-5 border-b border-gray-50 last:border-0 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                  <p className="min-w-0 flex-1 break-words text-sm font-black text-gray-900 uppercase">{investment.tierName}</p>
                  <span className="shrink-0 break-words text-[10px] bg-green-50 text-green-600 px-2 py-1 rounded font-black uppercase">Active</span>
                </div>
                <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 min-[400px]:gap-4">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Next payout date</span>
                    <span className="text-[11px] font-bold text-gray-700 break-words [overflow-wrap:anywhere]">{investment.nextPayoutAt ? formatPlanDate(investment.nextPayoutAt) : 'No further payouts'}</span>
                  </div>
                  <div className="flex min-w-0 flex-col min-[400px]:text-right">
                    <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Plan expiration date</span>
                    <span className="text-[11px] font-bold text-gray-700 break-words [overflow-wrap:anywhere]">{investment.expiresAt ? formatPlanDate(investment.expiresAt) : 'Not set'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#f8f8f8] border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4">
            <span className="inline-block max-w-full break-words text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-black uppercase tracking-widest leading-relaxed">WEEKLY NODES</span>
          </div>

          {weeklyTrades.length === 0 ? (
            <div className="p-8 text-center text-gray-400 break-words sm:p-12">
              <i className="fa-solid fa-chart-pie text-4xl mb-4 opacity-20" aria-hidden="true"></i>
              <p className="text-sm">No contract executions detected this week.</p>
            </div>
          ) : (
            weeklyTrades.map((trade) => (
              <div key={trade.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                <div className="px-4 py-5 sm:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 mb-4">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                       <span className="min-w-0 break-all text-sm font-black text-gray-900 uppercase">{trade.symbol}</span>
                       <span className={`shrink-0 break-words text-[10px] px-2 py-0.5 rounded font-black uppercase tracking-tighter ${
                         trade.direction === 'CALL' ? 'bg-positive/10 text-positive' : 'bg-negative/10 text-negative'
                       }`}>
                         {trade.direction}
                       </span>
                    </div>
                    <span className="w-full min-w-0 break-all text-left text-xs font-bold text-gray-400 font-mono min-[400px]:ml-auto min-[400px]:w-auto min-[400px]:max-w-[50%] min-[400px]:text-right">#{trade.id}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-y-4 min-[400px]:grid-cols-2 min-[400px]:gap-4">
                    <div className="flex min-w-0 flex-col">
                      <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Entry Price</span>
                      <span className="text-sm font-bold text-gray-800 break-words [overflow-wrap:anywhere]">{trade.entryPrice}</span>
                    </div>
                    <div className="flex min-w-0 flex-col min-[400px]:text-right">
                      <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Quantity</span>
                      <span className="text-sm font-bold text-gray-800 break-words [overflow-wrap:anywhere]">{trade.amount.toFixed(2)} USDT</span>
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Time</span>
                      <span className="text-[11px] text-gray-500 break-words [overflow-wrap:anywhere]">{trade.time}</span>
                    </div>
                    <div className="flex min-w-0 flex-col min-[400px]:text-right">
                      <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Status</span>
                      <span className="text-[11px] text-primary font-black uppercase tracking-widest italic break-words [overflow-wrap:anywhere]">{trade.status}</span>
                    </div>
                  </div>
                  {trade.lossReason && (
                    <div className="mt-4 rounded-md bg-negative/10 px-3 py-2">
                      <span className="text-[10px] text-negative font-black uppercase tracking-widest">Loss reason</span>
                      <p className="text-[11px] text-negative font-bold mt-1">{trade.lossReason}</p>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="shrink-0 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-end border-t border-gray-100 sm:px-6 sm:pt-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
           <p className="break-words text-[10px] text-gray-300 uppercase font-black tracking-widest italic">Forge Protocol v1.4.2</p>
        </div>
      </div>
    </div>
  );
};

export default ContractOrderModal;
