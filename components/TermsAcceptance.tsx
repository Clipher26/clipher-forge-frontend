import React, { useCallback, useRef, useState } from 'react';
import api from '../api';

interface TermsAcceptancePageProps {
  onComplete?: () => void;
  mainSiteUrl?: string;
}

const TERMS_VERSION = (import.meta as any).env?.VITE_TERMS_VERSION || '1.0.0';
const MAIN_SITE_URL = (import.meta as any).env?.VITE_MAIN_SITE_URL || 'https://clipherforgeexchange.com';

const TERMS_25_DAY_STATEMENT =
  "I acknowledge and agree that any deposit made on this website cannot be withdrawn if the 25-day time limit has passed. I further acknowledge that any issue regarding the refund of a deposit will not be attended to henceforth.";

const COUNTRY_OPTIONS = [
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Nigeria',
  'Ghana',
  'Kenya',
  'South Africa',
  'India',
  'United Arab Emirates',
  'Other',
];

const TERM_SECTIONS = [
  {
    id: 'eligibility',
    title: '1. Account Eligibility',
    body: 'You must be at least 18 years of age and legally permitted to hold a cryptocurrency account in your jurisdiction of residence. By registering, you represent and warrant that you meet these eligibility requirements and that all information you provide is true, accurate, and complete.',
  },
  {
    id: 'kyc',
    title: '2. KYC / Verification',
    body: 'We may require identity verification (KYC) before withdrawals are processed, including government-issued identification, proof of address, and source-of-funds documentation. Accounts that fail verification may be suspended, and withdrawals withheld until verification is complete.',
  },
  {
    id: 'deposits',
    title: '3. Deposit Rules',
    body: 'Deposits are credited after blockchain confirmation. Deposit addresses are unique to your account. We are not responsible for deposits sent to the wrong network, wrong address, or deposits made after a deposit address has expired. Deposits are subject to the 25-day withdrawal time limit described below.',
  },
  {
    id: 'withdrawals',
    title: '4. Withdrawal Rules',
    body: 'Withdrawals are processed subject to daily/weekly/monthly limits and may require additional verification or OTP authorization. Withdrawals requested after the 25-day deposit time limit has passed cannot be processed. Withdrawal fees are disclosed before confirmation.',
  },
  {
    id: 'refunds',
    title: '5. Refund Policy',
    body: 'All deposits are final. Refunds are only considered if requested within 25 days of the deposit date and the deposit has not been withdrawn. After 25 days, no refund requests will be attended to, and no refund will be issued under any circumstances.',
  },
  {
    id: 'risk',
    title: '6. Risk Disclosure',
    body: 'Crypto assets are volatile and transactions on the blockchain are irreversible. You may lose some or all of your funds. Trading and holding crypto involves substantial risk; only deposit funds you can afford to lose. We do not guarantee profits or returns.',
  },
  {
    id: 'liability',
    title: '7. Limitation of Liability',
    body: 'To the fullest extent permitted by law, we are not liable for indirect, incidental, or consequential damages arising from your use of this platform, including losses from market volatility, delays, third-party services, or suspension of your account for compliance reasons.',
  },
];

type FieldErrors = Record<string, string[]>;

function initialForm() {
  const today = new Date();
  return {
    fullName: '',
    email: '',
    phone: '',
    country: '',
    dateOfBirth: '',
    signature: '',
    signatureDate: today.toISOString().slice(0, 10),
  };
}

