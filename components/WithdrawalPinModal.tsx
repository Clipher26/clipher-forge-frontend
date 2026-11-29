import React, { useState } from 'react';
import api from '../api';

type PinStep = 'CHECK' | 'SET' | 'VERIFY' | 'RESET_OTP' | 'RESET_SET';

interface WithdrawalPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onPinSet: () => void;
}

const WithdrawalPinModal: React.FC<WithdrawalPinModalProps> = ({
  isOpen,
  onClose,
  user,
  onPinSet,
}) => {
  const [step, setStep] = useState<PinStep>('CHECK');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [newConfirmPin, setNewConfirmPin] = useState('');

  const hasPin = !!(user as any)?.withdrawalPin;

  React.useEffect(() => {
    if (isOpen) {
      setStep(hasPin ? 'VERIFY' : 'SET');
      setPin('');
      setConfirmPin('');
      setOtpCode('');
      setError('');
      setNewPin('');
      setNewConfirmPin('');
    }
  }, [isOpen, hasPin]);

  const handleSetPin = async () => {
    if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      setError('PIN must be 6 digits');
      return;
    }
    if (pin !== confirmPin) {
      setError('PINs do not match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/withdrawals/pin/set', { pin, confirmPin });
      onPinSet();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Failed to set PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPin = async () => {
    if (!pin || pin.length !== 6) {
      setError('Enter your 6-digit PIN');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/withdrawals/pin/verify', { pin });
      setStep('RESET_OTP');
      setPin('');
    } catch (e: any) {
      setError(e.response?.data?.message || 'Invalid PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleResetWithOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setError('Enter the 6-digit code from the Telegram bot');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/withdrawals/pin/reset', { otpCode: otpCode.trim() });
      setStep('RESET_SET');
      setOtpCode('');
    } catch (e: any) {
      setError(e.response?.data?.message || 'Failed to reset PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPin = async () => {
    if (!newPin || newPin.length !== 6 || !/^\d{6}$/.test(newPin)) {
      setError('PIN must be 6 digits');
      return;
    }
    if (newPin !== newConfirmPin) {
      setError('PINs do not match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/withdrawals/pin/set', { pin: newPin, confirmPin: newConfirmPin });
      onPinSet();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Failed to set PIN');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative bg-white w-full max-w-full h-full h-[100dvh] md:max-w-md md:h-auto md:max-h-[90dvh] md:rounded-3xl overflow-hidden shadow-2xl animate-in fade-in duration-300 flex min-h-0 flex-col">
        <header className="bg-primary h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-2 sm:px-4 shrink-0 shadow-sm">
          <button
            onClick={() => {
              if (step === 'VERIFY' || step === 'RESET_OTP' || step === 'RESET_SET') {
                setStep(hasPin ? 'VERIFY' : 'SET');
              } else {
                onClose();
              }
            }}
            className="text-white w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg active:scale-95 transition-transform"
          >
            <i className="fa-solid fa-arrow-left text-2xl"></i>
          </button>
          <h2 className="ml-2 sm:ml-4 min-w-0 break-words text-white font-black text-sm tracking-tight uppercase italic [overflow-wrap:anywhere]">
            {step === 'SET' || step === 'RESET_SET' ? 'Set Withdrawal PIN' : step === 'VERIFY' ? 'Verify PIN' : 'Reset PIN'}
          </h2>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 [@media(max-height:400px)]:p-3">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-xl">
              <p className="text-[10px] text-red-500 font-bold text-center break-words [overflow-wrap:anywhere]">{error}</p>
            </div>
          )}

          {step === 'SET' && (
            <div className="space-y-4 sm:space-y-5 [@media(max-height:400px)]:space-y-3">
              <div className="text-center space-y-2 mb-2 sm:mb-4">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-primary">
                  <i className="fa-solid fa-lock text-2xl"></i>
                </div>
                <h3 className="text-base sm:text-lg font-black text-gray-800 uppercase break-words [overflow-wrap:anywhere]">Set Withdrawal PIN</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest break-words [overflow-wrap:anywhere]">Create a 6-digit PIN for withdrawals</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">New PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Confirm PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={confirmPin}
                  onChange={e => setConfirmPin(e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-3">
                <p className="text-[10px] text-yellow-700 font-bold text-center uppercase leading-relaxed">
                  <i className="fa-solid fa-triangle-exclamation mr-1"></i>
                  This PIN is required for all withdrawals. Keep it secure and do not share it.
                </p>
              </div>
            </div>
          )}

          {step === 'VERIFY' && (
            <div className="space-y-4 sm:space-y-5 [@media(max-height:400px)]:space-y-3">
              <div className="text-center space-y-2 mb-2 sm:mb-4">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-primary">
                  <i className="fa-solid fa-key text-2xl"></i>
                </div>
                <h3 className="text-base sm:text-lg font-black text-gray-800 uppercase break-words [overflow-wrap:anywhere]">Verify Withdrawal PIN</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest break-words [overflow-wrap:anywhere]">Enter your 6-digit PIN to manage settings</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Current PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-3">
                <p className="text-[10px] text-yellow-700 font-bold text-center uppercase leading-relaxed">
                  Forgot PIN? Use the reset option below.
                </p>
              </div>
            </div>
          )}

          {step === 'RESET_OTP' && (
            <div className="space-y-4 sm:space-y-5 [@media(max-height:400px)]:space-y-3">
              <div className="text-center space-y-2 mb-2 sm:mb-4">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto text-orange-500">
                  <i className="fa-solid fa-rotate-left text-2xl"></i>
                </div>
                <h3 className="text-base sm:text-lg font-black text-gray-800 uppercase break-words [overflow-wrap:anywhere]">Reset Withdrawal PIN</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest break-words [overflow-wrap:anywhere]">Get the code from our Telegram bot</p>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-gray-700 text-center leading-relaxed">
                  We no longer send codes via email. Please get your 6-digit reset code from our Telegram bot:
                </p>
                <a
                  href="https://t.me/CF_withdrawVerify_bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-3 py-3 flex items-center justify-center gap-2 bg-blue-600 text-white rounded-xl font-black uppercase text-xs sm:text-sm text-center break-words hover:bg-blue-700 transition-all [overflow-wrap:anywhere]"
                >
                  <i className="fa-brands fa-telegram text-lg"></i>
                  Open CF Withdrawal Verification Bot
                </a>
                <p className="text-[9px] text-gray-500 text-center break-words [overflow-wrap:anywhere]">
                  Message the bot with your email/username to receive your reset code.
                </p>
              </div>
              <div className="space-y-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit code from Telegram bot"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>
            </div>
          )}

          {step === 'RESET_SET' && (
            <div className="space-y-4 sm:space-y-5 [@media(max-height:400px)]:space-y-3">
              <div className="text-center space-y-2 mb-2 sm:mb-4">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto text-green-500">
                  <i className="fa-solid fa-lock text-2xl"></i>
                </div>
                <h3 className="text-base sm:text-lg font-black text-gray-800 uppercase break-words [overflow-wrap:anywhere]">Set New Withdrawal PIN</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest break-words [overflow-wrap:anywhere]">Create a new 6-digit PIN</p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">New PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newPin}
                  onChange={e => setNewPin(e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Confirm PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newConfirmPin}
                  onChange={e => setNewConfirmPin(e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full min-w-0 min-h-[48px] bg-gray-50 border border-gray-100 rounded-xl py-3 px-4 text-gray-800 font-bold tracking-widest text-center text-xl focus:ring-1 focus:ring-primary outline-none"
                />
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 bg-white border-t border-gray-50 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2 sm:space-y-3 [@media(max-height:400px)]:px-4 [@media(max-height:400px)]:pt-3 [@media(max-height:400px)]:pb-[max(0.75rem,env(safe-area-inset-bottom))] [@media(max-height:400px)]:space-y-2">
          {step === 'SET' && (
            <>
              <button
                onClick={handleSetPin}
                disabled={loading}
                className="w-full min-h-[48px] px-3 py-3 bg-primary text-white rounded-xl font-black uppercase tracking-widest break-words active:scale-95 transition-all shadow-md disabled:opacity-40"
              >
                {loading ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Set PIN'}
              </button>
              <button onClick={onClose} className="w-full min-h-[44px] px-3 py-2 flex items-center justify-center text-gray-400 text-xs font-bold uppercase break-words">Cancel</button>
            </>
          )}

          {step === 'VERIFY' && (
            <>
              <button
                onClick={handleVerifyPin}
                disabled={loading}
                className="w-full min-h-[48px] px-3 py-3 bg-primary text-white rounded-xl font-black uppercase tracking-widest break-words active:scale-95 transition-all shadow-md disabled:opacity-40"
              >
                {loading ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Verify'}
              </button>
              <button
                onClick={() => setStep('RESET_OTP')}
                className="w-full min-h-[48px] px-3 py-3 bg-orange-500 text-white rounded-xl font-black uppercase tracking-widest break-words active:scale-95 transition-all"
              >
                Forgot PIN? Reset
              </button>
              <button onClick={onClose} className="w-full min-h-[44px] px-3 py-2 flex items-center justify-center text-gray-400 text-xs font-bold uppercase break-words">Cancel</button>
            </>
          )}

          {step === 'RESET_OTP' && (
            <>
              <button
                onClick={handleResetWithOtp}
                disabled={loading}
                className="w-full min-h-[48px] px-3 py-3 bg-primary text-white rounded-xl font-black uppercase tracking-widest break-words active:scale-95 transition-all shadow-md disabled:opacity-40"
              >
                {loading ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Verify & Reset'}
              </button>
              <button onClick={() => setStep('VERIFY')} className="w-full min-h-[44px] px-3 py-2 flex items-center justify-center text-gray-400 text-xs font-bold uppercase break-words">Back</button>
            </>
          )}

          {step === 'RESET_SET' && (
            <>
              <button
                onClick={handleSetNewPin}
                disabled={loading}
                className="w-full min-h-[48px] px-3 py-3 bg-primary text-white rounded-xl font-black uppercase tracking-widest break-words active:scale-95 transition-all shadow-md disabled:opacity-40"
              >
                {loading ? <i className="fa-solid fa-spinner animate-spin"></i> : 'Set New PIN'}
              </button>
              <button onClick={onClose} className="w-full min-h-[44px] px-3 py-2 flex items-center justify-center text-gray-400 text-xs font-bold uppercase break-words">Cancel</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default WithdrawalPinModal;