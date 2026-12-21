
import React, { useEffect, useState } from 'react';
import api from '../api';

interface ReferModalProps {
  isOpen: boolean;
  onClose: () => void;
  referCode: string;
}

const ReferModal: React.FC<ReferModalProps> = ({ isOpen, onClose, referCode }) => {
  const [copied, setCopied] = useState(false);
  const [referralStats, setReferralStats] = useState({ invited: 0, commission: 0 });
  const [statsError, setStatsError] = useState('');
  const websiteUrl = window.location.origin;
  const referLink = `${websiteUrl}/join?ref=${referCode}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(referLink)}&bgcolor=ffffff`;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setStatsError('');
    api.get('/api/team').then(({ data }) => {
      if (active) {
        setReferralStats({
          invited: Number(data?.tier1Count || 0),
          commission: Number(data?.totalCommission || 0),
        });
      }
    }).catch((error: any) => {
      if (active) setStatsError(error?.response?.data?.message || 'Referral stats could not be loaded.');
    });
    return () => { active = false; };
  }, [isOpen]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}></div>
      
      <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-bybit/30 bg-dark-card shadow-2xl animate-in zoom-in-95 duration-300 md:max-h-[90dvh]">
        <div className="h-1.5 w-full shrink-0 bg-bybit"></div>
        
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6 md:px-8 md:pt-8">
          <div className="min-w-0">
            <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-xl font-black uppercase italic tracking-tighter text-white">
              <i className="shrink-0 fa-solid fa-share-nodes text-bybit"></i>
              Refer & Earn
            </h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">Global Expansion Protocol</p>
          </div>
          <button onClick={onClose} aria-label="Close referral dialog" className="shrink-0 p-2 text-gray-500 hover:text-white"><i className="fa-solid fa-xmark text-xl"></i></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 sm:pb-6 md:px-8 md:pb-8">
          <div className="space-y-5 sm:space-y-6">
            {/* Promo Section */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-center">
              <h3 className="text-lg font-black text-white italic tracking-tighter uppercase">8% DEPOSIT COMMISSION</h3>
              <p className="text-[10px] text-gray-400 mt-1 font-medium">
                Earn 8% of your referral's first confirmed deposit, credited to your unlock balance after their first trade settles.
              </p>
            </div>

            {/* QR Code Section */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="p-3 bg-white rounded-2xl shadow-[0_0_20px_rgba(247,166,0,0.2)]">
                <img 
                  src={qrCodeUrl} 
                  alt="Referral QR Code" 
                  className="w-32 h-32 md:w-40 md:h-40 object-contain"
                  onError={(e) => { (e.target as any).src = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=error' }}
                />
              </div>
              <p className="text-[9px] text-bybit font-black uppercase tracking-[0.3em] mt-4 animate-pulse">Scan to Forge Access</p>
            </div>

            {/* Steps */}
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center space-y-1">
                <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center mx-auto text-[10px] font-black text-bybit border border-white/10">1</div>
                <p className="text-[8px] text-gray-500 font-bold uppercase">Share Link</p>
              </div>
              <div className="text-center space-y-1">
                <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center mx-auto text-[10px] font-black text-bybit border border-white/10">2</div>
                <p className="text-[8px] text-gray-500 font-bold uppercase">Node Link</p>
              </div>
              <div className="text-center space-y-1">
                <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center mx-auto text-[10px] font-black text-bybit border border-white/10">3</div>
                <p className="text-[8px] text-gray-500 font-bold uppercase">Earn Yield</p>
              </div>
            </div>

            {/* Link Section */}
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest ml-1">Referral Link</label>
              <div className="relative min-w-0">
                <input 
                  type="text" 
                  readOnly 
                  value={referLink}
                  title={referLink}
                  aria-label="Referral link"
                  className="w-full min-w-0 bg-white border border-gray-100 rounded-xl py-3 pl-4 pr-20 sm:pr-24 text-gray-800 text-[10px] font-bold focus:border-primary outline-none shadow-sm"
                />
                <button 
                  onClick={copyToClipboard}
                  className="absolute right-1.5 top-1.5 bottom-1.5 bg-primary text-white px-3 sm:px-4 rounded-lg text-[10px] font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-sm"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-dark-border">
              <div className="flex flex-wrap justify-between items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                <span>Direct Referrals: {referralStats.invited}</span>
                <span className="text-bybit">Commission: ${referralStats.commission.toFixed(2)}</span>
              </div>
              {statsError && <p className="mt-2 text-[10px] text-red-400">{statsError}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReferModal;
