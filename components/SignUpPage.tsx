import React, { useEffect, useRef, useState } from 'react';
import { User } from '../types';
import api from '../api';
import { getSupabase } from '../supabase';
import { fetchConfig, getConfig } from '../config';
import { createLoginAttempt, safelyReportLoginAttempt } from '../authAudit';

interface SignUpPageProps {
  onBack: () => void;
  onSuccess: (user: User) => void;
  onViewPrivacy: () => void;
  onViewRefund: () => void;
}

const SignUpPage: React.FC<SignUpPageProps> = ({ onBack, onSuccess, onViewPrivacy, onViewRefund }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invCode, setInvCode] = useState(() => sessionStorage.getItem('referralCode') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<any>(null);
  const [hcaptchaSiteKey, setHcaptchaSiteKey] = useState(getConfig().hcaptchaSiteKey || '');
  const [googleConfig, setGoogleConfig] = useState<{ clientId: string; enabled: boolean } | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    fetchConfig().then((c) => {
      if (c?.hcaptchaSiteKey) setHcaptchaSiteKey(c.hcaptchaSiteKey);
      setGoogleConfig({ clientId: c.googleClientId || '', enabled: !!c.googleEnabled });
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!hcaptchaSiteKey || !captchaRef.current) return;
    widgetIdRef.current = null;
    if (captchaRef.current) captchaRef.current.innerHTML = '';
    const render = () => {
      const h = (window as any).hcaptcha;
      if (!h || !captchaRef.current || widgetIdRef.current != null) return;
      try {
        widgetIdRef.current = h.render(captchaRef.current, {
          sitekey: hcaptchaSiteKey,
          callback: (t: string) => setCaptchaToken(t),
          'expired-callback': () => setCaptchaToken(''),
          'error-callback': () => setCaptchaToken(''),
        });
      } catch {}
    };
    render();
    const t = setInterval(render, 300);
    return () => clearInterval(t);
  }, [hcaptchaSiteKey]);

   const handleSignUp = async () => {
    const em = email.trim().toLowerCase();
    if (!em || !em.includes('@')) { setError('Please enter a valid email address'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (!agreed) { setError('You must agree to the policies'); return; }
    if (hcaptchaSiteKey && !captchaToken) { setError('Please complete the captcha'); return; }

    const attempt = await createLoginAttempt(em, 'signup');
    setError('');
    setLoading(true);
    try {
      const { data, error: aerr } = await getSupabase().auth.signUp({
        email: em,
        password,
        options: { data: { invitationCode: invCode || undefined }, captchaToken, emailRedirectTo: window.location.origin } as any,
      });
      if (aerr) throw aerr;
      const session = data?.session;
      if (session?.access_token && session?.refresh_token) {
        try { await getSupabase().auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token }); } catch {}
        const me = await api.get('/api/auth/me');
        await safelyReportLoginAttempt({ ...attempt, status: 'success', failureReason: undefined }, session.access_token);
        onSuccess({ ...me.data, balance: Number(me.data?.balance) || 0 } as User);
        return;
      }
      // Email confirmation required by Supabase settings
      try {
        await api.post('/api/auth/resend-confirmation', { email: em });
      } catch {}
      setError('Account created. Please check your email and confirm your account, then sign in.');
    } catch (e: any) {
      const msg = e?.message || 'Registration failed';
      setError(msg.toLowerCase().includes('captcha') ? 'Captcha failed. Please complete it again and retry.' : msg);
      try { (window as any).hcaptcha?.reset(widgetIdRef.current); } catch {}
      setCaptchaToken('');
    } finally {
      setLoading(false);
    }
  };

  // Continue with Google via Supabase OAuth redirect. On return, App.tsx's onAuthStateChange
  // fires -> refreshMe() -> /api/auth/me creates the profile and completes sign-up/sign-in.
  const handleGoogleSignUp = async () => {
    if (!googleConfig?.enabled) { setError('Google sign up is not configured yet. Please contact support.'); return; }
    setError('');
    setLoading(true);
    setGoogleLoading(true);
    try {
      const { error } = await getSupabase().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (e: any) {
      setError(e?.message || 'Google sign up failed. Please try again.');
    } finally {
      setLoading(false);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] min-h-0 bg-white animate-in fade-in duration-500">
      <header className="bg-gold-metallic h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-4 justify-between sticky top-0 z-50 shadow-sm">
        <button onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center text-white text-xl">
          <i className="fa-solid fa-arrow-left"></i>
        </button>
        <h1 className="text-white font-bold text-sm tracking-tight uppercase italic">Sign up</h1>
        <div className="w-11"></div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto flex flex-col items-center px-4 sm:px-8 pt-8 sm:pt-12 pb-[calc(3rem+env(safe-area-inset-bottom))]">
        <div className="mb-6 sm:mb-10">
          <div className="relative w-28 h-28 sm:w-32 sm:h-32">
            <div className="absolute inset-0 rounded-full border-[3px] border-gold-dark opacity-40"></div>
            <div className="absolute inset-1.5 rounded-full border-[3px] border-gold shadow-[0_0_15px_rgba(212,175,55,0.4)]"></div>
            <div className="absolute inset-3 rounded-full bg-gold-gradient shadow-inner flex items-center justify-center border border-white/20">
              <span className="text-5xl sm:text-6xl font-black text-[#5c4014] tracking-tighter drop-shadow-md select-none">CF</span>
            </div>
          </div>
        </div>

        <div className="w-full space-y-4 max-w-sm">
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-gold outline-none transition-all"
          />
          <input
            type="password"
            placeholder="Password (min 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-gold outline-none transition-all"
          />
          <input
            type="password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-gold outline-none transition-all"
          />
          <input
            type="text"
            placeholder="Invitation code (optional)"
            value={invCode}
            onChange={(e) => setInvCode(e.target.value)}
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-gold outline-none transition-all"
          />

          {hcaptchaSiteKey && <div ref={captchaRef} className="flex w-full justify-center overflow-x-auto py-1" />}
          {error && <p className="break-words text-xs text-red-600 text-center font-bold mt-2">{error}</p>}

          <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="h-5 w-5 shrink-0" />
            <span>I agree to the</span>
            <button type="button" onClick={onViewPrivacy} className="inline-flex min-h-11 items-center text-primary font-bold hover:underline">
              Privacy Policy
            </button>
            <span>and</span>
            <button type="button" onClick={onViewRefund} className="inline-flex min-h-11 items-center text-primary font-bold hover:underline">
              Refund Policy
            </button>
          </label>

          <div className="pt-4 space-y-3">
            <button
              onClick={handleSignUp}
              disabled={loading || !agreed}
              className="w-full bg-gold-metallic text-white py-3.5 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-md disabled:opacity-70"
            >
              {loading ? 'Creating account...' : 'Sign up with email'}
            </button>
            {googleConfig?.enabled && (
              <button
                onClick={handleGoogleSignUp}
                disabled={googleLoading || loading}
                className="w-full bg-white border border-gray-200 text-gray-800 py-3.5 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-md disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {googleLoading ? <><i className="fa-solid fa-spinner animate-spin"></i></> : <i className="fa-brands fa-google"></i>} Continue with Google
              </button>
            )}
            <button
              onClick={onBack}
              className="w-full bg-gold text-white py-3.5 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-md"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUpPage;
