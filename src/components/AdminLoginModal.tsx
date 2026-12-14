import React, { useCallback, useEffect, useState } from 'react';
import { BRAND_LOGO_URL } from '../data/products';
import {
  AdminAuthError,
  AUTH_CONNECTION_ERROR_MESSAGE,
  confirmAdminPasswordReset,
  getAdminAuthStatus,
  loginAdmin,
  requestAdminPasswordReset,
  verifyTwoFactorLogin,
} from '../utils/adminAuth';
import { isValidEmail } from '../utils/format';
import { ResilientImage } from './ResilientImage';

export interface AdminLoginSuccessPayload {
  token: string;
  username: string;
  envConfigured: boolean;
}

interface AdminLoginModalProps {
  isOpen: boolean;
  brandName?: string;
  brandTagline?: string;
  brandLogoUrl?: string;
  onClose: () => void;
  onSuccess: (payload: AdminLoginSuccessPayload) => void;
}

type ModalMode = 'login' | 'two-factor' | 'forgot-request' | 'forgot-reset';

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  brandName = 'AKZ PERFUMES',
  brandTagline = 'Elegance in Every Drop',
  brandLogoUrl = BRAND_LOGO_URL,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<ModalMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [twoFactorChallengeId, setTwoFactorChallengeId] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorPreviewCode, setTwoFactorPreviewCode] = useState<
    string | null
  >(null);
  const [showPassword, setShowPassword] = useState(false);
  const [initialized, setInitialized] = useState(true);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(
    null
  );
  const [statusLoading, setStatusLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [connectionFailed, setConnectionFailed] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isLocked = lockoutSeconds > 0;
  const trimmedEmail = email.trim();
  const emailBorderClass =
    trimmedEmail.length === 0
      ? 'border-[#E5E0D8] focus:border-[#09090B]'
      : isValidEmail(trimmedEmail)
      ? 'border-[#D4AF37] focus:border-[#B89225]'
      : 'border-[#B91C1C] focus:border-[#B91C1C]';

  // Live 1-second brute-force countdown timer
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          setError('');
          setRemainingAttempts(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setConnectionFailed(false);
    setError('');
    try {
      const status = await getAdminAuthStatus();
      setInitialized(status.initialized);
      setEnvConfigured(status.envConfigured);
      setLockoutSeconds(Math.max(0, status.lockoutSeconds || 0));
      setMode('login');
    } catch (err) {
      setConnectionFailed(true);
      setError(
        err instanceof AdminAuthError
          ? err.message
          : AUTH_CONNECTION_ERROR_MESSAGE
      );
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setResetCode('');
      setTwoFactorChallengeId('');
      setTwoFactorCode('');
      setTwoFactorPreviewCode(null);
      setError('');
      setNotice('');
      setRemainingAttempts(null);
      setShowPassword(false);
      setSubmitting(false);
      setConnectionFailed(false);
      setMode('login');
      return;
    }

    void loadStatus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, loadStatus]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || statusLoading || isLocked) return;
    setNotice('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setError('Please enter your authorized owner email address.');
      return;
    }

    if (!password) {
      setError('Please enter your admin password.');
      return;
    }

    setSubmitting(true);
    setError('');
    setConnectionFailed(false);

    try {
      const result = await loginAdmin(cleanEmail, password);
      setPassword('');
      setConfirmPassword('');

      if (result.requiresTwoFactor) {
        setTwoFactorChallengeId(result.challengeId);
        setTwoFactorCode('');
        setTwoFactorPreviewCode(result.previewCode || null);
        setNotice(result.message);
        setRemainingAttempts(null);
        setMode('two-factor');
        return;
      }

      setRemainingAttempts(null);
      setLockoutSeconds(0);
      onSuccess({
        token: result.token,
        username: result.username,
        envConfigured: result.envConfigured,
      });
    } catch (err) {
      if (err instanceof AdminAuthError) {
        if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
          setLockoutSeconds(err.retryAfterSeconds);
          setRemainingAttempts(0);
        } else if (typeof err.remainingAttempts === 'number') {
          setRemainingAttempts(err.remainingAttempts);
        }
        if (err.status === 0 || err.status >= 500) {
          setConnectionFailed(true);
        }
        setError(err.message);
      } else {
        setConnectionFailed(true);
        setError(AUTH_CONNECTION_ERROR_MESSAGE);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || statusLoading || isLocked) return;

    const cleanCode = twoFactorCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setSubmitting(true);
    setError('');
    setConnectionFailed(false);

    try {
      const result = await verifyTwoFactorLogin(
        twoFactorChallengeId,
        cleanCode
      );
      setTwoFactorChallengeId('');
      setTwoFactorCode('');
      setTwoFactorPreviewCode(null);
      setRemainingAttempts(null);
      setLockoutSeconds(0);
      onSuccess({
        token: result.token,
        username: result.username,
        envConfigured: result.envConfigured,
      });
    } catch (err) {
      if (err instanceof AdminAuthError) {
        if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
          setLockoutSeconds(err.retryAfterSeconds);
          setRemainingAttempts(0);
        } else if (typeof err.remainingAttempts === 'number') {
          setRemainingAttempts(err.remainingAttempts);
        }
        if (err.status === 0 || err.status >= 500) {
          setConnectionFailed(true);
        }
        setError(err.message);
      } else {
        setConnectionFailed(true);
        setError(AUTH_CONNECTION_ERROR_MESSAGE);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || statusLoading || isLocked) return;
    setError('');
    setNotice('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setError('Please enter the authorized owner email address.');
      return;
    }

    setSubmitting(true);
    setConnectionFailed(false);
    try {
      const res = await requestAdminPasswordReset(cleanEmail);
      setNotice(res.message);
      setResetCode('');
      setPassword('');
      setConfirmPassword('');
      setMode('forgot-reset');
    } catch (err) {
      if (err instanceof AdminAuthError) {
        if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
          setLockoutSeconds(err.retryAfterSeconds);
        } else if (typeof err.remainingAttempts === 'number') {
          setRemainingAttempts(err.remainingAttempts);
        }
        if (err.status === 0 || err.status >= 500) {
          setConnectionFailed(true);
        }
        setError(err.message);
      } else {
        setConnectionFailed(true);
        setError(AUTH_CONNECTION_ERROR_MESSAGE);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || statusLoading || isLocked) return;
    setError('');
    setNotice('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = resetCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit numeric reset code.');
      return;
    }
    if (password.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    setConnectionFailed(false);
    try {
      const res = await confirmAdminPasswordReset(cleanEmail, cleanCode, password);
      setResetCode('');
      setPassword('');
      setConfirmPassword('');
      setRemainingAttempts(null);
      setMode('login');
      setNotice(res.message);
    } catch (err) {
      if (err instanceof AdminAuthError) {
        if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
          setLockoutSeconds(err.retryAfterSeconds);
        }
        if (err.status === 0 || err.status >= 500) {
          setConnectionFailed(true);
        }
        setError(err.message);
      } else {
        setConnectionFailed(true);
        setError(AUTH_CONNECTION_ERROR_MESSAGE);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const titleText =
    mode === 'two-factor'
      ? '2-Step Owner Verification'
      : mode === 'forgot-request'
      ? 'Reset Owner Password'
      : mode === 'forgot-reset'
      ? 'Verify Reset Code'
      : 'Restricted Owner Login';

  const subtitleText =
    mode === 'two-factor'
      ? 'Enter the 6-digit verification code sent to kme966200@gmail.com to unlock the dashboard.'
      : mode === 'forgot-request'
      ? 'Enter the authorized owner email to verify access and send a 6-digit reset code.'
      : mode === 'forgot-reset'
      ? 'Enter the 6-digit reset code sent to the owner email and set a new password.'
      : 'Single-admin access only. Failed attempts automatically alert the owner.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-2xl p-6 sm:p-8 text-[#09090B]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Return to storefront"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#09090B] border border-[#E5E0D8] flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        <div className="text-center space-y-2.5 mb-6">
          <div className="relative h-24 w-24 mx-auto rounded-xl border border-[#D4AF37]/30 bg-[#09090B] p-1 shadow-[0_0_28px_rgba(212,175,55,0.2)]">
            <ResilientImage
              src={brandLogoUrl || BRAND_LOGO_URL}
              alt={`${brandName || 'AKZ PERFUMES'} Official Crest`}
              fallbackTitle={brandName || 'AKZ PERFUMES'}
              className="h-full w-full object-contain rounded-lg"
            />
            <span className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-[#09090B] border border-[#D4AF37] text-[#E5C158] flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-[15px]">
                {isLocked
                  ? 'gpp_bad'
                  : mode === 'two-factor' || mode.startsWith('forgot')
                  ? 'mark_email_read'
                  : 'shield_lock'}
              </span>
            </span>
          </div>

          <div className="pt-1">
            <p className="font-serif text-[20px] font-semibold tracking-[0.08em] text-[#09090B] leading-tight">
              {brandName || 'AKZ PERFUMES'}
            </p>
            <p className="font-serif italic text-[13px] text-[#AA7C11] mt-0.5">
              {brandTagline || 'Elegance in Every Drop'}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#09090B] text-[#E5C158] font-label-caps text-[10px] uppercase tracking-[0.18em] mt-1">
            <span className="material-symbols-outlined text-[13px]">verified_user</span>
            <span>Single-Admin Protected</span>
          </span>
          <h2
            id="admin-login-title"
            className="font-headline-md text-headline-md font-serif font-semibold text-[#09090B]"
          >
            {titleText}
          </h2>
          <p className="font-body-sm text-body-sm text-[#5A5D64]">
            {subtitleText}
          </p>
        </div>

        {statusLoading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-[#5A5D64]">
            <span className="w-7 h-7 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
            <span className="text-body-sm">
              Connecting to authentication server...
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            {isLocked && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-body-sm text-[#991B1B] flex items-start gap-2.5"
              >
                <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
                  timer
                </span>
                <div>
                  <p className="font-semibold">
                    Login Locked ({lockoutSeconds}s remaining)
                  </p>
                  <p className="text-[12px] mt-0.5">
                    Too many consecutive failed attempts. Please wait for the
                    countdown before trying again.
                  </p>
                </div>
              </div>
            )}

            {!initialized && mode === 'login' && !isLocked && (
              <div className="p-3 rounded-xl bg-[#F6F4F0] border border-[#D4AF37]/50 text-[12.5px] text-[#09090B] flex items-start gap-2">
                <span className="material-symbols-outlined text-[17px] text-[#AA7C11] shrink-0 mt-0.5">
                  info
                </span>
                <span>
                  First-run owner activation: sign in with{' '}
                  <strong>kme966200@gmail.com</strong> and choose your initial
                  owner password (min. 6 characters) to lock this portal.
                </span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#F5E7BC]/45 border border-[#D4AF37]/50 text-body-sm text-[#09090B] flex items-start gap-2"
              >
                <span className="material-symbols-outlined text-[18px] text-[#AA7C11] shrink-0 mt-0.5">
                  mark_email_read
                </span>
                <span className="flex-1">{notice}</span>
              </div>
            )}

            {mode === 'login' && (
              <form
                onSubmit={handleLoginSubmit}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="admin-email-input"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    Authorized Owner Email *
                  </label>
                  <div className="relative">
                    <input
                      id="admin-email-input"
                      type="email"
                      autoFocus
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="kme966200@gmail.com"
                      disabled={submitting || isLocked}
                      className={`w-full px-4 py-3 pr-10 rounded-xl bg-[#F6F4F0] border text-body-md text-[#09090B] focus:outline-none transition-colors disabled:opacity-55 ${emailBorderClass}`}
                    />
                    {trimmedEmail.length > 0 && (
                      <span
                        className={`material-symbols-outlined text-[18px] absolute right-3 top-1/2 -translate-y-1/2 ${
                          isValidEmail(trimmedEmail)
                            ? 'text-[#B89225]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {isValidEmail(trimmedEmail) ? 'check_circle' : 'error'}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-pin-input"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    Owner Password *
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pin-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter your owner password"
                      disabled={submitting || isLocked}
                      className="w-full px-4 py-3 pr-11 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#09090B] focus:outline-none focus:border-[#09090B] transition-colors disabled:opacity-55"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      disabled={isLocked}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#09090B] cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                {error && !isLocked && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-body-sm text-[#B91C1C] flex items-start gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <div className="flex-1">
                      <p>{error}</p>
                      {remainingAttempts !== null && remainingAttempts > 0 && (
                        <p className="text-[11.5px] text-[#7F1D1D] mt-1">
                          {remainingAttempts}{' '}
                          {remainingAttempts === 1 ? 'attempt' : 'attempts'}{' '}
                          remaining before temporary 60-second lockout.
                        </p>
                      )}
                      {connectionFailed && (
                        <button
                          type="button"
                          onClick={() => void loadStatus()}
                          className="mt-1.5 text-label-sm font-semibold underline text-[#09090B] hover:text-[#AA7C11] cursor-pointer"
                        >
                          Retry Connection
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="w-full py-3.5 rounded-xl bg-[#09090B] hover:bg-[#161920] disabled:opacity-55 text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
                      <span>Verifying Access...</span>
                    </>
                  ) : isLocked ? (
                    <>
                      <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                        lock_clock
                      </span>
                      <span>Locked ({lockoutSeconds}s)</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                        verified_user
                      </span>
                      <span>Unlock Admin Dashboard</span>
                    </>
                  )}
                </button>

                {!envConfigured && initialized && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setNotice('');
                        setPassword('');
                        setMode('forgot-request');
                      }}
                      className="text-body-sm font-medium text-[#AA7C11] hover:text-[#09090B] underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      Forgot Password? Send Reset Code to Admin Email
                    </button>
                  </div>
                )}
              </form>
            )}

            {mode === 'two-factor' && (
              <form
                onSubmit={handleTwoFactorSubmit}
                noValidate
                className="space-y-4"
              >
                {twoFactorPreviewCode && (
                  <div className="p-3 rounded-xl bg-[#F5E7BC]/70 border border-[#D4AF37]/50 text-[12.5px] text-[#09090B] flex items-center justify-between gap-2">
                    <span className="text-[#6B5210] font-medium">
                      Preview Verification Code:
                    </span>
                    <strong className="font-mono text-[16px] tracking-[0.2em] text-[#09090B]">
                      {twoFactorPreviewCode}
                    </strong>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="two-factor-code-input"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    6-Digit Email Verification Code *
                  </label>
                  <input
                    id="two-factor-code-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={twoFactorCode}
                    onChange={(e) => {
                      setTwoFactorCode(
                        e.target.value.replace(/\D/g, '').slice(0, 6)
                      );
                      if (error) setError('');
                    }}
                    placeholder="123456"
                    disabled={submitting || isLocked}
                    className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#09090B] tracking-[0.35em] font-semibold text-center tabular-nums focus:outline-none focus:border-[#09090B] disabled:opacity-55"
                  />
                </div>

                {error && !isLocked && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-body-sm text-[#B91C1C] flex items-start gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <div className="flex-1">
                      <p>{error}</p>
                      {remainingAttempts !== null && remainingAttempts > 0 && (
                        <p className="text-[11.5px] text-[#7F1D1D] mt-1">
                          {remainingAttempts}{' '}
                          {remainingAttempts === 1 ? 'attempt' : 'attempts'}{' '}
                          remaining before temporary 60-second lockout.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="w-full py-3.5 rounded-xl bg-[#09090B] hover:bg-[#161920] disabled:opacity-55 text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                        verified_user
                      </span>
                      <span>Verify &amp; Enter Dashboard</span>
                    </>
                  )}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setTwoFactorCode('');
                      setTwoFactorChallengeId('');
                      setTwoFactorPreviewCode(null);
                      setMode('login');
                    }}
                    className="text-body-sm text-[#5A5D64] hover:text-[#09090B] underline underline-offset-4 cursor-pointer"
                  >
                    Back to Owner Sign In
                  </button>
                </div>
              </form>
            )}

            {mode === 'forgot-request' && (
              <form
                onSubmit={handleRequestResetCode}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="forgot-admin-email"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    Authorized Owner Email *
                  </label>
                  <input
                    id="forgot-admin-email"
                    type="email"
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="kme966200@gmail.com"
                    disabled={submitting || isLocked}
                    className={`w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border text-body-md text-[#09090B] focus:outline-none transition-colors disabled:opacity-55 ${emailBorderClass}`}
                  />
                </div>

                {error && !isLocked && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-body-sm text-[#B91C1C] flex items-start gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="w-full py-3.5 rounded-xl bg-[#09090B] hover:bg-[#161920] disabled:opacity-55 text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
                      <span>Verifying Owner Email...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                        send
                      </span>
                      <span>Send Reset Code</span>
                    </>
                  )}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setMode('login');
                    }}
                    className="text-body-sm text-[#5A5D64] hover:text-[#09090B] underline underline-offset-4 cursor-pointer"
                  >
                    Back to Owner Sign In
                  </button>
                </div>
              </form>
            )}

            {mode === 'forgot-reset' && (
              <form
                onSubmit={handleConfirmPasswordReset}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="reset-code-input"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    6-Digit Reset Code *
                  </label>
                  <input
                    id="reset-code-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={resetCode}
                    onChange={(e) => {
                      setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (error) setError('');
                    }}
                    placeholder="123456"
                    disabled={submitting || isLocked}
                    className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#09090B] tracking-[0.3em] font-semibold text-center tabular-nums focus:outline-none focus:border-[#09090B] disabled:opacity-55"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    New Owner Password *
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Minimum 6 characters"
                      disabled={submitting || isLocked}
                      className="w-full px-4 py-3 pr-11 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#09090B] focus:outline-none focus:border-[#09090B] disabled:opacity-55"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#09090B] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="block font-label-caps text-label-caps uppercase text-[#09090B] mb-1.5"
                  >
                    Confirm New Password *
                  </label>
                  <input
                    id="reset-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Repeat new password"
                    disabled={submitting || isLocked}
                    className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#09090B] focus:outline-none focus:border-[#09090B] disabled:opacity-55"
                  />
                </div>

                {error && !isLocked && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-body-sm text-[#B91C1C] flex items-start gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      error
                    </span>
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="w-full py-3.5 rounded-xl bg-[#09090B] hover:bg-[#161920] disabled:opacity-55 text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin" />
                      <span>Resetting Password...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                        key
                      </span>
                      <span>Verify Code &amp; Reset Password</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-body-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMode('forgot-request');
                    }}
                    className="text-[#AA7C11] hover:text-[#09090B] underline cursor-pointer"
                  >
                    Resend Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setMode('login');
                    }}
                    className="text-[#5A5D64] hover:text-[#09090B] underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
