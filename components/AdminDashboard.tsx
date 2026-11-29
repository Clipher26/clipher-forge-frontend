
import React, { useState, useEffect } from 'react';
import api from '../api';
import { User, SignalRecord } from '../types';
import AdminMessenger from './AdminMessenger';
import AdminWithdrawals from './AdminWithdrawals';
import AdminSignalPanel from './AdminSignalPanel';
import AdminInvestments from './AdminInvestments';
import AdminCfMessenger from './AdminCfMessenger';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  onUpdateUser: (userId: string, updates: Partial<User>) => void;
  signals: SignalRecord[];
  totalTaxEarned: number;
  onWithdrawTax: () => void;
  adminWalletAddress: string;
  onUpdateAdminWallet: (address: string) => void;
}

type WithdrawalRow = {
  id: string;
  userId: string;
  amount: string | number;
  address?: string;
  coin?: string;
  chain?: string;
  method?: string;
  ngnAmount?: string | number | null;
  status: string;
  code?: string | null;
  txId?: string | null;
  createdAt?: string;
};

type AdminTab =
  | 'USERS'
  | 'SALARY'
  | 'INVESTMENT'
  | 'SIGNALS'
  | 'WD_AUTH'
  | 'TREASURY'
  | 'SESSIONS'
  | 'MESSAGES'
  | 'WITHDRAWALS'
  | 'CF_MESSENGER';

