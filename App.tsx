import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import api from './api';
import { getLogoSrc } from './festiveLogo';
import { getSupabase } from './supabase';
import { TickerData, User, TransactionRecord, TradeRecord, TradeSubmissionResult, SignalRecord } from './types';
import PrivacyPolicy from './components/PrivacyPolicy';
import RefundPolicy from './components/RefundPolicy';
import SignUpPage from './components/SignUpPage';
import RechargeModal from './components/RechargeModal';
import WithdrawalModal from './components/WithdrawalModal';
import WithdrawalMethodModal from './components/WithdrawalMethodModal';
import AssetModal from './components/AssetModal';
import ReferModal from './components/ReferModal';
import ProfileModal from './components/ProfileModal';
import TradeView from './components/TradeView';
import InvestmentView from './components/InvestmentView';
import LoginPage from './components/LoginPage';
import AdminDashboard from './components/AdminDashboard';
import ServiceModal from './components/ServiceModal';
import AboutModal from './components/AboutModal';
import ContractOrderModal from './components/ContractOrderModal';
import WithdrawRecordModal from './components/WithdrawRecordModal';
import RechargeRecordModal from './components/RechargeRecordModal';
import TeamView from './components/TeamView';
import FinancialView from './components/FinancialView';
import SalaryModal from './components/SalaryModal';
import AppDownloadModal from './components/AppDownloadModal';
import NotificationsModal from './components/NotificationsModal';
import SettingsModal from './components/SettingsModal';
import PasswordModal from './components/PasswordModal';
import DailyCheckInModal from './components/DailyCheckInModal';
import TermsAcceptance from './components/TermsAcceptance';

