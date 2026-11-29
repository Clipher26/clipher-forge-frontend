import api from './api';
import { getDeviceFingerprint } from './deviceFingerprint';

export type LoginAttemptStatus = 'pending' | 'success' | 'failed' | 'blocked';
export type LoginAttemptStage = 'password' | 'mfa' | 'signup';
export type LoginAuthMethod = 'password' | 'signup';

export interface LoginAttemptReport {
  id: string;
  email: string;
  status: LoginAttemptStatus;
  stage: LoginAttemptStage;
  authMethod: LoginAuthMethod;
  failureReason?: string;
  deviceFingerprint?: string | null;
  deviceType?: string;
  browser?: string;
  os?: string;
  timezone?: string;
}

const detectBrowser = (userAgent: string) => {
  if (/Edg\//i.test(userAgent)) return 'Edge';
  if (/OPR\//i.test(userAgent)) return 'Opera';
  if (/SamsungBrowser/i.test(userAgent)) return 'Samsung Internet';
  if (/Firefox\//i.test(userAgent)) return 'Firefox';
  if (/Chrome\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return 'Unknown';
};

const detectOs = (userAgent: string) => {
  if (/Android/i.test(userAgent)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iOS';
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/macOS|Mac OS X/i.test(userAgent)) return 'macOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return 'Unknown';
};

const detectDeviceType = (userAgent: string) => {
  if (/iPad|Tablet/i.test(userAgent)) return 'Tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(userAgent)) return 'Mobile';
  return 'Desktop';
};

export const createLoginAttempt = async (email: string, authMethod: LoginAuthMethod = 'password'): Promise<LoginAttemptReport> => {
  let deviceFingerprint: string | null = null;
  try {
    deviceFingerprint = await getDeviceFingerprint();
  } catch {}

  const userAgent = navigator.userAgent || '';
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {}

  return {
    id: crypto.randomUUID(),
    email: email.trim().toLowerCase(),
    status: 'pending',
    stage: authMethod === 'signup' ? 'signup' : 'password',
    authMethod,
    deviceFingerprint,
    deviceType: detectDeviceType(userAgent),
    browser: detectBrowser(userAgent),
    os: detectOs(userAgent),
    timezone,
  };
};

export const reportLoginAttempt = async (report: LoginAttemptReport, accessToken?: string | null) => {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
  await api.post('/api/auth/login-attempts', report, { headers, timeout: 10000 });
};

export const safelyReportLoginAttempt = async (report: LoginAttemptReport, accessToken?: string | null) => {
  try {
    await reportLoginAttempt(report, accessToken);
  } catch (error: any) {
    console.error('Unable to record the login attempt', error?.message || 'Request failed');
  }
};

export const finalizeLoginAttempt = async (report: LoginAttemptReport, accessToken?: string | null) => {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
  await api.patch(`/api/auth/login-attempts/${encodeURIComponent(report.id)}`, {
    status: report.status,
    stage: report.stage,
    failureReason: report.failureReason,
  }, { headers, timeout: 10000 });
};

export const safelyFinalizeLoginAttempt = async (report: LoginAttemptReport, accessToken?: string | null) => {
  try {
    await finalizeLoginAttempt(report, accessToken);
  } catch (error: any) {
    console.error('Unable to update the login attempt', error?.message || 'Request failed');
  }
};

export const getLoginFailureReason = (error: any) => {
  const message = String(error?.message || error?.response?.data?.message || error?.code || '').toLowerCase();
  if (message.includes('captcha')) return 'captcha_failed';
  if (message.includes('email not confirmed')) return 'email_not_confirmed';
  if (message.includes('invalid login')) return 'invalid_credentials';
  if (message.includes('invalid') && message.includes('code')) return 'invalid_mfa_code';
  if (message.includes('expired')) return 'expired_mfa_code';
  if (message.includes('too many') || error?.response?.status === 429 || error?.status === 429) return 'rate_limited';
  if (message.includes('network') || message.includes('fetch')) return 'network_error';
  return 'authentication_failed';
};
