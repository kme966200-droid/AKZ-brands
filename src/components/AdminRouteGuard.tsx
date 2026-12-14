import React, { useEffect, useState } from 'react';
import { verifyAdminSession } from '../utils/adminAuth';
import { AdminLoginModal, AdminLoginSuccessPayload } from './AdminLoginModal';
import { ResilientImage } from './ResilientImage';
import { BRAND_LOGO_URL } from '../data/products';

interface AdminRouteGuardProps {
  adminToken: string | null;
  adminUsername: string;
  brandName?: string;
  brandTagline?: string;
  brandLogoUrl?: string;
  onLoginSuccess: (payload: AdminLoginSuccessPayload) => void;
  onUnauthorized: () => void;
  onCancelToHome: () => void;
  children: React.ReactNode;
}

/**
 * Strict Auth Guard for the #/admin route.
 * Blocks rendering of any Admin Dashboard UI or data unless a server-verified
 * session belonging specifically to the single authorized owner email is active.
 */
export const AdminRouteGuard: React.FC<AdminRouteGuardProps> = ({
  adminToken,
  adminUsername,
  brandName = 'AKZ PERFUMES',
  brandTagline = 'Elegance in Every Drop',
  brandLogoUrl = BRAND_LOGO_URL,
  onLoginSuccess,
  onUnauthorized,
  onCancelToHome,
  children,
}) => {
  const [verifying, setVerifying] = useState<boolean>(Boolean(adminToken));
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    if (!adminToken) {
      setVerifying(false);
      setVerifiedEmail(null);
      setShowWelcomeModal(false);
      return;
    }

    setVerifying(true);
    verifyAdminSession(adminToken)
      .then((res) => {
        if (cancelled) return;
        if (
          res.ok &&
          res.username &&
          (!adminUsername ||
            res.username.toLowerCase() === adminUsername.toLowerCase())
        ) {
          setVerifiedEmail(res.username.toLowerCase());
        } else {
          setVerifiedEmail(null);
          setShowWelcomeModal(false);
          onUnauthorized();
        }
      })
      .catch(() => {
        if (cancelled) return;
        setVerifiedEmail(null);
        setShowWelcomeModal(false);
        onUnauthorized();
      })
      .finally(() => {
        if (!cancelled) {
          setVerifying(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [adminToken, adminUsername, onUnauthorized]);

  useEffect(() => {
    if (!showWelcomeModal) return;
    const timer = window.setTimeout(() => {
      setShowWelcomeModal(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [showWelcomeModal]);

  const handleLoginModalSuccess = (payload: AdminLoginSuccessPayload) => {
    setVerifiedEmail(payload.username.toLowerCase());
    setVerifying(false);
    setShowWelcomeModal(true);
    onLoginSuccess(payload);
  };

  if (showWelcomeModal && adminToken) {
    return (
      <div
        className="min-h-screen bg-[#09090B] text-[#F6F4F0] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-welcome-title"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.16),transparent_62%)]" />

        <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-[#14161C] to-[#0D0F12] border border-[#D4AF37]/45 shadow-[0_24px_80px_-16px_rgba(212,175,55,0.28)] p-8 sm:p-10 text-center animate-akz-modal-enter">
          <div className="h-[2px] w-24 mx-auto rounded-full bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent mb-6" />

          <div className="relative h-24 w-24 mx-auto rounded-2xl border border-[#D4AF37]/50 bg-[#09090B] p-1.5 shadow-[0_0_36px_rgba(212,175,55,0.28)] mb-5">
            <ResilientImage
              src={brandLogoUrl || BRAND_LOGO_URL}
              alt={`${brandName} Official Crest`}
              fallbackTitle={brandName}
              className="h-full w-full object-contain rounded-xl"
            />
            <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#D4AF37] border-2 border-[#0D0F12] text-[#09090B] flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-[18px]">
                verified_user
              </span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-[#E5C158] font-label-caps text-[10px] uppercase tracking-[0.2em]">
            <span className="material-symbols-outlined text-[13px]">
              workspace_premium
            </span>
            <span>Authenticated Owner</span>
          </span>

          <h2
            id="admin-welcome-title"
            className="font-serif text-[30px] sm:text-[34px] font-semibold text-[#F6F4F0] leading-tight mt-4"
          >
            Welcome Back, Syed Hamza
          </h2>

          <p className="font-body-sm text-body-sm text-[#D4AF37] mt-2 tracking-wide">
            Secure Session Active — AKZ Perfumes Management
          </p>

          <div className="mt-6 space-y-2">
            <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-full bg-gradient-to-r from-[#AA7C11] via-[#D4AF37] to-[#F5E7BC] animate-akz-bar-1500" />
            </div>
            <p className="font-label-caps text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
              Unlocking your atelier dashboard...
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowWelcomeModal(false)}
            className="mt-6 w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:brightness-105 text-[#09090B] font-semibold text-body-sm uppercase tracking-[0.16em] flex items-center justify-center gap-2 shadow-[0_8px_24px_-6px_rgba(212,175,55,0.45)] transition-all cursor-pointer"
          >
            <span>Enter Dashboard</span>
            <span className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F6F4F0] flex flex-col items-center justify-center p-6">
        <div className="h-20 w-20 rounded-xl border border-[#D4AF37]/40 bg-[#09090B] p-1 mb-5 shadow-[0_0_28px_rgba(212,175,55,0.2)]">
          <ResilientImage
            src={brandLogoUrl || BRAND_LOGO_URL}
            alt={`${brandName} Security Verification`}
            fallbackTitle={brandName}
            className="h-full w-full object-contain rounded-lg"
          />
        </div>
        <div className="w-8 h-8 rounded-full border-2 border-[#D4AF37] border-t-transparent animate-spin mb-3" />
        <p className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-[#D4AF37]">
          Verifying Single-Owner Access
        </p>
        <p className="font-body-sm text-body-sm text-[#B4B7BE] mt-1">
          Checking authorized session credentials...
        </p>
      </div>
    );
  }

  if (adminToken && verifiedEmail) {
    return <>{children}</>;
  }

  // Strictly block all Admin Dashboard content and render only the restricted Login screen
  return (
    <div className="min-h-screen bg-[#09090B] text-[#F6F4F0] flex flex-col items-center justify-center p-6">
      <AdminLoginModal
        isOpen={true}
        brandName={brandName}
        brandTagline={brandTagline}
        brandLogoUrl={brandLogoUrl}
        onClose={onCancelToHome}
        onSuccess={handleLoginModalSuccess}
      />
    </div>
  );
};