const HomePage: React.FC<{
  user: User | null;
  navigate: ReturnType<typeof useNavigate>;
  tickers: TickerData[];
  setSelectedSymbol: React.Dispatch<React.SetStateAction<string>>;
  setIsAppDownloadModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsServiceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDailyCheckInOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onLoginSuccess: (u: User) => void;
  onSignUpClick: () => void;
  onForgetPassword: () => void;
  showTermsTab: boolean;
}> = ({
  user,
  navigate,
  tickers,
  setSelectedSymbol,
  setIsAppDownloadModalOpen,
  setIsServiceModalOpen,
  setIsDailyCheckInOpen,
  onLoginSuccess,
  onSignUpClick,
  onForgetPassword,
  showTermsTab,
}) => {
  if (!user) {
    return (
      <LoginPage onBack={() => navigate('/')} onLoginSuccess={onLoginSuccess} onSignUpClick={onSignUpClick} onForgetPassword={onForgetPassword} />
    );
  }
  return (
    <>
      <header className="bg-primary h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-4 justify-between sticky top-0 z-50 shadow-sm">
        <button onClick={() => navigate('/mine')} className="flex min-h-11 items-center gap-2">
          <span className="text-white text-xs font-bold uppercase">Profile</span>
        </button>
        <div className="flex items-center gap-2"><i className="fa-solid fa-globe text-white text-lg"></i></div>
      </header>

      <div className="flex-1 animate-in fade-in duration-300">
        <div className="bg-white px-4 py-6 border-b border-gray-100 flex items-center justify-center gap-3 sm:gap-5">
          <div className="relative w-14 h-14 shrink-0 sm:w-16 sm:h-16"><img src={getLogoSrc()} alt="Clipher Forge Exchange" className="w-full h-full object-contain" /></div>
          <div className="flex min-w-0 flex-col">
            <h1 className="text-[clamp(1.35rem,7vw,1.875rem)] font-black text-gray-900 tracking-tighter italic leading-[0.95] break-words">CLIPHER FORGE</h1>
            <p className="text-[9px] sm:text-[10px] font-black text-primary uppercase tracking-[0.3em] sm:tracking-[0.5em] mt-1.5 opacity-90">GLOBAL EXCHANGE</p>
          </div>
        </div>
        <div className="ticker-scroll flex items-center min-w-0 px-4 border-b border-gray-50 bg-[#fffbeb]">
          <i className="fa-solid fa-bullhorn text-primary mr-2 text-xs shrink-0" aria-hidden="true"></i>
          <p>Welcome to Clipher Forge Global. Clipher Forge Global was registered in London, UK in 2024. The company full name is: CLIPHER FORGE GLOBAL EXCHANGE LTD.</p>
        </div>
        <section className="grid grid-cols-5 py-4 px-1 sm:px-2 bg-white border-b border-gray-50">
          {[
            { icon: 'fa-indian-rupee-sign', label: 'Recharge', action: () => navigate('/assets'), color: 'text-orange-500' },
            { icon: 'fa-money-bills', label: 'Withdraw', action: () => navigate('/assets'), color: 'text-purple-600' },
            { icon: 'fa-cube', label: 'APP', action: () => setIsAppDownloadModalOpen(true), color: 'text-purple-400' },
            { icon: 'fa-share-nodes', label: 'Share', action: () => navigate('/mine'), color: 'text-orange-300' },
            { icon: 'fa-headset', label: 'Service', action: () => setIsServiceModalOpen(true), color: 'text-orange-400' },
          ].map((item, idx) => (
            <button key={idx} onClick={item.action} className="flex min-w-0 min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-lg active:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <div className={`w-10 h-10 flex items-center justify-center text-xl ${item.color}`}><i className={`fa-solid ${item.icon}`} aria-hidden="true"></i></div>
              <span className="text-[10px] sm:text-[11px] font-medium text-gray-700 text-center leading-tight">{item.label}</span>
            </button>
          ))}
        </section>
        <button
          type="button"
          onClick={() => setIsDailyCheckInOpen(true)}
          className="mx-3 mt-3 flex min-h-[58px] w-[calc(100%_-_1.5rem)] items-center justify-between gap-3 rounded-xl border border-[#e5bd4c]/30 bg-[#fff9e8] px-4 text-left transition active:bg-[#fff3cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:mx-4 sm:w-[calc(100%_-_2rem)]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white"><i className="fa-solid fa-fire-flame-curved" aria-hidden="true"></i></span>
            <span className="min-w-0">
              <span className="block text-xs font-black text-gray-900">Daily check-in</span>
              <span className="mt-0.5 block text-[10px] font-medium text-gray-500">Build your streak. Earn XP.</span>
            </span>
          </span>
          <i className="fa-solid fa-chevron-right shrink-0 text-xs text-[#b28a16]" aria-hidden="true"></i>
        </button>
        <section className="grid grid-cols-3 px-2 sm:px-4 py-4 gap-1 sm:gap-4 bg-white">
          {tickers.slice(0,3).map(t => {
            const change = ((parseFloat(t.lastPrice) - parseFloat(t.prevPrice24h)) / parseFloat(t.prevPrice24h) * 100);
            return (
              <div key={t.symbol} className="min-w-0 text-center">
                <p className="text-[9px] sm:text-[10px] text-gray-400 font-bold uppercase break-all">{t.symbol.replace('USDT', '')}/USDT</p>
                <p className="text-xs sm:text-sm font-black my-0.5 text-gray-800 break-all">{parseFloat(t.lastPrice).toFixed(2)}</p>
                <p className={`text-[10px] sm:text-[11px] font-black ${change >= 0 ? 'text-positive' : 'text-negative'}`}>{change.toFixed(2)}%</p>
              </div>
            );
          })}
        </section>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 px-3 sm:px-4 py-3 bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
          <div>Crypto</div><div className="max-w-[92px] text-right min-[420px]:max-w-none">Price</div><div className="w-[72px] sm:w-[74px] text-right">Change</div>
        </div>
        <main className="flex-1 pb-[calc(6rem+env(safe-area-inset-bottom))] bg-white">
          {tickers.map((t) => {
            const change = ((parseFloat(t.lastPrice) - parseFloat(t.prevPrice24h))/parseFloat(t.prevPrice24h)) * 100;
            return (
              <button
                type="button"
                key={t.symbol}
                onClick={() => { setSelectedSymbol(t.symbol); navigate('/trade'); }}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3 sm:px-4 py-4 border-b border-gray-50 text-left active:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <div className="min-w-0 flex items-center gap-2 sm:gap-3">
                  <img src={`https://assets.coincap.io/assets/icons/${t.symbol.replace('USDT', '').toLowerCase()}@2x.png`} className="w-7 h-7 shrink-0" alt="" onError={(e) => (e.target as any).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><circle cx=%2250%22 cy=%2250%22 r=%2245%22 fill=%22%23d4af37%22/><text x=%2250%22 y=%2265%22 font-family=%22Arial%22 font-size=%2245%22 font-weight=%22900%22 fill=%22white%22 text-anchor=%22middle%22>CF</text></svg>'} />
                  <span className="min-w-0 break-all text-[11px] sm:text-xs font-black text-gray-800 uppercase">{t.symbol.replace('USDT', '')}/USDT</span>
                </div>
                <div className="max-w-[92px] min-w-0 break-all text-right text-[10px] sm:text-xs font-bold text-gray-700 min-[420px]:max-w-none">{parseFloat(t.lastPrice).toFixed(2)}</div>
                <div className="w-[72px] sm:w-[74px] flex justify-end">
                  <div className={`px-2 py-1.5 rounded text-[10px] sm:text-[11px] font-black text-white min-w-[64px] text-center ${change >= 0 ? 'bg-positive' : 'bg-negative'}`}>{change.toFixed(2)}%</div>
                </div>
              </button>
            );
          })}
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-gray-100 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] grid grid-cols-7 z-40" aria-label="Main navigation">
        {[
          { icon: 'fa-house-chimney', label: 'Home', href: '/', active: true },
          { icon: 'fa-users-viewfinder', label: 'Team', href: '/team' },
          { icon: 'fa-chart-pie', label: 'Financial', href: '/financial' },
          { icon: 'fa-wallet', label: 'Assets', href: '/assets' },
          { icon: 'fa-coins', label: 'Investment', href: '/investment' },
          { icon: 'fa-user-astronaut', label: 'Mine', href: '/mine' },
            ...(showTermsTab ? [{ icon: 'fa-file-contract', label: 'Terms', href: '/terms' }] : []),
        ].map((btn, idx) => (
          <button key={idx} onClick={() => navigate(btn.href)} className={`flex min-w-0 min-h-[44px] flex-col items-center justify-center gap-1 px-0.5 rounded-lg active:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary text-gray-400`}>
            <i className={`fa-solid ${btn.icon} text-base sm:text-lg`} aria-hidden="true"></i>
            <span className="w-full px-0.5 text-center text-[9px] min-[360px]:text-[10px] font-bold leading-tight break-words">{btn.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};

const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isTelegramInviteOpen, setIsTelegramInviteOpen] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [tickers, setTickers] = useState<TickerData[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
  const [isWithdrawalModalOpen, setIsWithdrawalModalOpen] = useState(false);
  const [isWithdrawalMethodModalOpen, setIsWithdrawalMethodModalOpen] = useState(false);
  const [isReferModalOpen, setIsReferModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isContractOrderModalOpen, setIsContractOrderModalOpen] = useState(false);
  const [isWithdrawRecordModalOpen, setIsWithdrawRecordModalOpen] = useState(false);
  const [isRechargeRecordModalOpen, setIsRechargeRecordModalOpen] = useState(false);
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [isAppDownloadModalOpen, setIsAppDownloadModalOpen] = useState(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isPasswordRecoveryOpen, setIsPasswordRecoveryOpen] = useState(false);
  const [isDailyCheckInOpen, setIsDailyCheckInOpen] = useState(false);
  const [policyView, setPolicyView] = useState<'none' | 'privacy' | 'refund'>('none');

  const [termsAccepted, setTermsAccepted] = useState(() => {
    try { return localStorage.getItem('cf_terms_accepted_v1') === '1'; } catch { return false; }
  });
  const showTermsTab = !termsAccepted;


  const [activeSignal, setActiveSignal] = useState<any>(null);
  const [signals, setSignalsState] = useState<SignalRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tradeRecords, setTradeRecords] = useState<TradeRecord[]>([]);
  const [totalTaxEarned, setTotalTaxEarned] = useState<number>(0);
  const [adminWalletAddress, setAdminWalletAddress] = useState<string>('');

  const applyUser = useCallback((u: any | null) => {
    if (!u) { setUser(null); return; }
    setUser({ ...u, balance: Number(u.balance) || 0 } as User);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const res = await api.get('/api/auth/me');
      if (res.data) applyUser(res.data);
    } catch {
      applyUser(null);
    }
  }, [applyUser]);

  const closeDailyCheckIn = useCallback(() => setIsDailyCheckInOpen(false), []);

  useEffect(() => {
    if (user) { refreshUser(); loadTradesAndTransactions(); }
  }, [user?.id]);

  // Handle referral ?ref=... and /join from URL (traditional routing)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');
    if (ref) {
      sessionStorage.setItem('referralCode', ref);
      window.history.replaceState({}, '', location.pathname);
      navigate('/signup');
      return;
    }
    if (location.pathname === '/join') {
      window.history.replaceState({}, '', '/');
      const savedRef = sessionStorage.getItem('referralCode');
      if (savedRef) navigate('/signup');
    }
  }, [location, navigate]);

  useEffect(() => {
    // Bootstrap session via Supabase (persisted) -> backend profile
    (async () => {
      try {
        const { data } = await getSupabase().auth.getSession();
        if (data.session) await refreshMe();
      } catch {}
    })();
    const { data: sub } = getSupabase().auth.onAuthStateChange((evt, session) => {
      if (evt === 'PASSWORD_RECOVERY') {
        applyUser(null);
        setIsPasswordRecoveryOpen(true);
        return;
      }
      if (session) refreshMe();
      else applyUser(null);
    });

    const fetchUsers = async () => {
      try {
        const res = await api.get('/api/users');
        const users = Array.isArray(res.data) ? res.data : [];
        setAllUsers(users);
        localStorage.setItem('cf_all_users', JSON.stringify(users));
      } catch {
        const saved = localStorage.getItem('cf_all_users');
        if (saved) setAllUsers(JSON.parse(saved));
      }
    };
    fetchUsers();
    loadTradesAndTransactions();
    const interval = setInterval(() => {
      fetchUsers();
      loadTradesAndTransactions();
    }, 15000);
    return () => { clearInterval(interval); sub.subscription.unsubscribe(); };
  }, [applyUser, refreshMe]);

  useEffect(() => {
    const onUserUpdated = (ev: CustomEvent) => {
      const updated = ev.detail as any;
      if (!updated || !updated.id) return;
      applyUser(updated);
      setAllUsers(prev => (Array.isArray(prev) ? prev : []).map(u => u.id === updated.id ? updated : u));
    };
    window.addEventListener('cf:user-updated', onUserUpdated as EventListener);
    return () => window.removeEventListener('cf:user-updated', onUserUpdated as EventListener);
  }, [applyUser]);

  // Load live Bybit market data for home/financial/trade views instead of mock data.
  useEffect(() => {
    let mounted = true;
    const loadTickers = async () => {
      try {
        const res = await api.get('/api/tickers');
        const list: any = res.data?.data || [];
        if (mounted) {
          setTickers(list.map((t: any) => ({
            symbol: t.symbol,
            lastPrice: String(t.lastPrice || '0'),
            prevPrice24h: String(t.prevPrice24h || '0'),
            turnover24h: String(t.turnover24h || '0'),
            volume24h: String(t.volume24h || '0'),
            highPrice24h: String(t.highPrice24h || '0'),
            lowPrice24h: String(t.lowPrice24h || '0'),
          })));
        }
      } catch {
        // Silently fall back to empty; UI shows empty state until data loads.
      }
    };
    loadTickers();
    const interval = setInterval(loadTickers, 30000);
    return () => { mounted = false; clearInterval(interval); };
  }, []);

  const refreshUser = async () => {
    if (!user?.id) return;
    try {
      const me = await api.get('/api/auth/me');
      applyUser({ ...me.data, balance: Number(me.data?.balance) || 0 } as User);
    } catch {}
  };

  const loadTradesAndTransactions = async () => {
    const [tr, tx, sg] = await Promise.allSettled([
      api.get('/api/trades'),
      api.get('/api/transactions'),
      api.get('/api/signals'),
    ]);
    if (tr.status === 'fulfilled' && Array.isArray(tr.value.data)) setTradeRecords(tr.value.data);
    if (tx.status === 'fulfilled' && Array.isArray(tx.value.data)) setTransactions(tx.value.data);
    if (sg.status === 'fulfilled' && Array.isArray(sg.value.data)) {
      const loadedSignals = sg.value.data;
      setSignalsState(loadedSignals);
      setActiveSignal(loadedSignals[0] || null);
    }
  };

  const handlePlaceTrade = async (symbol: string, direction: 'CALL' | 'PUT', amount: number, _entryPriceStr: string, yieldRate: number, periodLabel: string, signalId?: string): Promise<TradeSubmissionResult | undefined> => {
    if (!user) { return; }
    try {
      const response = await api.post('/api/order', { symbol, direction, amount, period: periodLabel, signalId });
      if (response.data.success) {
        if (response.data.message) alert(response.data.message);
        try { const me = await api.get('/api/auth/me'); applyUser({ ...me.data, balance: Number(me.data?.balance) || 0 } as User); } catch {}
        await loadTradesAndTransactions();
        const period = String(response.data.period || periodLabel);
        const settlesAt = String(response.data.settlesAt || new Date(Date.now() + (parseInt(periodLabel.split(' ')[0], 10) || 60) * 1000).toISOString());
        const delayMs = Math.max(0, new Date(settlesAt).getTime() - Date.now()) + 1500;
        setTimeout(async () => {
          try { const me = await api.get('/api/auth/me'); applyUser({ ...me.data, balance: Number(me.data?.balance) || 0 } as User); } catch {}
          await loadTradesAndTransactions();
        }, delayMs);
        return {
          orderId: String(response.data.orderId),
          period,
          settlesAt,
          multipleEntry: !!response.data.multipleEntry,
          lossReason: response.data.lossReason || null,
        };
      }
    } catch (error: any) { alert(error?.response?.data?.message || 'Trade failed'); }
  };

  const handleWithdrawTax = async () => {
    if (totalTaxEarned <= 0) return;
    try {
      const res = await api.post('/api/admin/tax/withdraw', {
        amount: totalTaxEarned,
        walletAddress: adminWalletAddress || undefined,
      });
      if (res.data.success) {
        alert(`Tax revenue of $${totalTaxEarned.toFixed(2)} has been successfully withdrawn to your admin wallet.`);
        setTotalTaxEarned(0);
      } else {
        alert(res.data.message || 'Tax withdrawal failed.');
      }
    } catch (e: any) {
      alert(e.response?.data?.message || 'Tax withdrawal failed. Please try again.');
    }
  };

  const handleProfileNavigation = (viewId: string) => {
    switch (viewId) {
      case 'check_in': setIsDailyCheckInOpen(true); break;
      case 'orders': setIsContractOrderModalOpen(true); break;
      case 'recharge_rec': setIsRechargeRecordModalOpen(true); break;
      case 'withdraw_rec': setIsWithdrawRecordModalOpen(true); break;
      case 'withdraw_method': setIsWithdrawalMethodModalOpen(true); break;
      case 'about': setIsAboutModalOpen(true); break;
      case 'password': setIsPasswordModalOpen(true); break;
      case 'settings': setIsSettingsModalOpen(true); break;
      case 'admin': navigate('/admin'); break;
      case 'investment': navigate('/investment'); break;
      case 'notifications': setIsNotificationsModalOpen(true); break;
      default: break;
    }
  };

  const handleLogout = async () => {
    try { await getSupabase().auth.signOut(); } catch {}
    try { await api.post('/api/auth/logout', {}); } catch {}
    setUser(null);
    setIsDailyCheckInOpen(false);
    setIsTelegramInviteOpen(false);
    navigate('/');
  };

  const handleSignUpSuccess = (u: User) => {
    applyUser(u);
    navigate('/');
  };

  const handleLoginSuccess = (u: User) => {
    applyUser(u);
    navigate((u as any).isAdmin ? '/admin' : '/');
  };

  const handleUpdateUserList = async (userId: string, updates: Partial<User>) => {
    try {
      const res = await api.patch(`/api/users/${userId}`, updates);
      const updatedUser = res.data;
      setAllUsers(prev => (Array.isArray(prev) ? prev : []).map(u => u.id === userId ? updatedUser : u));
      if (user?.id === userId) applyUser(updatedUser);
    } catch (e) {
      console.error("Failed to update user", e);
      setAllUsers(prev => (Array.isArray(prev) ? prev : []).map(u => u.id === userId ? { ...u, ...updates } : u));
      if (user?.id === userId) setUser(prev => prev ? { ...prev, ...updates } as User : null);
    }
  };

  const referCode = user?.invitationCode || '';

  return (
    <div className="flex flex-col min-h-[100dvh] w-full bg-white max-w-md mx-auto relative shadow-xl">
        <Routes>
          <Route path="/" element={
            <HomePage
              user={user}
              navigate={navigate}
              tickers={tickers}
              setSelectedSymbol={setSelectedSymbol}
              setIsAppDownloadModalOpen={setIsAppDownloadModalOpen}
              setIsServiceModalOpen={setIsServiceModalOpen}
              setIsDailyCheckInOpen={setIsDailyCheckInOpen}
              onLoginSuccess={handleLoginSuccess}
              onSignUpClick={() => navigate('/signup')}
              onForgetPassword={() => setIsServiceModalOpen(true)}
              showTermsTab={showTermsTab}
            />
          } />

          <Route path="/login" element={
            <>{!user ? <LoginPage onBack={() => navigate('/')} onLoginSuccess={handleLoginSuccess} onSignUpClick={() => navigate('/signup')} onForgetPassword={() => setIsServiceModalOpen(true)} /> : <Navigate to="/" replace />}</>
          } />

          <Route path="/signup" element={
            <SignUpPage onBack={() => navigate('/login')} onSuccess={handleSignUpSuccess} onViewPrivacy={() => navigate('/privacy')} onViewRefund={() => navigate('/refund')} />
          } />

          <Route path="/privacy" element={
            <PrivacyPolicy onBack={() => navigate('/signup')} />
          } />

          <Route path="/refund" element={
            <RefundPolicy onBack={() => navigate('/signup')} />
          } />

          <Route path="/team" element={
            <>{!user ? <Navigate to="/login" replace /> : <TeamView onBack={() => navigate('/')} />}</>
          } />

          <Route path="/financial" element={
            <>{!user ? <Navigate to="/login" replace /> : <FinancialView onSelectCoin={(s) => { setSelectedSymbol(s); navigate('/trade'); }} tickers={tickers} onBack={() => navigate('/')} />}</>
          } />

          <Route path="/assets" element={
            <>{!user ? <Navigate to="/login" replace /> : <AssetModal isOpen={true} onClose={() => navigate('/')} user={user} transactions={transactions} trades={tradeRecords} onRecharge={() => setIsRechargeModalOpen(true)} onWithdraw={() => setIsWithdrawalModalOpen(true)} onInvite={() => setIsReferModalOpen(true)} onSalary={() => setIsSalaryModalOpen(true)} />}</>
          } />

          <Route path="/trade" element={
            <>{!user ? <Navigate to="/login" replace /> : <TradeView symbol={selectedSymbol} ticker={tickers.find(t => t.symbol === selectedSymbol) || null} user={user} onBack={() => navigate('/')} onPlaceTrade={handlePlaceTrade} onViewHistory={() => { loadTradesAndTransactions(); navigate('/assets'); }} activeSignal={activeSignal} />}</>
          } />

          <Route path="/investment" element={
            <>{!user ? <Navigate to="/login" replace /> : <InvestmentView user={user} onBack={() => navigate('/')} />}</>
          } />

          <Route path="/mine" element={
            <ProfileModal isOpen={true} onClose={() => navigate('/')} user={user} onSignOut={handleLogout} onNavigate={handleProfileNavigation} referCode={user?.invitationCode || ''} />
          } />
          <Route path="/terms" element={
            <TermsAcceptance onComplete={() => { setTermsAccepted(true); try { localStorage.setItem('cf_terms_accepted_v1', '1'); } catch {} }} mainSiteUrl="https://clipherforgeexchange.com" />
          } />

          <Route path="/admin" element={
            <>{!user || !user.isAdmin ? <Navigate to="/login" replace /> : <AdminDashboard
              isOpen={true}
              onClose={() => navigate('/')}
              users={allUsers}
              onUpdateUser={handleUpdateUserList}
              adminEmail={String(user?.email || '').toLowerCase()}
              signals={signals}
              totalTaxEarned={totalTaxEarned}
              onWithdrawTax={handleWithdrawTax}
              adminWalletAddress={adminWalletAddress}
              onUpdateAdminWallet={setAdminWalletAddress}
            />}</>
          } />
        </Routes>

        {isRechargeModalOpen && <RechargeModal isOpen={isRechargeModalOpen} onClose={() => setIsRechargeModalOpen(false)} onSuccess={async () => { try { const me = await api.get('/api/auth/me'); applyUser({ ...me.data, balance: Number(me.data?.balance) || 0 } as User); } catch {} try { const [tr, tx] = await Promise.all([api.get('/api/trades').catch(()=>({data:[]})), api.get('/api/transactions').catch(()=>({data:[]}))]); setTradeRecords(Array.isArray(tr.data)?tr.data:[]); setTransactions(Array.isArray(tx.data)?tx.data:[]);} catch {} }} />}
        {isWithdrawalModalOpen && <WithdrawalModal isOpen={isWithdrawalModalOpen} onClose={() => setIsWithdrawalModalOpen(false)} onOpenSettings={() => { setIsWithdrawalModalOpen(false); navigate('/mine'); setIsSettingsModalOpen(true); }} onSuccess={async () => { try { const me = await api.get('/api/auth/me'); applyUser({ ...me.data, balance: Number(me.data?.balance) || 0 } as User); } catch {} try { const [tr, tx] = await Promise.all([api.get('/api/trades').catch(()=>({data:[]})), api.get('/api/transactions').catch(()=>({data:[]}))]); setTradeRecords(Array.isArray(tr.data)?tr.data:[]); setTransactions(Array.isArray(tx.data)?tx.data:[]);} catch {} }} user={user} />}
        {isServiceModalOpen && <ServiceModal isOpen={isServiceModalOpen} onClose={() => setIsServiceModalOpen(false)} email="customersupport@clipherforgeexchange.com" />}
        {isRechargeRecordModalOpen && <RechargeRecordModal isOpen={isRechargeRecordModalOpen} onClose={() => setIsRechargeRecordModalOpen(false)} />}
        <AboutModal isOpen={isAboutModalOpen} onClose={() => setIsAboutModalOpen(false)} />
        {isWithdrawalMethodModalOpen && <WithdrawalMethodModal isOpen={isWithdrawalMethodModalOpen} onClose={() => setIsWithdrawalMethodModalOpen(false)} currentAddress={user?.withdrawalMethod} onSave={(addr) => { if (user) handleUpdateUserList(user.id, { withdrawalMethod: addr } as any); }} />}
        {isContractOrderModalOpen && <ContractOrderModal isOpen={isContractOrderModalOpen} onClose={() => setIsContractOrderModalOpen(false)} trades={tradeRecords} />}
        {isWithdrawRecordModalOpen && <WithdrawRecordModal isOpen={isWithdrawRecordModalOpen} onClose={() => setIsWithdrawRecordModalOpen(false)} />}
        {isReferModalOpen && user && <ReferModal isOpen={isReferModalOpen} onClose={() => setIsReferModalOpen(false)} referCode={referCode} />}
        {isSalaryModalOpen && user && <SalaryModal isOpen={isSalaryModalOpen} onClose={() => setIsSalaryModalOpen(false)} user={user} onClaim={() => { const updated = {...user, balance: (user.balance||0) + 10, salaryClaimed: true}; setUser(updated); handleUpdateUserList(user.id, { balance: updated.balance, salaryClaimed: true } as any); setIsSalaryModalOpen(false); alert('Tier reward successfully injected.'); }} />}
        {isAppDownloadModalOpen && <AppDownloadModal isOpen={isAppDownloadModalOpen} onClose={() => setIsAppDownloadModalOpen(false)} />}
        {isNotificationsModalOpen && <NotificationsModal isOpen={isNotificationsModalOpen} onClose={() => setIsNotificationsModalOpen(false)} />}
        {user && <SettingsModal isOpen={isSettingsModalOpen} onClose={() => setIsSettingsModalOpen(false)} user={user} onNavigatePolicy={(v) => { setIsSettingsModalOpen(false); setPolicyView(v); }} onUpdateUser={handleUpdateUserList} onRefreshUser={refreshMe} onDeleted={handleLogout} />}
        {user && <PasswordModal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} user={user} />}
        {user && isDailyCheckInOpen && <DailyCheckInModal key={user.id} isOpen={isDailyCheckInOpen} onClose={closeDailyCheckIn} />}
        {policyView === 'privacy' && <div className="fixed inset-0 z-[120] bg-white overflow-hidden"><PrivacyPolicy onBack={() => setPolicyView('none')} /></div>}
        {policyView === 'refund' && <div className="fixed inset-0 z-[120] bg-white overflow-hidden"><RefundPolicy onBack={() => setPolicyView('none')} /></div>}
        {isTelegramInviteOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4 sm:p-6">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="telegram-invite-title"
              className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-500">
                <i className="fa-brands fa-telegram text-3xl" aria-hidden="true"></i>
              </div>
              <h2 id="telegram-invite-title" className="text-lg font-black text-gray-900">
                Join us on Telegram
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                Connect with the Clipher Forge community for updates.
              </p>
              <a
                href="https://t.me/+IphfEsPFCtcwYzc0"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 block w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-black text-white hover:bg-sky-600"
              >
                Join Telegram
              </a>
              <button
                type="button"
                onClick={() => setIsTelegramInviteOpen(false)}
                className="mt-3 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
            </section>
          </div>
            )}
          <div className="shrink-0 border-t border-gray-100 bg-gray-50 px-4 py-3 text-center">
            <p className="break-words text-[8px] text-gray-500 font-black uppercase tracking-[0.15em] sm:text-[9px]">Clipher Forge Global Exchange · v1.2</p>
          </div>
        </div>
  );
};

export default App;
