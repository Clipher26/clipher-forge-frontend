import React, { useEffect, useState } from 'react';
import api from '../api';

interface WithdrawRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type WithdrawalRow = {
  id: string;
  userId: string;
  amount: string | number;
  address?: string;
  coin?: string;
  chain?: string;
  status: string;
  code?: string | null;
  txId?: string | null;
  createdAt?: string;
};

const WithdrawRecordModal: React.FC<WithdrawRecordModalProps> = ({ isOpen, onClose }) => {
  const [records, setRecords] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/withdrawals');
      setRecords(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) load();
  }, [isOpen]);

  if (!isOpen) return null;

  const statusClass = (s: string) => {
    const st = String(s || '').toLowerCase();
    if (st === 'completed' || st === 'approved') return 'text-green-500';
    if (st === 'rejected') return 'text-red-500';
    return 'text-primary';
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md" onClick={onClose}></div>

      <div className="relative bg-white w-full max-w-full h-full h-[100dvh] md:max-w-2xl md:h-auto md:max-h-[90dvh] md:rounded-lg overflow-hidden shadow-2xl animate-in slide-in-from-bottom-4 duration-300 flex min-h-0 flex-col">
        {/* Uniform Header */}
        <header className="bg-primary h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-2 sm:px-4 shrink-0 shadow-sm">
          <button onClick={onClose} className="text-white w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:opacity-80 active:scale-95 transition-all">
            <i className="fa-solid fa-arrow-left text-xl"></i>
          </button>
          <h2 className="ml-2 sm:ml-4 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic [overflow-wrap:anywhere]">Withdraw Record</h2>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white">
          {loading ? (
            <div className="p-8 sm:p-12 text-center text-gray-400">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-sm break-words [overflow-wrap:anywhere]">Loading withdrawal records...</p>
            </div>
          ) : records.length === 0 ? (
            <div className="p-8 sm:p-12 text-center text-gray-400">
              <i className="fa-solid fa-folder-open text-4xl mb-4 opacity-20"></i>
              <p className="text-sm break-words [overflow-wrap:anywhere]">No extraction records detected.</p>
            </div>
          ) : (
            records.map((record) => (
              <div key={record.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                <div className="px-4 sm:px-6 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="shrink-0 text-sm font-medium text-gray-800">Status</span>
                    <span className={`min-w-0 max-w-full break-words text-right text-sm font-medium [overflow-wrap:anywhere] ${statusClass(record.status)}`}>
                      {record.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-gray-400 font-normal">Amount</p>
                      <p className="break-all text-sm text-gray-800 font-medium [overflow-wrap:anywhere]">${Number(record.amount).toFixed(2)} {record.coin || 'USDT'}</p>
                    </div>
                    <div className="min-w-0 space-y-1 min-[420px]:text-right">
                      <p className="text-xs text-gray-400 font-normal min-[420px]:text-right">Time</p>
                      <p className="break-words text-sm text-gray-800 font-medium min-[420px]:text-right [overflow-wrap:anywhere]">
                        {record.createdAt ? new Date(record.createdAt).toLocaleString() : '-'}
                      </p>
                    </div>
                  </div>
                  {record.chain && (
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="shrink-0 text-xs text-gray-400 font-normal">Network</span>
                      <span className="min-w-0 max-w-full break-words text-right text-xs text-gray-500 font-medium [overflow-wrap:anywhere]">{record.chain}</span>
                    </div>
                  )}
                  {record.code && (
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="shrink-0 text-xs text-gray-400 font-normal">Auth Code</span>
                      <code className="min-w-0 max-w-full break-all text-right text-xs text-primary font-mono font-medium [overflow-wrap:anywhere]">{record.code}</code>
                    </div>
                  )}
                  {record.txId && (
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="shrink-0 text-xs text-gray-400 font-normal">TX ID</span>
                      <code className="min-w-0 max-w-full break-all text-right text-xs text-gray-500 font-mono [overflow-wrap:anywhere]">{record.txId}</code>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="shrink-0 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-end border-t border-gray-100">
           <p className="text-right text-[10px] text-gray-300 uppercase font-black tracking-widest italic break-words [overflow-wrap:anywhere]">Clipher Forge System</p>
        </div>
      </div>
    </div>
  );
};

export default WithdrawRecordModal;