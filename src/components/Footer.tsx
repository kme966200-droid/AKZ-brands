import React, { useState } from 'react';
import { BRAND_LOGO_URL, DEFAULT_CATEGORIES } from '../data/products';
import { StoreCategory, StoreSettings } from '../types';
import {
  buildGreetingWhatsAppUrl,
  ensureHttpUrl,
  formatPKR,
  formatWhatsAppDisplay,
  toTelHref,
  toWhatsAppDigits,
} from '../utils/format';
import { buildShopHash, navigateTo } from '../utils/router';
import { InfoModalType } from './InfoModals';
import { ResilientImage } from './ResilientImage';
import { FacebookIcon, InstagramIcon, TikTokIcon } from './SocialIcons';
import { WhatsAppIcon } from './WhatsAppIcon';

interface FooterProps {
  storeSettings: StoreSettings;
  categories?: StoreCategory[];
  onOpenInfoModal: (modal: InfoModalType) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  storeSettings,
  categories,
  onOpenInfoModal,
  onOpenAdmin,
}) => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  const merchantWaDigits = toWhatsAppDigits(storeSettings.whatsappNumber);
  const merchantWaDisplay = formatWhatsAppDisplay(merchantWaDigits);
  const effectiveCallNumber =
    storeSettings.sameAsWhatsapp || !storeSettings.callNumber.trim()
      ? storeSettings.whatsappNumber
      : storeSettings.callNumber;
  const callNumberDisplay = formatWhatsAppDisplay(effectiveCallNumber);
  const callTelHref = toTelHref(effectiveCallNumber);

  const instagramHref = ensureHttpUrl(storeSettings.instagramUrl);
  const facebookHref = ensureHttpUrl(storeSettings.facebookUrl);
  const tiktokHref = ensureHttpUrl(storeSettings.tiktokUrl);
  const mapsHref = ensureHttpUrl(storeSettings.googleMapsUrl);
  const hasSocialLinks = Boolean(instagramHref || facebookHref || tiktokHref);

  const logoSrc = storeSettings.brandLogoUrl || BRAND_LOGO_URL;

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) return;
    setNewsletterSubscribed(true);
    setNewsletterEmail('');
    setTimeout(() => setNewsletterSubscribed(false), 4000);
  };

  return (
    <footer className="w-full bg-[#09090B] text-[#F6F4F0] pt-16 pb-10 border-t border-white/10">
      <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12 mb-14">
          {/* Brand, Official Logo, Address, Hours & Socials */}
          <div className="lg:col-span-4 space-y-5">
            <button
              type="button"
              onClick={() => navigateTo('#/')}
              className="flex items-center gap-4 text-left cursor-pointer hover:opacity-95 transition-opacity group"
              aria-label={`${storeSettings.storeName} — Back to Home`}
            >
              <div className="h-24 w-24 rounded-xl border border-[#D4AF37]/30 bg-[#09090B] p-1 shrink-0 shadow-[0_0_24px_rgba(212,175,55,0.16)] overflow-hidden">
                <ResilientImage
                  src={logoSrc}
                  alt={`${storeSettings.storeName} Official Brand Emblem`}
                  fallbackTitle={storeSettings.storeName}
                  className="h-full w-full object-contain rounded-lg"
                />
              </div>
              <span className="flex flex-col">
                <span className="font-serif text-[24px] font-semibold tracking-[0.06em] text-[#F6F4F0] group-hover:text-[#E5C158] transition-colors leading-tight">
                  {storeSettings.storeName}
                </span>
                <span className="font-serif italic text-[14px] text-[#E5C158] mt-1">
                  {storeSettings.brandTagline || 'Elegance in Every Drop'}
                </span>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#B4B7BE] mt-1.5">
                  Swat Valley Atelier
                </span>
              </span>
            </button>

            <p className="text-[14px] text-[#B4B7BE] max-w-sm leading-relaxed">
              Artisanal perfumery born in the mist-crowned heights of Swat
              Valley. We blend wild pine, rare resins, and heirloom mountain
              botanicals into pure Extrait de Parfum and sacred attar
              distillations.
            </p>

            {/* Dynamic Address & Hours */}
            <div className="space-y-2.5 pt-1 text-[13px]">
              {storeSettings.address.trim() && (
                <div className="flex items-start gap-2.5 text-[#F6F4F0]/90">
                  <span className="material-symbols-outlined text-[18px] text-[#D4AF37] shrink-0 mt-0.5">
                    location_on
                  </span>
                  <div className="space-y-1">
                    <p>{storeSettings.address}</p>
                    {mapsHref && (
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[#E5C158] hover:text-[#D4AF37] transition-colors"
                      >
                        <span>Directions on Google Maps</span>
                        <span className="material-symbols-outlined text-[13px]">
                          open_in_new
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {storeSettings.businessHours.trim() && (
                <div className="flex items-center gap-2.5 text-[#B4B7BE]">
                  <span className="material-symbols-outlined text-[18px] text-[#D4AF37] shrink-0">
                    schedule
                  </span>
                  <span>{storeSettings.businessHours}</span>
                </div>
              )}
            </div>

            {/* Conditional Social Icons */}
            {hasSocialLinks && (
              <div className="flex items-center gap-2.5 pt-1">
                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${storeSettings.storeName} on Instagram`}
                    className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/15 flex items-center justify-center text-[#F6F4F0] hover:bg-[#D4AF37] hover:text-[#09090B] hover:border-[#D4AF37] transition-all"
                  >
                    <InstagramIcon className="w-[16px] h-[16px]" />
                  </a>
                )}
                {facebookHref && (
                  <a
                    href={facebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${storeSettings.storeName} on Facebook`}
                    className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/15 flex items-center justify-center text-[#F6F4F0] hover:bg-[#D4AF37] hover:text-[#09090B] hover:border-[#D4AF37] transition-all"
                  >
                    <FacebookIcon className="w-[16px] h-[16px]" />
                  </a>
                )}
                {tiktokHref && (
                  <a
                    href={tiktokHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${storeSettings.storeName} on TikTok`}
                    className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/15 flex items-center justify-center text-[#F6F4F0] hover:bg-[#D4AF37] hover:text-[#09090B] hover:border-[#D4AF37] transition-all"
                  >
                    <TikTokIcon className="w-[16px] h-[16px]" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Explore Links */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="font-serif text-[20px] font-semibold text-[#F6F4F0]">
              Explore
            </h4>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('#/shop')}
                  className="text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                >
                  Shop All Scents
                </button>
              </li>
              {(categories && categories.length > 0
                ? categories
                : DEFAULT_CATEGORIES
              )
                .slice(0, 3)
                .map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => navigateTo(buildShopHash(cat.name))}
                      className="text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('#/about')}
                  className="text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                >
                  Our Story
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('#/contact')}
                  className="text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                >
                  Contact Swat Store
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfoModal('track-order')}
                  className="text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                >
                  Track Order
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="font-serif text-[20px] font-semibold text-[#F6F4F0]">
              Customer Care
            </h4>
            <div className="space-y-3">
              <a
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#166534]/25 border border-[#166534]/60 text-[#F6F4F0] hover:bg-[#166534] transition-all text-[13px] font-medium"
                href={buildGreetingWhatsAppUrl(
                  storeSettings.whatsappNumber,
                  storeSettings.defaultWhatsappMessage
                )}
                rel="noopener noreferrer"
                target="_blank"
              >
                <WhatsAppIcon className="w-[16px] h-[16px]" />
                <span>WhatsApp: {merchantWaDisplay}</span>
              </a>

              <div className="space-y-1.5 pt-1 text-[13px]">
                <a
                  href={callTelHref}
                  className="flex items-center gap-2 text-[#B4B7BE] hover:text-[#E5C158] transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px] text-[#D4AF37]">
                    call
                  </span>
                  <span className="tabular-nums">Call: {callNumberDisplay}</span>
                </a>

                {storeSettings.email.trim() && (
                  <a
                    href={`mailto:${storeSettings.email.trim()}`}
                    className="flex items-center gap-2 text-[#B4B7BE] hover:text-[#E5C158] transition-colors break-all"
                  >
                    <span className="material-symbols-outlined text-[16px] text-[#D4AF37] shrink-0">
                      mail
                    </span>
                    <span>{storeSettings.email.trim()}</span>
                  </a>
                )}
              </div>
            </div>

            <div className="pt-1 space-y-1 text-[12px]">
              <p className="uppercase tracking-[0.14em] text-[#E5C158] font-medium">
                Delivery Rates
              </p>
              <p className="text-[#B4B7BE] tabular-nums">
                Swat Valley:{' '}
                {storeSettings.swatDeliveryFee === 0
                  ? 'Free'
                  : formatPKR(storeSettings.swatDeliveryFee)}{' '}
                · Nationwide:{' '}
                {storeSettings.nationwideShippingFee === 0
                  ? 'Free'
                  : formatPKR(storeSettings.nationwideShippingFee)}
              </p>
              {storeSettings.freeShippingThreshold > 0 && (
                <p className="text-[#E5C158]/90 tabular-nums">
                  Free nationwide shipping above{' '}
                  {formatPKR(storeSettings.freeShippingThreshold)}
                </p>
              )}
            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="font-serif text-[20px] font-semibold text-[#F6F4F0]">
              Botanical Gazette
            </h4>
            <p className="text-[13px] text-[#B4B7BE] leading-relaxed">
              Receive seasonal harvest editions, cold distillation notes, and
              private collector privileges.
            </p>
            <form className="space-y-2.5" onSubmit={handleNewsletterSubmit}>
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3.5 py-2.5 text-[13px] text-[#F6F4F0] placeholder-[#B4B7BE]/60 focus:outline-none focus:border-[#D4AF37] transition-colors"
                placeholder="Your email address"
              />
              <button
                className="w-full bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] font-sans text-[12px] font-bold tracking-[0.14em] uppercase py-2.5 rounded-xl transition-all flex items-center justify-center cursor-pointer"
                type="submit"
              >
                {newsletterSubscribed
                  ? 'Subscribed to Harvest Notes'
                  : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>

        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#B4B7BE]">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} {storeSettings.storeName} —{' '}
            {storeSettings.brandTagline || 'Elegance in Every Drop'}.
            Handcrafted in Swat Valley, Pakistan.
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenInfoModal('privacy')}
              className="hover:text-[#F6F4F0] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoModal('terms')}
              className="hover:text-[#F6F4F0] transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-[#B4B7BE]/80 hover:text-[#E5C158] transition-colors cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
