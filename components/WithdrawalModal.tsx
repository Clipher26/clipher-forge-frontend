import React, { useState, useMemo, useEffect } from 'react';
import api from '../api';
import { User } from '../types';

// Withdrawal networks and fees. Total transfer fee = fixed gas fee + 5%
// transfer fee of the requested amount.
const CHAIN_CONFIG: Record<string, {
  label: string;
  icon: string;
  iconSolid?: boolean;
  minWithdrawal: number;
  gasFee: number;
  transferFeeRate: number;
}> = {
  BEP20: { label: 'BEP20 · BSC', icon: 'bnb', minWithdrawal: 5, gasFee: 1, transferFeeRate: 0.05 },
  TON:   { label: 'TON · Open Network', icon: 'coins', iconSolid: true, minWithdrawal: 5, gasFee: 1, transferFeeRate: 0.05 },
  ETH:   { label: 'ETH · Ethereum', icon: 'ethereum', minWithdrawal: 10, gasFee: 5, transferFeeRate: 0.05 },
  SOL:   { label: 'SOL · Solana', icon: 'solana', minWithdrawal: 10, gasFee: 2, transferFeeRate: 0.05 },
};

function chainFee(chain: string, amount: number) {
  const cfg = CHAIN_CONFIG[chain] || CHAIN_CONFIG.BEP20;
  const gasFee = Math.round(cfg.gasFee * 100) / 100;
  const transferFee = Math.round((amount * cfg.transferFeeRate) * 100) / 100;
  const totalFee = Math.round((gasFee + transferFee) * 100) / 100;
  return { ...cfg, gasFee, transferFee, totalFee, netAmount: Math.round((amount - totalFee) * 100) / 100 };
}

const DEFAULT_CHAIN: WithdrawalChain = 'BEP20';

interface WithdrawalLimits {
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  weeklyLimit: number;
  weeklyUsed: number;
  weeklyRemaining: number;
  monthlyLimit: number;
  monthlyUsed: number;
  monthlyRemaining: number;
}

interface WithdrawalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (amount: number) => void;
  onOpenSettings?: () => void;
  user?: User | null;
}

type WithdrawalChain = 'BEP20' | 'TON' | 'ETH';
type WithdrawalStep = 'AMOUNT' | 'PIN' | 'OTP_VERIFY' | 'PROCESSING' | 'SUCCESS' | 'BLOCKED' | 'FREEZE' | 'NO_ADDRESS' | 'NO_PIN';

const WithdrawalModal: React.FC<WithdrawalModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenSettings,
  user,
}) => {
  const [step, setStep] = useState<WithdrawalStep>('AMOUNT');
  const [chain, setChain] = useState<WithdrawalChain>(DEFAULT_CHAIN);
  const [amount, setAmount] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [withdrawalCode, setWithdrawalCode] = useState<string | null>(null);
  const [withdrawalResult, setWithdrawalResult] = useState<{
    coinAmount: number;
    usdPrice: number;
    netAmount: number;
    coin: string;
    chain: string;
  } | null>(null);
  const [withdrawalLimits, setWithdrawalLimits] = useState<WithdrawalLimits | null>(null);
  const [limitsLoading, setLimitsLoading] = useState(false);
  const [limitsError, setLimitsError] = useState('');
  const [blockUntilMs, setBlockUntilMs] = useState<number | null>(null);
  const [pendingWithdrawal, setPendingWithdrawal] = useState<{
    amount: number;
    chain: WithdrawalChain;
    address: string;
    pin: string;
    feeAmount: number;
    netArrivalUSDT: number;
  } | null>(null);

  // Restore pending withdrawal from sessionStorage on mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('pendingWithdrawal');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.amount && parsed.chain && parsed.address && parsed.pin) {
          setPendingWithdrawal(parsed);
          setAmount(String(parsed.amount));
          setChain(parsed.chain);
          setPin(parsed.pin);
          // If we have a pending withdrawal, go directly to OTP_VERIFY step
          setStep('OTP_VERIFY');
        }
      }
    } catch {}
  }, []);

  const hasPin = !!(user as any)?.withdrawalPin;

  // Withdrawal block window (server-set, e.g. bello 5-day block). When active we
  // show a countdown and refuse submissions server-side too.
const blockUntil = user?.withdrawalBlockUntil ? new Date(user.withdrawalBlockUntil).getTime() : null;
const BLOCK_DURATION_MS = 5 * 24 * 60 * 60 * 1000;
const blockStart = blockUntil ? blockUntil - BLOCK_DURATION_MS : null;
const nowMs = Date.now();
const isBlockedNow = !!(user as any)?.isWithdrawalBlocked || (blockUntil ? nowMs >= blockStart && nowMs < blockUntil : false);