const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isOpen,
  onClose,
  users,
  onUpdateUser,
  signals,
  totalTaxEarned,
  onWithdrawTax,
  adminWalletAddress,
  onUpdateAdminWallet
}) => {
  const [salaryUsers, setSalaryUsers] = useState<any[]>([]);
  const [salaryClaims, setSalaryClaims] = useState<any[]>([]);
  const [salaryForm, setSalaryForm] = useState<Record<string, { amount: string; frequency: string; proofNote: string }>>({});
  const [salaryBusy, setSalaryBusy] = useState<string | null>(null);
  const [salaryMsg, setSalaryMsg] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('USERS');
  const [isEditingWallet, setIsEditingWallet] = useState(false);
  const [tempWallet, setTempWallet] = useState(adminWalletAddress);
  const [sessions, setSessions] = useState<any[]>([]);
  const [withdrawalAuths, setWithdrawalAuths] = useState<WithdrawalRow[]>([]);
  const [creditUserId, setCreditUserId] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditLoading, setCreditLoading] = useState(false);
  const [creditMsg, setCreditMsg] = useState('');
  const [userDetail, setUserDetail] = useState<any | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createUserLoading, setCreateUserLoading] = useState(false);
  const [newUserData, setNewUserData] = useState({ name: '', email: '', phone: '', role: 'Member' });

  const loadSalary = async () => {
    try {
      const [u, c] = await Promise.all([api.get('/api/admin/users').catch(()=>({data:[]})), api.get('/api/admin/salary/claims').catch(()=>({data:[]}))]);
      setSalaryUsers(Array.isArray(u.data)?u.data.filter((x:any)=>!x.isAdmin):[]);
      setSalaryClaims(Array.isArray(c.data)?c.data:[]);
    } catch {}
  };

  const loadWithdrawalAuths = async () => {
    try {
      const res = await api.get('/api/admin/withdrawals');
      setWithdrawalAuths(Array.isArray(res.data) ? res.data : []);
    } catch {}
  };

  useEffect(() => {
    if (activeTab === 'WD_AUTH' || activeTab === 'WITHDRAWALS') loadWithdrawalAuths();
    if (activeTab === 'SALARY') loadSalary();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'SESSIONS') {
      const fetchSessions = async () => {
        try {
          const res = await fetch('/api/admin/sessions');
          const data = await res.json();
          setSessions(Array.isArray(data) ? data : []);
        } catch (e) {}
      };
      fetchSessions();
    }
  }, [activeTab]);

  if (!isOpen) return null;

  const handleSaveWallet = () => {
    onUpdateAdminWallet(tempWallet);
    setIsEditingWallet(false);
  };

  const [usersList, setUsersList] = useState<any[]>(Array.isArray(users) ? users : []);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const loadAdminUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await api.get('/api/admin/users');
      if (Array.isArray(res.data)) setUsersList(res.data as any);
    } catch {
      setUsersList(Array.isArray(users) ? users : []);
    } finally { setLoadingUsers(false); }
  };
  useEffect(() => { if (activeTab === 'USERS') loadAdminUsers(); }, [activeTab]);
  const handleUserUpdate = async (userId: string, updates: any) => {
    try {
      await api.patch(`/api/users/${userId}`, updates);
    } catch (e: any) {
      alert(e?.response?.data?.message || e?.message || 'Failed to update user');
    }
    await loadAdminUsers();
  };
  const handleClearRecharge = async (userId: string) => {
    if (!window.confirm('Clear all recharge history and reset balance?')) return;
    try {
      await api.post(`/api/admin/users/${userId}/clear-recharge`);
      await loadAdminUsers();
    } catch (e: any) {
      alert(e?.response?.data?.message || e?.message || 'Failed to clear recharge');
    }
  };

  const handleVipApproval = async (userId: string, approved: boolean) => {
    if (!window.confirm(approved ? 'Approve VIP2-VIP6 access for this user?' : 'Revoke VIP2-VIP6 access for this user?')) return;
    try {
      await api.patch(`/api/admin/users/${userId}/vip-approval`, { approved });
      await loadAdminUsers();
    } catch (e: any) {
      alert(e?.response?.data?.message || e?.message || 'Failed to update VIP approval');
    }
  };

  const loadUserDetail = async (userId: string) => {
    try {
      const res = await api.get(`/api/users/${userId}`);
      setUserDetail(res.data);
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Failed to load user detail');
    }
  };

  const handleCreateUser = async () => {
    setCreateUserLoading(true);
    try {
      await api.post('/api/users', newUserData);
      setNewUserData({ name: '', email: '', phone: '', role: 'Member' });
      await loadAdminUsers();
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Failed to create user');
    } finally {
      setCreateUserLoading(false);
    }
  };
  const safeUsers = Array.isArray(usersList) && usersList.length ? usersList : (Array.isArray(users) ? users : []);
  const validatedCount = safeUsers.filter(u => u.isValidated).length;

  return (
    <div className="fixed inset-0 z-[120] bg-[#06070a] flex flex-col animate-in slide-in-from-bottom-8 duration-500 overflow-hidden min-w-0 h-[100dvh]">
      {/* Header */}
      <header className="bg-red-600 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-6 shrink-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 md:flex-none">
            <img src="/logo.png" alt="Clipher Forge Exchange" className="w-8 h-8 object-contain shrink-0" />
            <i className="fa-solid fa-terminal text-white text-lg hidden sm:block shrink-0"></i>
            <h1 className="min-w-0 break-words text-white font-black uppercase italic tracking-tighter text-xs sm:text-sm">System Admin Control</h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin dashboard"
            title="Close admin dashboard"
            className="order-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:order-3"
          >
            <i className="fa-solid fa-power-off text-xl"></i>
          </button>
          <div className="no-scrollbar order-3 w-full min-w-0 overflow-x-auto md:order-2 md:w-auto md:flex-1">
            <div className="flex w-max bg-black/20 rounded-lg p-1">
              {(['USERS', 'SALARY', 'INVESTMENT', 'WITHDRAWALS', 'MESSAGES', 'SIGNALS', 'WD_AUTH', 'TREASURY', 'SESSIONS', 'CF_MESSENGER'] as AdminTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex min-h-[44px] items-center justify-center px-4 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-md transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${activeTab === tab ? 'bg-white text-red-600' : 'text-white/60'}`}
                >
                  {tab.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Stats */}
      <div className="grid grid-cols-2 min-[400px]:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3 p-3 sm:p-4 bg-white/5 border-b border-white/5 shrink-0 overflow-y-auto max-h-[25vh] min-w-0">
        {[
          { label: 'Total Nodes', val: safeUsers.length, col: 'text-white' },
          { label: 'Verified ID', val: validatedCount, col: 'text-blue-400' },
          { label: 'Network Extraction', val: `$${safeUsers.reduce((acc, u) => acc + Number(u.balance || 0), 0).toFixed(0)}`, col: 'text-green-500' },
          { label: 'AI Intelligence', val: (signals || []).length, col: 'text-bybit' },
          { label: 'Treasury', val: `$${(totalTaxEarned || 0).toFixed(2)}`, col: 'text-red-500' }
        ].map(s => (
          <div key={s.label} className="min-w-0 bg-black/40 p-2 sm:p-3 rounded-xl border border-white/5">
            <p className="break-words text-[8px] text-gray-500 font-bold uppercase tracking-widest">{s.label}</p>
            <p className={`break-all text-lg sm:text-xl font-black italic ${s.col}`}>{s.val}</p>
          </div>
        ))}
      </div>

      <div className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-[#0a0a0c]">
        {activeTab === 'USERS' && (
          <div className="p-3 sm:p-4 min-w-0 overflow-x-auto">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => { setIsCreatingUser(!isCreatingUser); setUserDetail(null); }}
                  className="inline-flex min-h-[44px] items-center gap-1 text-[10px] text-bybit font-black uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit"
                >
                  <i className="fa-solid fa-plus"></i> Create User
                </button>
              </div>
              {userDetail && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUserDetail(null)}
                    className="inline-flex min-h-[44px] items-center text-[10px] text-gray-400 font-black uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit"
                  >
                    Close Detail
                  </button>
                </div>
              )}
            </div>
            {userDetail && (
              <div className="min-w-0 bg-white/5 border border-white/10 rounded-xl p-4 mb-4">
                <h3 className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2">User Detail</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="min-w-0"><span className="text-gray-500">Name</span><p className="text-white font-bold break-words">{userDetail.name}</p></div>
                  <div className="min-w-0"><span className="text-gray-500">Email</span><p className="text-white font-mono break-all">{userDetail.email}</p></div>
                  <div className="min-w-0"><span className="text-gray-500">Phone</span><p className="text-white font-mono break-all">{userDetail.phone || 'N/A'}</p></div>
                  <div className="min-w-0"><span className="text-gray-500">Balance</span><p className="text-green-500 font-mono break-all">${Number(userDetail.balance || 0).toFixed(2)}</p></div>
                  <div className="min-w-0"><span className="text-gray-500">Unlock</span><p className="text-yellow-500 font-mono break-all">${Number(userDetail.unlockBalance || 0).toFixed(2)}</p></div>
                  <div className="min-w-0"><span className="text-gray-500">Role</span><p className="text-bybit font-bold break-words">{userDetail.role}</p></div>
                </div>
              </div>
            )}
            {isCreatingUser && (
              <div className="min-w-0 bg-white/5 border border-white/10 rounded-xl p-4 mb-4">
                <h3 className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2">Create New User</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={newUserData.name}
                    onChange={e => setNewUserData({...newUserData, name: e.target.value})}
                    placeholder="Full Name"
                    className="w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                  />
                  <input
                    value={newUserData.email}
                    onChange={e => setNewUserData({...newUserData, email: e.target.value})}
                    placeholder="Email"
                    className="w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                  />
                  <input
                    value={newUserData.phone}
                    onChange={e => setNewUserData({...newUserData, phone: e.target.value})}
                    placeholder="Phone"
                    className="w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                  />
                  <select
                    value={newUserData.role}
                    onChange={e => setNewUserData({...newUserData, role: e.target.value})}
                    className="w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                  >
                    <option value="Member">Member</option>
                    <option value="Admin">Admin</option>
                    <option value="Senior Officer">Senior Officer</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateUser}
                    disabled={createUserLoading}
                    className="col-span-1 sm:col-span-2 min-h-[44px] bg-bybit text-white py-3 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {createUserLoading ? 'Creating...' : 'Create User'}
                  </button>
                </div>
              </div>
            )}
            {!userDetail && !isCreatingUser && (
              <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
                  <th className="sticky left-0 z-30 min-w-[132px] max-w-[160px] sm:min-w-[190px] sm:max-w-[260px] bg-[#0a0a0c] pb-4 pl-2 border-r border-white/10">Operator Node</th>
                  <th className="pb-4">Phone / Device</th>
                  <th className="pb-4">Total Amount</th>
                  <th className="pb-4 text-center">Blocks</th>
                  <th className="sticky right-0 z-30 min-w-[132px] sm:min-w-[284px] bg-[#0a0a0c] pb-4 text-right pr-2 border-l border-white/10">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {safeUsers.map(user => (
                  <tr key={user.id} className="group hover:bg-white/5">
                    <td className="sticky left-0 z-10 min-w-[132px] max-w-[160px] sm:min-w-[190px] sm:max-w-[260px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 pl-2 border-r border-white/10">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="w-8 h-8 shrink-0 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 font-mono text-xs">{user.name.charAt(0)}</div>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <p className="break-words text-white font-bold text-xs cursor-pointer hover:underline" onClick={() => loadUserDetail(user.id)}>
                            {user.name}
                          </p>
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5 mt-0.5">
                            <p className="min-w-0 break-all text-[8px] text-gray-500 font-mono">{user.id}</p>
                            <span className={`text-[7px] font-black uppercase px-1 rounded-sm ${user.role === 'Senior Officer' || user.name === 'Akinro John' ? 'bg-gold-gradient text-[#5c4014]' : (user.role === 'Admin' ? 'bg-red-500 text-white' : 'bg-white/10 text-gray-400')}`}>
                              {user.role === 'Senior Officer' || user.name === 'Akinro John' ? 'Senior Operator' : (user.role === 'Admin' ? 'Project Manager' : user.role)}
                            </span>
                            {user.vipApproved ? (
                              <span className="text-[7px] font-black uppercase px-1 rounded-sm bg-green-500/20 text-green-400">VIP Open</span>
                            ) : (
                              <span className="text-[7px] font-black uppercase px-1 rounded-sm bg-gray-500/20 text-gray-500">VIP Locked</span>
                            )}
                          </div>
                        </div>
                      </div>
                      </td>
                    <td className="py-4 min-w-0">
                      <p className="text-white font-mono text-[10px] break-all">{user.phone || 'N/A'}</p>
                      <p className="text-gray-500 text-[8px] uppercase font-bold tracking-tight break-all">{user.deviceInfo || 'Unknown Device'}</p>
                    </td>
                    <td className="py-4 font-mono text-xs text-green-500 font-bold break-all">${Number(user.balance || 0).toFixed(2)}</td>
                    <td className="py-4 text-center">
                      <div className="flex flex-wrap gap-1 justify-center">
                        <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${user.isWithdrawalBlocked ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-500'}`}>WD</span>
                        <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${user.isTradingBlocked ? 'bg-orange-500/20 text-orange-500' : 'bg-green-500/20 text-green-500'}`}>TR</span>
                        <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${user.isRechargeBlocked ? 'bg-purple-500/20 text-purple-400' : 'bg-green-500/20 text-green-500'}`}>RC</span>
                        {user.salaryStatus === 'Approved' && <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-500">PAY</span>}
                      </div>
                    </td>
                    <td className="sticky right-0 z-20 min-w-[132px] sm:min-w-[284px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 text-right pr-2 border-l border-white/10">
                      <div className="ml-auto flex max-w-[132px] flex-wrap justify-end gap-1 sm:max-w-none sm:flex-nowrap">
                        <button type="button" onClick={() => handleUserUpdate(user.id, { isWithdrawalBlocked: !user.isWithdrawalBlocked })} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title="Block Withdrawal" aria-label="Block Withdrawal"><i className="fa-solid fa-money-bill-transfer text-xs"></i></button>
                        <button type="button" onClick={() => handleUserUpdate(user.id, { isTradingBlocked: !user.isTradingBlocked })} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title="Block Trading" aria-label="Block Trading"><i className="fa-solid fa-chart-line text-xs"></i></button>
                        <button type="button" onClick={() => handleUserUpdate(user.id, { isRechargeBlocked: !user.isRechargeBlocked })} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title="Block Recharge" aria-label="Block Recharge"><i className="fa-solid fa-indian-rupee-sign text-xs"></i></button>
                        <button type="button" onClick={() => { const b = prompt('Set balance:'); if(b) handleUserUpdate(user.id, { balance: parseFloat(b) }) }} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title="Edit Balance" aria-label="Edit Balance"><i className="fa-solid fa-plus text-xs"></i></button>
                        <button type="button" onClick={() => handleClearRecharge(user.id)} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-red-500/50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title="Clear Recharge" aria-label="Clear Recharge"><i className="fa-solid fa-eraser text-xs"></i></button>
                        <button type="button" onClick={() => handleVipApproval(user.id, !user.vipApproved)} className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/5 rounded text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit" title={user.vipApproved ? 'Revoke VIP access' : 'Approve VIP access'} aria-label={user.vipApproved ? 'Revoke VIP access' : 'Approve VIP access'}><i className={user.vipApproved ? 'fa-solid fa-lock text-xs' : 'fa-solid fa-lock-open text-xs'}></i></button>
                      </div>
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'SALARY' && (
          <div className="p-3 sm:p-4 min-w-0 overflow-x-auto">
            <div className="bg-gradient-to-r from-bybit/20 to-transparent border border-bybit/30 p-4 sm:p-6 rounded-2xl mb-6">
               <div className="flex flex-wrap justify-between items-start gap-3">
                 <div className="min-w-0 flex-1">
                   <h3 className="break-words text-white font-black italic text-lg sm:text-xl uppercase tracking-tighter mb-2">Commission / Salary Control</h3>
                   <p className="text-xs text-gray-400 font-bold leading-relaxed">Set amount + frequency (daily/weekly/monthly), approve to credit user and store transaction in Supabase. Revoke if proof of work is insufficient (deducts + records + notifies).</p>
                 </div>
                 <button type="button" onClick={loadSalary} className="inline-flex min-h-[44px] shrink-0 items-center text-[10px] text-bybit font-black uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bybit">Refresh</button>
               </div>
               {salaryMsg && <p className="mt-3 break-words text-xs font-bold text-bybit">{salaryMsg}</p>}
            </div>
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
                  <th className="sticky left-0 z-30 min-w-[120px] max-w-[150px] sm:min-w-[180px] sm:max-w-[240px] bg-[#0a0a0c] pb-4 pl-2 border-r border-white/10">User</th>
                  <th className="pb-4">Nodes</th>
                  <th className="pb-4">Last Claim</th>
                  <th className="pb-4">Amount (USD)</th>
                  <th className="pb-4">Frequency</th>
                  <th className="pb-4">Proof / Notes</th>
                  <th className="sticky right-0 z-30 min-w-[152px] bg-[#0a0a0c] pb-4 pr-2 text-right border-l border-white/10">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(salaryUsers.length ? salaryUsers : safeUsers.filter((u:any)=>!u.isAdmin)).map((u:any) => {
                  const last = salaryClaims.find(c => c.userId === u.id);
                  const f = salaryForm[u.id] || { amount: '', frequency: 'weekly', proofNote: '' };
                  return (
                    <tr key={u.id} className="group hover:bg-white/5 transition-colors align-top">
                      <td className="sticky left-0 z-10 min-w-[120px] max-w-[150px] sm:min-w-[180px] sm:max-w-[240px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 pl-2 border-r border-white/10">
                        <p className="text-white font-bold text-xs break-words">{u.name || u.id}</p>
                        <p className="text-[9px] text-gray-500 font-mono break-all">{u.email || u.phone || u.id}</p>
                      </td>
                      <td className="py-4"><span className="text-xs font-black text-bybit italic">{u.rechargedReferrals || 0}</span></td>
                      <td className="py-4">
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${last?.status==='Approved'?'bg-green-500/20 text-green-400':last?.status==='Revoked'?'bg-red-500/20 text-red-400':'bg-white/5 text-gray-400'}`}>
                          {last?.status || u.salaryStatus || 'Pending'}{last?.frequency ? ` • ${last.frequency}` : ''}{last?.amount ? ` • $${Number(last.amount).toFixed(2)}` : ''}
                        </span>
                        {last?.revokeReason && <p className="text-[9px] text-red-400 mt-1 max-w-[220px] break-words">Reason: {last.revokeReason}</p>}
                      </td>
                      <td className="py-4"><input value={f.amount} onChange={e=>setSalaryForm(p=>({...p,[u.id]:{...f,amount:e.target.value}}))} placeholder="0.00" className="w-24 bg-black/40 border border-white/10 rounded px-2 py-2 text-xs text-white" /></td>
                      <td className="py-4"><select value={f.frequency} onChange={e=>setSalaryForm(p=>({...p,[u.id]:{...f,frequency:e.target.value}}))} className="bg-black/40 border border-white/10 rounded px-2 py-2 text-xs text-white"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></td>
                      <td className="py-4"><input value={f.proofNote} onChange={e=>setSalaryForm(p=>({...p,[u.id]:{...f,proofNote:e.target.value}}))} placeholder="Proof of work / notes" className="w-56 bg-black/40 border border-white/10 rounded px-2 py-2 text-xs text-white" /></td>
                      <td className="sticky right-0 z-20 min-w-[152px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 pr-2 text-right space-x-2 whitespace-nowrap border-l border-white/10">
                        <button disabled={salaryBusy===u.id} onClick={async()=>{ const amt=Number(f.amount); if(!amt||amt<=0){setSalaryMsg('Enter a valid commission amount');return;} setSalaryBusy(u.id); setSalaryMsg(''); try{ await api.post('/api/admin/salary/approve',{userId:u.id,amount:amt,frequency:f.frequency,proofNote:f.proofNote}); setSalaryMsg(`Approved $${amt.toFixed(2)} ${f.frequency} for ${u.name||u.id}. Credited + transaction recorded.`); await loadSalary(); }catch(e:any){ setSalaryMsg(e?.response?.data?.message||'Approve failed'); } finally{ setSalaryBusy(null);} }} className="min-h-11 px-3 py-1.5 bg-blue-600 text-white rounded text-[9px] font-black uppercase hover:bg-blue-500 disabled:opacity-50">Approve</button>
                        <button disabled={salaryBusy===u.id} onClick={async()=>{ const reason=window.prompt('Reason for revoking (proof of work issue)?')||'Proof of work issues'; const amt=Number(f.amount || last?.amount || 0); setSalaryBusy(u.id); setSalaryMsg(''); try{ await api.post('/api/admin/salary/revoke',{userId:u.id,claimId:last?.id,amount:amt||undefined,reason}); setSalaryMsg(`Revoked commission for ${u.name||u.id}. Deducted + recorded.`); await loadSalary(); }catch(e:any){ setSalaryMsg(e?.response?.data?.message||'Revoke failed'); } finally{ setSalaryBusy(null);} }} className="min-h-11 px-3 py-1.5 bg-red-600/20 text-red-400 rounded text-[9px] font-black uppercase hover:bg-red-600 hover:text-white disabled:opacity-50">Revoke</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {(salaryUsers.length===0 && safeUsers.filter((u:any)=>!u.isAdmin).length===0) && <p className="text-xs text-gray-500 mt-4">No users loaded.</p>}
          </div>
        )}

        {activeTab === 'INVESTMENT' && (
          <AdminInvestments />
        )}

        {activeTab === 'SIGNALS' && (
          <div className="flex min-h-0 flex-col h-full overflow-hidden">
            <div className="shrink-0 border-b border-white/5 bg-white/5 p-4 sm:p-6">
              <h2 className="break-words text-white font-black uppercase italic tracking-tighter">Admin Daily Signal</h2>
              <p className="mt-1 break-words text-[10px] text-gray-500 font-bold uppercase">Bybit symbols • 6:00–7:00 PM WAT only • one signal/day • expires in 10 minutes</p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <AdminSignalPanel onCreated={() => {}} />
              <div className="min-w-0 bg-white/5 border border-white/10 rounded-2xl p-4">
                <p className="text-[10px] text-gray-400 font-black uppercase mb-3">Recent Active Signals</p>
                {(!signals || signals.length === 0) ? (
                  <p className="text-xs text-gray-500">No active signals.</p>
                ) : signals.map(signal => (
                  <div key={signal.id} className="flex flex-col gap-1 py-3 border-b border-white/5 last:border-0 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div className="min-w-0 break-words text-white font-bold">{signal.symbol} <span className={signal.direction==='CALL'?'text-positive':'text-negative'}>{signal.direction === 'CALL' ? 'LONG' : 'SHORT'}</span> • {String(signal.period||'').toUpperCase()} • {signal.yield}</div>
                    <div className="shrink-0 break-words text-gray-500">{signal.expiresAt ? `Expires ${new Date(signal.expiresAt).toLocaleTimeString()}` : signal.time}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'TREASURY' && (
          <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-5 sm:space-y-6">
            <div className="bg-gradient-to-br from-red-600/20 to-black border border-red-500/30 rounded-3xl p-5 sm:p-8 text-center relative overflow-hidden">
               <div className="absolute top-0 right-0 p-4 opacity-10"><i className="fa-solid fa-vault text-6xl text-white"></i></div>
               <p className="text-[10px] text-red-500 font-black uppercase tracking-[0.3em] mb-4">Accumulated Tax Revenue</p>
               <h3 className="break-all text-4xl sm:text-6xl font-black text-white italic tracking-tighter mb-2">${(totalTaxEarned || 0).toFixed(2)}</h3>
               <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">USDT (TRC-20)</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 text-[10px] text-gray-500 font-black uppercase tracking-widest">Global Admin Withdrawal Wallet</p>{!isEditingWallet ? <button onClick={() => { setTempWallet(adminWalletAddress); setIsEditingWallet(true); }} className="min-h-11 text-[10px] text-bybit font-black uppercase tracking-widest">Edit</button> : <button onClick={handleSaveWallet} className="min-h-11 text-[10px] text-green-500 font-black uppercase tracking-widest">Save</button>}</div>
              {isEditingWallet ? <input type="text" value={tempWallet} onChange={(e) => setTempWallet(e.target.value)} className="w-full min-w-0 bg-black border border-bybit/30 rounded-xl py-3 px-4 text-white font-mono text-xs outline-none" placeholder="T..." /> : <div className="bg-black/50 border border-white/5 rounded-xl py-4 px-4 flex items-center justify-between gap-3"><code className="min-w-0 break-all text-white font-mono text-xs">{adminWalletAddress || 'UNSET'}</code><i className="fa-solid fa-lock text-gray-700 shrink-0"></i></div>}
            </div>
            <button onClick={onWithdrawTax} className="w-full bg-red-600 text-white py-5 rounded-2xl font-black uppercase tracking-[0.2em] shadow-lg hover:bg-white hover:text-red-600 transition-all active:scale-95">Liquify All Revenue</button>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 mt-6">
              <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">Manual Deposit Credit (Admin)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <input
                  type="text"
                  value={creditUserId}
                  onChange={e => setCreditUserId(e.target.value)}
                  placeholder="User ID"
                  className="col-span-1 sm:col-span-2 w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                />
                <input
                  type="number"
                  value={creditAmount}
                  onChange={e => setCreditAmount(e.target.value)}
                  placeholder="Amount (USDT)"
                  className="w-full min-w-0 bg-black border border-white/10 rounded-xl py-3 px-4 text-white outline-none"
                />
                <button
                  onClick={async () => {
                    if (!creditUserId || !creditAmount || Number(creditAmount) <= 0) { setCreditMsg('Enter valid user ID and amount'); return; }
                    setCreditLoading(true);
                    setCreditMsg('');
                    try {
                      await api.post('/api/recharge/credit', { userId: creditUserId, amount: Number(creditAmount) });
                      setCreditMsg(`Credited $${Number(creditAmount).toFixed(2)} to user ${creditUserId}`);
                      setCreditUserId(''); setCreditAmount('');
                    } catch (e: any) {
                      setCreditMsg(e?.response?.data?.message || 'Credit failed');
                    } finally {
                      setCreditLoading(false);
                    }
                  }}
                  disabled={creditLoading}
                  className="col-span-1 sm:col-span-2 min-h-11 bg-bybit text-white py-3 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50"
                >
                  {creditLoading ? 'Crediting...' : 'Credit Deposit'}
                </button>
                {creditMsg && <p className={`col-span-1 sm:col-span-2 break-words text-[10px] font-bold text-center ${creditMsg.startsWith('Credited') ? 'text-bybit' : 'text-red-400'}`}>{creditMsg}</p>}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'WITHDRAWALS' && (
          <AdminWithdrawals users={safeUsers} />
        )}

        {activeTab === 'MESSAGES' && (
          <AdminMessenger />
        )}

        {activeTab === 'CF_MESSENGER' && (
          <AdminCfMessenger />
        )}

        {activeTab === 'WD_AUTH' && (
          <div className="p-3 sm:p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
                  <th className="sticky left-0 z-30 min-w-[150px] max-w-[220px] bg-[#0a0a0c] pb-4 pl-2 border-r border-white/10">Operator Node</th>
                  <th className="pb-4">Withdraw Amount</th>
                  <th className="pb-4">Auth Code</th>
                  <th className="pb-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {withdrawalAuths.map((w) => {
                  const st = String(w.status || '').toLowerCase();
                  const u = safeUsers.find(x => x.id === w.userId);
                  return (
                    <tr key={w.id} className="group hover:bg-white/5">
                      <td className="sticky left-0 z-10 min-w-[150px] max-w-[220px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 pl-2 border-r border-white/10">
                        <p className="break-words text-white font-bold text-xs">{u?.name || w.userId}</p>
                        <p className="mt-0.5 break-all text-[8px] text-gray-500 font-mono">{w.userId}</p>
                      </td>
                      <td className="py-4 font-mono text-xs text-green-500 font-bold break-all">${Number(w.amount).toFixed(2)}</td>
                      <td className="py-4">
                        <code className="block break-all text-[10px] font-mono text-bybit">{w.code || '-'}</code>
                      </td>
                      <td className="py-4">
                        <span className={`inline-block break-words text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                          st === 'completed' || st === 'approved' ? 'bg-green-500/10 text-green-500' :
                          st === 'rejected' ? 'bg-red-500/10 text-red-500' : 'bg-yellow-500/10 text-yellow-500'
                        }`}>{w.status}</span>
                      </td>
                    </tr>
                  );
                })}
                {withdrawalAuths.length === 0 && (
                  <tr><td colSpan={4} className="py-6 text-center text-gray-500 text-xs">No withdrawal auth requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {activeTab === 'SESSIONS' && (
          <div className="p-3 sm:p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="text-[10px] text-gray-500 uppercase font-black tracking-widest border-b border-white/10">
                  <th className="sticky left-0 z-30 min-w-[150px] max-w-[220px] bg-[#0a0a0c] pb-4 pl-2 border-r border-white/10">User ID</th>
                  <th className="pb-4">IP Address</th>
                  <th className="pb-4">Device</th>
                  <th className="pb-4">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sessions.map(s => (
                  <tr key={s.id} className="group hover:bg-white/5">
                    <td className="sticky left-0 z-10 min-w-[150px] max-w-[220px] bg-[#0a0a0c] group-hover:bg-[#151518] py-4 pl-2 border-r border-white/10">
                      <p className="break-all text-white text-xs font-mono">{s.userId}</p>
                    </td>
                    <td className="py-4 text-white text-xs font-mono break-all">{s.ipAddress}</td>
                    <td className="py-4 text-white text-xs break-words">{s.deviceType}</td>
                    <td className="py-4 text-white text-xs break-words">{new Date(s.lastActive).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <footer className="shrink-0 border-t border-white/5 bg-black px-2 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center sm:px-4 sm:py-4">
        <p className="break-words text-[7px] text-gray-600 font-black uppercase tracking-[0.15em] sm:text-[8px] sm:tracking-[0.5em]">Forge Global Management System v1.1.0</p>
      </footer>
    </div>
  );
};

export default AdminDashboard;
