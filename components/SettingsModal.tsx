import React, { useEffect, useState } from 'react';
import api from '../api';
import { getSupabase } from '../supabase';
import { User } from '../types';
import MFAModal from './MFAModal';
import PasswordModal from './PasswordModal';
import AccountDeletionModal from './AccountDeletionModal';
import WithdrawalMethodModal from './WithdrawalMethodModal';
import WithdrawalPinModal from './WithdrawalPinModal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onNavigatePolicy: (view: 'privacy' | 'refund') => void;
  onUpdateUser: (userId: string, updates: Partial<User>) => void;
  onRefreshUser?: () => Promise<void> | void;
  onDeleted: () => void;
}

const SUPPORT_BOT = 'https://t.me/ClipherForgeExchangeUpload_bot';

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, user, onNavigatePolicy, onUpdateUser, onRefreshUser, onDeleted }) => {
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [mfaPending, setMfaPending] = useState(false);
  const [showMfa, setShowMfa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showWithdrawPin, setShowWithdrawPin] = useState(false);
  const [msg, setMsg] = useState('');
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);

  const loadMfa = async () => {
    try {
      const supabase = getSupabase();
      const { data } = await supabase.auth.mfa.listFactors();
      setMfaEnabled(!!(data?.totp && data.totp.length > 0));
      setMfaPending(!!(data?.all || []).some((f: any) => f.factor_type === 'totp' && f.status !== 'verified'));
    } catch { setMfaEnabled(false); setMfaPending(false); }
  };

  const handleMfaToggle = async (enable: boolean) => {
    if (enable === null || enable === undefined) return;
    if (!enable) {
      // Disable MFA directly via Supabase
      try {
        const supabase = getSupabase();
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = (factors?.totp || []).find((f: any) => f.status === 'verified');
        if (verified) {
          await supabase.auth.mfa.unenroll({ factorId: verified.id });
        }
        setMfaEnabled(false);
        setMsg('MFA disabled');
      } catch (e: any) {
        setMfaEnabled(true); // revert toggle
        setMsg(e?.message || 'Failed to disable MFA');
      }
      return;
    }
    // Enable → open enrollment modal (QR scan required)
    setShowMfa(true);
  };

  const handlePinSet = async () => {
    // Re-fetch the profile so "Withdrawal PIN: Set/Not set" reflects the DB immediately
    // (the local user object only changes after /api/auth/me returns the new hash).
    setMsg('Withdrawal PIN updated successfully');
    try { await onRefreshUser?.(); } catch {}
  };

  useEffect(() => { if (isOpen) { loadMfa(); setMsg(''); } }, [isOpen, showMfa]);

  if (!isOpen) return null;

  const forgotPassword = async () => {
    const email = String(user?.email || '').trim().toLowerCase();
    if (!email) { setMsg('No email on account. Contact support.'); return; }
    try {
      const res = await api.post('/api/auth/forgot-password', { email, redirectTo: window.location.origin });
      if (res.data?.recoveryLink) {
        setRecoveryLink(res.data.recoveryLink);
        setMsg('Recovery link generated. Copy it below to reset your password.');
      } else {
        setMsg(res.data?.message || 'Reset email sent. Check your inbox/spam.');
      }
    } catch (e: any) {
      setMsg(e?.response?.data?.message || e?.message || 'Failed to send reset email');
    }
  };

  const Row = ({ icon, label, value, onClick, danger }: any) => (
    <button type="button" onClick={onClick} className={`flex min-h-11 w-full min-w-0 items-center gap-3 px-4 py-3 border-b border-gray-50 active:bg-gray-50 text-left sm:px-5 ${danger ? 'text-red-600' : ''}`}>
      <div className={`flex h-11 w-8 shrink-0 items-center justify-center ${danger ? 'text-red-400' : 'text-gray-400'}`}><i className={`${icon} text-base`} aria-hidden="true"></i></div>
      <span className={`min-w-0 flex-1 break-words text-sm font-medium ${danger ? 'text-red-600' : 'text-gray-700'}`}>{label}</span>
      {value && <span className="max-w-[40%] min-w-0 break-words text-right text-[10px] font-bold text-gray-400 uppercase">{value}</span>}
      <i className="fa-solid fa-chevron-right shrink-0 text-gray-200 text-[10px]" aria-hidden="true"></i>
    </button>
  );

  return (
    <>
      <div className="fixed inset-0 z-[90] flex items-stretch justify-center bg-[#f8f9fa] p-0 md:items-center md:bg-black/20 md:p-4 md:backdrop-blur-sm">
        <div className="relative flex h-[100dvh] max-h-[100dvh] w-full min-w-0 max-w-md flex-col overflow-hidden bg-[#f8f9fa] shadow-2xl animate-in fade-in duration-300 md:h-[90dvh] md:max-h-[90dvh] md:rounded-3xl">
          <header className="flex min-h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)]">
            <button type="button" onClick={onClose} aria-label="Close settings" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white"><i className="fa-solid fa-arrow-left text-2xl" aria-hidden="true"></i></button>
            <h1 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Settings</h1>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="min-w-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 sm:px-5"><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Security</p></div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-50 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-800 break-words">Password</p>
                <p className="text-[10px] text-gray-400 break-words">Current: <span className="font-mono">••••••••••</span> (hidden)</p>
              </div>
              <button type="button" onClick={() => setShowPassword(true)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" title="Reset/Change password" aria-label="Reset or change password"><i className="fa-solid fa-rotate-right" aria-hidden="true"></i></button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-50 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-800 break-words">MFA (Two-Factor Authentication)</p>
                <p className="text-[10px] text-gray-400 break-words">Require authenticator code on sign in</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={mfaEnabled === true}
                aria-label="Two-factor authentication"
                onClick={() => { if (mfaEnabled) handleMfaToggle(false); else setShowMfa(true); }}
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              >
                <span className={`relative block h-7 w-12 rounded-full ${mfaEnabled ? 'bg-primary' : 'bg-gray-200'} transition-colors`}>
                  <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${mfaEnabled ? 'translate-x-5' : 'translate-x-0'}`}></span>
                </span>
              </button>
            </div>
            <Row icon="fa-solid fa-lock" label="Withdrawal PIN" value={(user as any)?.withdrawalPin ? 'Set' : 'Not set'} onClick={() => setShowWithdrawPin(true)} />
            <Row icon="fa-solid fa-envelope-circle-check" label="Forgot password (send reset email)" onClick={forgotPassword} />
          </div>

          {msg && <p className="text-xs font-bold text-primary bg-white border border-gray-100 rounded-xl p-3 break-words">{msg}</p>}
          {recoveryLink && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <p className="text-xs text-yellow-800 font-bold uppercase mb-2 break-words">Recovery Link</p>
              <textarea
                value={recoveryLink}
                readOnly
                rows={3}
                wrap="soft"
                aria-label="Recovery link"
                className="w-full min-w-0 resize-none bg-white border border-yellow-300 rounded-lg py-2 px-3 text-xs font-mono text-yellow-900 outline-none select-all break-all"
              />
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(recoveryLink).then(() => setMsg('Link copied to clipboard.'))}
                className="w-full min-h-11 mt-2 bg-yellow-600 text-white py-2 rounded-lg font-black uppercase text-xs hover:bg-yellow-700 transition-colors"
              >
                Copy Link
              </button>
            </div>
          )}

          <div className="min-w-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 sm:px-5"><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Account</p></div>
            <Row icon="fa-solid fa-wallet" label="Reset / manage withdrawal method" onClick={() => setShowWithdraw(true)} />
            <Row icon="fa-brands fa-telegram" label="Complaints & support" value="Telegram" onClick={() => window.open(SUPPORT_BOT, '_blank', 'noopener,noreferrer')} />
          </div>

          <div className="min-w-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 sm:px-5"><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Legal & Policies</p></div>
            <Row icon="fa-solid fa-user-shield" label="Privacy policy" onClick={() => onNavigatePolicy('privacy')} />
            <Row icon="fa-solid fa-file-invoice-dollar" label="Refund policy" onClick={() => onNavigatePolicy('refund')} />
          </div>

          <div className="min-w-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50 sm:px-5"><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Danger Zone</p></div>
            <Row icon="fa-solid fa-user-xmark" label="Account deletion" danger onClick={() => setShowDelete(true)} />
          </div>

          <p className="text-[10px] text-gray-400 text-center px-4 break-words leading-relaxed">Security settings use Supabase authentication. Passwords are never shown. Complaints/support: <span className="break-all">{SUPPORT_BOT}</span></p>
          </div>
        </div>
      </div>

      <MFAModal isOpen={showMfa} onClose={() => { setShowMfa(false); loadMfa(); }} onChanged={loadMfa} />
      <PasswordModal isOpen={showPassword} onClose={() => setShowPassword(false)} user={user} />
      <AccountDeletionModal isOpen={showDelete} onClose={() => setShowDelete(false)} user={user} onDeleted={onDeleted} />
      <WithdrawalMethodModal isOpen={showWithdraw} onClose={() => setShowWithdraw(false)} currentAddress={user.withdrawalMethod} onSave={async (addr) => { await onUpdateUser(user.id, { withdrawalMethod: addr } as any); }} />
      <WithdrawalPinModal isOpen={showWithdrawPin} onClose={() => setShowWithdrawPin(false)} user={user} onPinSet={handlePinSet} />
    </>
  );
};

export default SettingsModal;
