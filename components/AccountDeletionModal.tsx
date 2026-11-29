import React, { useState } from 'react';
import api from '../api';
import { getSupabase } from '../supabase';
import { User } from '../types';

interface AccountDeletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onDeleted: () => void;
}

const AccountDeletionModal: React.FC<AccountDeletionModalProps> = ({ isOpen, onClose, user, onDeleted }) => {
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const doDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') { setError('Type DELETE to confirm.'); return; }
    setLoading(true); setError('');
    try {
      await api.delete('/api/account');
      try { await getSupabase().auth.signOut(); } catch {}
      onDeleted();
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to delete account');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#f8f9fa] shadow-2xl md:h-auto md:max-h-[90dvh] md:max-w-md md:rounded-3xl">
        <header className="flex min-h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center bg-red-600 px-4 pt-[env(safe-area-inset-top)]">
          <button type="button" onClick={onClose} aria-label="Close account deletion" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white"><i className="fa-solid fa-arrow-left text-2xl" aria-hidden="true"></i></button>
          <h2 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Account Deletion</h2>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 p-4 sm:p-6">
          <div className="bg-red-50 border border-red-100 rounded-2xl p-4 sm:p-5">
            <p className="text-sm font-black text-red-700 uppercase mb-2">Permanent action</p>
            <p className="text-xs text-red-700 leading-relaxed">Deleting your account will remove your profile and data stored in Supabase/app records where applicable and sign you out. This cannot be undone. Active balances/withdrawals should be settled before deletion.</p>
          </div>
          <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm space-y-3 sm:p-5">
            <p className="text-xs text-gray-600 break-words">Account: <span className="font-bold break-all">{user?.email || user?.name || user?.id}</span></p>
            <p className="text-[10px] text-gray-500 uppercase font-black">Type DELETE to confirm</p>
            <input value={confirmText} onChange={e=>setConfirmText(e.target.value)} placeholder="DELETE" className="w-full min-w-0 bg-gray-50 border border-gray-100 rounded-xl min-h-11 py-3 px-4 text-sm outline-none font-mono" />
            {error && <p className="text-xs text-red-600 font-bold break-words">{error}</p>}
            <button type="button" onClick={doDelete} disabled={loading || confirmText.trim().toUpperCase()!=='DELETE'} className="w-full min-h-11 bg-red-600 text-white py-3 rounded-xl font-black uppercase text-xs disabled:opacity-40">{loading ? 'Deleting...' : 'Delete my account'}</button>
          </div>
        </div>
        <div className="shrink-0 bg-white px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-gray-50 sm:px-6 sm:pt-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className="w-full min-h-11 bg-gray-100 text-gray-700 py-3 rounded-xl font-black uppercase text-xs">Cancel</button>
        </div>
      </div>
    </div>
  );
};

export default AccountDeletionModal;
