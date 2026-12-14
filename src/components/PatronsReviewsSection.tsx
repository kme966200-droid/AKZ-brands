import React from 'react';
import {
  DEFAULT_PATRONS_EYEBROW,
  DEFAULT_PATRONS_HEADING,
} from '../data/products';
import { BrandReview, WebsiteImages } from '../types';

interface PatronsReviewsSectionProps {
  reviews: BrandReview[];
  websiteImages: WebsiteImages;
}

function getPatronInitials(name: string): string {
  const cleaned = name
    .replace(/^(dr|mr|mrs|ms|prof|eng)\.?\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PatronsReviewsSection: React.FC<PatronsReviewsSectionProps> = ({
  reviews,
  websiteImages,
}) => {
  const visibleReviews = reviews.filter((review) => review.visible);
  const eyebrowText =
    websiteImages.patronsEyebrow?.trim() || DEFAULT_PATRONS_EYEBROW;
  const headingText =
    websiteImages.patronsHeading?.trim() || DEFAULT_PATRONS_HEADING;
  const bgImageUrl = (websiteImages.patronsBgImageUrl || '').trim();

  return (
    <section className="relative w-full overflow-hidden py-16 lg:py-24 bg-[#F6F4F0] text-[#09090B]">
      {bgImageUrl && (
        <>
          <img
            src={bgImageUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none bg-[#F6F4F0]/85"
          />
        </>
      )}

      <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#AA7C11]">
            {eyebrowText}
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] font-semibold text-[#09090B] mt-1">
            {headingText}
          </h2>
          <p className="text-[15px] text-[#5A5D64] mt-2">
            Verified feedback from fragrance collectors across Swat Valley and
            Pakistan.
          </p>
        </div>

        {visibleReviews.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#FFFFFF]/95 backdrop-blur-sm border border-[#E5E0D8] text-center max-w-xl mx-auto">
            <p className="font-serif text-[20px] text-[#09090B]">
              Customer testimonials are curated by our Swat atelier.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {visibleReviews.map((review) => (
              <div
                key={review.id}
                className="p-8 rounded-2xl bg-[#FFFFFF]/95 backdrop-blur-sm border border-[#E5E0D8] shadow-[0_10px_30px_-14px_rgba(13,15,18,0.08)] flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex text-[#D4AF37]">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const filled = idx < review.rating;
                      return (
                        <span
                          key={idx}
                          className={`material-symbols-outlined text-[18px] ${
                            filled ? 'text-[#D4AF37]' : 'text-[#D5D1C8]'
                          }`}
                          style={{
                            fontVariationSettings: filled
                              ? "'FILL' 1"
                              : "'FILL' 0",
                          }}
                        >
                          star
                        </span>
                      );
                    })}
                  </div>
                  <p className="font-serif text-[19px] leading-relaxed text-[#09090B] italic">
                    “{review.quote}”
                  </p>
                </div>

                <div className="pt-6 mt-6 border-t border-[#E5E0D8] flex items-center gap-3 text-[13px]">
                  <div
                    aria-hidden="true"
                    className="w-10 h-10 rounded-full bg-[#0D0F12] border border-[#D4AF37]/55 text-[#E5C158] font-serif font-semibold text-[13px] tracking-wider flex items-center justify-center shrink-0"
                  >
                    {getPatronInitials(review.customerName)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0D0F12] truncate">
                      {review.customerName}
                    </p>
                    <p className="text-[12px] text-[#5A5D64] truncate">
                      {review.location}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
