import React, { useEffect, useRef, useState } from 'react';
import { BRAND_LOGO_URL } from '../data/products';
import { CustomerAccount } from '../types';
import {
  formatPakPhoneInput,
  isValidEmail,
  normalizePhoneDigits,
} from '../utils/format';
import {
  loginCustomerAccount,
  registerCustomerAccount,
} from '../utils/storeApi';
import { ResilientImage } from './ResilientImage';

type CustomerAuthTab = 'signin' | 'register';

const CITY_PRESETS = [
  'Mingora, Swat',
  'Saidu Sharif, Swat',
  'Kalam, Swat',
  'Madyan, Swat',
  'Bahrain, Swat',
  'Peshawar',
  'Islamabad',
  'Lahore',
  'Karachi',
  'Rawalpindi',
  'Multan',
  'Faisalabad',
  'Other City',
];

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName: string;
  brandLogoUrl?: string;
  pendingActionDescription?: string | null;
  onSuccess: (payload: { token: string; customer: CustomerAccount }) => void;
}

export const CustomerAuthModal: React.FC<CustomerAuthModalProps> = ({
  isOpen,
  onClose,
  brandName,
  brandLogoUrl = BRAND_LOGO_URL,
  pendingActionDescription,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerAuthTab>('signin');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign In fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cityPreset, setCityPreset] = useState('Mingora, Swat');
  const [customCity, setCustomCity] = useState('');
  const [address, setAddress] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [duplicateAccountDetected, setDuplicateAccountDetected] = useState(false);

  const formBodyRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDuplicateAccountDetected(false);
    setSubmitting(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting]);

  useEffect(() => {
    if (error && formBodyRef.current) {
      formBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  if (!isOpen) return null;

  const handleTabChange = (tab: CustomerAuthTab) => {
    setActiveTab(tab);
    setError(null);
    setDuplicateAccountDetected(false);
    if (formBodyRef.current) {
      formBodyRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const identifier = loginIdentifier.trim();
    if (!identifier) {
      setError('Please enter your registered email address or WhatsApp number.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginCustomerAccount(identifier, loginPassword);
      setLoginPassword('');
      onSuccess({ token: res.token, customer: res.customer });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const phoneDigits = normalizePhoneDigits(cleanPhone);
    const cleanEmail = email.trim().toLowerCase();
    const cleanCity =
      cityPreset === 'Other City' ? customCity.trim() : cityPreset;
    const cleanAddress = address.trim();

    setDuplicateAccountDetected(false);

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setError('Enter a valid WhatsApp / mobile phone number (e.g., 03XX-XXXXXXX).');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanCity.length < 2) {
      setError('Please enter your city or town.');
      return;
    }
    if (cleanAddress.length < 3) {
      setError('Please enter your delivery address or area.');
      return;
    }
    if (registerPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerCustomerAccount({
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        city: cleanCity,
        address: cleanAddress,
        password: registerPassword,
      });
      setLoginIdentifier(cleanEmail);
      setRegisterPassword('');
      onSuccess({ token: res.token, customer: res.customer });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not create your account. Please try again.';
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 409 || /already exists/i.test(msg)) {
        setDuplicateAccountDetected(true);
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/80 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-auth-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg my-auto rounded-3xl bg-gradient-to-b from-[#14171E] via-[#0D0F12] to-[#09090B] text-[#F6F4F0] border border-[#D4AF37]/40 shadow-[0_28px_90px_-18px_rgba(212,175,55,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Ambient Gold Shimmer Line */}
        <div className="h-1 w-full bg-gradient-to-r from-[#AA7C11] via-[#E5C158] to-[#AA7C11]" />

        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-xl bg-[#09090B] border border-[#D4AF37]/40 p-1 shrink-0 shadow-[0_0_20px_rgba(212,175,55,0.18)]">
              <ResilientImage
                src={brandLogoUrl}
                alt={`${brandName} Crest`}
                fallbackTitle="AKZ"
                className="h-full w-full object-contain rounded-lg"
              />
            </div>
            <div className="min-w-0">
              <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-semibold">
                {brandName} · Patron Access
              </p>
              <h2
                id="customer-auth-modal-title"
                className="font-serif text-[24px] sm:text-[26px] font-semibold text-[#F6F4F0] leading-tight mt-0.5"
              >
                {activeTab === 'signin'
                  ? 'Sign In to Order'
                  : 'Create Your Account'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-[#F6F4F0] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[19px]">close</span>
          </button>
        </div>

        {/* Queued Action Reminder */}
        {pendingActionDescription && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[18px] text-[#E5C158] shrink-0">
              local_mall
            </span>
            <p className="text-[12.5px] text-[#F5E7BC] leading-snug">
              {pendingActionDescription}
            </p>
          </div>
        )}

        {/* Tabs: Sign In vs Create Account */}
        <div className="px-6 pt-4">
          <div
            className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.05] border border-white/10"
            role="tablist"
            aria-label="Customer authentication tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signin'}
              onClick={() => handleTabChange('signin')}
              className={`py-2.5 rounded-lg text-[12px] font-semibold uppercase tracking-[0.14em] transition-all cursor-pointer ${
                activeTab === 'signin'
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-[#09090B] shadow-sm'
                  : 'text-[#B4B7BE] hover:text-[#F6F4F0]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              onClick={() => handleTabChange('register')}
              className={`py-2.5 rounded-lg text-[12px] font-semibold uppercase tracking-[0.14em] transition-all cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-gradient-to-r from-[#D4AF37] to-[#E5C158] text-[#09090B] shadow-sm'
                  : 'text-[#B4B7BE] hover:text-[#F6F4F0]'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div
          ref={formBodyRef}
          className="p-6 max-h-[72vh] overflow-y-auto space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-400/35 text-red-200 text-[13px] space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-red-300 shrink-0 mt-0.5">
                  error
                </span>
                <span>{error}</span>
              </div>
              {duplicateAccountDetected && (
                <button
                  type="button"
                  onClick={() => {
                    setLoginIdentifier(email.trim() || phone.trim());
                    handleTabChange('signin');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  <span>Sign In with This Account Instead</span>
                  <span className="material-symbols-outlined text-[14px]">
                    arrow_forward
                  </span>
                </button>
              )}
            </div>
          )}

          {activeTab === 'signin' ? (
            <form onSubmit={handleSignInSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="cust-login-identifier"
                  className="block text-[11px] uppercase tracking-[0.15em] text-[#E5C158] font-semibold mb-1.5"
                >
                  Email or WhatsApp Phone Number *
                </label>
                <input
                  id="cust-login-identifier"
                  type="text"
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="e.g., customer@example.com or 0300-1234567"
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.06] border border-white/15 text-[14px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="cust-login-password"
                  className="block text-[11px] uppercase tracking-[0.15em] text-[#E5C158] font-semibold mb-1.5"
                >
                  Password *
                </label>
                <div className="relative">
                  <input
                    id="cust-login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-4 pr-11 py-3 rounded-xl bg-white/[0.06] border border-white/15 text-[14px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((v) => !v)}
                    aria-label={
                      showLoginPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B4B7BE] hover:text-[#E5C158] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[19px]">
                      {showLoginPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] font-sans text-[12px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 shadow-[0_12px_30px_-8px_rgba(212,175,55,0.4)] transition-all disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {submitting ? 'hourglass_top' : 'login'}
                </span>
                <span>
                  {submitting ? 'Signing In...' : 'Sign In & Continue'}
                </span>
              </button>

              <p className="text-center text-[12.5px] text-[#B4B7BE] pt-1">
                New to {brandName}?{' '}
                <button
                  type="button"
                  onClick={() => handleTabChange('register')}
                  className="text-[#E5C158] hover:underline font-semibold cursor-pointer"
                >
                  Create a quick account
                </button>
              </p>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              noValidate
              className="space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cust-reg-name"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="cust-reg-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Bilal Ahmad"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-reg-phone"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                  >
                    Phone (WhatsApp) *
                  </label>
                  <input
                    id="cust-reg-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) =>
                      setPhone(formatPakPhoneInput(e.target.value))
                    }
                    placeholder="0300-1234567"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cust-reg-email"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="cust-reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-reg-city"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                  >
                    City *
                  </label>
                  <select
                    id="cust-reg-city"
                    value={cityPreset}
                    onChange={(e) => setCityPreset(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#161920] border border-white/15 text-[13.5px] text-[#F6F4F0] focus:outline-none focus:border-[#D4AF37]"
                  >
                    {CITY_PRESETS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {cityPreset === 'Other City' && (
                <div>
                  <label
                    htmlFor="cust-reg-custom-city"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                  >
                    Enter Your City *
                  </label>
                  <input
                    id="cust-reg-custom-city"
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="e.g., Mardan, Abbottabad, Quetta..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="cust-reg-address"
                  className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                >
                  Delivery Address *
                </label>
                <input
                  id="cust-reg-address"
                  type="text"
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Street, Sector or Mohalla & nearby landmark"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label
                  htmlFor="cust-reg-password"
                  className="block text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold mb-1.5"
                >
                  Create Password *
                </label>
                <div className="relative">
                  <input
                    id="cust-reg-password"
                    type={showRegisterPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 text-[13.5px] text-[#F6F4F0] placeholder-[#B4B7BE]/50 focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegisterPassword((v) => !v)}
                    aria-label={
                      showRegisterPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B4B7BE] hover:text-[#E5C158] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showRegisterPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-[12px] text-red-300 font-medium px-1">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 mt-1 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] font-sans text-[12px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 shadow-[0_12px_30px_-8px_rgba(212,175,55,0.4)] transition-all disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {submitting ? 'hourglass_top' : 'person_add'}
                </span>
                <span>
                  {submitting
                    ? 'Creating Account...'
                    : 'Create Account & Continue'}
                </span>
              </button>

              <p className="text-center text-[12.5px] text-[#B4B7BE]">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => handleTabChange('signin')}
                  className="text-[#E5C158] hover:underline font-semibold cursor-pointer"
                >
                  Sign in here
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