// Global withdrawal freeze: 25 Dec 2026 00:00 WAT -> 05 Jan 2027 00:00 WAT.
const GLOBAL_FREEZE_START = Date.UTC(2026, 11, 24, 23, 0, 0);
const GLOBAL_FREEZE_END = Date.UTC(2027, 0, 4, 23, 0, 0);
const isGlobalFreezeActive = nowMs >= GLOBAL_FREEZE_START && nowMs < GLOBAL_FREEZE_END;
const globalFreezeUntilMs = GLOBAL_FREEZE_END;

  // Parse withdrawal addresses from user.withdrawalMethod (JSON string or legacy single address)
  const walletAddresses = useMemo(() => {
    const raw = (user as any)?.withdrawalMethod;
    if (!raw) return { BEP20: '', TON: '', ETH: '', SOL: '' };
    if (typeof raw === 'string') {
      if (raw.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(raw);
          return { BEP20: parsed.BEP20 || '', TON: parsed.TON || '', ETH: parsed.ETH || '', SOL: parsed.SOL || '' };
        } catch {
          return { BEP20: raw, TON: '', ETH: '', SOL: '' };
        }
      }
      return { BEP20: raw, TON: '', ETH: '', SOL: '' };
    }
    return { BEP20: '', TON: '', ETH: '', SOL: '' };
  }, [user]);

  const address = walletAddresses[chain] || '';

  useEffect(() => {
    if (isOpen) {
      // Don't reset if we have a pending withdrawal from Telegram redirect
      if (pendingWithdrawal) {
        return;
      }
      setAmount('');
      setOtpCode('');
      setPin('');
      setError('');
      setChain(DEFAULT_CHAIN);
      setWithdrawalCode(null);
      setPendingWithdrawal(null);
      setWithdrawalResult(null);
      if (isGlobalFreezeActive) {
        setStep('FREEZE');
        setBlockUntilMs(globalFreezeUntilMs);
      } else if (isBlockedNow) {
        setStep('BLOCKED');
        setBlockUntilMs(blockUntil);
      } else if (!walletAddresses.BEP20 && !walletAddresses.TON && !walletAddresses.ETH && !walletAddresses.SOL) {
        setStep('NO_ADDRESS');
      } else if (!hasPin) {
        setStep('NO_PIN');
      } else {
        setStep('AMOUNT');
      }
    } else {
      setBlockUntilMs(null);
    }
  }, [user, isOpen, walletAddresses, hasPin, pendingWithdrawal, isBlockedNow, blockUntil, isGlobalFreezeActive, globalFreezeUntilMs]);

  useEffect(() => {
    if (!isOpen) return;
    if (!user?.id) {
      setWithdrawalLimits(null);
      setLimitsLoading(false);
      setLimitsError('Sign in to load withdrawal limits.');
      return;
    }

    let active = true;
    setWithdrawalLimits(null);
    setLimitsLoading(true);
    setLimitsError('');
    api.get('/api/withdrawals/limits')
      .then(res => {
        if (active) setWithdrawalLimits(res.data);
      })
      .catch((e: any) => {
        if (active) setLimitsError(e.response?.data?.message || 'Unable to load withdrawal limits. Please try again.');
      })
      .finally(() => {
        if (active) setLimitsLoading(false);
      });

    return () => { active = false; };
  }, [isOpen, user?.id]);

  // Countdown tick while the withdrawal block is active.
  useEffect(() => {
    if (!isBlockedNow || !blockUntilMs) return;
    const t = setInterval(() => {
      const remaining = blockUntilMs - Date.now();
      if (remaining <= 0) {
        setBlockUntilMs(null);
        // Re-evaluate step on next mount/open; clear so the AMOUNT path can open.
      }
    }, 1000);
    return () => clearInterval(t);
  }, [isBlockedNow, blockUntilMs]);

