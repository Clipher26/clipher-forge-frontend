import React, { useEffect, useRef, useState } from 'react';
import { User } from '../types';
import { getSupabase } from '../supabase';
import api from '../api';
import { fetchConfig, getConfig } from '../config';
import {
  createLoginAttempt,
  getLoginFailureReason,
  safelyFinalizeLoginAttempt,
  LoginAttemptReport,
  LoginAttemptStage,
} from '../authAudit';

interface LoginPageProps {
  onBack: () => void;
  onLoginSuccess: (user: User) => void;
  onSignUpClick: () => void;
  onForgetPassword: () => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onBack, onLoginSuccess, onSignUpClick, onForgetPassword }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // MFA (TOTP) challenge state: set after a password sign-in when a verified factor exists.
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [pendingSession, setPendingSession] = useState<any>(null);
  const attemptRef = useRef<LoginAttemptReport | null>(null);
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<any>(null);
  const [hcaptchaSiteKey, setHcaptchaSiteKey] = useState(getConfig().hcaptchaSiteKey || '');
  const [showForgot, setShowForgot] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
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

   const handleSignIn = async () => {
    const em = email.trim().toLowerCase();
    if (!em || !em.includes('@')) { setError('Please enter a valid email address'); return; }
    if (!password) { setError('Please enter your password'); return; }
    if (hcaptchaSiteKey && !captchaToken) { setError('Please complete the captcha'); return; }
    const context = await createLoginAttempt(em);
    attemptRef.current = null;
    let authSession: any = null;
    setIsLoading(true);
    setError('');
    try {
      const response = await api.post('/api/auth/login', {
        email: em,
        password,
        captchaToken,
        deviceFingerprint: context.deviceFingerprint,
        deviceType: context.deviceType,
        browser: context.browser,
        os: context.os,
        timezone: context.timezone,
      });
      authSession = response.data?.session ?? null;
      if (!response.data?.attemptId || !authSession?.access_token) throw new Error('Login response is incomplete');
      const attempt: LoginAttemptReport = { ...context, id: String(response.data.attemptId) };
      attemptRef.current = attempt;
      const { error: sessionError } = await getSupabase().auth.setSession({
        access_token: authSession.access_token,
        refresh_token: authSession.refresh_token,
      });
      if (sessionError) throw sessionError;
      // MFA enforcement: if a verified TOTP factor exists, Supabase returns an AAL1 session and we
      // must challenge + verify before completing sign-in. (listFactors() only returns verified factors.)
      const { data: factors, error: factorsError } = await getSupabase().auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      const factorId = factors?.totp?.[0]?.id;
      if (factorId) {
        attempt.stage = 'mfa';
        await safelyFinalizeLoginAttempt({ ...attempt, status: 'pending', stage: 'mfa' }, authSession.access_token);
        const { data: challenge, error: ce } = await getSupabase().auth.mfa.challenge({ factorId });
        if (ce) throw ce;
        setMfaFactorId(factorId);
        setMfaChallengeId(challenge.id);
        setMfaCode('');
        setPendingSession(authSession);
        return;
      }
      await completeLogin(authSession, attempt, 'password');
    } catch (e: any) {
      if (attemptRef.current && authSession?.access_token) {
        await safelyFinalizeLoginAttempt(
          { ...attemptRef.current, status: 'failed', failureReason: getLoginFailureReason(e) },
          authSession.access_token,
        );
      }
      const status = e?.response?.status;
      const msg = e?.response?.data?.message || e?.message || '';
      if (status === 429) setError(msg || 'Too many login attempts. Please wait and try again.');
      else if (/email not confirmed/i.test(msg)) setError('Email not confirmed. Please check your inbox for the confirmation link from Supabase.');
      else if (/captcha/i.test(msg)) { setError('Captcha failed or expired. Please complete it again.'); try { (window as any).hcaptcha?.reset(widgetIdRef.current); } catch {} setCaptchaToken(''); }
      else setError(msg || 'Sign in failed. Please check your email and password.');
    } finally {
      setIsLoading(false);
    }
  };

  // Continue with Google via Supabase OAuth redirect. After Google authenticates the user,
  // Supabase detects the session from the redirect URL, onAuthStateChange fires in App.tsx,
  // refreshMe() loads the profile and completes sign-in.
  const handleGoogleLogin = async () => {
    if (!googleConfig?.enabled) { setError('Google sign in is not configured yet. Please contact support.'); return; }
    setIsLoading(true);
    setGoogleLoading(true);
    setError('');
    try {
      const { error } = await getSupabase().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
      // signInWithOAuth redirects the browser; this line only runs if redirect is suppressed.
    } catch (e: any) {
      setError(e?.message || 'Google sign in failed. Please try again.');
    } finally {
      setIsLoading(false);
      setGoogleLoading(false);
    }
  };

  // Shared tail of sign-in: persist the Supabase session in the browser client, then load the profile.
  const completeLogin = async (session: any, attempt: LoginAttemptReport, stage: LoginAttemptStage) => {
    if (session?.access_token && session?.refresh_token) {
      const { error: sessionError } = await getSupabase().auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (sessionError) throw sessionError;
    }
    const me = await api.get('/api/auth/me');
    await safelyFinalizeLoginAttempt({ ...attempt, status: 'success', stage, failureReason: undefined }, session?.access_token);
    attemptRef.current = null;
    onLoginSuccess({ ...me.data, balance: Number(me.data?.balance) || 0 } as User);
  };

  // MFA step: verify the authenticator code, then finish sign-in.
  const handleMfaVerify = async () => {
    if (!mfaFactorId || !mfaChallengeId) return;
    if (mfaCode.trim().length !== 6) { setError('Enter the 6-digit code from your authenticator app'); return; }
    setIsLoading(true);
    setError('');
    try {
      const { data: verified, error: ve } = await getSupabase().auth.mfa.verify({ factorId: mfaFactorId, challengeId: mfaChallengeId, code: mfaCode.trim() });
      if (ve) {
        if (attemptRef.current) {
          await safelyFinalizeLoginAttempt(
            { ...attemptRef.current, status: 'failed', stage: 'mfa', failureReason: getLoginFailureReason(ve) },
            pendingSession?.access_token,
          );
        }
        setError(/invalid|expired|token/i.test(ve.message) ? 'Invalid or expired code. Check your authenticator app and try again.' : ve.message);
        // The challenge is single-use; start a fresh one for the retry.
        const { data: ch, error: ce } = await getSupabase().auth.mfa.challenge({ factorId: mfaFactorId });
        if (!ce && ch?.id) setMfaChallengeId(ch.id);
        return;
      }
      if (!attemptRef.current) return;
      const verifiedSession = (verified as unknown as { session?: any })?.session;
      await completeLogin(verifiedSession || pendingSession, attemptRef.current, 'mfa');
    } catch (e: any) {
      if (attemptRef.current) {
        await safelyFinalizeLoginAttempt(
          { ...attemptRef.current, status: 'failed', stage: 'mfa', failureReason: getLoginFailureReason(e) },
          pendingSession?.access_token,
        );
      }
      setError(e?.response?.data?.message || e?.message || 'MFA verification failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const cancelMfa = () => {
    if (attemptRef.current) {
      void safelyFinalizeLoginAttempt(
        { ...attemptRef.current, status: 'blocked', stage: 'mfa', failureReason: 'mfa_cancelled' },
        pendingSession?.access_token,
      );
    }
    attemptRef.current = null;
    setPendingSession(null);
    void getSupabase().auth.signOut();
    setMfaFactorId(null);
    setMfaChallengeId(null);
    setMfaCode('');
    setError('');
  };

  const handleForgotPassword = async () => {
    const em = email.trim().toLowerCase();
    if (!em || !em.includes('@')) { setForgotError('Enter your email address above first'); return; }
    setForgotLoading(true); setForgotError(''); setForgotMsg('');
    try {
      const res = await api.post('/api/auth/forgot-password', { email: em, redirectTo: window.location.origin });
      setForgotMsg(res.data?.message || 'If an account exists for that email, a password reset link has been sent.');
    } catch (e: any) {
      setForgotError(e?.response?.data?.message || e?.message || 'Failed to send reset email');
    } finally { setForgotLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSignIn(); };

  return (
    <div className="flex flex-col h-[100dvh] min-h-0 bg-white animate-in fade-in duration-500 max-w-md mx-auto">
      <header className="bg-primary h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-4 justify-between sticky top-0 z-50">
        <button onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center text-white text-xl hover:opacity-80 transition-opacity">
          <i className="fa-solid fa-arrow-left"></i>
        </button>
        <h1 className="text-white font-bold text-sm tracking-tight uppercase italic">Sign in</h1>
        <div className="w-11"></div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto flex flex-col items-center px-4 sm:px-8 pt-8 sm:pt-12 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="mb-6 sm:mb-10">
          <div className="relative w-28 h-28 sm:w-32 sm:h-32">
            <div className="absolute inset-0 rounded-full border-[3px] border-primary-dark opacity-40"></div>
            <div className="absolute inset-1.5 rounded-full border-[3px] border-primary shadow-[0_0_15px_rgba(212,175,55,0.4)]"></div>
            <div className="absolute inset-3 rounded-full bg-gold-gradient shadow-inner flex items-center justify-center border border-white/20">
              <span className="text-5xl sm:text-6xl font-black text-[#5c4014] tracking-tighter drop-shadow-md select-none">CF</span>
            </div>
          </div>
        </div>

        <div className="w-full space-y-4">
          {mfaFactorId ? (
            <>
              <div className="bg-primary/5 border border-primary/15 rounded-md p-4 text-center">
                <i className="fa-solid fa-shield-halved text-primary text-xl mb-1"></i>
                <p className="text-sm font-black text-gray-800 uppercase">Two-factor authentication</p>
                <p className="text-[11px] text-gray-500 mt-1">Enter the 6-digit code from your authenticator app.</p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                placeholder="6-digit code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={(e) => { if (e.key === 'Enter') handleMfaVerify(); }}
                autoFocus
                className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-center text-2xl font-black tracking-[0.4em] text-gray-800 placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-gray-400 focus:ring-1 focus:ring-primary outline-none transition-all"
              />
              {error && <p className="text-[11px] text-red-600 text-center font-bold">{error}</p>}
              <div className="pt-2 space-y-3">
                <button
                  onClick={handleMfaVerify}
                  disabled={isLoading || mfaCode.length !== 6}
                  className="w-full bg-secondary text-white py-4 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-sm disabled:opacity-70 flex items-center justify-center gap-2"
                >
                  {isLoading ? <><i className="fa-solid fa-spinner animate-spin"></i> Verifying...</> : 'Verify code'}
                </button>
                <button
                  type="button"
                  onClick={cancelMfa}
                  className="inline-flex min-h-11 items-center text-gray-500 font-bold text-sm uppercase py-2"
                >
                  Use a different account
                </button>
              </div>
            </>
          ) : (
            <>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="email"
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-sm text-gray-800 placeholder:text-gray-400 focus:ring-1 focus:ring-primary outline-none transition-all"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="current-password"
            className="w-full bg-[#f8f9fa] border-none rounded-md py-4 px-6 text-sm text-gray-800 placeholder:text-gray-400 focus:ring-1 focus:ring-primary outline-none transition-all"
          />

          {hcaptchaSiteKey && <div ref={captchaRef} className="flex w-full justify-center overflow-x-auto py-1" />}
          {error && <p className="break-words text-[11px] text-red-600 text-center font-bold">{error}</p>}

          <div className="pt-2 space-y-3">
            <button
              onClick={handleSignIn}
              disabled={isLoading}
              className="w-full bg-secondary text-white py-4 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-sm disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {isLoading ? <><i className="fa-solid fa-spinner animate-spin"></i> Signing in...</> : 'Sign in with email'}
            </button>
            {googleConfig?.enabled && (
              <button
                onClick={handleGoogleLogin}
                disabled={googleLoading || isLoading}
                className="w-full bg-white border border-gray-200 text-gray-800 py-4 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-sm disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {googleLoading ? <><i className="fa-solid fa-spinner animate-spin"></i></> : <i className="fa-brands fa-google"></i>} Continue with Google
              </button>
            )}
            <button
              onClick={onSignUpClick}
              className="w-full bg-primary text-white py-4 rounded-md font-bold text-lg active:scale-[0.98] transition-all shadow-sm"
            >
              Sign up
            </button>
          </div>

          <div className="text-center pt-4 space-y-2">
            <button onClick={() => { setShowForgot(v => !v); setForgotMsg(''); setForgotError(''); }} className="inline-flex min-h-11 items-center text-gray-900 font-medium text-base hover:text-primary transition-colors">
              Forgot password?
            </button>
            {showForgot && (
              <div className="mt-2 bg-gray-50 border border-gray-100 rounded-xl p-3 space-y-2 text-left">
                <p className="text-[11px] text-gray-600">We’ll send a password reset link to <span className="font-bold">{email.trim() || 'your email'}</span>.</p>
                {forgotMsg && <p className="text-[11px] text-green-700 font-bold">{forgotMsg}</p>}
                {forgotError && <p className="text-[11px] text-red-600 font-bold">{forgotError}</p>}
                <button onClick={handleForgotPassword} disabled={forgotLoading} className="w-full min-h-11 bg-primary text-white py-2 rounded-lg text-xs font-black uppercase disabled:opacity-60">
                  {forgotLoading ? 'Sending...' : 'Send reset email'}
                </button>
              </div>
            )}
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
