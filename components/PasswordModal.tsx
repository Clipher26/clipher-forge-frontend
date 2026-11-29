import React, { useState } from 'react';
import api from '../api';
import { getSupabase } from '../supabase';
import { User } from '../types';

interface PasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
}

const PasswordModal: React.FC<PasswordModalProps> = ({ isOpen, onClose, user }) => {
  const [mode, setMode] = useState<'menu' | 'reset-email' | 'change'>('menu');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetFields = () => { setNewPassword(''); setConfirm(''); setMsg(''); setError(''); setRecoveryLink(null); };

  const sendResetEmail = async () => {
    const email = String(user?.email || '').trim().toLowerCase();
    if (!email) { setError('No email on this account. Contact support.'); return; }
    setLoading(true); setError(''); setMsg(''); setRecoveryLink(null);
    try {
      const res = await api.post('/api/auth/forgot-password', { email, redirectTo: window.location.origin });
      if (res.data?.recoveryLink) {
        setRecoveryLink(res.data.recoveryLink);
        setMsg('Recovery link generated. Open the link below to reset your password.');
      } else {
        setMsg(res.data?.message || 'Password reset email sent. Check your inbox/spam.');
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to send reset email');
    } finally { setLoading(false); }
  };

  const changePassword = async () => {
    if (newPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (newPassword !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true); setError(''); setMsg('');
    try {
      const { error: err } = await getSupabase().auth.updateUser({ password: newPassword });
      if (err) throw err;
      setMsg('Password updated successfully.');
      setNewPassword(''); setConfirm('');
    } catch (e: any) {
      setError(e?.message || 'Failed to update password. You may need to sign in again or use reset email.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={() => { resetFields(); setMode('menu'); onClose(); }}></div>
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#f8f9fa] shadow-2xl md:h-auto md:max-h-[90dvh] md:max-w-md md:rounded-3xl">
        <header className="flex min-h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)]">
          <button type="button" onClick={() => { if (mode !== 'menu') { setMode('menu'); resetFields(); } else { resetFields(); onClose(); } }} aria-label="Back" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white"><i className="fa-solid fa-arrow-left text-2xl" aria-hidden="true"></i></button>
          <h2 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Password & Security</h2>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 p-4 sm:p-6">
          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm sm:p-5">
            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Current Password</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-all text-base sm:text-lg font-mono text-gray-700 tracking-[0.15em] sm:tracking-widest">••••••••••</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 font-bold uppercase break-words"><i className="fa-solid fa-lock" aria-hidden="true"></i>Protected</span>
            </div>
            <p className="text-[10px] text-gray-400 mt-2 italic">For security, your current password is never displayed.</p>
          </div>

          {msg && <p className="text-xs text-green-700 font-bold bg-green-50 p-3 rounded-xl break-words">{msg}</p>}
          {error && <p className="text-xs text-red-600 font-bold bg-red-50 p-3 rounded-xl break-words">{error}</p>}
          {recoveryLink && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <p className="text-xs text-yellow-800 font-bold uppercase mb-2">Recovery Link</p>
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

          {mode === 'menu' && (
            <div className="space-y-3">
              <button type="button" onClick={sendResetEmail} disabled={loading} className="w-full min-h-11 bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm active:bg-gray-50">
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-bold text-gray-800 break-words">Reset password via email</p>
                  <p className="text-[10px] text-gray-500 break-words">Send Supabase reset link to {user?.email || 'your email'}</p>
                </div>
                <i className={`fa-solid ${loading ? 'fa-spinner animate-spin' : 'fa-envelope'} shrink-0 text-primary`} aria-hidden="true"></i>
              </button>
              <button type="button" onClick={() => { setMode('change'); resetFields(); }} className="w-full min-h-11 bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm active:bg-gray-50">
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-bold text-gray-800 break-words">Set a new password</p>
                  <p className="text-[10px] text-gray-500 break-words">Update password for this signed-in session</p>
                </div>
                <i className="fa-solid fa-key shrink-0 text-primary" aria-hidden="true"></i>
              </button>
            </div>
          )}

          {mode === 'reset-email' && (
            <div className="space-y-3 bg-white border border-gray-100 rounded-2xl p-4 shadow-sm sm:p-5">
              <p className="text-sm font-bold text-gray-800 break-words">Reset link will be sent to</p>
              <p className="text-xs text-gray-600 font-mono break-all">{user?.email || '(no email)'}</p>
              <button type="button" onClick={sendResetEmail} disabled={loading} className="w-full min-h-11 bg-primary text-white py-3 rounded-xl font-black uppercase text-xs disabled:opacity-50">{loading ? 'Sending...' : 'Send reset email'}</button>
            </div>
          )}

          {mode === 'change' && (
            <div className="space-y-3 bg-white border border-gray-100 rounded-2xl p-4 shadow-sm sm:p-5">
              <p className="text-sm font-bold text-gray-800 break-words">Set new password</p>
              <input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="New password (min 6)" className="w-full min-w-0 min-h-11 bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-sm outline-none" />
              <input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirm new password" className="w-full min-w-0 min-h-11 bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-sm outline-none" />
              <button type="button" onClick={changePassword} disabled={loading} className="w-full min-h-11 bg-primary text-white py-3 rounded-xl font-black uppercase text-xs disabled:opacity-50">{loading ? 'Updating...' : 'Update password'}</button>
            </div>
          )}
        </div>
        <div className="shrink-0 bg-white px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-gray-50 sm:px-6 sm:pt-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => { resetFields(); setMode('menu'); onClose(); }} className="w-full min-h-11 bg-gray-100 text-gray-700 py-3 rounded-xl font-black uppercase text-xs">Close</button>
        </div>
      </div>
    </div>
  );
};

export default PasswordModal;