// Reset the FREEZE step once the global freeze window ends.
useEffect(() => {
    if (step !== 'FREEZE') return;
    const t = setInterval(() => {
      if (Date.now() >= GLOBAL_FREEZE_END) {
        setBlockUntilMs(null);
        if (!walletAddresses.BEP20 && !walletAddresses.TON && !walletAddresses.ETH && !walletAddresses.SOL) {
          setStep('NO_ADDRESS');
        } else if (!hasPin) {
          setStep('NO_PIN');
        } else {
          setStep('AMOUNT');
        }
      }
    }, 1000);
    return () => clearInterval(t);
  }, [step, walletAddresses, hasPin]);

  const unlockBal = Number((user as any)?.unlockBalance || 0);
  const parsedAmount = parseFloat(amount) || 0;
  const { gasFee, transferFee, totalFee, netAmount, minWithdrawal } = chainFee(chain, parsedAmount);
  const feeAmount = totalFee;
  const isCoinChain = chain !== 'BEP20';
  const coinSymbol = CHAIN_CONFIG[chain].coin;
  // Estimated coin amount (frontend estimate; final conversion done server-side at live price).
  const estimatedCoinAmount = isCoinChain ? Math.round((parsedAmount / 1) * 1e8) / 1e8 : parsedAmount;
  const netArrivalUSDT = netAmount;

  // Explicit reason why "Continue" cannot proceed
  const blockReason = !address || address.length < 20
    ? `No ${chain} wallet address is bound. Bind one in Settings → Withdrawal method.`
    : parsedAmount <= 0
      ? ''
      : parsedAmount < minWithdrawal
        ? `Minimum ${chain} withdrawal is $${minWithdrawal.toFixed(2)}.`
    : parsedAmount > unlockBal
      ? `Amount exceeds your withdrawable unlock balance of $${unlockBal.toFixed(2)}.`
          : limitsLoading
            ? 'Loading your withdrawal limits...'
            : !withdrawalLimits
              ? limitsError || 'Withdrawal limits are unavailable. Please try again.'
              : parsedAmount > withdrawalLimits.dailyRemaining
                ? `Daily limit: ${withdrawalLimits.dailyRemaining.toFixed(2)} USDT remaining today.`
                : parsedAmount > withdrawalLimits.weeklyRemaining
                  ? `Weekly limit: ${withdrawalLimits.weeklyRemaining.toFixed(2)} USDT remaining.`
                : parsedAmount > withdrawalLimits.monthlyRemaining
                  ? `Monthly limit: ${withdrawalLimits.monthlyRemaining.toFixed(2)} USDT remaining.`
                  : '';

  const handleRequestWithdrawal = () => {
    if (!parsedAmount || parsedAmount < minWithdrawal) {
      setError(`Minimum ${chain} withdrawal is $${minWithdrawal.toFixed(2)}`);
      return;
    }
    if (parsedAmount > unlockBal) {
      setError(`Amount exceeds available unlock balance: $${unlockBal.toFixed(2)}`);
      return;
    }
    if (limitsLoading || !withdrawalLimits) {
      setError(limitsError || 'Withdrawal limits are unavailable. Please try again.');
      return;
    }
    if (parsedAmount > withdrawalLimits.dailyRemaining) {
      setError(`Daily limit: ${withdrawalLimits.dailyRemaining.toFixed(2)} USDT remaining today.`);
      return;
    }
    if (parsedAmount > withdrawalLimits.weeklyRemaining) {
      setError(`Weekly limit: ${withdrawalLimits.weeklyRemaining.toFixed(2)} USDT remaining.`);
      return;
    }
    if (parsedAmount > withdrawalLimits.monthlyRemaining) {
      setError(`Monthly limit: ${withdrawalLimits.monthlyRemaining.toFixed(2)} USDT remaining.`);
      return;
    }
    if (!address || address.length < 20) {
      setError(`No ${chain} wallet address found. Please bind one in your profile.`);
      return;
    }
    setError('');
    setPin('');
    setStep('PIN');
  };

  const handlePinConfirm = () => {
    if (!pin || pin.length !== 6) { setError('Enter your 6-digit withdrawal PIN'); return; }
    setError('');
    setOtpCode('');
    // Save pending withdrawal to sessionStorage before redirect
    const pending = {
      amount: parsedAmount,
      chain,
      address,
      pin: pin.trim(),
      feeAmount,
      netArrivalUSDT,
    };
    sessionStorage.setItem('pendingWithdrawal', JSON.stringify(pending));
    setPendingWithdrawal(pending);
    // Go straight to the OTP step. We do NOT navigate or open anything here, so
    // the page can't hard-refresh or bounce back to the dashboard. The Telegram
    // bot is opened by the user tapping "Open Telegram Bot" on the OTP screen.
    setStep('OTP_VERIFY');
  };

  // Open the Telegram verification bot in a new tab. Invoked from an explicit
  // button click on the OTP screen so the browser treats it as a user gesture
  // (popup allowed). The deep-link passes the account email so the bot issues
  // the code for the same address the backend verifies against.
  const openTelegramBot = () => {
    const email = String((user as any)?.email || '').trim().toLowerCase();
    const botUrl = email
      ? `https://t.me/CF_withdrawVerify_bot?start=${encodeURIComponent(email)}`
      : 'https://t.me/CF_withdrawVerify_bot';
    const botTab = window.open(botUrl, '_blank');
    if (botTab) {
      try { botTab.opener = null; } catch {}
    } else {
      setError('Pop-up blocked. Tap "Open Telegram bot" again, or use the link below.');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length !== 6) { setError('Enter the 6-digit code from the Telegram bot'); return; }
    // Use pending withdrawal data if available (after Telegram redirect)
    const pending = pendingWithdrawal;
    const submitAmount = pending?.amount ?? parsedAmount;
    const submitChain = pending?.chain ?? chain;
    const submitAddress = pending?.address ?? address;
    const submitPin = pending?.pin ?? pin.trim();
    
    if (!submitAmount || !submitAddress || !submitPin) {
      setError('Withdrawal session expired. Please start over.');
      setStep('AMOUNT');
      return;
    }
    
    setOtpVerifying(true);
    setError('');
    try {
      // Submit the withdrawal with PIN; the backend verifies the OTP internally
      setIsProcessing(true);
      setStep('PROCESSING');
      
      const submitCoin = submitChain === 'BEP20' ? 'USDT' : CHAIN_CONFIG[submitChain]?.coin || 'USDT';
      
      const res = await api.post('/api/withdrawals', {
        amount: submitAmount,
        address: submitAddress,
        coin: submitCoin,
        chain: submitChain,
        method: submitCoin,
        otpCode: otpCode.trim(),
        pin: submitPin,
      });

      if (res.data.success) {
        // Clear pending withdrawal on success
        sessionStorage.removeItem('pendingWithdrawal');
        setPendingWithdrawal(null);
        setWithdrawalResult({
          coinAmount: res.data.coinAmount ?? 0,
          usdPrice: res.data.usdPrice ?? 1,
          netAmount: res.data.netAmount ?? 0,
          coin: submitCoin,
          chain: submitChain,
        });
        onSuccess(submitAmount);
        setWithdrawalCode(res.data.code || null);
        setStep('SUCCESS');
      } else {
        // Stay on the OTP screen (don't bounce back) so the user can re-enter
        // the code — e.g. it expired or was mistyped — and submit again.
        setError(res.data.message || 'Withdrawal failed. Please try again.');
        setOtpCode('');
        setStep('OTP_VERIFY');
      }
    } catch (e: any) {
      // Network/server error: keep the entered code so they can retry, and
      // stay on the OTP step instead of resetting the whole flow.
      setError(e.response?.data?.message || 'Network error. Please try again.');
      setStep('OTP_VERIFY');
    } finally {
      setOtpVerifying(false);
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl animate-in fade-in duration-300 md:h-auto md:max-h-[90dvh] md:max-w-md md:rounded-3xl">
        <header className="flex min-h-[3.5rem] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)] shadow-sm">
          <button
            onClick={() => {
              if (step === 'PIN') setStep('AMOUNT');
              else if (step === 'OTP_VERIFY') setStep('PIN');
              else onClose();
            }}
            className="text-white p-1"
          >
            <i className="fa-solid fa-arrow-left text-2xl"></i>
          </button>
          <h2 className="ml-4 text-white font-black text-sm tracking-tight uppercase italic">Withdraw</h2>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
{step === 'FREEZE' && (
            <div className="py-6 flex flex-col items-center text-center space-y-4">
              <img src="/withdrawal-break.png" alt="Withdrawal break announcement" className="w-full max-h-[60vh] object-contain rounded-xl" />
              <div className="text-[11px] font-black text-red-600 space-y-1">
                <p>Withdrawals resume in:</p>
                <div className="flex justify-center gap-2 text-xs font-mono">
                  <span>{Math.max(0, Math.floor((globalFreezeUntilMs - Date.now()) / 86400000))}d</span>
                  <span>{Math.max(0, Math.floor(((globalFreezeUntilMs - Date.now()) % 86400000) / 3600000))}h</span>
                  <span>{Math.max(0, Math.floor(((globalFreezeUntilMs - Date.now()) % 3600000) / 60000))}m</span>
                  <span>{Math.max(0, Math.floor(((globalFreezeUntilMs - Date.now()) % 60000) / 1000))}s</span>
                </div>
              </div>
              <button onClick={onClose} className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase">
                Close
              </button>
            </div>
          )}

          {step === 'BLOCKED' && (
            <div className="py-12 flex flex-col items-center text-center space-y-6">
              <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-ban text-3xl text-red-500"></i>
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase">Withdrawals Frozen</h3>
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                  Withdrawals are blocked for this account. You can withdraw again on{' '}
                  <span className="font-black text-red-600">
                    {blockUntilMs ? new Date(blockUntilMs).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'the scheduled time'}
                  </span>{'.'}
                </p>
                {blockUntilMs && (
                  <div className="mt-3 text-[11px] font-black text-red-600 space-y-1">
                    <p>Withdrawal available in:</p>
                    <div className="flex justify-center gap-2 text-xs font-mono">
                      <span>{blockUntilMs > Date.now() ? Math.max(0, Math.floor((blockUntilMs - Date.now()) / 86400000)) : 0}d</span>
                      <span>{blockUntilMs > Date.now() ? Math.max(0, Math.floor(((blockUntilMs - Date.now()) % 86400000) / 3600000)) : 0}h</span>
                      <span>{blockUntilMs > Date.now() ? Math.max(0, Math.floor(((blockUntilMs - Date.now()) % 3600000) / 60000)) : 0}m</span>
                      <span>{blockUntilMs > Date.now() ? Math.max(0, Math.floor(((blockUntilMs - Date.now()) % 60000) / 1000)) : 0}s</span>
                    </div>
                  </div>
                )}
              </div>
              <button onClick={onClose} className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase">
                Close
              </button>
            </div>
          )}

          {step === 'NO_ADDRESS' && (
            <div className="py-12 flex flex-col items-center text-center space-y-6">
              <div className="w-20 h-20 bg-orange-50 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-wallet text-3xl text-orange-500"></i>
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase">No Wallet Bound</h3>
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                  Please bind a USDT wallet address (BEP20, TON or ETH) in your profile before withdrawing.
                </p>
              </div>
              <button onClick={() => (onOpenSettings ? onOpenSettings() : onClose())} className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase">
                Bind Wallet Address
              </button>
            </div>
          )}

          {step === 'NO_PIN' && (
            <div className="py-12 flex flex-col items-center text-center space-y-6">
              <div className="w-20 h-20 bg-orange-50 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-lock text-3xl text-orange-500"></i>
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase">Withdrawal PIN Required</h3>
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                  You must set a 6-digit withdrawal PIN in Settings before you can withdraw.
                </p>
              </div>
              <button onClick={() => (onOpenSettings ? onOpenSettings() : onClose())} className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase">
                Set Withdrawal PIN
              </button>
            </div>
          )}

          {step === 'AMOUNT' && (
            <div className="space-y-5">
              <div className="bg-primary/5 border border-primary/15 rounded-2xl p-4">
                <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Available Unlock Balance</p>
                <p className="text-2xl font-black text-gray-900">${unlockBal.toFixed(2)} <span className="text-sm font-bold text-gray-400">USDT</span></p>
                <p className="text-[9px] text-gray-400 mt-1 font-medium">Withdrawable unlock assets only</p>
              </div>

              <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 space-y-2">
                <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Withdrawal limits (USDT)</p>
                {limitsLoading ? (
                  <p className="text-xs text-gray-400">Loading current usage...</p>
                ) : withdrawalLimits ? (
                  <>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-gray-500">Today</span>
                      <span className="font-bold text-gray-800">${withdrawalLimits.dailyUsed.toFixed(2)} / ${withdrawalLimits.dailyLimit.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-gray-500">This week</span>
                      <span className="font-bold text-gray-800">${withdrawalLimits.weeklyUsed.toFixed(2)} / ${withdrawalLimits.weeklyLimit.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-gray-500">This month</span>
                      <span className="font-bold text-gray-800">${withdrawalLimits.monthlyUsed.toFixed(2)} / ${withdrawalLimits.monthlyLimit.toFixed(2)}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-red-500">{limitsError || 'Withdrawal limits are unavailable.'}</p>
                )}
              </div>

              {/* Network selection */}
              <div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Network</p>
                <div className="grid grid-cols-3 gap-3">
                  {(['BEP20', 'TON', 'ETH', 'SOL'] as WithdrawalChain[]).map((c) => {
                    const cfg = CHAIN_CONFIG[c];
                    const hasAddr = (walletAddresses[c] || '').length >= 20;
                    return (
                      <button
                        key={c}
                        onClick={() => hasAddr && setChain(c)}
                        disabled={!hasAddr}
                        className={`rounded-xl border-2 p-3 text-center transition-all ${chain === c ? 'border-primary bg-primary/5' : 'border-gray-100 bg-gray-50'} ${!hasAddr ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <i className={`fa-${cfg.iconSolid ? 'solid' : 'brands'} fa-${cfg.icon} text-lg mb-1 block ${chain === c ? 'text-primary' : 'text-gray-400'}`}></i>
                        <p className={`text-[10px] font-black uppercase ${chain === c ? 'text-primary' : 'text-gray-500'}`}>
                          {cfg.label}
                        </p>
                        <p className="text-[9px] text-gray-400 mt-0.5">
                          {hasAddr ? 'Available' : 'Not bound'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {address && (
                <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-gray-400 font-black uppercase">Network</span>
                    <span className="text-[10px] font-black text-green-600">USDT · {chain}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="shrink-0 text-[10px] text-gray-400 font-black uppercase">Wallet</span>
                    <code title={address} className="min-w-0 break-all text-right text-[10px] font-mono text-gray-600">
                      {address}
                    </code>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Withdrawal Amount</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-primary font-black text-lg">$</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl py-4 pl-10 pr-4 text-gray-800 text-xl font-bold focus:ring-1 focus:ring-primary outline-none"
                  />
                </div>
                {error && <p className="text-[10px] text-red-500 font-bold uppercase text-center">{error}</p>}
              </div>

              {parsedAmount > 0 && (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3 shadow-sm">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Transaction Breakdown</p>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Withdrawal Amount</span>
                    <span className="font-bold text-gray-800">${parsedAmount.toFixed(2)} USDT</span>
                  </div>
                  {isCoinChain && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 flex items-center gap-1">
                        <i className="fa-solid fa-exchange-alt text-xs text-blue-400"></i>
                        Coin Amount ({coinSymbol})
                      </span>
                      <span className="font-bold text-blue-600">{estimatedCoinAmount.toFixed(8)} {coinSymbol}</span>
                      <span className="text-[9px] text-gray-400 ml-1">converted at live price</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <i className="fa-solid fa-gas-pump text-xs text-red-400"></i>
                      Gas Fee
                    </span>
                    <span className="font-bold text-red-500">-${gasFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <i className="fa-solid fa-percent text-xs text-red-400"></i>
                      Transfer Fee (5%)
                    </span>
                    <span className="font-bold text-red-500">-${transferFee.toFixed(2)}</span>
                  </div>
                  <div className="border-t border-gray-100 pt-3 flex justify-between">
                    <span className="font-black text-gray-800 text-sm uppercase">Total Transfer Fees</span>
                    <span className="font-bold text-red-500 text-sm">-${feeAmount.toFixed(2)}</span>
                  </div>
                  <div className="border-t border-gray-100 pt-3 flex justify-between">
                    <span className="font-black text-gray-800 text-sm uppercase">Net Arrival</span>
                    <span className="font-black text-primary text-sm">
                      {isCoinChain ? `${estimatedCoinAmount.toFixed(8)} ${coinSymbol} (est.)` : `${netArrivalUSDT.toFixed(2)} USDT`}
                    </span>
                  </div>
                  {isCoinChain && (
                    <div className="text-[9px] text-gray-400 text-right mt-0.5">
                      Final coin amount converted at live server price.
                    </div>
                  )}
                </div>
              )}

                  <div className="bg-red-50 border border-red-100 rounded-xl p-3">
                    <p className="text-[10px] text-red-500 font-black text-center uppercase leading-relaxed">
                      ⚠ Sending {isCoinChain ? coinSymbol : 'USDT'} to an invalid wallet address results in permanent loss of funds. Double-check the address and network before confirming.
                    </p>
                  </div>
            </div>
          )}

          {step === 'PIN' && (
            <div className="space-y-5">
              <div className="bg-primary/5 border border-primary/15 rounded-2xl p-5 text-center">
                <p className="text-[10px] text-primary font-black uppercase tracking-widest mb-2">Enter Withdrawal PIN</p>
                <p className="text-3xl font-black text-gray-900">
                  {isCoinChain ? `${estimatedCoinAmount.toFixed(8)} ${coinSymbol}` : `$${netArrivalUSDT.toFixed(2)}`}
                </p>
                <p className="text-xs text-gray-400 mt-1">After gas fee + 5% transfer fee</p>
              </div>
              <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3 shadow-sm">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Amount Requested</span>
                  <span className="font-bold text-gray-800">
                    ${parsedAmount.toFixed(2)} USDT{isCoinChain ? ` ≈ ${estimatedCoinAmount.toFixed(8)} ${coinSymbol}` : ''}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 flex items-center gap-1">
                    <i className="fa-solid fa-gas-pump text-xs text-red-400"></i>
                    Gas Fee
                  </span>
                  <span className="font-bold text-red-500">-${gasFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 flex items-center gap-1">
                    <i className="fa-solid fa-percent text-xs text-red-400"></i>
                    Transfer Fee (5%)
                  </span>
                  <span className="font-bold text-red-500">-${transferFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Net Arrival</span>
                  <span className="font-bold text-primary">
                    {isCoinChain ? `${estimatedCoinAmount.toFixed(8)} ${coinSymbol}` : `${netArrivalUSDT.toFixed(2)} USDT`}
                  </span>
                </div>
                <div className="border-t border-gray-50 pt-3 flex justify-between text-xs">
                  <span className="text-gray-500">Method</span>
                  <span className="font-bold text-gray-600">{coinSymbol} · {chain}</span>
                </div>
                <div className="flex items-start justify-between gap-3 text-xs">
                  <span className="shrink-0 text-gray-500">Destination</span>
                  <code title={address} className="min-w-0 break-all text-right font-mono text-gray-600 text-[10px]">{address}</code>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Withdrawal PIN (6 digits)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit PIN"
                  maxLength={6}
                  className="w-full bg-gray-50 border border-gray-100 rounded-xl py-4 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
                {error && <p className="text-[10px] text-red-500 font-bold uppercase text-center">{error}</p>}
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-gray-700 text-center leading-relaxed">
                  After entering your PIN, you'll be redirected to our Telegram bot to get a verification code:
                </p>
                <div className="flex items-center justify-center gap-2">
                  <i className="fa-brands fa-telegram text-lg text-blue-600"></i>
                  <span className="text-[10px] font-black text-blue-600 uppercase">t.me/CF_withdrawVerify_bot</span>
                </div>
                <p className="text-[9px] text-gray-500 text-center">
                  The bot will send you a 6-digit withdrawal code.
                </p>
                <p className="text-[9px] text-gray-400 text-center">
                  If redirect doesn't work, <a href="https://t.me/CF_withdrawVerify_bot" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">click here to open manually</a>.
                </p>
              </div>
            </div>
          )}

          {step === 'OTP_VERIFY' && (
            <div className="space-y-5">
              <div className="bg-primary/5 border border-primary/15 rounded-2xl p-5 text-center">
                <i className="fa-solid fa-shield-halved text-primary text-2xl mb-2"></i>
                <p className="text-[10px] text-primary font-black uppercase tracking-widest mb-2">Verify Code</p>
                <p className="text-xs text-gray-400 mt-1">Enter the 6-digit code from the Telegram bot.</p>
              </div>
              {pendingWithdrawal && (() => {
                const pChain = pendingWithdrawal.chain;
                const pIsCoin = pChain !== 'BEP20';
                const pCoin = CHAIN_CONFIG[pChain]?.coin || 'USDT';
                const pCoinAmt = pIsCoin ? Math.round((pendingWithdrawal.amount / 1) * 1e8) / 1e8 : pendingWithdrawal.amount;
                return (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3 shadow-sm">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Amount Requested</span>
                    <span className="font-bold text-gray-800">
                      ${pendingWithdrawal.amount.toFixed(2)} USDT{pIsCoin ? ` ≈ ${pCoinAmt.toFixed(8)} ${pCoin}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500 flex items-center gap-1">
                      <i className="fa-solid fa-gas-pump text-xs text-red-400"></i>
                      Gas Fee
                    </span>
                    <span className="font-bold text-red-500">-${pendingWithdrawal.feeAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Net Arrival</span>
                    <span className="font-bold text-primary">
                      {pIsCoin ? `${pCoinAmt.toFixed(8)} ${pCoin}` : `${pendingWithdrawal.netArrivalUSDT.toFixed(2)} USDT`}
                    </span>
                  </div>
                  <div className="border-t border-gray-50 pt-3 flex justify-between text-xs">
                    <span className="text-gray-500">Method</span>
                    <span className="font-bold text-gray-600">{pCoin} · {pChain}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3 text-xs">
                    <span className="shrink-0 text-gray-500">Destination</span>
                    <code title={pendingWithdrawal.address} className="min-w-0 break-all text-right font-mono text-gray-600 text-[10px]">{pendingWithdrawal.address}</code>
                  </div>
                </div>
                );
              })()}
              <div className="space-y-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code from Telegram bot"
                  maxLength={6}
                  className="w-full bg-gray-50 border border-gray-100 rounded-xl py-4 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
                {error && <p className="text-[10px] text-red-500 font-bold uppercase text-center">{error}</p>}
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-gray-700 text-center leading-relaxed">
                  Tap below to open our Telegram bot and get your 6-digit code, then enter it above.
                </p>
                <button
                  type="button"
                  onClick={openTelegramBot}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-3 rounded-xl font-black uppercase text-sm active:scale-[0.98] transition-all"
                >
                  <i className="fa-brands fa-telegram text-lg"></i>
                  Open Telegram Bot
                </button>
                <p className="text-[9px] text-gray-500 text-center">
                  If it doesn’t open,{' '}
                  <a href="https://t.me/CF_withdrawVerify_bot" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
                    tap here
                  </a>.
                </p>
              </div>
              <div className="pt-2 space-y-3">
                <button
                  onClick={handleVerifyOtp}
                  disabled={otpVerifying || otpCode.trim().length !== 6}
                  className="w-full bg-primary text-white py-4 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-sm disabled:opacity-70 flex items-center justify-center gap-2"
                >
                  {otpVerifying ? <><i className="fa-solid fa-spinner animate-spin"></i> Verifying...</> : 'Verify & Submit'}
                </button>
                <button
                  onClick={() => { 
                    sessionStorage.removeItem('pendingWithdrawal');
                    setPendingWithdrawal(null);
                    setStep('PIN'); 
                    setOtpCode(''); 
                  }}
                  className="w-full text-gray-400 text-xs font-bold uppercase py-2"
                >
                  Go Back
                </button>
              </div>
            </div>
          )}

          {step === 'PROCESSING' && (
            <div className="py-16 flex flex-col items-center text-center space-y-6">
              <div className="w-20 h-20 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase">Processing</h3>
                <p className="text-xs text-gray-500 mt-2">Submitting your withdrawal request...</p>
              </div>
            </div>
          )}

          {step === 'SUCCESS' && (() => {
            const sIsCoin = chain !== 'BEP20';
            const sCoin = withdrawalResult?.coin || CHAIN_CONFIG[chain]?.coin || 'USDT';
            const sNet = sIsCoin ? (withdrawalResult?.netAmount ?? 0) : netArrivalUSDT;
            const sFee = feeAmount;
            return (
            <div className="py-12 flex flex-col items-center text-center space-y-6">
              <div className="w-20 h-20 bg-green-50 border border-green-100 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-paper-plane text-3xl text-green-500"></i>
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase">Withdrawal Submitted</h3>
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                  <span className="text-primary font-black">{sIsCoin ? `${sNet.toFixed(8)} ${sCoin}` : `$${sNet.toFixed(2)} USDT`}</span> will be distributed within <span className="text-primary font-black">1-48 hours</span> by admin.
                </p>
              </div>
              <div className="w-full bg-gray-50 border border-gray-100 rounded-xl p-4 text-left space-y-2">
                <div className="flex justify-between">
                  <span className="text-[10px] text-gray-400 uppercase font-black">Net Amount</span>
                  <span className="text-[10px] font-black text-primary">
                    {sIsCoin ? `${sNet.toFixed(8)} ${sCoin}` : `$${sNet.toFixed(2)} USDT`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[10px] text-gray-400 uppercase font-black">Total Transfer Fees (gas + 5%)</span>
                  <span className="text-[10px] font-black text-red-500">-${sFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[10px] text-gray-400 uppercase font-black">Method</span>
                  <span className="text-[10px] font-black text-green-600">{sCoin} · {chain}</span>
                </div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="text-[10px] text-gray-400 uppercase font-black">Status</span>
                  <span className="min-w-0 break-words text-right text-[10px] font-black text-yellow-600">Pending Admin Approval (1-48 hrs)</span>
                </div>
                {withdrawalCode && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="shrink-0 text-[10px] text-gray-400 uppercase font-black">Auth Code</span>
                    <code title={withdrawalCode} className="min-w-0 break-all text-right text-[10px] font-black text-primary tracking-widest">{withdrawalCode}</code>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-gray-400 font-bold uppercase text-center">
                Your withdrawal will be processed by admin within 1-48 hours.
              </p>
              <button onClick={onClose} className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase active:scale-95 transition-all">
                Done
              </button>
            </div>
            );
          })()}
        </div>

        {step === 'AMOUNT' && (
          <div className="shrink-0 space-y-2 border-t border-gray-50 bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:space-y-3 sm:px-6 sm:py-4 md:py-6 md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {blockReason && (
              <p className="text-[11px] text-red-600 font-bold text-center leading-relaxed">{blockReason}</p>
            )}
            <button
              onClick={handleRequestWithdrawal}
              disabled={!parsedAmount || parsedAmount < minWithdrawal || limitsLoading || !withdrawalLimits || !!limitsError}
              className="w-full bg-primary text-white py-3 sm:py-4 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all disabled:opacity-40 shadow-md"
            >
              Continue
            </button>
          </div>
        )}

        {step === 'PIN' && (
          <div className="shrink-0 space-y-2 border-t border-gray-50 bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:space-y-3 sm:px-6 sm:py-4 md:py-6 md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <button
              onClick={handlePinConfirm}
              disabled={isProcessing}
              className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all shadow-md"
            >
              Continue to Telegram Bot
            </button>
            <button
              onClick={() => { setStep('AMOUNT'); setPin(''); }}
              className="w-full text-gray-400 text-xs font-bold uppercase"
            >
              Go Back
            </button>
          </div>
        )}

        {step === 'OTP_VERIFY' && (
          <div className="shrink-0 space-y-2 border-t border-gray-50 bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:space-y-3 sm:px-6 sm:py-4 md:py-6 md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <button
              onClick={handleVerifyOtp}
              disabled={otpVerifying || otpCode.trim().length !== 6}
              className="w-full bg-primary text-white py-4 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all shadow-md"
            >
              {otpVerifying ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Verify & Submit'}
            </button>
            <button
              onClick={() => { setStep('PIN'); setOtpCode(''); }}
              className="w-full text-gray-400 text-xs font-bold uppercase"
            >
              Go Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default WithdrawalModal;
