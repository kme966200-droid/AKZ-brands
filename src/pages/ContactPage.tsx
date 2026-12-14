import React, { useState } from 'react';
import { CONTACT_BOUTIQUE_DEFAULT_URL } from '../data/products';
import { StoreSettings, WebsiteImages } from '../types';
import {
  buildGreetingWhatsAppUrl,
  buildWhatsAppInquiryUrl,
  ensureHttpUrl,
  formatPKR,
  formatPakPhoneInput,
  formatWhatsAppDisplay,
  isValidEmail,
  toTelHref,
  toWhatsAppDigits,
} from '../utils/format';
import { navigateTo } from '../utils/router';
import { ResilientImage } from '../components/ResilientImage';
import { WhatsAppIcon } from '../components/WhatsAppIcon';

interface ContactPageProps {
  storeSettings: StoreSettings;
  websiteImages: WebsiteImages;
}

const INQUIRY_TOPICS = [
  'Personalized Scent Recommendation',
  'Custom Gift Set / Wedding Favors',
  'Order Status & Delivery Support',
  'Wholesale / Boutique Stockist',
];

export const ContactPage: React.FC<ContactPageProps> = ({
  storeSettings,
  websiteImages,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submittedUrl, setSubmittedUrl] = useState('');
  const [copiedText, setCopiedText] = useState('');
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const trimmedEmail = email.trim();
  const isEmailNonEmpty = trimmedEmail.length > 0;
  const isEmailFormatValid = isValidEmail(trimmedEmail);
  const emailBorderClass = !isEmailNonEmpty
    ? 'border-[#E5E0D8] focus:border-[#0D0F12]'
    : isEmailFormatValid
    ? 'border-[#D4AF37] focus:border-[#B89225]'
    : 'border-[#B91C1C] focus:border-[#B91C1C]';

  const merchantWaDigits = toWhatsAppDigits(storeSettings.whatsappNumber);
  const merchantWaDisplay = formatWhatsAppDisplay(merchantWaDigits);
  const effectiveCallNumber =
    storeSettings.sameAsWhatsapp || !storeSettings.callNumber.trim()
      ? storeSettings.whatsappNumber
      : storeSettings.callNumber;
  const callDisplay = formatWhatsAppDisplay(effectiveCallNumber);
  const callHref = toTelHref(effectiveCallNumber);
  const mapsHref = ensureHttpUrl(storeSettings.googleMapsUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your name so our perfumer knows how to address you.');
      return;
    }
    if (isEmailNonEmpty && !isEmailFormatValid) {
      setError('Please enter a valid email address (e.g., name@domain.com) or leave it blank.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please write a brief note about your fragrance inquiry.');
      return;
    }
    setError('');

    const { url, formattedMessage } = buildWhatsAppInquiryUrl({
      whatsappNumber: storeSettings.whatsappNumber,
      storeName: storeSettings.storeName,
      name: name.trim(),
      phone: phone.trim(),
      email: isEmailNonEmpty ? trimmedEmail : undefined,
      topic,
      message: message.trim(),
    });

    setSubmittedUrl(url);
    setCopiedText(formattedMessage);

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyInquiry = async () => {
    if (!copiedText) return;
    try {
      await navigator.clipboard.writeText(copiedText);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2000);
    } catch {
      // Clipboard restricted
    }
  };

  return (
    <div className="w-full bg-[#F6F4F0]">
      {/* Dark Obsidian Contact Header */}
      <section className="w-full bg-[#0D0F12] text-[#F6F4F0] py-12 lg:py-16 border-b border-white/10">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#B4B7BE]"
          >
            <button
              type="button"
              onClick={() => navigateTo('#/')}
              className="hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#D4AF37] font-medium">
              Contact &amp; Swat Store
            </span>
          </nav>

          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AF37]">
              Visit or Message Our Atelier
            </p>
            <h1 className="font-serif text-[36px] sm:text-[46px] font-semibold text-[#F6F4F0] mt-1">
              Contact {storeSettings.storeName}
            </h1>
            <p className="text-[15px] text-[#B4B7BE] mt-2 max-w-2xl leading-relaxed">
              Speak directly with our Swat Valley fragrance specialists for
              personalized scent guidance, gift coffrets, or COD delivery
              assistance.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Body */}
      <section className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Framed Swat Boutique Photo + Obsidian Boutique Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-[#E5E0D8] bg-[#0D0F12] shadow-lg">
              <ResilientImage
                src={
                  websiteImages.contactBoutiqueUrl ||
                  CONTACT_BOUTIQUE_DEFAULT_URL
                }
                alt={`${storeSettings.storeName} Flagship Boutique in Mingora, Swat`}
                fallbackTitle={`${storeSettings.storeName} Mingora Boutique`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/20 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-medium">
                    Main Bazaar • Mingora, Swat
                  </p>
                  <p className="font-serif text-[19px] font-semibold text-[#F6F4F0]">
                    {storeSettings.storeName} Consultation Bar
                  </p>
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden p-7 sm:p-8 rounded-3xl bg-[#0D0F12] text-[#F6F4F0] shadow-xl border border-white/10 space-y-6">
              <div
                aria-hidden="true"
                className="absolute -top-24 -right-24 w-64 h-64 rounded-full pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(212,175,55,0.20) 0%, transparent 70%)',
                }}
              />

              <div className="relative z-10">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#D4AF37] font-medium">
                  Flagship Atelier
                </p>
                <h2 className="font-serif text-[28px] font-semibold text-[#F6F4F0] mt-1">
                  {storeSettings.storeName} — Swat
                </h2>
              </div>

              <div className="relative z-10 space-y-4 text-[13.5px]">
                {storeSettings.address.trim() && (
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-[20px] text-[#D4AF37] shrink-0 mt-0.5">
                      location_on
                    </span>
                    <div className="space-y-1.5">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
                        Shop Address
                      </p>
                      <p className="text-[#F6F4F0]">{storeSettings.address}</p>
                      {mapsHref && (
                        <a
                          href={mapsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#D4AF37] text-[10px] uppercase tracking-[0.14em] transition-colors"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            map
                          </span>
                          <span>Open in Google Maps</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {storeSettings.businessHours.trim() && (
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-[20px] text-[#D4AF37] shrink-0 mt-0.5">
                      schedule
                    </span>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
                        Business Hours
                      </p>
                      <p className="text-[#F6F4F0] mt-0.5">
                        {storeSettings.businessHours}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[20px] text-[#D4AF37] shrink-0 mt-0.5">
                    call
                  </span>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
                      Direct Phone
                    </p>
                    <a
                      href={callHref}
                      className="text-[#F6F4F0] hover:text-[#D4AF37] transition-colors font-medium tabular-nums mt-0.5 inline-block"
                    >
                      {callDisplay}
                    </a>
                  </div>
                </div>

                {storeSettings.email.trim() && (
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-[20px] text-[#D4AF37] shrink-0 mt-0.5">
                      mail
                    </span>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
                        Email Concierge
                      </p>
                      <a
                        href={`mailto:${storeSettings.email.trim()}`}
                        className="text-[#F6F4F0] hover:text-[#D4AF37] transition-colors break-all mt-0.5 inline-block"
                      >
                        {storeSettings.email.trim()}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <a
                href={buildGreetingWhatsAppUrl(
                  storeSettings.whatsappNumber,
                  storeSettings.defaultWhatsappMessage
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 w-full py-3.5 px-5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2.5 shadow-md transition-colors"
              >
                <WhatsAppIcon className="w-[17px] h-[17px]" />
                <span>Chat on WhatsApp ({merchantWaDisplay})</span>
              </a>
            </div>

            <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm space-y-2.5">
              <h3 className="text-[11px] uppercase tracking-[0.16em] text-[#B89225] font-semibold">
                Swat &amp; Nationwide COD Rates
              </h3>
              <div className="space-y-1.5 text-[13px] text-[#0D0F12] tabular-nums">
                <p>
                  <strong>Swat Valley:</strong>{' '}
                  {storeSettings.swatDeliveryFee === 0
                    ? 'Free Same-Day / Next-Day COD'
                    : `${formatPKR(storeSettings.swatDeliveryFee)} COD`}
                </p>
                <p>
                  <strong>Nationwide Pakistan:</strong>{' '}
                  {storeSettings.nationwideShippingFee === 0
                    ? 'Free Tracked Courier'
                    : `${formatPKR(storeSettings.nationwideShippingFee)} Flat Courier`}
                  {storeSettings.freeShippingThreshold > 0 &&
                    ` (Free above ${formatPKR(
                      storeSettings.freeShippingThreshold
                    )})`}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-7 sm:p-9 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_12px_36px_-14px_rgba(13,15,18,0.08)] space-y-5"
            >
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#B89225] font-semibold">
                  Direct Perfumer Desk
                </p>
                <h2 className="font-serif text-[30px] font-semibold text-[#0D0F12] mt-1">
                  Send Inquiry on WhatsApp
                </h2>
                <p className="text-[14px] text-[#5A5D64] mt-1">
                  Fill out the brief details below and launch a formatted message
                  directly to our Swat boutique WhatsApp desk.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-[#FEE2E2] text-[#7F1D1D] text-[13px] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
                  >
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g., Salman Khan"
                    className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
                  >
                    Mobile / WhatsApp (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(formatPakPhoneInput(e.target.value))}
                    placeholder="0300-1234567"
                    className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="contact-email"
                    className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12]"
                  >
                    Email Address (Optional)
                  </label>
                  {isEmailNonEmpty && (
                    <span
                      className={`text-[11px] font-medium ${
                        isEmailFormatValid ? 'text-[#B89225]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {isEmailFormatValid ? 'Valid email format' : 'Invalid format'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="contact-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g., salman@domain.com"
                    className={`w-full px-4 py-3 pr-10 rounded-xl bg-[#F6F4F0] border text-[14px] text-[#0D0F12] focus:outline-none transition-colors ${emailBorderClass}`}
                  />
                  {isEmailNonEmpty && (
                    <span
                      className={`material-symbols-outlined text-[18px] absolute right-3 top-1/2 -translate-y-1/2 ${
                        isEmailFormatValid ? 'text-[#B89225]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {isEmailFormatValid ? 'check_circle' : 'error'}
                    </span>
                  )}
                </div>
                {isEmailNonEmpty && !isEmailFormatValid && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">
                    Please enter a valid email address (e.g., name@domain.com).
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
                >
                  Inquiry Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                >
                  {INQUIRY_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
                >
                  Your Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Tell us the notes you enjoy (woody, fresh citrus, warm amber) or ask about delivery..."
                  className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-4 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
              >
                <WhatsAppIcon className="w-[17px] h-[17px]" />
                <span>Send Inquiry on WhatsApp</span>
              </button>

              {submittedUrl && (
                <div className="p-4 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-2.5 text-[13px]">
                  <p className="text-[#0D0F12] font-medium flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-[#166534]">
                      check_circle
                    </span>
                    Your WhatsApp inquiry is ready!
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={submittedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] text-[11px] font-bold uppercase tracking-[0.12em] inline-flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        open_in_new
                      </span>
                      Open WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyInquiry}
                      className="px-4 py-2 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] text-[#0D0F12] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {copiedFeedback ? 'check' : 'content_copy'}
                      </span>
                      {copiedFeedback ? 'Copied Text' : 'Copy Inquiry Text'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