export default function TermsAcceptancePage({ onComplete, mainSiteUrl = MAIN_SITE_URL }: TermsAcceptancePageProps) {
  const [view, setView] = useState<'form' | 'confirm'>('form');
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submission, setSubmission] = useState<{ referenceNumber: string; timestamp: string; termsVersion: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [accepted25Day, setAccepted25Day] = useState(false);
  const [acceptedRisk, setAcceptedRisk] = useState(false);
  const [acceptedRefund, setAcceptedRefund] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedAml, setAcceptedAml] = useState(false);
  const [acceptedLegalAge, setAcceptedLegalAge] = useState(false);

  const [termsScrolled, setTermsScrolled] = useState(false);
  const termsPanelRef = useRef<HTMLDivElement>(null);

  const allChecked = termsAccepted && accepted25Day && acceptedRisk && acceptedRefund && acceptedPrivacy && acceptedAml && acceptedLegalAge;

  const handleTermsScroll = useCallback(() => {
    const el = termsPanelRef.current;
    if (el && !termsScrolled && el.scrollHeight - el.scrollTop - el.clientHeight <= 4) {
      setTermsScrolled(true);
    }
  }, [termsScrolled]);

  const setField = (name: string, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => { const next = { ...prev }; delete next[name]; return next; });
  };

  const validateForm = useCallback((): boolean => {
    const next: FieldErrors = {};
    const required: Record<string, string> = {
      fullName: 'Full name is required',
      email: 'Email is required',
      phone: 'Phone number is required',
      country: 'Country of residence is required',
      dateOfBirth: 'Date of birth is required',
      signature: 'Electronic signature is required',
      signatureDate: 'Signature date is required',
    };
    for (const [field, msg] of Object.entries(required)) {
      if (!String(form[field as keyof typeof form] || '').trim()) next[field] = [msg];
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = ['Enter a valid email address'];
    if (form.phone && !/^\+?[\d\s\-()]{7,}$/.test(form.phone)) next.phone = ['Enter a valid phone number'];
    if (form.dateOfBirth) {
      const dob = new Date(form.dateOfBirth);
      const ageYears = Number.isFinite(dob.getTime()) ? (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000) : NaN;
      if (!Number.isFinite(ageYears) || ageYears < 18) next.dateOfBirth = ['You must be at least 18 years old'];
    }
    if (form.signature && form.fullName && String(form.signature).trim().toLowerCase() !== String(form.fullName).trim().toLowerCase()) {
      next.signature = ['Signature must match your full name'];
    }
    const today = new Date().toISOString().slice(0, 10);
    if (form.signatureDate && form.signatureDate > today) next.signatureDate = ['Signature date cannot be in the future'];
    if (!allChecked) next.conditions = ['All conditions above must be accepted before submitting'];
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [form, allChecked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    setSubmitError('');
    try {
      const res = await api.post('/api/terms/accept', {
        ...form,
        acceptedTerms: termsAccepted,
        accepted25DayLimit: accepted25Day,
        acceptedRiskDisclosure: acceptedRisk,
        acceptedRefundPolicy: acceptedRefund,
        acceptedPrivacyPolicy: acceptedPrivacy,
        acceptedAml: acceptedAml,
        acceptedLegalAge: acceptedLegalAge,
        termsVersion: TERMS_VERSION,
        metadata: { source: 'cf-legal-form', url: window.location.href },
      });
      if (res.data.success) {
        setSubmission({
          referenceNumber: res.data.referenceNumber,
          timestamp: res.data.timestamp,
          termsVersion: res.data.termsVersion || TERMS_VERSION,
        });
        onComplete?.();
        setView('confirm');
      } else {
        setSubmitError(res.data.message || 'Submission failed. Please try again.');
      }
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message || 'Unable to reach the server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const checkbox = ({
    id,
    label,
    checked,
    onChange,
    disabled,
    hint,
  }: {
    id: string; label: string; checked: boolean; onChange: () => void; disabled?: boolean; hint?: React.ReactNode;
  }) => (
    <div className="mb-3 rounded-lg border border-gray-100 bg-white/60 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          required
          aria-required="true"
          className="mt-1 w-5 h-5 shrink-0 rounded border-gray-300 text-gold focus:ring-2 focus:ring-gold focus:ring-offset-1"
        />
        <div className="min-w-0 leading-relaxed">
          <label htmlFor={id} className="text-sm sm:text-base font-semibold text-gray-900">
            {label}
          </label>
          {hint && <p className="mt-1 text-xs sm:text-sm text-gray-600">{hint}</p>}
        </div>
      </div>
    </div>
  );

  const renderForm = () => (
    <>
      <section className="flex items-center gap-2">
        <a
          href={mainSiteUrl}
          className="inline-flex items-center gap-2 rounded-lg border border-navy/30 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-gray-50 transition"
          target="_blank"
          rel="noopener noreferrer"
        >
          <i className="fa-solid fa-arrow-left text-xs sm:text-sm" aria-hidden="true"></i>
          <span>Back to main site</span>
        </a>
      </section>

      <header className="mt-2 sm:mt-6 mb-6">
        <div className="rounded-xl border border-navy/20 bg-white p-4 sm:p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-gold flex items-center justify-center">
              <i className="fa-solid fa-balance-scale text-navy text-xl" aria-hidden="true"></i>
            </div>
            <span className="text-lg sm:text-xl font-black text-navy tracking-tight italic">CFE Compliance</span>
          </div>
          <h1 className="text-sm sm:text-base font-bold text-navy uppercase tracking-wider">
            CFE Compliance Registraion — Terms &amp; Conditions Acceptance
          </h1>
          <p className="mt-2 text-sm text-gray-600 leading-relaxed">
            Before you can continue with any withdrawal in your CFE account, you must review and accept all terms and conditions below. Please read each section carefully — acceptance is required to proceed.
          </p>
        </div>
      </header>

      <nav className="mb-6" aria-label="Acceptance progress">
        <ol className="flex flex-col sm:flex-row gap-2 sm:gap-4" role="list">
          {[
            { step: 1, label: 'Review Terms', status: 'current' },
            { step: 2, label: 'Accept Conditions', status: 'upcoming' },
            { step: 3, label: 'Confirm', status: 'upcoming' },
          ].map((step, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <span className={`shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-black transition ${step.status === 'current' ? 'border-gold bg-gold text-white' : 'border-gray-300 text-gray-400 bg-white'}`}>
                {step.step}
              </span>
              <span className={`text-xs sm:text-sm font-bold ${step.status === 'current' ? 'text-gold' : 'text-gray-500'}`}>
                {step.label}
              </span>
              {idx < 2 && <span className="mx-2 h-4 w-[1px] bg-gray-200" aria-hidden="true"></span>}
            </li>
          ))}
        </ol>
      </nav>

      <section aria-labelledby="terms-heading">
        <h2 id="terms-heading" className="mb-2 text-sm sm:text-base font-black text-navy uppercase tracking-wider">Terms &amp; Conditions</h2>
        <p className="mb-4 text-sm text-gray-600">Scroll through and review every section below before ticking the first checkbox.</p>
        <div
          ref={termsPanelRef}
          onScroll={handleTermsScroll}
          className="mb-6 rounded-lg border border-gray-100 bg-white shadow-sm max-h-[48vh] sm:max-h-[64vh] overflow-y-auto scroll-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold outline-0 p-3 sm:p-4"
        >
          {TERM_SECTIONS.map((section) => (
            <div key={section.id} className="mb-5 last:mb-0">
              <h3 className="mb-1 text-xs sm:text-sm font-bold text-navy uppercase tracking-wider">{section.title}</h3>
              <p className="text-sm text-gray-700 leading-relaxed">{section.body}</p>
            </div>
          ))}
          <p className="mt-3 text-[10px] sm:text-xs text-gray-500 italic">
            [Placeholder text — replace with the official CFE Terms &amp; Conditions before launch.]
          </p>
        </div>

        <fieldset className="mb-6 border border-navy/20 rounded-xl p-3 sm:p-4">
          <legend className="px-2 text-xs sm:text-sm font-bold text-navy uppercase tracking-wider">1. Accept Terms &amp; Conditions</legend>
          {checkbox(
            {
              id: 'terms-accepted',
              label: 'I have read and understood the Terms &amp; Conditions.',
              checked: termsAccepted,
              onChange: () => setTermsAccepted((p) => !p),
              disabled: !termsScrolled,
              hint: termsScrolled ? null : 'Please scroll through the terms panel above to the end before accepting.',
            }
          )}
        </fieldset>

        <section className="mb-6 rounded-lg border-2 border-dashed border-gold/40 bg-gold/5 p-4 sm:p-6 shadow-sm" aria-label="25-day deposit limit acknowledgment">
          <div className="flex gap-3 mb-2">
            <div className="shrink-0 w-8 h-8 rounded border-2 border-gold bg-white flex items-center justify-center">
              <i className="fa-solid fa-triangle-exclamation text-gold text-sm sm:text-base" aria-hidden="true"></i>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-navy uppercase tracking-wide">Mandatory: 25-day Deposit Withdrawal Limit &amp; Refund Policy</h3>
          </div>
          <p className="mb-3 text-sm sm:text-base text-gray-800 italic leading-relaxed" quote>
            {TERMS_25_DAY_STATEMENT}
          </p>
          {checkbox(
            {
              id: 'accept-25-day',
              label: 'I accept the 25-day deposit withdrawal limit and refund policy.',
              checked: accepted25Day,
              onChange: () => setAccepted25Day((p) => !p),
              hint: 'Deposits cannot be withdrawn after 25 days, and refund issues will not be attended to after the time limit.',
            }
          )}
        </section>

        <fieldset className="mb-6 border border-navy/20 rounded-xl p-3 sm:p-4">
          <legend className="px-2 text-xs sm:text-sm font-bold text-navy uppercase tracking-wider">3. Additional Required Acceptances</legend>
          <p className="mb-3 text-xs sm:text-sm text-gray-600">Each checkbox below must be ticked before you can submit.</p>
          {checkbox(
            {
              id: 'accept-risk',
              label: 'Risk disclosure acknowledgment.',
              checked: acceptedRisk,
              onChange: () => setAcceptedRisk((p) => !p),
              hint: 'I acknowledge crypto asset volatility and that blockchain transactions are irreversible.',
            }
          )}
          {checkbox(
            {
              id: 'accept-refund',
              label: 'Refund policy acknowledgment.',
              checked: acceptedRefund,
              onChange: () => setAcceptedRefund((p) => !p),
              hint: 'I acknowledge the 25-day refund window and that no refunds are attended to thereafter.',
            }
          )}
          {checkbox(
            {
              id: 'accept-privacy',
              label: 'Privacy policy and data processing consent.',
              checked: acceptedPrivacy,
              onChange: () => setAcceptedPrivacy((p) => !p),
              hint: 'I consent to the collection and processing of my personal data as described in the Privacy Policy (GDPR).',
            }
          )}
          {checkbox(
            {
              id: 'accept-aml',
              label: 'Anti-money laundering (AML) compliance acknowledgment.',
              checked: acceptedAml,
              onChange: () => setAcceptedAml((p) => !p),
              hint: 'I acknowledge that deposits and withdrawals may be subject to AML/CTF checks and reporting.',
            }
          )}
          {checkbox(
            {
              id: 'accept-legal-age',
              label: 'Legal age and jurisdiction confirmation.',
              checked: acceptedLegalAge,
              onChange: () => setAcceptedLegalAge((p) => !p),
              hint: 'I confirm I am of legal age and permitted to hold a crypto account in my jurisdiction.',
            }
          )}
        </fieldset>

        <section aria-labelledby="user-info-heading">
          <h2 id="user-info-heading" className="mb-2 text-sm sm:text-base font-black text-navy uppercase tracking-wider">Your Information</h2>
          <p className="mb-4 text-sm text-gray-600">All fields are required. This record is stored securely with your consent timestamp.</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="col-span-full sm:col-span-1">
                <label htmlFor="full-name" className="block mb-1.5 text-sm font-semibold text-gray-900">Full name</label>
                <input
                  id="full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => setField('fullName', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.fullName ? 'err-full-name' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.fullName ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.fullName && <p id="err-full-name" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.fullName[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="email" className="block mb-1.5 text-sm font-semibold text-gray-900">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.email ? 'err-email' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.email ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.email && <p id="err-email" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.email[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="phone" className="block mb-1.5 text-sm font-semibold text-gray-900">Phone number</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.phone ? 'err-phone' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.phone ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.phone && <p id="err-phone" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.phone[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="country" className="block mb-1.5 text-sm font-semibold text-gray-900">Country of residence</label>
                <select
                  id="country"
                  name="country"
                  value={form.country}
                  onChange={(e) => setField('country', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.country ? 'err-country' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.country ? 'border-red-500' : 'border-gray-200'}`}
                >
                  <option value="">Select country</option>
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {errors.country && <p id="err-country" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.country[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="dob" className="block mb-1.5 text-sm font-semibold text-gray-900">Date of birth</label>
                <input
                  id="dob"
                  name="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setField('dateOfBirth', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.dateOfBirth ? 'err-dob' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.dateOfBirth ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.dateOfBirth && <p id="err-dob" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.dateOfBirth[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="signature" className="block mb-1.5 text-sm font-semibold text-gray-900">Electronic signature</label>
                <p className="mb-1 text-[10px] sm:text-xs text-gray-500">Type your full name exactly as above.</p>
                <input
                  id="signature"
                  name="signature"
                  type="text"
                  autoComplete="off"
                  value={form.signature}
                  onChange={(e) => setField('signature', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.signature ? 'err-signature' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.signature ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.signature && <p id="err-signature" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.signature[0]}</p>}
              </div>

              <div className="col-span-full sm:col-span-1">
                <label htmlFor="sig-date" className="block mb-1.5 text-sm font-semibold text-gray-900">Date</label>
                <input
                  id="sig-date"
                  name="signatureDate"
                  type="date"
                  value={form.signatureDate}
                  onChange={(e) => setField('signatureDate', e.target.value)}
                  required
                  aria-required="true"
                  aria-describedby={errors.signatureDate ? 'err-sig-date' : undefined}
                  className={`block w-full rounded-lg border px-3 py-2 text-sm text-gray-900 focus:ring-2 focus:ring-gold focus:border-gold outline-0 ${errors.signatureDate ? 'border-red-500' : 'border-gray-200'}`}
                />
                {errors.signatureDate && <p id="err-sig-date" className="mt-1 text-xs text-red-600 font-medium" role="alert">{errors.signatureDate[0]}</p>}
              </div>
            </div>

            {submitError && (
              <div className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {submitError}
              </div>
            )}

            <div className="mt-6 sm:mt-8">
              <button
                type="submit"
                disabled={loading || !allChecked}
                className="w-full disabled:opacity-60 disabled:cursor-not-allowed min-h-[56px] sm:min-h-[60px] rounded-xl border border-transparent bg-navy px-4 py-3 text-sm sm:text-base font-black text-white uppercase tracking-wider hover:bg-[#162540] focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2 transition active:scale-[0.98]"
              >
                {loading ? 'Submitting…' : 'Submit &amp; Accept All Conditions'}
              </button>
              <p className="mt-2 text-xs text-gray-500 text-center">
                The submit button is enabled once every condition above is accepted.
              </p>
            </div>
          </form>
        </section>

        <footer className="mt-10 sm:mt-14 border-t border-gray-100 pt-6 sm:pt-8">
          <nav className="flex flex-col sm:flex-row gap-2 sm:gap-6 text-center sm:text-left">
            <a href={`${mainSiteUrl}/privacy-policy`} className="text-sm text-gold hover:underline">Privacy Policy</a>
            <a href={`${mainSiteUrl}/terms-of-service`} className="text-sm text-gold hover:underline">Terms of Service</a>
            <a href={`${mainSiteUrl}/contact`} className="text-sm text-gold hover:underline">Contact</a>
          </nav>
          <p className="mt-4 sm:mt-6 text-[10px] sm:text-xs text-gray-500 text-center sm:text-left">
            CFE Compliance Registraion — Terms &amp; Conditions Acceptance &nbsp;·&nbsp; Terms v{TERMS_VERSION}
          </p>
        </footer>
      </section>
    </>
  );

  const renderConfirm = () => (
    <>
      <section className="flex items-center gap-2">
        <button
          onClick={() => { setView('form'); window.scrollTo(0, 0); }}
          className="inline-flex items-center gap-2 rounded-lg border border-navy/30 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-gray-50 transition"
        >
          <i className="fa-solid fa-arrow-left text-xs sm:text-sm" aria-hidden="true"></i>
          <span>Edit response</span>
        </button>
        <a
          href={mainSiteUrl}
          className="ml-2 sm:ml-0 inline-flex items-center gap-2 rounded-lg border border-navy/30 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-gray-50 transition"
          target="_blank"
          rel="noopener noreferrer"
        >
          <i className="fa-solid fa-house text-xs sm:text-sm" aria-hidden="true"></i>
          <span>Back to main site</span>
        </a>
      </section>

      <header className="mt-2 sm:mt-6 mb-6">
        <div className="rounded-xl border-2 border-gold bg-white p-4 sm:p-6 shadow-sm text-center sm:text-left">
          <div className="flex sm:flex-row flex-col items-center sm:items-start justify-between gap-3 mb-3">
            <div>
              <h1 className="text-sm sm:text-base font-black text-navy uppercase tracking-wider">Acceptance Confirmed</h1>
              <p className="mt-1 text-sm text-gray-600">Your terms acceptance has been recorded successfully.</p>
            </div>
            <div className="flex h-12 w-12 flex-col items-center justify-center rounded-full bg-green-50 text-green-700">
              <i className="fa-solid fa-circle-check text-lg" aria-hidden="true"></i>
            </div>
          </div>
        </div>
      </header>

      <section className="mb-8" aria-labelledby="record-heading">
        <h2 id="record-heading" className="mb-3 text-sm sm:text-base font-black text-navy uppercase tracking-wider">Acceptance Record</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
          <div className="col-span-full sm:col-span-2">
            <dt className="text-xs font-bold text-gray-500 uppercase">Reference Number</dt>
            <dd className="mb-3 text-sm font-mono font-bold text-navy">{submission?.referenceNumber}</dd>
          </div>
          <div className="col-span-full sm:col-span-2">
            <dt className="text-xs font-bold text-gray-500 uppercase">Timestamp (UTC)</dt>
            <dd className="mb-3 text-sm text-gray-700">{submission?.timestamp}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Terms Version</dt>
            <dd className="text-sm text-gray-700">{submission?.termsVersion}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Full Name</dt>
            <dd className="text-sm text-gray-700 capitalize">{form.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Email</dt>
            <dd className="text-sm text-gray-700">{form.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Phone</dt>
            <dd className="text-sm text-gray-700">{form.phone}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Country</dt>
            <dd className="text-sm text-gray-700">{form.country}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-gray-500 uppercase">Date of Birth</dt>
            <dd className="text-sm text-gray-700">{form.dateOfBirth}</dd>
          </div>
          <div className="col-span-full sm:col-span-2">
            <dt className="text-xs font-bold text-gray-500 uppercase">Conditions Accepted</dt>
            <dd className="text-sm text-gray-700 list-disc list-inside space-y-1">
              <ul>
                <li>Terms &amp; Conditions read and understood</li>
                <li>25-day deposit withdrawal limit &amp; refund policy</li>
                <li>Risk disclosure (volatility · irreversible transactions)</li>
                <li>Refund policy</li>
                <li>Privacy policy &amp; data processing consent (GDPR)</li>
                <li>Anti-money laundering (AML) compliance</li>
                <li>Legal age &amp; jurisdiction confirmation</li>
              </ul>
            </dd>
          </div>
        </dl>
      </section>

      <section className="mb-8 rounded-xl border border-navy/20 bg-white p-4 sm:p-6 shadow-sm text-center sm:text-left">
        <h3 className="mb-3 text-sm sm:text-base font-bold text-navy uppercase tracking-wider">Download / Print Your Record</h3>
        <p className="mb-4 text-sm text-gray-600">Keep a copy of this acceptance record for your own records.</p>
        <button
          onClick={() => printAcceptanceRecord()}
          className="w-full sm:w-auto min-h-[48px] rounded-xl border border-gold bg-white px-4 py-3 text-sm sm:text-base font-bold text-gold hover:bg-gold/10 focus:outline-none focus:ring-2 focus:ring-gold transition"
        >
          <i className="fa-solid fa-download mr-2" aria-hidden="true"></i>
          Download/Print Acceptance Record (PDF)
        </button>
      </section>

      <footer className="mt-auto border-t border-gray-100 pt-6 sm:pt-8">
        <nav className="flex flex-col sm:flex-row gap-2 sm:gap-6 text-center sm:text-left">
          <a href={`${mainSiteUrl}/privacy-policy`} className="text-sm text-gold hover:underline">Privacy Policy</a>
          <a href={`${mainSiteUrl}/terms-of-service`} className="text-sm text-gold hover:underline">Terms of Service</a>
          <a href={`${mainSiteUrl}/contact`} className="text-sm text-gold hover:underline">Contact</a>
        </nav>
        <p className="mt-4 sm:mt-6 text-[10px] sm:text-xs text-gray-500 text-center sm:text-left">
          CFE Compliance Registraion — Terms &amp; Conditions Acceptance &nbsp;·&nbsp; Terms v{TERMS_VERSION}
        </p>
      </footer>
    </>
  );

  const printAcceptanceRecord = useCallback(() => {
    if (!submission) return;
    const ref = submission.referenceNumber;
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>CFE Acceptance Record — ${ref}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #111827; font-size: 11.5pt; line-height: 1.5; margin: 0; }
  .header { border-bottom: 3px solid #0f1a33; padding-bottom: 10px; margin-bottom: 24px; }
  .brand { color: #0f1a33; font-size: 18pt; font-weight: 900; font-style: italic; letter-spacing: 0.5px; margin: 0; }
  .subtitle { color: #d4af37; font-size: 9pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin: 4px 0 0 0; }
  h1 { font-size: 13pt; color: #0f1a33; margin: 0 0 6px 0; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  td { padding: 5px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  td.k { width: 34%; font-weight: 700; color: #6b7280; font-size: 9pt; text-transform: uppercase; letter-spacing: 0.4px; }
  td.v { color: #111827; }
  .ref { font-size: 15pt; font-weight: 900; font-family: ui-monospace, SFMono-Regular, monospace; color: #0f1a33; }
  .note { margin-top: 24px; font-size: 8.5pt; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 10px; }
  .checks { margin: 10px 0 0 18px; font-size: 10pt; color: #111827; }
  .checks li { margin-bottom: 4px; }
  .no-print { display: none; }
  @media print { .no-print { display: none !important; } body { -webkit-print-color-adjust: exact; } }
</style>
</head>
<body>
  <div class="header">
    <p class="brand">CFE Compliance</p>
    <p class="subtitle">Terms &amp; Conditions Acceptance Record</p>
  </div>
  <h1>Acceptance Record</h1>
  <table>
    <tr><td class="k">Reference Number</td><td class="v"><span class="ref">${ref}</span></td></tr>
    <tr><td class="k">Timestamp (UTC)</td><td class="v">${submission.timestamp}</td></tr>
    <tr><td class="k">Terms Version</td><td class="v">${submission.termsVersion}</td></tr>
    <tr><td class="k">Full Name</td><td class="v">${form.fullName}</td></tr>
    <tr><td class="k">Email</td><td class="v">${form.email}</td></tr>
    <tr><td class="k">Phone</td><td class="v">${form.phone}</td></tr>
    <tr><td class="k">Country</td><td class="v">${form.country}</td></tr>
    <tr><td class="k">Date of Birth</td><td class="v">${form.dateOfBirth}</td></tr>
    <tr><td class="k">IP Address / Consent Log</td><td class="v">Recorded server-side at submission (GDPR consent log)</td></tr>
  </table>
  <p style="margin:16px 0 6px 0; font-size:9.5pt; color:#0f1a33; font-weight:700; text-transform:uppercase; letter-spacing:0.4px;">Conditions accepted</p>
  <ul class="checks">
    <li>Terms &amp; Conditions read and understood</li>
    <li>25-day deposit withdrawal limit &amp; refund policy</li>
    <li>Risk disclosure (crypto volatility · irreversible transactions)</li>
    <li>Refund policy acknowledgment</li>
    <li>Privacy policy &amp; data processing consent (GDPR)</li>
    <li>Anti-money laundering (AML) compliance acknowledgment</li>
    <li>Legal age &amp; jurisdiction confirmation</li>
  </ul>
  <p class="note">This record is generated from the CFE Compliance acceptance gateway. It is stored in the platform consent database together with the submission timestamp and IP address. For verification, quote Reference Number ${ref}.</p>
</body>
</html>`;
    const win = window.open('', '_blank', 'width=800,height=900');
    if (!win) {
      alert('Your browser blocked the print window. Please allow pop-ups for this site and try again.');
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 300);
  }, [submission, form]);

  return view === 'confirm' ? renderConfirm() : renderForm();
}
