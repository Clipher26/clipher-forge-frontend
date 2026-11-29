
import React, { useEffect, useMemo, useState } from 'react';
import { TickerData, TradeSubmissionResult, User } from '../types';
import api from '../api';

const getRemainingSeconds = (settlesAt: string) => Math.max(0, Math.ceil((new Date(settlesAt).getTime() - Date.now()) / 1000));

const formatCountdown = (totalSeconds: number) => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

interface TradeViewProps {
  symbol: string;
  ticker: TickerData | null;
  onBack: () => void;
  user?: User | null;
  onPlaceTrade?: (symbol: string, direction: 'CALL' | 'PUT', amount: number, price: string, yieldRate: number, period: string, signalId?: string) => Promise<TradeSubmissionResult | void>;
  onViewHistory?: () => void;
  activeSignal?: any;
}

const TradeView: React.FC<TradeViewProps> = ({ symbol, ticker, onBack, user, onPlaceTrade, onViewHistory, activeSignal }) => {
  const [tradeAmount, setTradeAmount] = useState('');
  const [tradeDirection, setTradeDirection] = useState<'CALL' | 'PUT'>('CALL');
  const [selectedPeriod, setSelectedPeriod] = useState<{ label: string; yield: number }>({ label: '60 S', yield: 0.30 });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resettling, setResettling] = useState(false);
  const [submittedTrade, setSubmittedTrade] = useState<TradeSubmissionResult | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const handleResettle = async () => {
    setResettling(true);
    try {
      const res = await api.post('/api/trades/resettle');
      if (res.data.success) {
        alert(`Trade resettle complete: ${res.data.settled} trades settled.`);
      }
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Resettle failed');
    } finally {
      setResettling(false);
    }
  };

  const periods = [
    { label: '60 S', yield: 0.30 },
    { label: '120 S', yield: 0.35 },
    { label: '300 S', yield: 0.45 }
  ];

  const sigActive = !!(activeSignal?.id && activeSignal?.expiresAt && new Date(activeSignal.expiresAt).getTime() > Date.now() && activeSignal?.isActive !== false);
  useEffect(() => {
    if (!sigActive || !activeSignal) return;
    if (activeSignal.direction === 'CALL' || activeSignal.direction === 'PUT') setTradeDirection(activeSignal.direction);
    const p = String(activeSignal.period || '').toLowerCase();
    const found = periods.find(x => x.label.replace(/\s+/g,'').toLowerCase() === p || x.label.toLowerCase().startsWith(p));
    if (found) setSelectedPeriod(found);
  }, [sigActive, activeSignal?.id]);

  useEffect(() => {
    if (!submittedTrade) return;
    const updateCountdown = () => setRemainingSeconds(getRemainingSeconds(submittedTrade.settlesAt));
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [submittedTrade]);

  const currentPrice = ticker?.lastPrice || '0.00';
  
  const moneyValue = parseFloat(tradeAmount) || 0;

  const expectedPayout = useMemo(() => {
    if (!moneyValue) return 0;
    const grossProfit = moneyValue * selectedPeriod.yield;
    // We deduct the 10% tax from the PROFIT portion only
    const tax = grossProfit * 0.10;
    return moneyValue + (grossProfit - tax);
  }, [moneyValue, selectedPeriod]);

  const handleConfirmOrder = async () => {
    if (!moneyValue || moneyValue <= 0) {
      alert("Please enter a valid amount.");
      return;
    }
    if (user && user.balance < moneyValue) {
      alert("Insufficient balance.");
      return;
    }

    if (user && moneyValue > user.balance * 0.1) {
      alert("Risk Control: You can only trade up to 10% of your available balance.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (onPlaceTrade) {
        const result = await onPlaceTrade(symbol, tradeDirection, moneyValue, currentPrice, selectedPeriod.yield, selectedPeriod.label, sigActive ? activeSignal?.id : undefined);
        if (result) {
          setRemainingSeconds(getRemainingSeconds(result.settlesAt));
          setSubmittedTrade(result);
        }
      }
      setTradeAmount('');
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in slide-in-from-right duration-300">      {/* Top Header */}
      <header className="flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top)]">
        <h2 className="min-w-0 break-all text-gray-800 font-bold text-sm">{symbol.replace('USDT', '')}/USDT</h2>
        <div className="flex shrink-0 items-center gap-2">
          <button onClick={handleResettle} disabled={resettling} className="min-h-11 text-[10px] font-black text-primary uppercase disabled:opacity-50 active:scale-95 transition-all px-3 py-1 rounded bg-primary/10">
            {resettling ? 'Resettling...' : 'Resettle'}
          </button>
          <button onClick={onBack} aria-label="Close trade view" className="flex h-11 w-11 items-center justify-center text-gray-400 hover:text-gray-600">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>
      </header>

      {submittedTrade && (
        <div className="absolute inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex flex-col items-center overflow-y-auto overscroll-contain bg-white px-4 py-6 text-center" aria-live="polite">
          <div className="my-auto flex w-full max-w-sm flex-col items-center">
          {remainingSeconds > 0 ? (
            <>
              <div className="relative mb-4 sm:mb-6 flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border-4 border-primary/20 bg-primary/5">
                <i className="fa-solid fa-clock absolute -right-2 -top-2 animate-pulse text-2xl text-primary" aria-hidden="true"></i>
                <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-gray-900">{formatCountdown(remainingSeconds)}</span>
              </div>
              <h3 className="text-lg font-black text-gray-900">{submittedTrade.multipleEntry ? 'Multiple entry detected' : 'Trade submitted'}</h3>
              <p className={`mt-2 text-sm font-bold ${submittedTrade.multipleEntry ? 'text-negative' : 'text-primary'}`}>
                {submittedTrade.multipleEntry ? (submittedTrade.lossReason || 'multiple entry detected') : 'Calculating trade return...'}
              </p>
              {submittedTrade.multipleEntry && (
                <p className="mt-2 text-[11px] font-bold text-gray-500">This entry will settle as a loss.</p>
              )}
              <p className="mt-4 text-[11px] font-bold uppercase text-gray-500">
                {submittedTrade.period.replace(/\s+/g, '')} • {tradeDirection === 'CALL' ? 'LONG' : 'SHORT'} • {symbol.replace('USDT', '')}/USDT
              </p>
              <p className="mt-2 break-all text-[10px] text-gray-400">Order #{submittedTrade.orderId}</p>
            </>
          ) : (
            <>
              <div className="mb-4 sm:mb-6 flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full bg-positive/10 text-positive">
                <i className="fa-solid fa-circle-check text-4xl sm:text-5xl" aria-hidden="true"></i>
              </div>
              <h3 className="text-lg font-black text-gray-900">Trade period complete</h3>
              <p className="mt-3 max-w-xs text-sm font-bold leading-relaxed text-gray-600">check trade return in transaction history</p>
              <p className="mt-2 break-all text-[10px] text-gray-400">Order #{submittedTrade.orderId}</p>
              <button
                type="button"
                onClick={onViewHistory || onBack}
                className="mt-5 sm:mt-8 w-full max-w-xs rounded-xl bg-primary px-4 py-3 text-sm font-black text-white shadow-md active:scale-[0.98]"
              >
                View transaction history
              </button>
            </>
          )}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-5 sm:space-y-6">
        {sigActive && (
          <div className="bg-bybit/10 border border-bybit/30 rounded-xl p-3 text-[11px]">
            <p className="font-black text-bybit uppercase">Active Admin Signal (applies to any crypto)</p>
            <p className="text-gray-700 font-bold mt-1">{activeSignal.symbol} • {activeSignal.direction === 'CALL' ? 'LONG' : 'SHORT'} • {String(activeSignal.period||'').toUpperCase()} • {activeSignal.yield} • expires {new Date(activeSignal.expiresAt).toLocaleTimeString()}</p>
            <p className="text-gray-500 mt-1">Trades after expiry may result in loss.</p>
            {!user?.isAdmin && (
              <p className="text-gray-500 mt-1">One entry per daily signal. A second entry loses its stake and is marked “multiple entry detected”.</p>
            )}
          </div>
        )}
        {/* Direction Selection */}
        <div className="space-y-3">
          <p className="text-xs font-medium text-gray-700">Direction</p>
          <div className="flex gap-2">
            <button 
              onClick={() => setTradeDirection('CALL')}
              className={`flex-1 py-3 rounded-md font-bold text-sm transition-all ${
                tradeDirection === 'CALL' ? 'bg-positive text-white' : 'bg-gray-100 text-gray-500'
              }`}
            >
              LONG
            </button>
            <button 
              onClick={() => setTradeDirection('PUT')}
              className={`flex-1 py-3 rounded-md font-bold text-sm transition-all ${
                tradeDirection === 'PUT' ? 'bg-negative text-white' : 'bg-gray-100 text-gray-500'
              }`}
            >
              SHORT
            </button>
          </div>
        </div>

        {/* Selection period */}
        <div className="space-y-3">
          <p className="text-xs font-medium text-gray-700">Selection period</p>
          <div className="flex gap-2">
            {periods.map(p => (
              <button 
                key={p.label}
                onClick={() => setSelectedPeriod(p)}
                className={`flex-1 py-3 rounded-md flex flex-col items-center justify-center transition-all ${
                  selectedPeriod.label === p.label 
                  ? 'bg-primary text-white scale-105' 
                  : 'bg-gray-100 text-gray-500'
                }`}
              >
                <span className="text-sm font-bold">{p.label}</span>
                <span className="text-[10px] font-medium">{(p.yield * 100).toFixed(0)}%</span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom amount */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-700">Custom amount</p>
          <div className="bg-[#e9e9e9] rounded-md overflow-hidden">
            <input 
              type="number"
              value={tradeAmount}
              onChange={(e) => setTradeAmount(e.target.value)}
              placeholder="Please enter amount"
              className="w-full bg-transparent py-4 px-4 text-sm text-gray-800 placeholder:text-gray-400 outline-none"
            />
          </div>
          <p className="text-xs font-medium text-gray-700">
            Available : <span className="text-gray-800">{user?.balance.toFixed(2) || '0.00'}</span>
          </p>
        </div>

        {/* Stats Row - Matches Screenshot */}
        <div className="grid grid-cols-2 gap-4 border-t border-gray-50 pt-5 text-center sm:grid-cols-4 sm:pt-6">
          <div className="min-w-0">
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Direction</p>
            <p className="break-all text-xs font-bold text-positive">{tradeDirection === 'CALL' ? 'LONG' : 'SHORT'}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Price</p>
            <p className="break-all text-xs font-bold text-negative">{parseFloat(currentPrice).toFixed(2)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Money</p>
            <p className="break-all text-xs font-bold text-gray-800">{moneyValue}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Expected</p>
            <p className="break-all text-xs font-bold text-primary">{expectedPayout.toFixed(0)}</p>
          </div>
        </div>
      </div>

      {/* Confirm Order Button - Matches Screenshot */}
      <div className="shrink-0 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <button 
          onClick={handleConfirmOrder}
          disabled={isSubmitting}
          className="w-full bg-primary text-white py-4 rounded-md font-bold text-sm shadow-md active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isSubmitting ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Confirm order'}
        </button>
      </div>

      {/* Side Arrow Indicator like in image */}
      <div className="fixed right-0 top-1/2 -translate-y-1/2 hidden min-[380px]:block" aria-hidden="true">
        <div className="bg-[#0b0c2e] w-6 h-10 rounded-l-full flex items-center justify-center">
            <i className="fa-solid fa-chevron-left text-white text-[10px]"></i>
        </div>
      </div>
    </div>
  );
};

export default React.memo(TradeView);
