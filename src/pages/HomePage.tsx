import React from 'react';
import {
  BRAND_LOGO_URL,
  DEFAULT_OUR_STORY,
  PROMO_GIFT_BANNER_DEFAULT_URL,
  STORY_IMAGE_URL,
} from '../data/products';
import {
  BottleSize,
  BrandReview,
  Product,
  ProductCategory,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from '../types';
import { buildProductHash, buildShopHash, navigateTo } from '../utils/router';
import { PatronsReviewsSection } from '../components/PatronsReviewsSection';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

interface HomePageProps {
  products: Product[];
  categories: StoreCategory[];
  storeSettings: StoreSettings;
  websiteImages: WebsiteImages;
  reviews: BrandReview[];
  isCustomerAuthenticated?: boolean;
  onAddToCart: (product: Product, size: BottleSize, quantity?: number) => void;
  onWhatsAppOrder?: (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number
  ) => void;
  onSelectCategoryForShop: (category: ProductCategory) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  storeSettings,
  websiteImages,
  reviews,
  isCustomerAuthenticated = false,
  onAddToCart,
  onWhatsAppOrder,
  onSelectCategoryForShop,
}) => {
  const featuredHeroProduct = products[0] ?? null;
  const bestSellersPreview = products.slice(0, 4);
  const logoSrc = storeSettings.brandLogoUrl || BRAND_LOGO_URL;
  const heroBannerSrc = websiteImages.heroBannerUrl || logoSrc;
  const isEmblemHero =
    heroBannerSrc === BRAND_LOGO_URL || heroBannerSrc === logoSrc;

  const promoGiftBannerSrc =
    websiteImages.promoGiftBannerUrl || PROMO_GIFT_BANNER_DEFAULT_URL;
  const ourStory = websiteImages.ourStory || DEFAULT_OUR_STORY;
  const storyImageSrc =
    ourStory.imageUrl || websiteImages.aboutStoryUrl || STORY_IMAGE_URL;

  const handleGoToCategory = (category: ProductCategory) => {
    onSelectCategoryForShop(category);
    navigateTo(buildShopHash(category));
  };

  return (
    <div className="flex flex-col w-full">
      {/* 1. FULL-BLEED OBSIDIAN EDITORIAL HERO */}
      <section className="relative w-full overflow-hidden bg-[#09090B] text-[#F6F4F0] py-14 lg:py-22">
        {/* Seamless Obsidian & Warm Metallic Gold Radial Ambient Glows */}
        <div
          aria-hidden="true"
          className="absolute -top-40 right-0 w-[640px] h-[640px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(212,175,55,0.16) 0%, rgba(170,124,17,0.06) 45%, transparent 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(229,193,88,0.10) 0%, transparent 70%)',
          }}
        />

        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-[#D4AF37]/30">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5C158]" />
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#E5C158]">
                  {storeSettings.storeName} —{' '}
                  {storeSettings.brandTagline || 'Elegance in Every Drop'}
                </p>
              </div>

              <h1 className="font-serif text-[42px] leading-[48px] sm:text-[56px] sm:leading-[62px] lg:text-[64px] lg:leading-[68px] font-semibold text-[#F6F4F0] tracking-[-0.015em] text-balance">
                Essence of the Valley,{' '}
                <span className="italic font-medium text-[#E5C158]">
                  Bottled.
                </span>
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#B4B7BE] max-w-xl leading-relaxed font-normal">
                Signature long-lasting extraits and pure concentrated attars
                cold-macerated in Swat Valley for discerning connoisseurs across
                Pakistan.
              </p>

              {/* Dual Pill-Shaped CTA Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => handleGoToCategory('All')}
                  className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] font-sans text-[12px] font-bold uppercase tracking-[0.16em] shadow-[0_12px_32px_-8px_rgba(212,175,55,0.45)] transition-all duration-200 cursor-pointer whitespace-nowrap"
                >
                  <span>Shop Collection</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleGoToCategory(categories[0]?.name || 'All')
                  }
                  className="inline-flex items-center justify-center px-8 py-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-[#D4AF37]/30 hover:border-[#E5C158]/60 text-[#F6F4F0] font-sans text-[12px] font-semibold uppercase tracking-[0.16em] backdrop-blur-md transition-all duration-200 cursor-pointer whitespace-nowrap"
                >
                  Explore Best Sellers
                </button>
              </div>

              {/* Translucent Dark Glass Quick Highlights */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-4">
                <div className="p-4 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10">
                  <span className="block font-serif text-[24px] sm:text-[28px] text-[#E5C158] font-semibold tabular-nums leading-tight">
                    12+ Hrs
                  </span>
                  <span className="block text-[11px] text-[#B4B7BE] uppercase tracking-[0.12em] mt-1">
                    Longevity
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10">
                  <span className="block font-serif text-[24px] sm:text-[28px] text-[#F6F4F0] font-semibold tabular-nums leading-tight">
                    100%
                  </span>
                  <span className="block text-[11px] text-[#B4B7BE] uppercase tracking-[0.12em] mt-1">
                    Pure Oils
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10">
                  <span className="block font-serif text-[24px] sm:text-[28px] text-[#F6F4F0] font-semibold leading-tight">
                    Express
                  </span>
                  <span className="block text-[11px] text-[#B4B7BE] uppercase tracking-[0.12em] mt-1">
                    Swat Valley COD
                  </span>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase: Framed Official AKZ Emblem Crest Centerpiece */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end relative">
              <div
                aria-hidden="true"
                className="absolute inset-0 m-auto w-[92%] h-[92%] rounded-full blur-2xl pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(212,175,55,0.25) 0%, rgba(170,124,17,0.10) 48%, transparent 74%)',
                }}
              />

              <div
                className="relative w-full max-w-[500px] rounded-[2rem] overflow-hidden border border-[#D4AF37]/30 bg-[#09090B] group"
                style={{ boxShadow: '0 0 40px rgba(212, 175, 55, 0.2)' }}
              >
                {/* Floating Glass Badge: Crafted in Swat • Free COD */}
                <button
                  type="button"
                  onClick={() =>
                    featuredHeroProduct
                      ? navigateTo(
                          buildProductHash(
                            featuredHeroProduct.id,
                            featuredHeroProduct.defaultSize
                          )
                        )
                      : navigateTo('#/shop')
                  }
                  className="absolute top-4 left-4 z-20 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#09090B]/75 backdrop-blur-md border border-[#D4AF37]/35 text-[#F6F4F0] hover:border-[#E5C158] transition-colors cursor-pointer shadow-lg"
                >
                  <span className="material-symbols-outlined text-[15px] text-[#E5C158]">
                    verified
                  </span>
                  <span className="text-[10.5px] font-medium uppercase tracking-[0.14em] whitespace-nowrap">
                    Crafted in Swat • Free COD
                  </span>
                </button>

                {/* Seamless Blended Official Emblem or Custom Hero Banner */}
                <div
                  className={`aspect-square w-full bg-[#09090B] flex items-center justify-center relative ${
                    isEmblemHero ? 'p-2 sm:p-3' : ''
                  }`}
                >
                  <ResilientImage
                    src={heroBannerSrc}
                    alt={`${storeSettings.storeName} — ${
                      storeSettings.brandTagline || 'Elegance in Every Drop'
                    } Showcase`}
                    fallbackTitle={storeSettings.storeName}
                    className={`w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                      isEmblemHero
                        ? 'object-contain rounded-[1.5rem]'
                        : 'object-cover'
                    }`}
                  />
                  {/* Soft vignette to blend edge seamlessly into #09090B */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none rounded-[2rem]"
                    style={{
                      boxShadow: 'inset 0 0 36px 8px #09090B',
                    }}
                  />
                </div>

                {/* Companion Featured Reserve Bar */}
                {featuredHeroProduct && (
                  <div className="px-5 py-4 bg-[#0D0F12]/95 border-t border-white/10 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <ResilientImage
                        src={featuredHeroProduct.image}
                        alt={featuredHeroProduct.name}
                        fallbackTitle={featuredHeroProduct.name}
                        className="w-11 h-12 rounded-lg object-cover border border-[#D4AF37]/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-medium">
                          Signature Harvest
                        </p>
                        <h2 className="font-serif text-[19px] font-semibold text-[#F6F4F0] truncate leading-tight">
                          {featuredHeroProduct.name}
                        </h2>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo(
                          buildProductHash(
                            featuredHeroProduct.id,
                            featuredHeroProduct.defaultSize
                          )
                        )
                      }
                      className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-[#D4AF37] hover:text-[#09090B] border border-[#D4AF37]/30 text-[#F6F4F0] text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Inspect Flacon
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TRUST & LOCAL SWAT DELIVERY STRIP */}
      <section className="w-full bg-[#F6F4F0] py-10 border-b border-[#E5E0D8]">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: 'payments',
                title: 'Cash on Delivery (COD)',
                desc: 'Pay at your doorstep with confidence anywhere in Pakistan.',
              },
              {
                icon: 'local_shipping',
                title: 'Same-Day Swat Delivery',
                desc: 'Express courier in Mingora, Saidu Sharif & nearby valleys.',
              },
              {
                icon: 'schedule',
                title: '12+ Hour Extrait',
                desc: '30%+ pure oil concentration engineered for mountain air.',
              },
              {
                icon: 'verified',
                title: '100% Authentic Oils',
                desc: 'Pure wild agarwood, pine resin & Himalayan botanicals.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_8px_24px_-14px_rgba(13,15,18,0.06)] flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[#AA7C11] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    {item.icon}
                  </span>
                </div>
                <div>
                  <h3 className="font-sans text-[14px] font-semibold text-[#09090B]">
                    {item.title}
                  </h3>
                  <p className="text-[12.5px] text-[#5A5D64] mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED BEST SELLERS PREVIEW (TOP 4 PERFUMES) */}
      <section className="w-full bg-[#F6F4F0] py-16 lg:py-24">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#AA7C11]">
                The Atelier Collection
              </p>
              <h2 className="font-serif text-[34px] sm:text-[42px] font-semibold text-[#09090B] mt-1 leading-tight">
                Featured Best Sellers
              </h2>
            </div>

            <button
              type="button"
              onClick={() => handleGoToCategory('All')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#09090B] hover:bg-[#1E222A] text-[#F6F4F0] font-sans text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              <span>View All Perfumes ({products.length})</span>
              <span className="material-symbols-outlined text-[17px] text-[#E5C158]">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
            {bestSellersPreview.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                merchantWhatsAppNumber={storeSettings.whatsappNumber}
                isCustomerAuthenticated={isCustomerAuthenticated}
                onAddToCart={onAddToCart}
                onWhatsAppOrder={onWhatsAppOrder}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. SCENT CATEGORIES BANNER (OBSIDIAN LUXURY SECTION) */}
      <section className="w-full bg-[#09090B] text-[#F6F4F0] py-16 lg:py-24 border-y border-white/10">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E5C158]">
              Discover by Profile
            </p>
            <h2 className="font-serif text-[34px] sm:text-[42px] font-semibold text-[#F6F4F0] mt-1">
              Curated Fragrance Families
            </h2>
            <p className="text-[15px] text-[#B4B7BE] mt-2 leading-relaxed">
              Specially distilled formulations calibrated for changing
              temperatures, high elevation, and personal expression.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {categories.map((cat) => {
              const liveCount = products.filter(
                (p) => p.category === cat.name
              ).length;

              return (
                <div
                  key={cat.id}
                  onClick={() => handleGoToCategory(cat.name)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleGoToCategory(cat.name);
                    }
                  }}
                  className="relative group rounded-3xl overflow-hidden border border-white/15 shadow-2xl aspect-[3/4] flex flex-col justify-end p-7 bg-[#0D0F12] cursor-pointer text-left"
                >
                  <ResilientImage
                    src={cat.image}
                    alt={`${cat.name} Fragrance Collection`}
                    fallbackTitle={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/50 to-transparent" />
                  <div className="relative z-10 space-y-2.5">
                    <span className="text-[11px] font-medium text-[#E5C158] tracking-[0.2em] uppercase block">
                      {cat.tagline || 'Signature Collection'}
                    </span>
                    <h3 className="font-serif text-[25px] font-semibold text-[#F6F4F0] leading-tight">
                      {cat.name}
                    </h3>
                    <div className="pt-2">
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 text-[#F6F4F0] text-[11.5px] font-semibold uppercase tracking-[0.14em] group-hover:bg-[#D4AF37] group-hover:text-[#09090B] group-hover:border-[#D4AF37] transition-all duration-200 whitespace-nowrap">
                        <span>
                          Explore ({liveCount})
                        </span>
                        <span className="material-symbols-outlined text-[15px]">
                          arrow_forward
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4.5 MID-PAGE PROMOTIONAL GIFT SETS BANNER */}
      <section className="w-full bg-[#F6F4F0] pt-14 lg:pt-20">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/30 bg-[#09090B] shadow-2xl min-h-[300px] sm:min-h-[340px] flex items-center">
            <ResilientImage
              src={promoGiftBannerSrc}
              alt="AKZ Velvet & Gold Luxury Gift Boxes and Eid Coffrets"
              fallbackTitle="AKZ Gift Coffrets"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/80 to-[#09090B]/40" />

            <div className="relative z-10 p-8 sm:p-12 lg:p-14 max-w-2xl space-y-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E5C158]">
                Bespoke Presentation · Swat Atelier
              </p>
              <h2 className="font-serif text-[32px] sm:text-[42px] font-semibold text-[#F6F4F0] leading-tight">
                AKZ Gift Boxes, Wedding &amp; Eid Coffrets
              </h2>
              <p className="text-[14.5px] sm:text-[15.5px] text-[#B4B7BE] leading-relaxed">
                Velvet and obsidian discovery trunks sealed in brushed gold. Hand-packed in Mingora for weddings, Eid gifting, and distinguished celebrations across Pakistan.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    handleGoToCategory(
                      categories.find((c) =>
                        c.name.toLowerCase().includes('gift')
                      )?.name ||
                        categories[0]?.name ||
                        'All'
                    )
                  }
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#E5C158] to-[#D4AF37] hover:from-[#AA7C11] hover:to-[#D4AF37] text-[#09090B] hover:text-[#F6F4F0] font-sans text-[12px] font-bold uppercase tracking-[0.16em] shadow-lg transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Shop Luxury Gift Sets</span>
                  <span className="material-symbols-outlined text-[17px]">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4.8 DYNAMIC OUR STORY EDITORIAL SECTION */}
      <section className="w-full bg-[#F6F4F0] pt-16 lg:pt-24 pb-6">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="rounded-3xl overflow-hidden bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_14px_40px_-16px_rgba(13,15,18,0.1)] grid grid-cols-1 lg:grid-cols-2 items-stretch">
            <div className="relative min-w-0 min-h-[340px] sm:min-h-[400px] lg:min-h-[480px] overflow-hidden bg-[#09090B]">
              <ResilientImage
                src={storyImageSrc}
                alt={ourStory.heading || 'AKZ Perfumes Swat Valley Atelier'}
                fallbackTitle={storeSettings.storeName}
                className="w-full h-full object-cover min-h-[340px] sm:min-h-[400px] lg:min-h-[480px]"
              />
              <div className="hidden sm:flex items-center gap-3 absolute bottom-5 left-5 z-10 px-4 py-2.5 rounded-2xl bg-[#09090B]/90 backdrop-blur-md border border-[#D4AF37]/35 shadow-lg">
                <span className="material-symbols-outlined text-[#E5C158] text-[18px]">
                  verified
                </span>
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F4F0]">
                  {storeSettings.storeName} · Swat Valley
                </span>
              </div>
            </div>

            <div className="relative z-10 min-w-0 p-8 sm:p-10 lg:p-14 flex flex-col justify-center bg-[#FFFFFF] space-y-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#AA7C11]">
                {ourStory.eyebrow || DEFAULT_OUR_STORY.eyebrow}
              </p>

              <h2 className="font-serif text-[32px] sm:text-[40px] font-semibold text-[#09090B] leading-[1.14] text-balance">
                {ourStory.heading || DEFAULT_OUR_STORY.heading}
              </h2>

              {ourStory.paragraph1 && (
                <p className="text-[15px] text-[#5A5D64] leading-relaxed whitespace-pre-line">
                  {ourStory.paragraph1}
                </p>
              )}

              {ourStory.paragraph2 && (
                <p className="text-[15px] text-[#5A5D64] leading-relaxed whitespace-pre-line">
                  {ourStory.paragraph2}
                </p>
              )}

              {ourStory.quote?.trim() && (
                <blockquote className="border-l-2 border-[#D4AF37] pl-4 py-1 italic font-serif text-[19px] text-[#09090B] leading-snug">
                  &ldquo;{ourStory.quote.trim()}&rdquo;
                </blockquote>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('#/about')}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#09090B] hover:bg-[#1E222A] text-[#F6F4F0] font-sans text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Read Full Story</span>
                  <span className="material-symbols-outlined text-[17px] text-[#E5C158]">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PATRONS ACROSS SWAT & PAKISTAN SECTION */}
      <PatronsReviewsSection reviews={reviews} websiteImages={websiteImages} />
    </div>
  );
};
