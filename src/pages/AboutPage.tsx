import React from 'react';
import {
  ABOUT_CRAFT_DEFAULT_URL,
  BRAND_LOGO_URL,
  DEFAULT_OUR_STORY,
  STORY_IMAGE_URL,
} from '../data/products';
import { BrandReview, StoreSettings, WebsiteImages } from '../types';
import { navigateTo } from '../utils/router';
import { PatronsReviewsSection } from '../components/PatronsReviewsSection';
import { ResilientImage } from '../components/ResilientImage';

interface AboutPageProps {
  storeSettings: StoreSettings;
  websiteImages: WebsiteImages;
  reviews: BrandReview[];
}

export const AboutPage: React.FC<AboutPageProps> = ({
  storeSettings,
  websiteImages,
  reviews,
}) => {
  const logoSrc = storeSettings.brandLogoUrl || BRAND_LOGO_URL;
  const ourStory = websiteImages.ourStory || DEFAULT_OUR_STORY;
  const storySrc =
    ourStory.imageUrl || websiteImages.aboutStoryUrl || STORY_IMAGE_URL;
  const craftSrc = websiteImages.aboutCraftUrl || ABOUT_CRAFT_DEFAULT_URL;

  return (
    <div className="w-full bg-[#F6F4F0]">
      {/* Dark Obsidian Editorial Story Hero */}
      <section className="w-full bg-gradient-to-b from-[#09090B] to-[#0D0F12] text-[#F6F4F0] py-14 lg:py-20 overflow-hidden border-b border-white/10">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#B4B7BE]"
          >
            <button
              type="button"
              onClick={() => navigateTo('#/')}
              className="hover:text-[#E5C158] transition-colors cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#E5C158] font-medium">Our Story</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Visual Distillation Collage + Official Emblem */}
            <div className="lg:col-span-6 relative">
              <div className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-[#09090B]">
                <ResilientImage
                  src={storySrc}
                  alt="Artisanal perfumery laboratory in Swat Valley with copper distillation apparatus and mountain views"
                  fallbackTitle={`${storeSettings.storeName} Swat Distillation Atelier`}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="hidden sm:flex items-center gap-3.5 absolute -bottom-6 -right-4 w-72 rounded-2xl p-4 bg-[#09090B]/90 backdrop-blur-md shadow-[0_0_32px_rgba(212,175,55,0.18)] border border-[#D4AF37]/30">
                <div className="h-16 w-16 rounded-xl bg-[#09090B] border border-[#D4AF37]/30 shrink-0 overflow-hidden">
                  <ResilientImage
                    src={logoSrc}
                    alt={`${storeSettings.storeName} Emblem`}
                    fallbackTitle="AKZ"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <span className="text-[12px] font-semibold text-[#E5C158] block">
                    Artisanal Standard
                  </span>
                  <p className="text-[11.5px] text-[#B4B7BE] leading-relaxed mt-0.5">
                    Small batch runs strictly capped at 250 bottles per vintage.
                  </p>
                </div>
              </div>
            </div>

            {/* Editorial Story Content */}
            <div className="lg:col-span-6 space-y-6 lg:pl-6 mt-4 lg:mt-0">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#E5C158] font-medium">
                {ourStory.eyebrow || DEFAULT_OUR_STORY.eyebrow}
              </p>
              <h1 className="font-serif text-[36px] sm:text-[46px] font-semibold text-[#F6F4F0] leading-[1.12]">
                {ourStory.heading || DEFAULT_OUR_STORY.heading}
              </h1>
              {ourStory.paragraph1 && (
                <p className="text-[15px] text-[#B4B7BE] leading-relaxed whitespace-pre-line">
                  {ourStory.paragraph1}
                </p>
              )}
              {ourStory.paragraph2 && (
                <p className="text-[15px] text-[#B4B7BE] leading-relaxed whitespace-pre-line">
                  {ourStory.paragraph2}
                </p>
              )}
              {ourStory.quote?.trim() && (
                <blockquote className="border-l-2 border-[#D4AF37] pl-4 py-1.5 italic font-serif text-[19px] text-[#F5E7BC] leading-snug">
                  &ldquo;{ourStory.quote.trim()}&rdquo;
                </blockquote>
              )}

              {/* Key Feature Callouts (Dark Translucent Glass Cards) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                {[
                  {
                    icon: 'hourglass_top',
                    title: '90-Day Maceration',
                    desc: 'Cold rested for depth',
                  },
                  {
                    icon: 'water_drop',
                    title: 'Zero Synthetic Cut',
                    desc: 'Pure carrier oils & extracts',
                  },
                  {
                    icon: 'precision_manufacturing',
                    title: 'Hand Bottled',
                    desc: 'Sealed in Swat Valley',
                  },
                ].map((pillar) => (
                  <div
                    key={pillar.title}
                    className="p-4 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10"
                  >
                    <span className="material-symbols-outlined text-[#E5C158] text-[20px] mb-1.5">
                      {pillar.icon}
                    </span>
                    <h2 className="text-[13px] font-semibold text-[#F6F4F0]">
                      {pillar.title}
                    </h2>
                    <p className="text-[11.5px] text-[#B4B7BE] mt-0.5">
                      {pillar.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Warm Alabaster Craftsmanship & Trust Section */}
      <section className="w-full py-16 lg:py-20">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#AA7C11] font-semibold">
              Why Connoisseurs Trust Us
            </p>
            <h2 className="font-serif text-[32px] sm:text-[40px] font-semibold text-[#09090B] mt-1">
              Artisanal Oil Blending &amp; Alcohol-Free Attars
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {[
              {
                icon: 'science',
                title: 'Copper Deg Hydro-Distillation',
                desc: 'Our pure attars are slowly distilled over sandalwood and white musk bases without industrial alcohol—delivering gentle skin comfort and 16+ hour staying power.',
              },
              {
                icon: 'forest',
                title: 'Mountain Botanicals & Oud',
                desc: 'We pair aged Assam agarwood, Kashmiri red saffron, and Calabrian bergamot with aromatic Swat pine resin and Himalayan deodar cedar.',
              },
              {
                icon: 'verified_user',
                title: 'Swat COD & 7-Day Promise',
                desc: 'Order directly with Cash on Delivery across Mingora, Saidu Sharif, Kalam, and all cities in Pakistan, backed by our 7-day unopened exchange guarantee.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_10px_30px_-14px_rgba(13,15,18,0.06)] space-y-3"
              >
                <div className="w-12 h-12 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[#AA7C11] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">
                    {card.icon}
                  </span>
                </div>
                <h3 className="font-serif text-[23px] font-semibold text-[#09090B]">
                  {card.title}
                </h3>
                <p className="text-[14px] text-[#5A5D64] leading-relaxed">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Secondary Craftsmanship Editorial Feature */}
          <div className="rounded-3xl overflow-hidden bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_12px_36px_-14px_rgba(13,15,18,0.08)] grid grid-cols-1 lg:grid-cols-2 items-stretch">
            <div className="relative min-w-0 min-h-[320px] lg:min-h-[420px] overflow-hidden bg-[#09090B]">
              <ResilientImage
                src={craftSrc}
                alt="Aged agarwood resin, Kashmiri red saffron threads, and cardamom pods macerated in Swat Valley"
                fallbackTitle="Raw Botanicals & Aged Oud"
                className="w-full h-full object-cover min-h-[320px] lg:min-h-[420px]"
              />
            </div>
            <div className="relative z-10 min-w-0 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-[#FFFFFF] space-y-4">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#AA7C11] font-semibold">
                Raw Ingredients &amp; Provenance
              </p>
              <h3 className="font-serif text-[28px] sm:text-[34px] font-semibold text-[#09090B] leading-tight">
                Pure Assam Oud, Kashmiri Saffron &amp; Mountain Conifers
              </h3>
              <p className="text-[14.5px] text-[#5A5D64] leading-relaxed">
                Every {storeSettings.storeName} vintage begins with uncut botanicals—hand-sorted resinous oud wood, first-harvest Kashmiri saffron stigmas, green Swat cardamom, and steam-distilled cedar oil. We reject synthetic fixatives in favour of time, dark amber glass, and patient maceration.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigateTo('#/shop')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#09090B] hover:bg-[#1E222A] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Discover Raw Formulations</span>
                  <span className="material-symbols-outlined text-[16px] text-[#E5C158]">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Patrons Across Swat & Pakistan Testimonials Section */}
      <PatronsReviewsSection reviews={reviews} websiteImages={websiteImages} />

      {/* CTA Band */}
      <section className="w-full bg-[#F6F4F0] pb-16 lg:pb-20 pt-8">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="p-8 sm:p-10 rounded-3xl bg-[#09090B] text-[#F6F4F0] border border-[#D4AF37]/25 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="space-y-1 text-center md:text-left">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#E5C158]">
                {storeSettings.storeName} —{' '}
                {storeSettings.brandTagline || 'Elegance in Every Drop'}
              </p>
              <h3 className="font-serif text-[28px] font-semibold text-[#F6F4F0]">
                Explore our signature bottles or visit our Swat atelier
              </h3>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('#/shop')}
                className="px-7 py-3.5 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] text-[12px] font-bold uppercase tracking-[0.14em] transition-all cursor-pointer"
              >
                Explore Collection
              </button>
              <button
                type="button"
                onClick={() => navigateTo('#/contact')}
                className="px-7 py-3.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Visit Swat Store
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
