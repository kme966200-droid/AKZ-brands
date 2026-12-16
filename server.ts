import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  clearSecurityLogsInSupabase,
  deleteProductFromSupabase,
  deleteReviewFromSupabase,
  fetchAdminProductsFromSupabase,
  fetchAllReviewsFromSupabase,
  fetchCustomersFromSupabase,
  fetchOrdersFromSupabase,
  fetchPublicCatalogFromSupabase,
  fetchSecurityLogsFromSupabase,
  getLastSupabaseError,
  getSupabaseDiagnostics,
  insertSecurityLogToSupabase,
  isSupabaseOrderFallbackConfigured,
  isSupabaseReadConfigured,
  isSupabaseWriteConfigured,
  replaceAllProductsInSupabase,
  syncLocalStoreToSupabase,
  trackOrderPublicInSupabase,
  upsertCategoriesToSupabase,
  upsertCustomerToSupabase,
  upsertOrderToSupabase,
  upsertProductToSupabase,
  upsertReviewToSupabase,
  upsertStoreSettingsToSupabase,
  upsertWebsiteContentToSupabase,
} from './server/supabaseStore.ts';

dotenv.config();

/**
 * Single Authorized Owner Email for AKZ Perfumes Admin Dashboard.
 * Public sign-ups, registration, and secondary admin accounts are permanently disabled.
 */
export const AUTHORIZED_ADMIN_EMAIL = 'kme966200@gmail.com';

interface AdminRecord {
  username: string;
  passwordHash: string;
  salt: string;
  twoFactorEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SessionPayload {
  jti: string;
  username: string;
  exp: number;
}

interface CustomerSessionPayload {
  jti: string;
  customerId: string;
  role: 'customer';
  exp: number;
}

interface CustomerAuthRecord {
  id: string;
  fullName: string;
  phone: string;
  phoneDigits: string;
  email: string;
  city: string;
  address: string;
  registeredAt: string;
  passwordHash: string;
  salt: string;
}

interface SanitizedCustomerRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  registeredAt: string;
  totalOrders: number;
  totalSpent: number;
}

interface PendingTwoFactorChallenge {
  challengeId: string;
  email: string;
  codeHash: string;
  exp: number;
  attempts: number;
}

interface PendingPasswordReset {
  email: string;
  codeHash: string;
  exp: number;
  attempts: number;
}

interface LockoutTrackerEntry {
  failedCount: number;
  lockedUntil: number;
}

type SecurityRejectionReason =
  | 'Unauthorized Email'
  | 'Incorrect Password'
  | 'Invalid Verification Code'
  | 'Rate Limit Lockout';

interface SecurityLogEntry {
  id: string;
  timestampIso: string;
  timestampPkt: string;
  attemptedEmail: string;
  reason: SecurityRejectionReason;
  deviceInfo: string;
  ipAddress: string;
  emailAlertSent: boolean;
  emailProvider: 'resend' | 'emailjs' | 'none';
}

interface HeroSlideRecord {
  id: string;
  imageUrl: string;
  headline?: string;
  subtext?: string;
  active: boolean;
}

interface GalleryPhotoRecord {
  id: string;
  imageUrl: string;
  caption: string;
  visible: boolean;
  createdAt: string;
}

type PatronsOverlayMode = 'light-veil' | 'dark-obsidian';

interface OurStoryRecord {
  eyebrow: string;
  heading: string;
  paragraph1: string;
  paragraph2: string;
  quote: string;
  imageUrl: string;
}

interface WebsiteImagesRecord {
  heroBannerUrl: string;
  heroSlides: HeroSlideRecord[];
  shopBannerUrl: string;
  promoGiftBannerUrl: string;
  categoryOudUrl: string;
  categoryFreshUrl: string;
  categoryAttarsUrl: string;
  categoryGiftSetsUrl: string;
  aboutStoryUrl: string;
  aboutCraftUrl: string;
  contactBoutiqueUrl: string;
  galleryPhotos: GalleryPhotoRecord[];
  patronsEyebrow: string;
  patronsHeading: string;
  patronsBgImageUrl: string;
  patronsBgOverlayMode: PatronsOverlayMode;
  patronsBgOpacity: number;
  ourStory: OurStoryRecord;
}

interface BrandReviewRecord {
  id: string;
  customerName: string;
  location: string;
  rating: number;
  perfumePurchased: string;
  quote: string;
  avatarUrl?: string;
  verifiedBuyer: boolean;
  visible: boolean;
  createdAt: string;
}

interface StoreCategoryRecord {
  id: string;
  name: string;
  tagline: string;
  image: string;
}

interface StoreDatabase {
  products: Record<string, unknown>[];
  categories: StoreCategoryRecord[];
  orders: Record<string, unknown>[];
  storeSettings: Record<string, unknown>;
  websiteImages: WebsiteImagesRecord;
  reviews: BrandReviewRecord[];
  securityLogs: SecurityLogEntry[];
  twoFactorEnabled?: boolean;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const ADMIN_DB_PATH = path.resolve(DATA_DIR, 'admin-db.json');
const STORE_DB_PATH = path.resolve(DATA_DIR, 'store-db.json');
const CUSTOMERS_AUTH_DB_PATH = path.resolve(DATA_DIR, 'customers-auth.json');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const CUSTOMER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CODE_ATTEMPTS = 5;
const MAX_FAILED_ATTEMPTS = 5; // 5 consecutive failures -> 60s lockout
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const BRAND_LOGO_URL =
  '/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp';
const SHOP_BANNER_DEFAULT_URL =
  '/assets/images/shop_collection_banner_1796199042773.jpg';
const PROMO_GIFT_BANNER_DEFAULT_URL =
  '/assets/images/promo_gift_sets_banner_1796199042907.jpg';
const CATEGORY_GIFT_SETS_DEFAULT_URL =
  '/assets/images/category_gift_sets_1796199042700.jpg';
const ABOUT_CRAFT_DEFAULT_URL =
  '/assets/images/about_secondary_craft_1796199042245.jpg';
const CONTACT_BOUTIQUE_DEFAULT_URL =
  '/assets/images/contact_swat_boutique_1796199042379.jpg';
const LOOKBOOK_UNBOXING_DEFAULT_URL =
  '/assets/images/lookbook_unboxing_showcase_1796199042749.jpg';

const DEFAULT_HERO_SLIDES: HeroSlideRecord[] = [
  {
    id: 'hero-slide-1',
    imageUrl: BRAND_LOGO_URL,
    headline: 'Official Swat Atelier Emblem',
    subtext: 'Crafted in Swat • 100% Pure Cold-Macerated Oils',
    active: true,
  },
  {
    id: 'hero-slide-2',
    imageUrl: SHOP_BANNER_DEFAULT_URL,
    headline: 'Mountain Oud & Alpine Botanicals',
    subtext: '90-Day rested extraits calibrated for timeless projection.',
    active: false,
  },
  {
    id: 'hero-slide-3',
    imageUrl: PROMO_GIFT_BANNER_DEFAULT_URL,
    headline: 'Royal Eid & Wedding Coffrets',
    subtext: 'Velvet and gold-sealed presentation sets ready for gifting.',
    active: false,
  },
];

const DEFAULT_GALLERY_PHOTOS: GalleryPhotoRecord[] = [
  {
    id: 'gal-01',
    imageUrl: LOOKBOOK_UNBOXING_DEFAULT_URL,
    caption: 'Wax-sealed matte black coffret unboxing with cedar botanicals',
    visible: true,
    createdAt: '2026-01-10T10:00:00.000Z',
  },
  {
    id: 'gal-02',
    imageUrl: ABOUT_CRAFT_DEFAULT_URL,
    caption: 'Raw aged agarwood, Kashmiri red saffron & green cardamom pods',
    visible: true,
    createdAt: '2026-01-12T10:00:00.000Z',
  },
  {
    id: 'gal-03',
    imageUrl: CONTACT_BOUTIQUE_DEFAULT_URL,
    caption: 'Inside our Main Bazaar, Mingora consultation bar in Swat Valley',
    visible: true,
    createdAt: '2026-01-14T10:00:00.000Z',
  },
  {
    id: 'gal-04',
    imageUrl: PROMO_GIFT_BANNER_DEFAULT_URL,
    caption: 'Bespoke velvet three-bottle Eid & Wedding presentation coffret',
    visible: true,
    createdAt: '2026-01-16T10:00:00.000Z',
  },
];

const DEFAULT_PATRONS_EYEBROW = 'Patrons Across Swat & Pakistan';
const DEFAULT_PATRONS_HEADING = 'Words from Our Patrons';
const DEFAULT_OUR_STORY_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAdRU9ovTxKh4pMiFPqdK9N-B_aMPZq4R_Md9PSxOGw3qTeMw_5fm5rsE54ePnPfPUjlX873ep2jf-HFqWyN1jFUM-bYwj05bljbNvMVNltPui9XAq4P8lNsFIS9Unmi5_KOOhOHSLErj2FNAc-kTSKiA8oBNpPEgzWYZlY-sdGCp2QCiyqTTw6lhVQ8rz4PDJb6EmoZM8lzLISD9kDd9iaIh3t3L8Y4_1SmDnCt7g';

const DEFAULT_OUR_STORY: OurStoryRecord = {
  eyebrow: 'OUR STORY',
  heading: 'Crafted in the Heart of Swat Valley',
  paragraph1:
    'AKZ Perfumes was born from an unyielding obsession with high-grade natural aromatics, aging oud wood, and wild mountain botanicals. Founded in the historic heart of Swat, our formulations are composed to endure both cold alpine currents and warm valley afternoons across Pakistan.',
  paragraph2:
    'From harvesting high-altitude conifer resin to cold-resting our extraits for 90 days in darkened vessels in Mingora, every bottle honours both timeless eastern attar traditions and modern haute parfumerie.',
  quote:
    'Pure botanical extraits, cold-rested in Swat Valley for timeless longevity.',
  imageUrl: DEFAULT_OUR_STORY_IMAGE_URL,
};

const DEFAULT_WEBSITE_IMAGES: WebsiteImagesRecord = {
  heroBannerUrl: BRAND_LOGO_URL,
  heroSlides: DEFAULT_HERO_SLIDES,
  shopBannerUrl: SHOP_BANNER_DEFAULT_URL,
  promoGiftBannerUrl: PROMO_GIFT_BANNER_DEFAULT_URL,
  categoryOudUrl:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCtDbJzs1scDSdlafsbIBtylfRBM1ubVHsg-Rl4nlrWUMubnuFx4E0cp3R_wwO1QOlbTj1urntcUKcc7BmYr9wsGTypYhM2f0gvQ0VcpduBYTgFqg24qCnJ98o838v3yaUoVHR4b4yDPBgytqVJcN8FFiCnol2D4RjaAUdvO7xrrxiQaWDQk1ru-R9UW5C73DIof_CdisbQ6oq3wixpa7OKiF2nXwbjfH_spgEwgiY',
  categoryFreshUrl:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuC9J7c2DozkrpdVIw3sLVEqR983M-457xPxFTrwKkkp236ewaUhDEHyyt-6xt9TVnT1LpEvghb3Vlo7pCJ1IY3p-nTJ8kdmokbZ8tUyUfwm9pl9v-eCSwbF8VXw3wYGhZyoG6eyPVJ2hZWVXuANvZYZKWysgFNdUBJlJm54iXcL_70UZmmA_RayTIeF8iAYAznf6SlzmWkDXqxiOgjt0m5b5CO_UFb48_xnS7-xlmk',
  categoryAttarsUrl:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuATeWxDNXaR1heL-aE8qV5I0S0nJhT9aO6ggj__p2NfTX4G5bZY-TPz4JwDuxNgdyPArbNyNkRNV6OFT_8lTBWT0r87B5LDwut02j7LVcLP_7_Z8iB0fUvK6DSISDKwkdkcmWYDAD8bLC3_ZllDcMbJbe-lCzi9EAZkfYUKV4HIE3RNtRoVxq0r8Qp5NzQu231Ji5P_0IzKl0Nai1nUMh9KjyZFpg7Csexy15KrjM8',
  categoryGiftSetsUrl: CATEGORY_GIFT_SETS_DEFAULT_URL,
  aboutStoryUrl: DEFAULT_OUR_STORY_IMAGE_URL,
  aboutCraftUrl: ABOUT_CRAFT_DEFAULT_URL,
  contactBoutiqueUrl: CONTACT_BOUTIQUE_DEFAULT_URL,
  galleryPhotos: DEFAULT_GALLERY_PHOTOS,
  patronsEyebrow: DEFAULT_PATRONS_EYEBROW,
  patronsHeading: DEFAULT_PATRONS_HEADING,
  patronsBgImageUrl: '',
  patronsBgOverlayMode: 'light-veil',
  patronsBgOpacity: 85,
  ourStory: DEFAULT_OUR_STORY,
};

const DEFAULT_CATEGORIES: StoreCategoryRecord[] = [
  {
    id: 'cat-oud',
    name: 'Oriental & Oud',
    tagline: 'Deep, Resinous & Royal',
    image: DEFAULT_WEBSITE_IMAGES.categoryOudUrl,
  },
  {
    id: 'cat-fresh',
    name: 'Fresh & Woody',
    tagline: 'Crisp, Alpine & Invigorating',
    image: DEFAULT_WEBSITE_IMAGES.categoryFreshUrl,
  },
  {
    id: 'cat-attars',
    name: 'Attars',
    tagline: 'Pure & Concentrated Oils',
    image: DEFAULT_WEBSITE_IMAGES.categoryAttarsUrl,
  },
  {
    id: 'cat-gift-sets',
    name: 'Gift Sets',
    tagline: 'Wedding & Eid Coffrets',
    image: DEFAULT_WEBSITE_IMAGES.categoryGiftSetsUrl,
  },
];

const DEFAULT_BRAND_REVIEWS: BrandReviewRecord[] = [
  {
    id: 'rev-01',
    customerName: 'Tariq Khan',
    location: 'Mingora, Swat',
    rating: 5,
    perfumePurchased: 'Swat Emerald Oud',
    quote:
      'The longevity of Swat Emerald Oud is unreal. Sprayed it at 8 AM in Mingora and could still smell the sweet cedar and oud during dinner. Easily rivals niche French perfumery at a third of the price.',
    avatarUrl: '',
    verifiedBuyer: true,
    visible: true,
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'rev-02',
    customerName: 'Dr. Ayesha Noor',
    location: 'Saidu Sharif',
    rating: 5,
    perfumePurchased: 'Kalam Mist',
    quote:
      'Cash on delivery arrived the very next day in Saidu Sharif. The packaging with wax seal and magnetic box feels like an ultra-luxury international brand. Kalam Mist is my new signature scent.',
    avatarUrl: '',
    verifiedBuyer: true,
    visible: true,
    createdAt: '2026-01-22T14:30:00.000Z',
  },
  {
    id: 'rev-03',
    customerName: 'Hamza Yousafzai',
    location: 'Madyan / Islamabad',
    rating: 5,
    perfumePurchased: 'Royal Amber Swat',
    quote:
      'Being an attar collector, Royal Amber Swat blew me away. No alcohol burn, pure velvety sandalwood with saffron. Outstanding craft from our own valley.',
    avatarUrl: '',
    verifiedBuyer: true,
    visible: true,
    createdAt: '2026-02-02T16:45:00.000Z',
  },
];

const DEFAULT_WHATSAPP_MESSAGE = [
  'Assalam-o-Alaikum Syed Hamza!',
  'This fragrance is a reminder that you are always in my thoughts and prayers. May it bring you joy, confidence, and blessings wherever you go. Wear it and remember how much you are loved.',
  'Warmest regards.',
].join('\n');

const DEFAULT_STORE_SETTINGS: Record<string, unknown> = {
  storeName: 'AKZ PERFUMES',
  brandTagline: 'Elegance in Every Drop',
  brandLogoUrl: BRAND_LOGO_URL,
  whatsappNumber: '923001234567',
  defaultWhatsappMessage: DEFAULT_WHATSAPP_MESSAGE,
  sameAsWhatsapp: true,
  callNumber: '923001234567',
  email: 'orders@akzperfumes.pk',
  address: 'Main Bazaar, Mingora, Swat, KPK',
  businessHours: 'Mon – Sat: 10:00 AM – 9:00 PM',
  announcementText:
    'Free Cash on Delivery across Swat Valley (Mingora, Saidu Sharif, Bahrain & Kalam) | Nationwide Shipping Available',
  swatDeliveryFee: 0,
  nationwideShippingFee: 250,
  freeShippingThreshold: 0,
  defaultProductCostPercent: 55,
  autoCourierDeductionNationwide: 250,
  instagramUrl: 'https://instagram.com/akzperfumes',
  facebookUrl: 'https://facebook.com/akzperfumes',
  tiktokUrl: '',
  googleMapsUrl: 'https://maps.google.com/?q=Mingora,Swat,KPK',
};

const DEFAULT_PRODUCTS: Record<string, unknown>[] = [
  {
    id: 'akz-01',
    name: 'Swat Emerald Oud',
    category: 'Oriental & Oud',
    shortNotes: 'Agarwood • Pine Resin • Bergamot',
    notes: {
      top: ['Calabrian Bergamot', 'Crushed Swat Pine Needle', 'Cardamom'],
      heart: ['Wild Himalayan Pine Resin', 'Damask Rose', 'Cedarwood'],
      base: ['Aged Assam Agarwood (Oud)', 'Oakmoss', 'Golden Amber'],
    },
    badge: 'Best Seller',
    badgeVariant: 'gold',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuA3iCxRG79S5rD91rvgr6YOhxeBTxTx1pMEUNHy940k1nghq2Qr2Jmlw1_1FYYO25llKi_ri8QRNP8bvyGcHeGvnPmpR03vHnbMgshLpFQ9A8KSKn_qtXjjb8ZYKNutV2QN6H1XmW9YtSx6ewSozA8yloL7CwqxteHZNOwBbqMFFWD_WgnwF0gGt2cF2zte2l2JZNAaKuN9NYswsvVa9kOO1eV6V-goBDqTfIUcia8',
    imageAlt:
      'Square luxury perfume flacon labeled Swat Emerald Oud filled with dark golden-green fragrant extrait.',
    rating: 4.9,
    reviewCount: 128,
    longevity: '14+ Hours',
    longevityScore: 95,
    concentration: '32% Extrait de Parfum',
    description:
      'Our flagship tribute to the emerald conifer ridges of Swat. Opens with crisp mountain bergamot and crushed pine needles before settling into a velvety, 90-day cold-macerated agarwood and resinous cedar trail.',
    variants: [
      { ml: '10ml', price: 1150, costPrice: 550, inStock: true },
      { ml: '30ml', price: 2800, costPrice: 1450, inStock: true },
      { ml: '50ml', price: 4200, costPrice: 2200, inStock: true },
      { ml: '100ml', price: 7400, costPrice: 3850, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-02',
    name: 'Kalam Mist',
    category: 'Fresh & Woody',
    shortNotes: 'Crisp Cedar • Juniper • White Musk',
    notes: {
      top: ['Zesty Lemon Peel', 'Alpine Juniper Berry', 'River Mint'],
      heart: ['Himalayan White Cedar', 'Dewy Violet Leaf', 'Neroli'],
      base: ['Clean White Musk', 'Haitian Vetiver', 'Driftwood'],
    },
    badge: 'New',
    badgeVariant: 'sage',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCRtOdDpO9uc8EiZLATc_St__RvQoqNYZBxH-wPaS5QHkEiJFqI7--VI8TyTJR7FaH_J3iabU95QvLbHcCjKdjWFo4t7qOqb1dO2Nt2JcnlwxzV5NoN8vyyeJxDpvA3LPhtvgZP1eFNOsMMs2SxdKFlTyu977p9vxThnC77npgdHLka5XDoaeTIPLK-0tTCQXnqQsVfzp0aySyDNLFJ0A00hqItiYa2iiTG6GuNEsM',
    imageAlt:
      'Crystal-clear glass perfume bottle titled Kalam Mist beside cool turquoise alpine river waters.',
    rating: 4.8,
    reviewCount: 94,
    longevity: '10–12 Hours',
    longevityScore: 84,
    concentration: '28% Extrait de Parfum',
    description:
      'Bottled at dawn beside the glacial waters of Kalam. Crisp citrus and wild juniper evoke cold mountain spray, balanced effortlessly by smooth white cedar and lingering river vetiver.',
    variants: [
      { ml: '10ml', price: 950, costPrice: 450, inStock: true },
      { ml: '30ml', price: 2450, costPrice: 1250, inStock: true },
      { ml: '50ml', price: 3800, costPrice: 1950, inStock: true },
      { ml: '100ml', price: 6600, costPrice: 3450, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-03',
    name: 'Malam Jabba Noir',
    category: 'Oriental & Oud',
    shortNotes: 'Smoky Vetiver • Black Leather • Amber',
    notes: {
      top: ['Black Peppercorn', 'Saffron Thread', 'Bitter Citrus'],
      heart: ['Smoky Vetiver', 'Black Mountain Leather', 'Incense'],
      base: ['Dark Ambergris', 'Charred Oud', 'Labdanum'],
    },
    badge: 'Oud Special',
    badgeVariant: 'forest',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCkiLwIXC-GQXwPEvBc7V1VaI-HvCXc64mt8TDc03e1Vq-gAVVvei35uFNhkq3WF1jmz3hPgIL7Kzpis0oPZSti-8jfG8rvVgWCwB0sJqp2jnvqlkJecPY_1Cn0v7mntLeJ3qmqmr6SNFaH5NW-hEnW_nlXFZ6WMWVUW1f2TyUsckNTMSp8lYBgENh-xKshgAyKPhEdT0S4WLO1kQ5ek3tghNS9n6MtUDmR7ePOpoA',
    imageAlt:
      'Dark obsidian glass perfume flacon titled Malam Jabba Noir resting on charred aged wood.',
    rating: 5.0,
    reviewCount: 76,
    longevity: '16+ Hours',
    longevityScore: 98,
    concentration: '35% Extrait de Parfum',
    description:
      'Formulated for crisp winter evenings at high altitude. Deep smoky vetiver and supple black leather wrap around rich ambergris and charred agarwood for an unforgettable nocturnal presence.',
    variants: [
      { ml: '10ml', price: 1250, costPrice: 600, inStock: true },
      { ml: '30ml', price: 3000, costPrice: 1550, inStock: true },
      { ml: '50ml', price: 4500, costPrice: 2350, inStock: true },
      { ml: '100ml', price: 7900, costPrice: 4100, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-04',
    name: 'Royal Amber Swat',
    category: 'Attars',
    shortNotes: 'Warm Tonka • Saffron • Sandalwood',
    notes: {
      top: ['Kashmiri Red Saffron', 'Sweet Mandarin', 'Nutmeg'],
      heart: ['Mysore Sandalwood', 'Turkish Rose Oil', 'Myrrh'],
      base: ['Roasted Tonka Bean', 'Aged Resin Amber', 'Pure Musk'],
    },
    badge: 'Artisanal Attar',
    badgeVariant: 'amber',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuB-eB1PQFH0lduj8kF-oOGMTKQ645T0ExrK39XZkuzesHVkVFwdOGqKwklErcmL-4mfTvf4p5W2YnuJVoknMnziUcGEm04K82tig9YmunrRr54ZsDNnMRzQlpreqQ990NNEsV7a3sAeV04zkLvOESBUolXYvnzebTaT76THizysL7qHtPX9ui-LgeknuDK-HvRdKboOtPNWAjCPJoISKCcZpReVsN2NfQIUc6kaLJ0',
    imageAlt:
      'Traditional cut crystal attar flacon named Royal Amber Swat surrounded by sandalwood and saffron.',
    rating: 4.9,
    reviewCount: 112,
    longevity: '18+ Hours',
    longevityScore: 99,
    concentration: '100% Alcohol-Free Pure Oil',
    description:
      'Slowly hydro-distilled in traditional copper degs without a single drop of alcohol. Luminous saffron threads melt into creamy sandalwood and roasted tonka for intimate, all-day radiance.',
    variants: [
      { ml: '10ml', price: 900, costPrice: 420, inStock: true },
      { ml: '25ml', price: 1950, costPrice: 950, inStock: true },
      { ml: '50ml', price: 3200, costPrice: 1650, inStock: true },
      { ml: '100ml', price: 5400, costPrice: 2800, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-05',
    name: 'Ushu Cedar & Citrus',
    category: 'Fresh & Woody',
    shortNotes: 'Bergamot • Deodar Cedar • Vetiver',
    notes: {
      top: ['Green Bergamot', 'Grapefruit Zest', 'Pink Pepper'],
      heart: ['Ushu Deodar Cedar', 'Wild Thyme', 'Clary Sage'],
      base: ['Earthy Vetiver', 'Ambroxan', 'White Cedarwood'],
    },
    badge: 'New',
    badgeVariant: 'sage',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuC9J7c2DozkrpdVIw3sLVEqR983M-457xPxFTrwKkkp236ewaUhDEHyyt-6xt9TVnT1LpEvghb3Vlo7pCJ1IY3p-nTJ8kdmokbZ8tUyUfwm9pl9v-eCSwbF8VXw3wYGhZyoG6eyPVJ2hZWVXuANvZYZKWysgFNdUBJlJm54iXcL_70UZmmA_RayTIeF8iAYAznf6SlzmWkDXqxiOgjt0m5b5CO_UFb48_xnS7-xlmk',
    imageAlt: 'Refreshing citrus and alpine cedar scent inspired by Ushu Valley.',
    rating: 4.7,
    reviewCount: 64,
    longevity: '10+ Hours',
    longevityScore: 82,
    concentration: '26% Extrait de Parfum',
    description:
      'Sparkling green citrus meets towering Ushu deodar cedars. Designed for effortless daytime elegance from office mornings in Mingora to sunlit drives through the valley.',
    variants: [
      { ml: '10ml', price: 850, costPrice: 400, inStock: true },
      { ml: '30ml', price: 2200, costPrice: 1100, inStock: true },
      { ml: '50ml', price: 3500, costPrice: 1800, inStock: true },
      { ml: '100ml', price: 5800, costPrice: 3000, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-06',
    name: 'Shahi Musk & Rose Attar',
    category: 'Attars',
    shortNotes: 'Damask Rose • White Musk • Oud',
    notes: {
      top: ['Dewy Taif Rose', 'Sweet Violet', 'Saffron'],
      heart: ['Velvet Damask Rose', 'Orris Butter', 'Jasmine'],
      base: ['Royal White Musk', 'Soft Hindi Oud', 'Benzoin'],
    },
    badge: 'Best Seller',
    badgeVariant: 'gold',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuATeWxDNXaR1heL-aE8qV5I0S0nJhT9aO6ggj__p2NfTX4G5bZY-TPz4JwDuxNgdyPArbNyNkRNV6OFT_8lTBWT0r87B5LDwut02j7LVcLP_7_Z8iB0fUvK6DSISDKwkdkcmWYDAD8bLC3_ZllDcMbJbe-lCzi9EAZkfYUKV4HIE3RNtRoVxq0r8Qp5NzQu231Ji5P_0IzKl0Nai1nUMh9KjyZFpg7Csexy15KrjM8',
    imageAlt:
      'Pure concentrated rose and white musk attar crafted in copper stills.',
    rating: 4.9,
    reviewCount: 83,
    longevity: '16+ Hours',
    longevityScore: 94,
    concentration: '100% Pure Concentrated Attar',
    description:
      'Hand-picked morning rose petals co-distilled over a pure white musk and aged sandalwood base. Alcohol-free, serene, and remarkably persistent on skin and fabric.',
    variants: [
      { ml: '10ml', price: 950, costPrice: 450, inStock: true },
      { ml: '25ml', price: 2100, costPrice: 1050, inStock: true },
      { ml: '50ml', price: 3600, costPrice: 1850, inStock: true },
      { ml: '100ml', price: 6200, costPrice: 3200, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-07',
    name: 'Fizagat Amber Reserve',
    category: 'Oriental & Oud',
    shortNotes: 'Golden Amber • Cardamom • Smoked Oud',
    notes: {
      top: ['Green Cardamom', 'Cinnamon Bark', 'Blood Orange'],
      heart: ['Golden Amber', 'Roasted Frankincense', 'Patchouli'],
      base: ['Smoked Agarwood', 'Madagascar Vanilla', 'Sandalwood'],
    },
    badge: 'Oud Special',
    badgeVariant: 'forest',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuA2bq_75wbOe6CCrqKd1yFDS8rOQK8i5mHyzwEC-sQ6mQovAkhk2fXTK392-fZow3jTcDiW7KIgWWQVYG6gyDHdThNpEnbd-YoYTMUYVONUFzYFd-H5PoNTWPV58nnLRDpLibGsMouUMOqroZfCE-BdFLfaabfAvKQCmaFR5AJJqNNAQ0_FmZGWs6v56JTmPp-kEA53LU9lxgqpUSRu-IJAOFD7_8La88q3-QeITGE',
    imageAlt:
      'Fizagat Amber Reserve luxury perfume flacon in golden mountain light.',
    rating: 4.8,
    reviewCount: 59,
    longevity: '14+ Hours',
    longevityScore: 92,
    concentration: '30% Extrait de Parfum',
    description:
      'Warm spiced cardamom and molten golden amber layered over smoky agarwood. Capped at 250 numbered flacons per harvest maceration.',
    variants: [
      { ml: '10ml', price: 1100, costPrice: 520, inStock: true },
      { ml: '30ml', price: 2650, costPrice: 1350, inStock: true },
      { ml: '50ml', price: 4100, costPrice: 2150, inStock: true },
      { ml: '100ml', price: 7100, costPrice: 3700, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
  {
    id: 'akz-08',
    name: 'Swat Heritage Discovery Box',
    category: 'Gift Sets',
    shortNotes: 'Oud • Fresh Citrus • Royal Amber Trio',
    notes: {
      top: ['Bergamot', 'Pine Needle', 'Kashmiri Saffron'],
      heart: ['Cedarwood', 'Juniper Berry', 'Damask Rose'],
      base: ['Agarwood', 'White Musk', 'Sandalwood Amber'],
    },
    badge: 'Best Seller',
    badgeVariant: 'gold',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCtDbJzs1scDSdlafsbIBtylfRBM1ubVHsg-Rl4nlrWUMubnuFx4E0cp3R_wwO1QOlbTj1urntcUKcc7BmYr9wsGTypYhM2f0gvQ0VcpduBYTgFqg24qCnJ98o838v3yaUoVHR4b4yDPBgytqVJcN8FFiCnol2D4RjaAUdvO7xrrxiQaWDQk1ru-R9UW5C73DIof_CdisbQ6oq3wixpa7OKiF2nXwbjfH_spgEwgiY',
    imageAlt:
      'Swat Heritage Discovery Box luxury gift presentation with forest pine backdrop.',
    rating: 5.0,
    reviewCount: 47,
    longevity: '12–18 Hours',
    longevityScore: 96,
    concentration: 'Curated Extrait & Attar Collector Set',
    description:
      'Presented in a magnetic forest-green coffret sealed with brushed gold crest. Pairs Swat Emerald Oud, Kalam Mist, and Royal Amber Swat for gifting or personal exploration.',
    variants: [
      { ml: '30ml', price: 4200, costPrice: 2100, inStock: true },
      { ml: '50ml', price: 6500, costPrice: 3350, inStock: true },
      { ml: '100ml', price: 10800, costPrice: 5600, inStock: true },
    ],
    defaultSize: '50ml',
    inStock: true,
  },
];

// Server signing secret: reads env var or persisted data/.session-secret fallback
const SESSION_SECRET_PATH = path.resolve(DATA_DIR, '.session-secret');
function loadOrCreateSessionSecret(): string {
  const fromEnv = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(SESSION_SECRET_PATH)) {
      const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_PATH, generated, {
      encoding: 'utf8',
      mode: 0o600,
    });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();
const CUSTOMER_SESSION_SECRET = crypto
  .createHmac('sha256', SESSION_SECRET)
  .update('akz-customer-session-domain-v1')
  .digest('hex');

// Active server-side registries
const activeSessions = new Map<string, SessionPayload>();
const activeCustomerSessions = new Map<string, CustomerSessionPayload>();
const revokedCustomerTokenIds = new Set<string>();
const failedLoginTracker = new Map<string, LockoutTrackerEntry>();
const failedCustomerLoginTracker = new Map<string, LockoutTrackerEntry>();
const pendingTwoFactorChallenges = new Map<string, PendingTwoFactorChallenge>();
const pendingPasswordResets = new Map<string, PendingPasswordReset>();

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function getEnvAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || AUTHORIZED_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
}

function getEffectiveAuthorizedEmail(): string {
  return getEnvAdminEmail();
}

function isValidEmailAddress(email: string): boolean {
  return (
    typeof email === 'string' &&
    email.length >= 5 &&
    email.length <= 160 &&
    EMAIL_REGEX.test(email)
  );
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAdminRecord(): AdminRecord | null {
  try {
    if (!fs.existsSync(ADMIN_DB_PATH)) {
      return null;
    }
    const raw = fs.readFileSync(ADMIN_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminRecord>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      typeof parsed.salt === 'string' &&
      parsed.username.trim().length > 0 &&
      parsed.passwordHash.length > 0 &&
      parsed.salt.length > 0
    ) {
      return {
        username: parsed.username.trim().toLowerCase(),
        passwordHash: parsed.passwordHash,
        salt: parsed.salt,
        createdAt: parsed.createdAt || new Date().toISOString(),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeAdminRecord(record: AdminRecord): void {
  ensureDataDir();
  const tempPath = path.resolve(
    DATA_DIR,
    `.admin-db.${process.pid}.${Date.now()}.tmp`
  );
  fs.writeFileSync(tempPath, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tempPath, ADMIN_DB_PATH);
}

function sanitizeStoreSettings(
  raw: Record<string, unknown> | null | undefined,
  fallback: Record<string, unknown> = DEFAULT_STORE_SETTINGS
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const pickStr = (key: string, allowEmpty = false): string => {
    const val = raw[key];
    const def = String(fallback[key] ?? '');
    if (typeof val !== 'string') return def;
    const trimmed = val.trim();
    return allowEmpty ? trimmed : trimmed || def;
  };
  const pickNum = (key: string): number => {
    const val = raw[key];
    const def = Number(fallback[key] ?? 0);
    return typeof val === 'number' && Number.isFinite(val) && val >= 0
      ? Math.round(val)
      : def;
  };

  const pickPct = (key: string): number => {
    const val = raw[key];
    const def = Number(fallback[key] ?? 55);
    return typeof val === 'number' &&
      Number.isFinite(val) &&
      val >= 0 &&
      val <= 100
      ? Math.round(val)
      : def;
  };

  return {
    storeName: pickStr('storeName').slice(0, 80),
    brandTagline: pickStr('brandTagline').slice(0, 140),
    brandLogoUrl: pickStr('brandLogoUrl'),
    whatsappNumber: pickStr('whatsappNumber'),
    defaultWhatsappMessage: pickStr('defaultWhatsappMessage').slice(0, 1000),
    sameAsWhatsapp:
      typeof raw.sameAsWhatsapp === 'boolean'
        ? raw.sameAsWhatsapp
        : Boolean(fallback.sameAsWhatsapp),
    callNumber: pickStr('callNumber', true),
    email: pickStr('email', true),
    address: pickStr('address', true),
    businessHours: pickStr('businessHours', true),
    announcementText: pickStr('announcementText'),
    swatDeliveryFee: pickNum('swatDeliveryFee'),
    nationwideShippingFee: pickNum('nationwideShippingFee'),
    freeShippingThreshold: pickNum('freeShippingThreshold'),
    defaultProductCostPercent: pickPct('defaultProductCostPercent'),
    autoCourierDeductionNationwide: pickNum('autoCourierDeductionNationwide'),
    instagramUrl: pickStr('instagramUrl', true),
    facebookUrl: pickStr('facebookUrl', true),
    tiktokUrl: pickStr('tiktokUrl', true),
    googleMapsUrl: pickStr('googleMapsUrl', true),
  };
}

function sanitizeImageUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 2000);
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed.slice(0, 500);
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed.slice(0, 2_500_000);
  }
  return fallback;
}

function sanitizeHeroSlides(
  rawSlides: unknown,
  fallbackSlides: HeroSlideRecord[],
  legacyHeroBannerUrl?: unknown
): HeroSlideRecord[] {
  const source = Array.isArray(rawSlides) ? rawSlides.slice(0, 3) : [];
  if (source.length === 0) {
    const heroUrl = sanitizeImageUrl(
      legacyHeroBannerUrl,
      fallbackSlides[0]?.imageUrl || BRAND_LOGO_URL
    );
    return fallbackSlides.map((slide, idx) =>
      idx === 0 ? { ...slide, imageUrl: heroUrl, active: true } : { ...slide }
    );
  }

  const normalized: HeroSlideRecord[] = [];
  for (let i = 0; i < 3; i += 1) {
    const item = source[i] as Record<string, unknown> | undefined;
    const def = fallbackSlides[i] || {
      id: `hero-slide-${i + 1}`,
      imageUrl: BRAND_LOGO_URL,
      headline: '',
      subtext: '',
      active: i === 0,
    };
    if (!item || typeof item !== 'object') {
      normalized.push({ ...def });
      continue;
    }
    normalized.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 48)
          : def.id,
      imageUrl: sanitizeImageUrl(item.imageUrl, def.imageUrl),
      headline:
        typeof item.headline === 'string'
          ? item.headline.trim().slice(0, 120)
          : def.headline || '',
      subtext:
        typeof item.subtext === 'string'
          ? item.subtext.trim().slice(0, 240)
          : def.subtext || '',
      active: item.active !== undefined ? Boolean(item.active) : def.active,
    });
  }

  // Ensure at least one hero slide stays active
  if (!normalized.some((s) => s.active)) {
    normalized[0].active = true;
  }
  return normalized;
}

function sanitizeGalleryPhotos(
  rawGallery: unknown,
  fallbackGallery: GalleryPhotoRecord[]
): GalleryPhotoRecord[] {
  if (!Array.isArray(rawGallery)) {
    return fallbackGallery.map((g) => ({ ...g }));
  }
  const result: GalleryPhotoRecord[] = [];
  for (const item of rawGallery.slice(0, 100)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const safeUrl = sanitizeImageUrl(rec.imageUrl, '');
    if (!safeUrl) continue;
    result.push({
      id:
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim().slice(0, 64)
          : `gal-${crypto.randomUUID()}`,
      imageUrl: safeUrl,
      caption:
        typeof rec.caption === 'string'
          ? rec.caption.trim().slice(0, 160)
          : '',
      visible: rec.visible !== undefined ? Boolean(rec.visible) : true,
      createdAt:
        typeof rec.createdAt === 'string' && rec.createdAt.trim()
          ? rec.createdAt
          : new Date().toISOString(),
    });
  }
  return result;
}

function sanitizeOurStory(
  raw: unknown,
  fallback: OurStoryRecord = DEFAULT_OUR_STORY,
  legacyImageUrl?: unknown
): OurStoryRecord {
  const safeFallback = fallback || DEFAULT_OUR_STORY;
  const legacyUrl = sanitizeImageUrl(legacyImageUrl, safeFallback.imageUrl);
  if (!raw || typeof raw !== 'object') {
    return {
      ...safeFallback,
      imageUrl: legacyUrl,
    };
  }
  const rec = raw as Record<string, unknown>;
  const eyebrow =
    typeof rec.eyebrow === 'string' && rec.eyebrow.trim()
      ? rec.eyebrow.trim().slice(0, 80)
      : safeFallback.eyebrow || DEFAULT_OUR_STORY.eyebrow;
  const heading =
    typeof rec.heading === 'string' && rec.heading.trim()
      ? rec.heading.trim().slice(0, 160)
      : safeFallback.heading || DEFAULT_OUR_STORY.heading;
  const paragraph1 =
    typeof rec.paragraph1 === 'string' && rec.paragraph1.trim()
      ? rec.paragraph1.trim().slice(0, 1500)
      : safeFallback.paragraph1 || DEFAULT_OUR_STORY.paragraph1;
  const paragraph2 =
    typeof rec.paragraph2 === 'string'
      ? rec.paragraph2.trim().slice(0, 1500)
      : safeFallback.paragraph2 || DEFAULT_OUR_STORY.paragraph2;
  const quote =
    typeof rec.quote === 'string'
      ? rec.quote.trim().slice(0, 300)
      : safeFallback.quote ?? DEFAULT_OUR_STORY.quote;
  const imageUrl = sanitizeImageUrl(rec.imageUrl ?? legacyImageUrl, legacyUrl);
  return {
    eyebrow,
    heading,
    paragraph1,
    paragraph2,
    quote,
    imageUrl,
  };
}

function sanitizeWebsiteImages(
  raw: Record<string, unknown> | null | undefined,
  fallback: WebsiteImagesRecord = DEFAULT_WEBSITE_IMAGES
): WebsiteImagesRecord {
  if (!raw || typeof raw !== 'object') {
    const safeStory = sanitizeOurStory(null, fallback.ourStory || DEFAULT_OUR_STORY, fallback.aboutStoryUrl);
    return {
      ...fallback,
      heroSlides: fallback.heroSlides.map((s) => ({ ...s })),
      galleryPhotos: fallback.galleryPhotos.map((g) => ({ ...g })),
      ourStory: safeStory,
      aboutStoryUrl: safeStory.imageUrl,
    };
  }
  const heroSlides = sanitizeHeroSlides(
    raw.heroSlides,
    fallback.heroSlides,
    raw.heroBannerUrl
  );
  const firstActiveSlide = heroSlides.find((s) => s.active) || heroSlides[0];

  const patronsEyebrow =
    typeof raw.patronsEyebrow === 'string' && raw.patronsEyebrow.trim()
      ? raw.patronsEyebrow.trim().slice(0, 120)
      : fallback.patronsEyebrow || DEFAULT_PATRONS_EYEBROW;
  const patronsHeading =
    typeof raw.patronsHeading === 'string' && raw.patronsHeading.trim()
      ? raw.patronsHeading.trim().slice(0, 140)
      : fallback.patronsHeading || DEFAULT_PATRONS_HEADING;
  const rawPatronsBg =
    typeof raw.patronsBgImageUrl === 'string'
      ? raw.patronsBgImageUrl.trim()
      : fallback.patronsBgImageUrl || '';
  const patronsBgImageUrl = rawPatronsBg ? sanitizeImageUrl(rawPatronsBg, '') : '';
  const patronsBgOverlayMode: PatronsOverlayMode =
    raw.patronsBgOverlayMode === 'dark-obsidian'
      ? 'dark-obsidian'
      : raw.patronsBgOverlayMode === 'light-veil'
      ? 'light-veil'
      : fallback.patronsBgOverlayMode || 'light-veil';
  const rawOpacity = Number(raw.patronsBgOpacity);
  const patronsBgOpacity =
    Number.isFinite(rawOpacity) && rawOpacity >= 15 && rawOpacity <= 95
      ? Math.round(rawOpacity)
      : fallback.patronsBgOpacity ?? 85;

  const ourStory = sanitizeOurStory(
    raw.ourStory,
    fallback.ourStory || DEFAULT_OUR_STORY,
    raw.aboutStoryUrl ?? fallback.aboutStoryUrl
  );

  return {
    heroBannerUrl: sanitizeImageUrl(
      raw.heroBannerUrl || firstActiveSlide?.imageUrl,
      fallback.heroBannerUrl
    ),
    heroSlides,
    shopBannerUrl: sanitizeImageUrl(raw.shopBannerUrl, fallback.shopBannerUrl),
    promoGiftBannerUrl: sanitizeImageUrl(
      raw.promoGiftBannerUrl,
      fallback.promoGiftBannerUrl
    ),
    categoryOudUrl: sanitizeImageUrl(raw.categoryOudUrl, fallback.categoryOudUrl),
    categoryFreshUrl: sanitizeImageUrl(
      raw.categoryFreshUrl,
      fallback.categoryFreshUrl
    ),
    categoryAttarsUrl: sanitizeImageUrl(
      raw.categoryAttarsUrl,
      fallback.categoryAttarsUrl
    ),
    categoryGiftSetsUrl: sanitizeImageUrl(
      raw.categoryGiftSetsUrl,
      fallback.categoryGiftSetsUrl
    ),
    aboutStoryUrl: ourStory.imageUrl,
    aboutCraftUrl: sanitizeImageUrl(raw.aboutCraftUrl, fallback.aboutCraftUrl),
    contactBoutiqueUrl: sanitizeImageUrl(
      raw.contactBoutiqueUrl,
      fallback.contactBoutiqueUrl
    ),
    galleryPhotos: sanitizeGalleryPhotos(raw.galleryPhotos, fallback.galleryPhotos),
    patronsEyebrow,
    patronsHeading,
    patronsBgImageUrl,
    patronsBgOverlayMode,
    patronsBgOpacity,
    ourStory,
  };
}

function sanitizeBrandReview(
  raw: Record<string, unknown> | null | undefined
): BrandReviewRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const customerName =
    typeof raw.customerName === 'string' ? raw.customerName.trim().slice(0, 80) : '';
  const quote =
    typeof raw.quote === 'string' ? raw.quote.trim().slice(0, 800) : '';
  if (!customerName || !quote) return null;

  const location =
    typeof raw.location === 'string' && raw.location.trim()
      ? raw.location.trim().slice(0, 80)
      : 'Pakistan';
  const perfumePurchased =
    typeof raw.perfumePurchased === 'string'
      ? raw.perfumePurchased.trim().slice(0, 120)
      : '';
  const ratingRaw = Number(raw.rating);
  const rating =
    Number.isFinite(ratingRaw) && ratingRaw >= 1 && ratingRaw <= 5
      ? Math.round(ratingRaw)
      : 5;
  const avatarUrl =
    typeof raw.avatarUrl === 'string' && raw.avatarUrl.trim()
      ? sanitizeImageUrl(raw.avatarUrl, '')
      : '';

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : `rev-${crypto.randomUUID()}`,
    customerName,
    location,
    rating,
    perfumePurchased,
    quote,
    avatarUrl,
    verifiedBuyer:
      raw.verifiedBuyer !== undefined ? Boolean(raw.verifiedBuyer) : false,
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

function sanitizeCategory(
  raw: Record<string, unknown> | null | undefined,
  fallbackImage: string = SHOP_BANNER_DEFAULT_URL
): StoreCategoryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const name =
    typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '';
  if (!name) return null;
  const tagline =
    typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 140) : '';
  const image = sanitizeImageUrl(raw.image, fallbackImage);

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : `cat-${crypto.randomUUID()}`,
    name,
    tagline,
    image,
  };
}

function buildCategoriesWithLegacyImages(
  websiteImages: WebsiteImagesRecord
): StoreCategoryRecord[] {
  return [
    {
      id: 'cat-oud',
      name: 'Oriental & Oud',
      tagline: 'Deep, Resinous & Royal',
      image:
        websiteImages.categoryOudUrl || DEFAULT_WEBSITE_IMAGES.categoryOudUrl,
    },
    {
      id: 'cat-fresh',
      name: 'Fresh & Woody',
      tagline: 'Crisp, Alpine & Invigorating',
      image:
        websiteImages.categoryFreshUrl ||
        DEFAULT_WEBSITE_IMAGES.categoryFreshUrl,
    },
    {
      id: 'cat-attars',
      name: 'Attars',
      tagline: 'Pure & Concentrated Oils',
      image:
        websiteImages.categoryAttarsUrl ||
        DEFAULT_WEBSITE_IMAGES.categoryAttarsUrl,
    },
    {
      id: 'cat-gift-sets',
      name: 'Gift Sets',
      tagline: 'Wedding & Eid Coffrets',
      image:
        websiteImages.categoryGiftSetsUrl ||
        DEFAULT_WEBSITE_IMAGES.categoryGiftSetsUrl,
    },
  ];
}

interface VariantRecord {
  ml: string;
  price: number;
  costPrice?: number;
  inStock: boolean;
}

function normalizeServerProductVariants(
  raw: Record<string, unknown>
): VariantRecord[] {
  const fromArray = Array.isArray(raw.variants)
    ? raw.variants
    : Array.isArray(raw.sizes)
      ? raw.sizes
      : null;

  if (fromArray && fromArray.length > 0) {
    const cleaned: VariantRecord[] = [];
    const seen = new Set<string>();
    for (const entry of fromArray) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const mlRaw =
        typeof item.ml === 'string'
          ? item.ml
          : typeof item.sizeLabel === 'string'
            ? item.sizeLabel
            : '';
      const ml = mlRaw.trim().slice(0, 40);
      const price = Math.max(
        0,
        Math.round(Number(item.price ?? item.sellingPrice) || 0)
      );
      if (!ml || price <= 0 || seen.has(ml.toLowerCase())) continue;
      seen.add(ml.toLowerCase());
      const rawCost = item.costPrice ?? item.cost;
      const parsedCost =
        rawCost !== undefined && rawCost !== null && rawCost !== ''
          ? Number(rawCost)
          : NaN;
      cleaned.push({
        ml,
        price,
        ...(Number.isFinite(parsedCost) && parsedCost > 0
          ? { costPrice: Math.round(parsedCost) }
          : {}),
        inStock: item.inStock !== undefined ? Boolean(item.inStock) : true,
      });
    }
    if (cleaned.length > 0) return cleaned;
  }

  // Legacy migration from prices/costPrices or price50ml/price100ml
  const legacyVariants: VariantRecord[] = [];
  const legacyPrices =
    raw.prices && typeof raw.prices === 'object'
      ? (raw.prices as Record<string, unknown>)
      : {};
  const legacyCosts =
    raw.costPrices && typeof raw.costPrices === 'object'
      ? (raw.costPrices as Record<string, unknown>)
      : {};

  // Check if this is one of our seeded default products migrating from old 2-size DB
  const seededDefault = DEFAULT_PRODUCTS.find((dp) => dp.id === raw.id);
  const seededVariants = Array.isArray(seededDefault?.variants)
    ? (seededDefault?.variants as VariantRecord[])
    : [];

  for (const sv of seededVariants) {
    if (!(sv.ml in legacyPrices)) {
      legacyVariants.push({ ...sv });
    }
  }

  for (const [label, val] of Object.entries(legacyPrices)) {
    const price = Math.round(Number(val) || 0);
    if (price > 0) {
      const costVal = Number(legacyCosts[label]);
      legacyVariants.push({
        ml: label,
        price,
        ...(Number.isFinite(costVal) && costVal > 0
          ? { costPrice: Math.round(costVal) }
          : {}),
        inStock: true,
      });
    }
  }

  if (legacyVariants.length === 0) {
    const p50 = Math.round(Number(raw.price50ml) || 0);
    const p100 = Math.round(Number(raw.price100ml) || 0);
    const c50 = Number(raw.cost50ml);
    const c100 = Number(raw.cost100ml);
    if (p50 > 0) {
      legacyVariants.push({
        ml: '50ml',
        price: p50,
        ...(Number.isFinite(c50) && c50 > 0 ? { costPrice: Math.round(c50) } : {}),
        inStock: true,
      });
    }
    if (p100 > 0) {
      legacyVariants.push({
        ml: '100ml',
        price: p100,
        ...(Number.isFinite(c100) && c100 > 0
          ? { costPrice: Math.round(c100) }
          : {}),
        inStock: true,
      });
    }
  }

  return legacyVariants.length > 0
    ? legacyVariants
    : [
        { ml: '30ml', price: 2400, inStock: true },
        { ml: '50ml', price: 3500, inStock: true },
      ];
}

function ensureProductVariants(
  raw: Record<string, unknown>
): Record<string, unknown> {
  const variants = normalizeServerProductVariants(raw);
  const rawDefaultSize =
    typeof raw.defaultSize === 'string' ? raw.defaultSize.trim() : '';
  const defaultSize =
    variants.find((v) => v.ml === rawDefaultSize)?.ml ||
    variants[0]?.ml ||
    '30ml';

  const {
    prices: _omitPrices,
    costPrices: _omitCostPrices,
    price50ml: _omitP50,
    price100ml: _omitP100,
    cost50ml: _omitC50,
    cost100ml: _omitC100,
    sizes: _omitSizes,
    ...rest
  } = raw;

  return {
    ...rest,
    inStock: raw.inStock !== undefined ? Boolean(raw.inStock) : true,
    variants,
    defaultSize,
  };
}

function stripProductPrivateCosts(
  raw: Record<string, unknown>
): Record<string, unknown> {
  const normalized = ensureProductVariants(raw);
  const variants = Array.isArray(normalized.variants)
    ? (normalized.variants as VariantRecord[]).map(
        ({ costPrice: _omittedCost, ...publicVariant }) => publicVariant
      )
    : [];
  return {
    ...normalized,
    variants,
  };
}

function stripOrderItemPrivateFields(item: unknown): Record<string, unknown> {
  if (!item || typeof item !== 'object') return {};
  const {
    costPrice: _omittedCost,
    itemProfit: _omittedProfit,
    ...publicItem
  } = item as Record<string, unknown>;
  return publicItem;
}

function enrichOrderForAdmin(
  order: Record<string, unknown>,
  products: Record<string, unknown>[],
  storeSettings: Record<string, unknown> = DEFAULT_STORE_SETTINGS
): Record<string, unknown> {
  const productMap = new Map<string, Record<string, unknown>>();
  for (const p of products) {
    if (typeof p.id === 'string') productMap.set(p.id, p);
  }

  const defaultCostPct = Math.min(
    100,
    Math.max(0, Number(storeSettings.defaultProductCostPercent ?? 55) || 55)
  );
  const autoCourierNationwide = Math.max(
    0,
    Math.round(Number(storeSettings.autoCourierDeductionNationwide ?? 250) || 0)
  );

  const rawItems = Array.isArray(order.items) ? order.items : [];
  let itemsCost = 0;

  const enrichedItems = rawItems.map((rawItem) => {
    const item =
      rawItem && typeof rawItem === 'object'
        ? (rawItem as Record<string, unknown>)
        : {};
    const size =
      typeof item.size === 'string' && item.size.trim()
        ? item.size.trim()
        : '30ml';
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const matched =
      typeof item.productId === 'string'
        ? productMap.get(item.productId)
        : undefined;
    const matchedVariants = Array.isArray(matched?.variants)
      ? (matched?.variants as VariantRecord[])
      : [];
    const matchedVariant = matchedVariants.find((v) => v.ml === size);

    const sellingPrice =
      typeof item.sellingPrice === 'number' &&
      Number.isFinite(item.sellingPrice)
        ? Math.max(0, Math.round(item.sellingPrice))
        : Math.max(
            0,
            Math.round(Number(item.unitPrice ?? matchedVariant?.price) || 0)
          );

    let costPrice = 0;
    if (
      typeof item.costPrice === 'number' &&
      Number.isFinite(item.costPrice) &&
      item.costPrice > 0
    ) {
      costPrice = Math.round(item.costPrice);
    } else if (
      typeof matchedVariant?.costPrice === 'number' &&
      Number.isFinite(matchedVariant.costPrice) &&
      matchedVariant.costPrice > 0
    ) {
      costPrice = Math.round(matchedVariant.costPrice);
    } else {
      costPrice = Math.max(
        0,
        Math.round(sellingPrice * (defaultCostPct / 100))
      );
    }

    const itemProfit = (sellingPrice - costPrice) * qty;
    itemsCost += costPrice * qty;

    return {
      ...item,
      size,
      quantity: qty,
      sellingPrice,
      costPrice,
      itemProfit,
    };
  });

  const zone =
    order.zone && typeof order.zone === 'object'
      ? (order.zone as Record<string, unknown>)
      : {};
  const deliveryFee = Math.max(0, Math.round(Number(order.deliveryFee) || 0));
  const deliveryExpense =
    typeof order.deliveryExpense === 'number' &&
    Number.isFinite(order.deliveryExpense)
      ? Math.max(0, Math.round(order.deliveryExpense))
      : zone.id === 'nationwide'
        ? autoCourierNationwide
        : 0;

  const grossRevenue = Math.max(
    0,
    Math.round(Number(order.grossRevenue ?? order.total) || 0)
  );
  const autoCost = Math.round(itemsCost) + deliveryExpense;
  const netProfit = grossRevenue - autoCost;

  return {
    ...order,
    items: enrichedItems,
    deliveryFee,
    deliveryExpense,
    grossRevenue,
    autoCost,
    netProfit,
  };
}

function readStoreDb(): StoreDatabase {
  const seededProducts = DEFAULT_PRODUCTS.map((p) =>
    ensureProductVariants({ ...p })
  );
  const defaultDb: StoreDatabase = {
    products: seededProducts,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    orders: [],
    storeSettings: { ...DEFAULT_STORE_SETTINGS },
    websiteImages: { ...DEFAULT_WEBSITE_IMAGES },
    reviews: DEFAULT_BRAND_REVIEWS.map((r) => ({ ...r })),
    securityLogs: [],
    twoFactorEnabled: false,
  };
  try {
    if (!fs.existsSync(STORE_DB_PATH)) {
      writeStoreDb(defaultDb);
      return defaultDb;
    }
    const raw = fs.readFileSync(STORE_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    const sanitizedWebsiteImages = sanitizeWebsiteImages(
      parsed.websiteImages as unknown as Record<string, unknown> | undefined,
      DEFAULT_WEBSITE_IMAGES
    );
    const parsedReviews = Array.isArray(parsed.reviews)
      ? parsed.reviews
          .map((item) =>
            sanitizeBrandReview(item as unknown as Record<string, unknown>)
          )
          .filter((item): item is BrandReviewRecord => item !== null)
      : defaultDb.reviews;
    const parsedCategories = Array.isArray(parsed.categories)
      ? parsed.categories
          .map((item) =>
            sanitizeCategory(item as unknown as Record<string, unknown>)
          )
          .filter((item): item is StoreCategoryRecord => item !== null)
      : buildCategoriesWithLegacyImages(sanitizedWebsiteImages);

    return {
      products: Array.isArray(parsed.products)
        ? parsed.products.map((p) =>
            ensureProductVariants(
              p && typeof p === 'object' ? (p as Record<string, unknown>) : {}
            )
          )
        : defaultDb.products,
      categories: parsedCategories,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      storeSettings: sanitizeStoreSettings(
        parsed.storeSettings as Record<string, unknown> | undefined,
        DEFAULT_STORE_SETTINGS
      ),
      websiteImages: sanitizedWebsiteImages,
      reviews: parsedReviews,
      securityLogs: Array.isArray(parsed.securityLogs)
        ? (parsed.securityLogs as SecurityLogEntry[]).slice(0, 200)
        : [],
      twoFactorEnabled: Boolean(parsed.twoFactorEnabled),
    };
  } catch {
    return defaultDb;
  }
}

function writeStoreDb(db: StoreDatabase): void {
  ensureDataDir();
  const tempPath = path.resolve(
    DATA_DIR,
    `.store-db.${process.pid}.${Date.now()}.tmp`
  );
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tempPath, STORE_DB_PATH);
}

function normalizeCustomerPhoneDigits(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0092') && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('92') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `0${digits}`;
  }
  return digits;
}

function readCustomersAuthDb(): CustomerAuthRecord[] {
  try {
    if (!fs.existsSync(CUSTOMERS_AUTH_DB_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(CUSTOMERS_AUTH_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { customers?: unknown };
    if (!parsed || !Array.isArray(parsed.customers)) return [];
    return parsed.customers.filter(
      (item): item is CustomerAuthRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CustomerAuthRecord).id === 'string' &&
        typeof (item as CustomerAuthRecord).email === 'string' &&
        typeof (item as CustomerAuthRecord).passwordHash === 'string' &&
        typeof (item as CustomerAuthRecord).salt === 'string'
    );
  } catch {
    return [];
  }
}

function writeCustomersAuthDb(customers: CustomerAuthRecord[]): void {
  ensureDataDir();
  const tempPath = path.resolve(
    DATA_DIR,
    `.customers-auth.${process.pid}.${Date.now()}.tmp`
  );
  fs.writeFileSync(tempPath, JSON.stringify({ customers }, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tempPath, CUSTOMERS_AUTH_DB_PATH);
}

function sanitizeCustomerRecord(
  record: CustomerAuthRecord,
  orders: Record<string, unknown>[]
): SanitizedCustomerRecord {
  const emailLower = record.email.trim().toLowerCase();
  let totalOrders = 0;
  let totalSpent = 0;

  for (const order of orders) {
    if (!order || typeof order !== 'object') continue;
    const status = String(order.status || 'Pending');
    if (status === 'Cancelled') continue;

    const orderCustomerId =
      typeof order.customerId === 'string' ? order.customerId.trim() : '';
    const orderEmail =
      typeof order.customerEmail === 'string'
        ? order.customerEmail.trim().toLowerCase()
        : '';
    const orderPhoneDigits = normalizeCustomerPhoneDigits(
      typeof order.phone === 'string' ? order.phone : ''
    );

    const matches =
      (orderCustomerId && orderCustomerId === record.id) ||
      (orderEmail && orderEmail === emailLower) ||
      (!orderCustomerId &&
        orderPhoneDigits.length >= 10 &&
        orderPhoneDigits === record.phoneDigits);

    if (matches) {
      totalOrders += 1;
      totalSpent += Math.max(0, Math.round(Number(order.total) || 0));
    }
  }

  return {
    id: record.id,
    fullName: record.fullName,
    phone: record.phone,
    email: record.email,
    city: record.city,
    address: record.address,
    registeredAt: record.registeredAt,
    totalOrders,
    totalSpent,
  };
}

function createCustomerToken(customerId: string): string {
  const payload: CustomerSessionPayload = {
    jti: crypto.randomUUID(),
    customerId,
    role: 'customer',
    exp: Date.now() + CUSTOMER_SESSION_TTL_MS,
  };
  activeCustomerSessions.set(payload.jti, payload);
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', CUSTOMER_SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyCustomerBearerToken(
  authHeader: string | undefined
): CustomerSessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', CUSTOMER_SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as CustomerSessionPayload;
    if (
      !payload.jti ||
      !payload.customerId ||
      payload.role !== 'customer' ||
      !payload.exp ||
      Date.now() > payload.exp ||
      revokedCustomerTokenIds.has(payload.jti)
    ) {
      if (payload?.jti) activeCustomerSessions.delete(payload.jti);
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function hashPassword(
  password: string,
  saltHex?: string
): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyScryptPassword(
  password: string,
  salt: string,
  storedHashHex: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(storedHashHex, 'hex');
    if (derived.length !== stored.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function verifyPlainAgainstEnvSecret(
  candidate: string,
  envSecret: string
): boolean {
  const key = SESSION_SECRET;
  const a = crypto.createHmac('sha256', key).update(candidate).digest();
  const b = crypto.createHmac('sha256', key).update(envSecret).digest();
  return crypto.timingSafeEqual(a, b);
}

function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function hashVerificationCode(
  purpose: string,
  target: string,
  code: string
): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${purpose}:${target.toLowerCase()}:${code}`)
    .digest('hex');
}

function verifyVerificationCode(
  purpose: string,
  target: string,
  candidateCode: string,
  storedHashHex: string
): boolean {
  const candidateHashHex = hashVerificationCode(purpose, target, candidateCode);
  const a = Buffer.from(candidateHashHex, 'hex');
  const b = Buffer.from(storedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function formatPktTimestamp(date = new Date()): string {
  try {
    return (
      new Intl.DateTimeFormat('en-PK', {
        timeZone: 'Asia/Karachi',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(date) + ' PKT'
    );
  } catch {
    return date.toISOString();
  }
}

function getEmailProviderConfig(): {
  configured: boolean;
  provider: 'resend' | 'emailjs' | 'none';
} {
  if ((process.env.RESEND_API_KEY || '').trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (
    (process.env.EMAIL_SERVICE_ID || '').trim() &&
    (process.env.EMAIL_TEMPLATE_ID || '').trim() &&
    (process.env.EMAIL_PUBLIC_KEY || '').trim()
  ) {
    return { configured: true, provider: 'emailjs' };
  }
  return { configured: false, provider: 'none' };
}

function getTwoFactorEnabled(dbRecord: AdminRecord | null): boolean {
  const storeDb = readStoreDb();
  if (typeof storeDb.twoFactorEnabled === 'boolean' && storeDb.twoFactorEnabled) {
    return true;
  }
  return Boolean(dbRecord?.twoFactorEnabled);
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  templateParams?: Record<string, string>;
}): Promise<{ sent: boolean; provider: 'resend' | 'emailjs' | 'none' }> {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const fromEmail =
      (process.env.RESEND_FROM_EMAIL || '').trim() ||
      'AKZ Perfumes Security <onboarding@resend.dev>';

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          text: params.text,
        }),
      });
      if (!response.ok) {
        console.warn(`Resend email delivery failed with status ${response.status}`);
        return { sent: false, provider: 'resend' };
      }
      return { sent: true, provider: 'resend' };
    } catch (err) {
      console.warn('Resend email request failed:', err);
      return { sent: false, provider: 'resend' };
    }
  }

  const serviceId = (process.env.EMAIL_SERVICE_ID || '').trim();
  const templateId = (process.env.EMAIL_TEMPLATE_ID || '').trim();
  const publicKey = (process.env.EMAIL_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.EMAIL_PRIVATE_KEY || '').trim();

  if (serviceId && templateId && publicKey) {
    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          ...(privateKey ? { accessToken: privateKey } : {}),
          template_params: {
            to_email: params.to,
            subject: params.subject,
            message: params.text,
            ...(params.templateParams || {}),
          },
        }),
      });
      if (!response.ok) {
        console.warn(`EmailJS delivery failed with status ${response.status}`);
        return { sent: false, provider: 'emailjs' };
      }
      return { sent: true, provider: 'emailjs' };
    } catch (err) {
      console.warn('EmailJS request failed:', err);
      return { sent: false, provider: 'emailjs' };
    }
  }

  return { sent: false, provider: 'none' };
}

function sanitizeDeviceInfo(rawDeviceInfo: unknown, req: Request): string {
  const raw =
    typeof rawDeviceInfo === 'string' && rawDeviceInfo.trim()
      ? rawDeviceInfo.trim()
      : typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent']
      : 'Unknown Browser / Device';
  return raw.replace(/[\r\n]+/g, ' ').slice(0, 300);
}

async function logAndSendSecurityAlert(params: {
  ownerEmail: string;
  attemptedEmail: string;
  reason: SecurityRejectionReason;
  deviceInfo: string;
  ipAddress: string;
}): Promise<SecurityLogEntry> {
  const now = new Date();
  const timestampIso = now.toISOString();
  const timestampPkt = formatPktTimestamp(now);
  const safeAttemptedEmail =
    (params.attemptedEmail || '(empty)').trim().slice(0, 160) || '(empty)';

  const subject =
    '⚠️ Security Alert: Unauthorized Admin Login Attempt on AKZ Perfumes';
  const body = [
    'AKZ Perfumes — Automated Admin Security Alert',
    '------------------------------------------------------------',
    `Attempted Email Address : ${safeAttemptedEmail}`,
    `Date & Exact Time (PKT) : ${timestampPkt}`,
    `Browser / Device Info   : ${params.deviceInfo}`,
    `Reason for Rejection    : ${params.reason}`,
    `Client IP Address       : ${params.ipAddress}`,
    '------------------------------------------------------------',
    `Protected Admin Email   : ${params.ownerEmail}`,
    'If this was not you, review Security Logs inside your AKZ Perfumes Admin Panel immediately.',
  ].join('\n');

  const emailResult = await sendTransactionalEmail({
    to: params.ownerEmail,
    subject,
    text: body,
    templateParams: {
      attempted_email: safeAttemptedEmail,
      timestamp_pkt: timestampPkt,
      device_info: params.deviceInfo,
      reason: params.reason,
      ip_address: params.ipAddress,
    },
  });

  if (!emailResult.sent) {
    console.warn(
      `[AKZ Security Alert -> ${params.ownerEmail}] ${subject} | Attempted=${safeAttemptedEmail} | Reason=${params.reason} | Time=${timestampPkt} | Device=${params.deviceInfo}`
    );
  }

  const entry: SecurityLogEntry = {
    id: crypto.randomUUID(),
    timestampIso,
    timestampPkt,
    attemptedEmail: safeAttemptedEmail,
    reason: params.reason,
    deviceInfo: params.deviceInfo,
    ipAddress: params.ipAddress,
    emailAlertSent: emailResult.sent,
    emailProvider: emailResult.provider,
  };

  const db = readStoreDb();
  db.securityLogs = [entry, ...(db.securityLogs || [])].slice(0, 200);
  writeStoreDb(db);
  await insertSecurityLogToSupabase(entry as unknown as Record<string, unknown>);

  return entry;
}

function createSignedToken(username: string): string {
  const payload: SessionPayload = {
    jti: crypto.randomUUID(),
    username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  activeSessions.set(payload.jti, payload);
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyBearerToken(authHeader: string | undefined): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!payload.jti || !payload.exp || Date.now() > payload.exp) {
      if (payload?.jti) activeSessions.delete(payload.jti);
      return null;
    }
    const storedSession = activeSessions.get(payload.jti);
    if (!storedSession || storedSession.exp !== payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getLockoutState(clientKey: string): {
  locked: boolean;
  retryAfterSeconds: number;
  failedCount: number;
} {
  const now = Date.now();
  const entry = failedLoginTracker.get(clientKey);
  if (!entry) {
    return { locked: false, retryAfterSeconds: 0, failedCount: 0 };
  }
  if (entry.lockedUntil > 0) {
    if (now < entry.lockedUntil) {
      return {
        locked: true,
        retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
        failedCount: entry.failedCount,
      };
    }
    // Lockout window elapsed cleanly
    failedLoginTracker.delete(clientKey);
    return { locked: false, retryAfterSeconds: 0, failedCount: 0 };
  }
  return {
    locked: false,
    retryAfterSeconds: 0,
    failedCount: entry.failedCount,
  };
}

function recordFailedAttempt(clientKey: string): {
  lockedNow: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
} {
  const now = Date.now();
  let entry = failedLoginTracker.get(clientKey);
  if (!entry || (entry.lockedUntil > 0 && now >= entry.lockedUntil)) {
    entry = { failedCount: 0, lockedUntil: 0 };
  }

  entry.failedCount += 1;
  if (entry.failedCount >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_DURATION_MS;
    failedLoginTracker.set(clientKey, entry);
    return {
      lockedNow: true,
      retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
      remainingAttempts: 0,
    };
  }

  failedLoginTracker.set(clientKey, entry);
  return {
    lockedNow: false,
    retryAfterSeconds: 0,
    remainingAttempts: MAX_FAILED_ATTEMPTS - entry.failedCount,
  };
}

function clearFailedAttempts(clientKey: string): void {
  failedLoginTracker.delete(clientKey);
}

interface AuthenticatedRequest extends Request {
  adminSession?: SessionPayload;
}

/**
 * Strict Single-Admin Authorization Middleware:
 * Requires a valid signed Bearer token whose verified email matches
 * the single authorized owner email in the database/environment configuration.
 */
function requireSingleOwnerAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = verifyBearerToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please sign in again.' });
    return;
  }

  const expectedOwnerEmail = getEffectiveAuthorizedEmail();
  if (session.username.trim().toLowerCase() !== expectedOwnerEmail) {
    activeSessions.delete(session.jti);
    res.status(403).json({
      error: 'Access Denied: This email is not authorized for Admin access.',
    });
    return;
  }

  req.adminSession = session;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '16mb' }));

  // ===========================================================================
  // ADMIN AUTHENTICATION (STRICT SINGLE-OWNER CREDENTIAL LOCK + SECURITY ALERTS)
  // ===========================================================================

  app.get('/api/admin/auth/status', (req: Request, res: Response) => {
    const envConfigured = getEnvAdminPassword().length > 0;
    const dbRecord = readAdminRecord();
    const initialized = envConfigured || dbRecord !== null;
    const expectedOwnerEmail = getEffectiveAuthorizedEmail();
    const session = verifyBearerToken(req.headers.authorization);
    const isAuthorizedSession =
      session !== null &&
      session.username.trim().toLowerCase() === expectedOwnerEmail;
    const lockout = getLockoutState(getClientKey(req));
    const emailConfig = getEmailProviderConfig();

    res.json({
      initialized,
      envConfigured,
      twoFactorEnabled: getTwoFactorEnabled(dbRecord),
      emailDeliveryConfigured: emailConfig.configured,
      emailProvider: emailConfig.provider,
      authenticated: isAuthorizedSession,
      lockoutSeconds: lockout.retryAfterSeconds,
      ...(isAuthorizedSession ? { username: expectedOwnerEmail } : {}),
    });
  });

  // Strict Single-Owner Login (Zero public Sign Up / Registration routes)
  app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const deviceInfo = sanitizeDeviceInfo(req.body?.deviceInfo, req);
    const expectedOwnerEmail = getEffectiveAuthorizedEmail();

    const rawSubmittedEmail =
      typeof req.body?.email === 'string'
        ? req.body.email
        : typeof req.body?.username === 'string'
        ? req.body.username
        : '';
    const submittedEmail = rawSubmittedEmail.trim().toLowerCase();
    const submittedPassword =
      typeof req.body?.password === 'string' ? req.body.password : '';

    const lockout = getLockoutState(clientKey);
    if (lockout.locked) {
      await logAndSendSecurityAlert({
        ownerEmail: expectedOwnerEmail,
        attemptedEmail: submittedEmail || '(locked attempt)',
        reason:
          submittedEmail && submittedEmail !== expectedOwnerEmail
            ? 'Unauthorized Email'
            : 'Rate Limit Lockout',
        deviceInfo,
        ipAddress: clientKey,
      });
      res.status(429).json({
        error: `Too many failed login attempts. Admin login is locked for ${lockout.retryAfterSeconds} seconds.`,
        retryAfterSeconds: lockout.retryAfterSeconds,
      });
      return;
    }

    if (!submittedEmail || !submittedPassword) {
      res.status(400).json({
        error: 'Please enter both your authorized admin email and password.',
      });
      return;
    }

    // Strict Single-Admin Whitelist Check FIRST: reject any other email immediately + alert owner
    if (submittedEmail !== expectedOwnerEmail) {
      const attempt = recordFailedAttempt(clientKey);
      await logAndSendSecurityAlert({
        ownerEmail: expectedOwnerEmail,
        attemptedEmail: submittedEmail,
        reason: 'Unauthorized Email',
        deviceInfo,
        ipAddress: clientKey,
      });

      if (attempt.lockedNow) {
        res.status(429).json({
          error: `Too many failed login attempts. Admin login is locked for ${attempt.retryAfterSeconds} seconds.`,
          retryAfterSeconds: attempt.retryAfterSeconds,
        });
        return;
      }
      res.status(403).json({
        error: 'Access Denied: This email is not authorized for Admin access.',
        remainingAttempts: attempt.remainingAttempts,
      });
      return;
    }

    const envPassword = getEnvAdminPassword();
    const envConfigured = envPassword.length > 0;
    const dbRecord = readAdminRecord();

    // First-run owner activation if uninitialized and env password not set
    if (!envConfigured && !dbRecord) {
      if (submittedPassword.length < 6 || submittedPassword.length > 128) {
        res.status(400).json({
          error:
            'Initial owner password must be between 6 and 128 characters.',
        });
        return;
      }
      const { salt, hash } = hashPassword(submittedPassword);
      const now = new Date().toISOString();
      writeAdminRecord({
        username: expectedOwnerEmail,
        passwordHash: hash,
        salt,
        twoFactorEnabled: false,
        createdAt: now,
        updatedAt: now,
      });
      clearFailedAttempts(clientKey);
      const token = createSignedToken(expectedOwnerEmail);
      res.json({
        ok: true,
        requiresTwoFactor: false,
        token,
        username: expectedOwnerEmail,
        envConfigured: false,
      });
      return;
    }

    const isPasswordValid = envConfigured
      ? verifyPlainAgainstEnvSecret(submittedPassword, envPassword)
      : verifyScryptPassword(
          submittedPassword,
          dbRecord!.salt,
          dbRecord!.passwordHash
        );

    if (!isPasswordValid) {
      const attempt = recordFailedAttempt(clientKey);
      await logAndSendSecurityAlert({
        ownerEmail: expectedOwnerEmail,
        attemptedEmail: submittedEmail,
        reason: 'Incorrect Password',
        deviceInfo,
        ipAddress: clientKey,
      });

      if (attempt.lockedNow) {
        res.status(429).json({
          error: `Too many failed login attempts. Admin login is locked for ${attempt.retryAfterSeconds} seconds.`,
          retryAfterSeconds: attempt.retryAfterSeconds,
        });
        return;
      }
      res.status(401).json({
        error: 'Invalid admin email or password',
        remainingAttempts: attempt.remainingAttempts,
      });
      return;
    }

    // Optional 2-Step Email Verification when enabled in Store Settings
    if (getTwoFactorEnabled(dbRecord)) {
      const code = generateSixDigitCode();
      const challengeId = crypto.randomUUID();
      pendingTwoFactorChallenges.set(challengeId, {
        challengeId,
        email: expectedOwnerEmail,
        codeHash: hashVerificationCode('login-2fa', expectedOwnerEmail, code),
        exp: Date.now() + CODE_TTL_MS,
        attempts: 0,
      });

      const timestampPkt = formatPktTimestamp();
      const emailResult = await sendTransactionalEmail({
        to: expectedOwnerEmail,
        subject: 'AKZ Perfumes Admin — Your 2-Step Verification Code',
        text: [
          'Assalam-o-Alaikum,',
          '',
          `Your 6-digit 2-Step Verification code for AKZ Perfumes Admin Dashboard is: ${code}`,
          '',
          `Time (PKT): ${timestampPkt}`,
          `Device    : ${deviceInfo}`,
          '',
          'This code expires in 10 minutes. Never share this code with anyone.',
        ].join('\n'),
        templateParams: {
          verification_code: code,
          timestamp_pkt: timestampPkt,
          device_info: deviceInfo,
        },
      });

      if (!emailResult.sent) {
        console.info(
          `[AKZ 2-Step Verification] Code for ${expectedOwnerEmail}: ${code} (configure EMAIL_SERVICE_ID / EMAIL_TEMPLATE_ID / EMAIL_PUBLIC_KEY or RESEND_API_KEY in Settings -> Secrets)`
        );
      }

      res.json({
        ok: true,
        requiresTwoFactor: true,
        challengeId,
        emailSent: emailResult.sent,
        ...(!emailResult.sent ? { previewCode: code } : {}),
        message: emailResult.sent
          ? `A 6-digit 2-Step Verification code has been sent to ${expectedOwnerEmail}.`
          : `2-Step Verification code generated for ${expectedOwnerEmail}. (Configure EmailJS or Resend secrets in Settings -> Secrets for direct inbox delivery.)`,
      });
      return;
    }

    clearFailedAttempts(clientKey);
    const token = createSignedToken(expectedOwnerEmail);
    res.json({
      ok: true,
      requiresTwoFactor: false,
      token,
      username: expectedOwnerEmail,
      envConfigured,
    });
  });

  // Step 2 of Owner Login when 2-Step Email Verification is enabled
  app.post(
    '/api/admin/auth/verify-two-factor',
    async (req: Request, res: Response) => {
      const clientKey = getClientKey(req);
      const deviceInfo = sanitizeDeviceInfo(req.body?.deviceInfo, req);
      const expectedOwnerEmail = getEffectiveAuthorizedEmail();

      const lockout = getLockoutState(clientKey);
      if (lockout.locked) {
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: expectedOwnerEmail,
          reason: 'Rate Limit Lockout',
          deviceInfo,
          ipAddress: clientKey,
        });
        res.status(429).json({
          error: `Too many failed attempts. Admin login is locked for ${lockout.retryAfterSeconds} seconds.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        });
        return;
      }

      const challengeId =
        typeof req.body?.challengeId === 'string'
          ? req.body.challengeId.trim()
          : '';
      const code =
        typeof req.body?.code === 'string' ? req.body.code.trim() : '';

      if (!challengeId || !/^\d{6}$/.test(code)) {
        res.status(400).json({
          error: 'Please enter the 6-digit verification code sent to your email.',
        });
        return;
      }

      const challenge = pendingTwoFactorChallenges.get(challengeId);
      if (!challenge || Date.now() > challenge.exp) {
        pendingTwoFactorChallenges.delete(challengeId);
        res.status(400).json({
          error:
            'Verification code has expired. Please sign in with your password again.',
        });
        return;
      }

      if (
        !verifyVerificationCode(
          'login-2fa',
          challenge.email,
          code,
          challenge.codeHash
        )
      ) {
        challenge.attempts += 1;
        const attempt = recordFailedAttempt(clientKey);
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: challenge.email,
          reason: 'Invalid Verification Code',
          deviceInfo,
          ipAddress: clientKey,
        });

        if (challenge.attempts >= MAX_CODE_ATTEMPTS) {
          pendingTwoFactorChallenges.delete(challengeId);
        }

        if (attempt.lockedNow) {
          res.status(429).json({
            error: `Too many failed verification attempts. Locked for ${attempt.retryAfterSeconds} seconds.`,
            retryAfterSeconds: attempt.retryAfterSeconds,
          });
          return;
        }

        res.status(401).json({
          error:
            'Invalid 6-digit verification code. Please check your email and try again.',
          remainingAttempts: attempt.remainingAttempts,
        });
        return;
      }

      pendingTwoFactorChallenges.delete(challengeId);
      clearFailedAttempts(clientKey);
      const token = createSignedToken(expectedOwnerEmail);
      res.json({
        ok: true,
        token,
        username: expectedOwnerEmail,
        envConfigured: getEnvAdminPassword().length > 0,
      });
    }
  );

  // Verify Current Session (Strict Single-Owner Check)
  app.get(
    '/api/admin/auth/verify',
    requireSingleOwnerAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const dbRecord = readAdminRecord();
      const emailConfig = getEmailProviderConfig();
      res.json({
        ok: true,
        username: req.adminSession!.username,
        envConfigured: getEnvAdminPassword().length > 0,
        twoFactorEnabled: getTwoFactorEnabled(dbRecord),
        emailDeliveryConfigured: emailConfig.configured,
        emailProvider: emailConfig.provider,
      });
    }
  );

  // Toggle 2-Step Email Verification On/Off (Single-Owner Protected)
  app.patch(
    '/api/admin/auth/two-factor',
    requireSingleOwnerAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const enabled = Boolean(req.body?.enabled);
      const storeDb = readStoreDb();
      storeDb.twoFactorEnabled = enabled;
      writeStoreDb(storeDb);

      const dbRecord = readAdminRecord();
      if (dbRecord) {
        writeAdminRecord({
          ...dbRecord,
          twoFactorEnabled: enabled,
          updatedAt: new Date().toISOString(),
        });
      }

      res.json({
        ok: true,
        twoFactorEnabled: enabled,
        message: enabled
          ? '2-Step Email Verification enabled for owner login.'
          : '2-Step Email Verification disabled.',
      });
    }
  );

  // Single-Owner Email is strictly locked to AUTHORIZED_ADMIN_EMAIL
  app.post(
    '/api/admin/auth/request-email-change',
    requireSingleOwnerAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      res.status(403).json({
        error: `Single-owner access is permanently locked to ${getEffectiveAuthorizedEmail()}.`,
      });
    }
  );

  app.post(
    '/api/admin/auth/confirm-email-change',
    requireSingleOwnerAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      res.status(403).json({
        error: `Single-owner access is permanently locked to ${getEffectiveAuthorizedEmail()}.`,
      });
    }
  );

  // Forgot Password Step 1: Strictly Whitelisted to Single Authorized Owner Email
  app.post(
    '/api/admin/auth/forgot-password',
    async (req: Request, res: Response) => {
      const clientKey = getClientKey(req);
      const deviceInfo = sanitizeDeviceInfo(req.body?.deviceInfo, req);
      const expectedOwnerEmail = getEffectiveAuthorizedEmail();
      const submittedEmail =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';

      const lockout = getLockoutState(clientKey);
      if (lockout.locked) {
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: submittedEmail || '(locked reset attempt)',
          reason:
            submittedEmail && submittedEmail !== expectedOwnerEmail
              ? 'Unauthorized Email'
              : 'Rate Limit Lockout',
          deviceInfo,
          ipAddress: clientKey,
        });
        res.status(429).json({
          error: `Too many attempts. Please wait ${lockout.retryAfterSeconds} seconds before trying again.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        });
        return;
      }

      if (!isValidEmailAddress(submittedEmail)) {
        res.status(400).json({
          error: 'Please enter a valid admin email address.',
        });
        return;
      }

      const dbRecord = readAdminRecord();

      if (submittedEmail !== expectedOwnerEmail) {
        const attempt = recordFailedAttempt(clientKey);
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: submittedEmail,
          reason: 'Unauthorized Email',
          deviceInfo,
          ipAddress: clientKey,
        });
        if (attempt.lockedNow) {
          res.status(429).json({
            error: `Too many attempts. Login is locked for ${attempt.retryAfterSeconds} seconds.`,
            retryAfterSeconds: attempt.retryAfterSeconds,
          });
          return;
        }
        res.status(403).json({
          error: 'Access Denied: This email is not authorized for Admin access.',
          remainingAttempts: attempt.remainingAttempts,
        });
        return;
      }

      if (getEnvAdminPassword().length > 0) {
        res.status(400).json({
          error:
            'Password reset via email is disabled while ADMIN_PASSWORD is controlled by server environment secrets.',
        });
        return;
      }

      if (!dbRecord) {
        res.status(409).json({
          error: `Owner password has not been activated yet. Sign in with ${expectedOwnerEmail} and your desired initial password.`,
        });
        return;
      }

      clearFailedAttempts(clientKey);
      const code = generateSixDigitCode();
      pendingPasswordResets.set(dbRecord.username, {
        email: dbRecord.username,
        codeHash: hashVerificationCode('password-reset', dbRecord.username, code),
        exp: Date.now() + CODE_TTL_MS,
        attempts: 0,
      });

      const emailResult = await sendTransactionalEmail({
        to: dbRecord.username,
        subject: 'AKZ Perfumes — Owner Password Reset Code',
        text: `Assalam-o-Alaikum,\n\nYour 6-digit password reset code for the AKZ Perfumes Admin Dashboard is: ${code}\n\nThis code expires in 10 minutes. If you did not request this reset, please ignore this email.`,
        templateParams: {
          verification_code: code,
          timestamp_pkt: formatPktTimestamp(),
          device_info: deviceInfo,
        },
      });

      if (!emailResult.sent) {
        console.info(
          `[AKZ Owner Password Reset] Verification code for ${dbRecord.username}: ${code} (valid 10 minutes; configure EMAIL_SERVICE_ID/EMAIL_TEMPLATE_ID/EMAIL_PUBLIC_KEY or RESEND_API_KEY for direct email delivery)`
        );
      }

      res.json({
        ok: true,
        email: dbRecord.username,
        emailSent: emailResult.sent,
        message: emailResult.sent
          ? `A 6-digit reset code has been sent to ${dbRecord.username}. Enter it below with your new password.`
          : `Reset code generated for ${dbRecord.username} and logged to the server console. (Configure EmailJS or Resend in Settings -> Secrets to deliver reset codes directly via email.)`,
      });
    }
  );

  // Forgot Password Step 2: Verify 6-Digit Reset Code & Update Password in Database
  app.post(
    '/api/admin/auth/reset-password',
    async (req: Request, res: Response) => {
      const clientKey = getClientKey(req);
      const deviceInfo = sanitizeDeviceInfo(req.body?.deviceInfo, req);
      const expectedOwnerEmail = getEffectiveAuthorizedEmail();

      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      const lockout = getLockoutState(clientKey);
      if (lockout.locked) {
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: email || '(locked reset attempt)',
          reason: 'Rate Limit Lockout',
          deviceInfo,
          ipAddress: clientKey,
        });
        res.status(429).json({
          error: `Too many failed reset attempts. Locked for ${lockout.retryAfterSeconds} seconds.`,
          retryAfterSeconds: lockout.retryAfterSeconds,
        });
        return;
      }

      if (getEnvAdminPassword().length > 0) {
        res.status(400).json({
          error:
            'Admin password is currently controlled by server environment secrets.',
        });
        return;
      }

      const dbRecord = readAdminRecord();

      if (!isValidEmailAddress(email) || email !== expectedOwnerEmail) {
        recordFailedAttempt(clientKey);
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: email,
          reason: 'Unauthorized Email',
          deviceInfo,
          ipAddress: clientKey,
        });
        res.status(403).json({
          error: 'Access Denied: This email is not authorized for Admin access.',
        });
        return;
      }

      if (!/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Please enter the 6-digit reset code.' });
        return;
      }

      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: 'New password must be between 6 and 128 characters.',
        });
        return;
      }

      const pending = pendingPasswordResets.get(email);
      if (!pending || Date.now() > pending.exp) {
        pendingPasswordResets.delete(email);
        res.status(400).json({
          error:
            'Reset code expired or not found. Please request a new reset code.',
        });
        return;
      }

      if (
        !verifyVerificationCode('password-reset', email, code, pending.codeHash)
      ) {
        pending.attempts += 1;
        const attempt = recordFailedAttempt(clientKey);
        await logAndSendSecurityAlert({
          ownerEmail: expectedOwnerEmail,
          attemptedEmail: email,
          reason: 'Invalid Verification Code',
          deviceInfo,
          ipAddress: clientKey,
        });
        if (pending.attempts >= MAX_CODE_ATTEMPTS || attempt.lockedNow) {
          pendingPasswordResets.delete(email);
          res.status(429).json({
            error:
              'Too many incorrect reset codes. Please wait and request a fresh code.',
            retryAfterSeconds: attempt.retryAfterSeconds || 60,
          });
          return;
        }
        res.status(401).json({
          error:
            'Invalid reset code. Please check the 6-digit code and try again.',
        });
        return;
      }

      if (!dbRecord) {
        pendingPasswordResets.delete(email);
        res.status(404).json({ error: 'Owner record not found in database.' });
        return;
      }

      const { salt, hash } = hashPassword(newPassword);
      writeAdminRecord({
        ...dbRecord,
        passwordHash: hash,
        salt,
        updatedAt: new Date().toISOString(),
      });

      pendingPasswordResets.delete(email);
      activeSessions.clear();
      clearFailedAttempts(clientKey);

      res.json({
        ok: true,
        message: 'Owner password updated successfully. You can now sign in.',
      });
    }
  );

  // Change Owner Password in Database (Authenticated)
  app.post(
    '/api/admin/auth/change-password',
    requireSingleOwnerAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const envPassword = getEnvAdminPassword();
      if (envPassword.length > 0) {
        res.status(400).json({
          error:
            'Admin password is currently controlled by the server ADMIN_PASSWORD secret. Update or unset it in Settings -> Secrets to manage passwords in the database.',
        });
        return;
      }

      const dbRecord = readAdminRecord();
      if (!dbRecord) {
        res.status(404).json({ error: 'Owner record not found in database.' });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!currentPassword) {
        res
          .status(400)
          .json({ error: 'Please enter your current admin password.' });
        return;
      }

      if (
        !verifyScryptPassword(
          currentPassword,
          dbRecord.salt,
          dbRecord.passwordHash
        )
      ) {
        res
          .status(401)
          .json({ error: 'Current password does not match our records.' });
        return;
      }

      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: 'New password must be at least 6 characters long.',
        });
        return;
      }

      if (newPassword === currentPassword) {
        res.status(400).json({
          error: 'New password must be different from your current password.',
        });
        return;
      }

      const { salt, hash } = hashPassword(newPassword);
      writeAdminRecord({
        ...dbRecord,
        passwordHash: hash,
        salt,
        updatedAt: new Date().toISOString(),
      });

      res.json({
        ok: true,
        message: 'Admin password updated successfully in database',
      });
    }
  );

  // Protected Single-Owner: View & Clear Security Logs
  app.get(
    '/api/admin/security-logs',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const supaLogs = isSupabaseWriteConfigured()
        ? await fetchSecurityLogsFromSupabase()
        : null;
      const db = readStoreDb();
      res.json({ logs: supaLogs ?? db.securityLogs ?? [] });
    }
  );

  app.delete(
    '/api/admin/security-logs',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      db.securityLogs = [];
      writeStoreDb(db);
      await clearSecurityLogsInSupabase();
      res.json({ ok: true, logs: [] });
    }
  );

  // Logout & Revoke Server Session Token
  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (session) {
      activeSessions.delete(session.jti);
    }
    res.json({ ok: true });
  });

  // ===========================================================================
  // CUSTOMER ACCOUNTS (SEPARATE FROM SINGLE-OWNER ADMIN AUTHENTICATION)
  // ===========================================================================

  app.post('/api/customer/register', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid registration payload.' });
      return;
    }

    const fullName =
      typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
    const phone =
      typeof body.phone === 'string' ? body.phone.trim().slice(0, 32) : '';
    const phoneDigits = normalizeCustomerPhoneDigits(phone);
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const city =
      typeof body.city === 'string' ? body.city.trim().slice(0, 80) : '';
    const address =
      typeof body.address === 'string' ? body.address.trim().slice(0, 400) : '';
    const password =
      typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      res.status(400).json({
        error: 'Please enter a valid WhatsApp / mobile phone number.',
      });
      return;
    }
    if (!isValidEmailAddress(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (email === getEffectiveAuthorizedEmail()) {
      res.status(403).json({
        error:
          'This email is reserved for the store administrator. Please use a customer email.',
      });
      return;
    }
    if (city.length < 2) {
      res.status(400).json({ error: 'Please enter your city.' });
      return;
    }
    if (address.length < 5) {
      res.status(400).json({ error: 'Please enter your delivery address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    const supaCustomers = isSupabaseWriteConfigured()
      ? await fetchCustomersFromSupabase()
      : null;
    const localCustomers = readCustomersAuthDb();
    const customerSeen = new Set<string>();
    const customers: CustomerAuthRecord[] = [];
    for (const c of [...(supaCustomers || []), ...localCustomers]) {
      if (!customerSeen.has(c.id)) {
        customerSeen.add(c.id);
        customers.push(c);
      }
    }

    const duplicate = customers.find(
      (c) =>
        c.email.trim().toLowerCase() === email ||
        (phoneDigits.length >= 10 && c.phoneDigits === phoneDigits)
    );
    if (duplicate) {
      res.status(409).json({
        error:
          'An account with this email or phone number already exists. Please sign in instead.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newCustomer: CustomerAuthRecord = {
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      phone,
      phoneDigits,
      email,
      city,
      address,
      registeredAt: new Date().toISOString(),
      passwordHash: hash,
      salt,
    };

    const nextCustomers = [newCustomer, ...customers];
    writeCustomersAuthDb(nextCustomers);
    await upsertCustomerToSupabase(newCustomer);

    const db = readStoreDb();
    const supaOrders = isSupabaseWriteConfigured()
      ? await fetchOrdersFromSupabase()
      : null;
    const token = createCustomerToken(newCustomer.id);
    const sanitized = sanitizeCustomerRecord(
      newCustomer,
      supaOrders ?? db.orders
    );

    res.status(201).json({
      ok: true,
      token,
      customer: sanitized,
    });
  });

  app.post('/api/customer/login', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const now = Date.now();
    const lockEntry = failedCustomerLoginTracker.get(clientKey);
    if (lockEntry && lockEntry.lockedUntil > now) {
      const waitSec = Math.ceil((lockEntry.lockedUntil - now) / 1000);
      res.status(429).json({
        error: `Too many failed sign-in attempts. Please wait ${waitSec} seconds.`,
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const rawIdentifier =
      typeof body?.identifier === 'string'
        ? body.identifier
        : typeof body?.email === 'string'
          ? body.email
          : typeof body?.phone === 'string'
            ? body.phone
            : '';
    const identifier = rawIdentifier.trim();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({
        error: 'Please enter both your email/phone and password.',
      });
      return;
    }

    const lowerIdent = identifier.toLowerCase();
    if (lowerIdent === getEffectiveAuthorizedEmail()) {
      res.status(403).json({
        error:
          'This email belongs to the Admin portal. Please use a customer account or register as a customer.',
      });
      return;
    }

    const identDigits = normalizeCustomerPhoneDigits(identifier);
    const supaCustomers = isSupabaseWriteConfigured()
      ? await fetchCustomersFromSupabase()
      : null;
    const localCustomers = readCustomersAuthDb();
    const mergedMap = new Map<string, CustomerAuthRecord>();
    for (const c of localCustomers) mergedMap.set(c.id, c);
    for (const c of supaCustomers || []) mergedMap.set(c.id, c);
    const customers = Array.from(mergedMap.values());

    const matched = customers.find(
      (c) =>
        c.email.trim().toLowerCase() === lowerIdent ||
        (identDigits.length >= 10 && c.phoneDigits === identDigits)
    );

    if (
      !matched ||
      !verifyScryptPassword(password, matched.salt, matched.passwordHash)
    ) {
      const prev =
        lockEntry && lockEntry.lockedUntil <= now
          ? { failedCount: 0, lockedUntil: 0 }
          : lockEntry || { failedCount: 0, lockedUntil: 0 };
      prev.failedCount += 1;
      if (prev.failedCount >= MAX_FAILED_ATTEMPTS) {
        prev.lockedUntil = now + LOCKOUT_DURATION_MS;
      }
      failedCustomerLoginTracker.set(clientKey, prev);

      res.status(401).json({
        error: 'Invalid email/phone or password. Please check and try again.',
      });
      return;
    }

    if (isSupabaseOrderFallbackConfigured()) {
      void upsertCustomerToSupabase(matched);
    }

    failedCustomerLoginTracker.delete(clientKey);
    const db = readStoreDb();
    const supaOrders = isSupabaseWriteConfigured()
      ? await fetchOrdersFromSupabase()
      : null;
    const mergedOrdersMap = new Map<string, Record<string, unknown>>();
    for (const o of db.orders) {
      if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
    }
    for (const o of supaOrders || []) {
      if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
    }
    const token = createCustomerToken(matched.id);
    const sanitized = sanitizeCustomerRecord(
      matched,
      Array.from(mergedOrdersMap.values())
    );

    res.json({
      ok: true,
      token,
      customer: sanitized,
    });
  });

  app.get('/api/customer/session', async (req: Request, res: Response) => {
    const session = verifyCustomerBearerToken(req.headers.authorization);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    const supaCustomers = isSupabaseWriteConfigured()
      ? await fetchCustomersFromSupabase()
      : null;
    const localCustomers = readCustomersAuthDb();
    const mergedCustomersMap = new Map<string, CustomerAuthRecord>();
    for (const c of localCustomers) mergedCustomersMap.set(c.id, c);
    for (const c of supaCustomers || []) mergedCustomersMap.set(c.id, c);
    const matched = mergedCustomersMap.get(session.customerId) || null;
    if (!matched) {
      activeCustomerSessions.delete(session.jti);
      res.json({ authenticated: false });
      return;
    }
    const db = readStoreDb();
    const supaOrders = isSupabaseWriteConfigured()
      ? await fetchOrdersFromSupabase()
      : null;
    const mergedOrdersMap = new Map<string, Record<string, unknown>>();
    for (const o of db.orders) {
      if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
    }
    for (const o of supaOrders || []) {
      if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
    }
    res.json({
      authenticated: true,
      customer: sanitizeCustomerRecord(
        matched,
        Array.from(mergedOrdersMap.values())
      ),
    });
  });

  app.post('/api/customer/logout', (req: Request, res: Response) => {
    const session = verifyCustomerBearerToken(req.headers.authorization);
    if (session) {
      activeCustomerSessions.delete(session.jti);
      revokedCustomerTokenIds.add(session.jti);
    }
    res.json({ ok: true });
  });

  // ===========================================================================
  // STOREFRONT PUBLIC READ / CHECKOUT & SINGLE-OWNER PROTECTED MUTATIONS
  // ===========================================================================

  // Public read-only catalog, categories, website images (visible gallery photos only), visible brand reviews & storefront settings
  // Note: costPrice is strictly omitted from the public catalog endpoint.
  app.get('/api/store/catalog', async (_req: Request, res: Response) => {
    const db = readStoreDb();
    const supa = isSupabaseReadConfigured()
      ? await fetchPublicCatalogFromSupabase()
      : null;

    const products =
      supa && supa.products.length > 0
        ? supa.products.map((p) => stripProductPrivateCosts(p))
        : db.products.map((p) => stripProductPrivateCosts(p));
    const categories =
      supa && supa.categories.length > 0 ? supa.categories : db.categories;
    const storeSettings = supa?.storeSettings
      ? sanitizeStoreSettings(supa.storeSettings, db.storeSettings)
      : db.storeSettings;
    const websiteImages = supa?.websiteImages
      ? sanitizeWebsiteImages(supa.websiteImages, db.websiteImages)
      : db.websiteImages;
    const reviews =
      supa && supa.reviews.length > 0
        ? supa.reviews
        : (db.reviews || []).filter((r) => r.visible);

    res.json({
      products,
      categories,
      storeSettings,
      websiteImages: {
        ...websiteImages,
        galleryPhotos: (websiteImages.galleryPhotos || []).filter(
          (photo) => photo.visible
        ),
      },
      reviews,
    });
  });

  // Public customer order placement (append-only, forced Pending status, server-side auto profit separation)
  app.post('/api/store/orders', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    const customerSession = verifyCustomerBearerToken(req.headers.authorization);
    const supaCustomers = isSupabaseWriteConfigured()
      ? await fetchCustomersFromSupabase()
      : null;
    const localCustomersAuth = readCustomersAuthDb();
    const mergedAuthMap = new Map<string, CustomerAuthRecord>();
    for (const c of localCustomersAuth) mergedAuthMap.set(c.id, c);
    for (const c of supaCustomers || []) mergedAuthMap.set(c.id, c);
    const customersAuth = Array.from(mergedAuthMap.values());
    const sessionCustomer = customerSession
      ? customersAuth.find((c) => c.id === customerSession.customerId) || null
      : null;
    const bodyCustomerId =
      typeof body.customerId === 'string' ? body.customerId.trim().slice(0, 64) : '';
    const linkedCustomer =
      sessionCustomer ||
      (bodyCustomerId
        ? customersAuth.find((c) => c.id === bodyCustomerId) || null
        : null);

    const orderId =
      typeof body.orderId === 'string' && body.orderId.trim()
        ? body.orderId.trim().slice(0, 32)
        : `#AKZ-${Math.floor(1000 + Math.random() * 9000)}`;
    const customerName =
      typeof body.customerName === 'string' && body.customerName.trim()
        ? body.customerName.trim().slice(0, 120)
        : linkedCustomer?.fullName || 'Customer';
    const phone =
      typeof body.phone === 'string' && body.phone.trim()
        ? body.phone.trim().slice(0, 40)
        : linkedCustomer?.phone || '';
    const rawEmail =
      typeof body.customerEmail === 'string'
        ? body.customerEmail.trim().slice(0, 160)
        : linkedCustomer?.email || '';
    const customerEmail = isValidEmailAddress(rawEmail) ? rawEmail : undefined;
    const sendEmailReceipt = Boolean(customerEmail && body.sendEmailReceipt);

    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one item.' });
      return;
    }

    const db = readStoreDb();
    const supaProducts = isSupabaseWriteConfigured()
      ? await fetchAdminProductsFromSupabase()
      : null;
    const effectiveProducts =
      supaProducts && supaProducts.length > 0 ? supaProducts : db.products;

    const productMap = new Map<string, Record<string, unknown>>();
    for (const p of effectiveProducts) {
      if (typeof p.id === 'string') productMap.set(p.id, p);
    }

    const defaultCostPct = Math.min(
      100,
      Math.max(
        0,
        Number(db.storeSettings.defaultProductCostPercent ?? 55) || 55
      )
    );
    const autoCourierNationwide = Math.max(
      0,
      Math.round(
        Number(db.storeSettings.autoCourierDeductionNationwide ?? 250) || 0
      )
    );

    const snapshottedItems = body.items.map((rawItem) => {
      const item =
        rawItem && typeof rawItem === 'object'
          ? (rawItem as Record<string, unknown>)
          : {};
      const productId =
        typeof item.productId === 'string' ? item.productId : '';
      const matched = productMap.get(productId);
      const matchedVariants = Array.isArray(matched?.variants)
        ? (matched?.variants as VariantRecord[])
        : [];
      const sizeRaw =
        typeof item.size === 'string' && item.size.trim()
          ? item.size.trim().slice(0, 40)
          : matchedVariants[0]?.ml || '30ml';
      const matchedVariant =
        matchedVariants.find((v) => v.ml === sizeRaw) || matchedVariants[0];
      const size = sizeRaw;
      const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));

      const unitPrice = Math.max(
        0,
        Math.round(Number(matchedVariant?.price ?? item.unitPrice) || 0)
      );

      let costPrice = 0;
      if (
        typeof matchedVariant?.costPrice === 'number' &&
        Number.isFinite(matchedVariant.costPrice) &&
        matchedVariant.costPrice > 0
      ) {
        costPrice = Math.round(matchedVariant.costPrice);
      } else {
        costPrice = Math.max(
          0,
          Math.round(unitPrice * (defaultCostPct / 100))
        );
      }

      const itemProfit = (unitPrice - costPrice) * quantity;

      return {
        ...item,
        productId,
        size,
        quantity,
        unitPrice,
        sellingPrice: unitPrice,
        costPrice,
        itemProfit,
      };
    });

    const computedSubtotal = snapshottedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const deliveryFee = Math.max(
      0,
      Math.round(Number(body.deliveryFee) || 0)
    );
    const total = computedSubtotal + deliveryFee;
    const zone =
      body.zone && typeof body.zone === 'object'
        ? (body.zone as Record<string, unknown>)
        : {};
    const defaultDeliveryExpense =
      zone.id === 'nationwide' ? autoCourierNationwide : 0;
    const totalItemsCost = snapshottedItems.reduce(
      (sum, item) => sum + item.costPrice * item.quantity,
      0
    );
    const autoCost = totalItemsCost + defaultDeliveryExpense;
    const netProfit = total - autoCost;

    const newOrder: Record<string, unknown> = {
      orderId,
      createdAt:
        typeof body.createdAt === 'string'
          ? body.createdAt
          : new Date().toISOString(),
      ...(linkedCustomer ? { customerId: linkedCustomer.id } : {}),
      customerName,
      phone,
      ...(customerEmail ? { customerEmail, sendEmailReceipt } : {}),
      zone,
      address:
        typeof body.address === 'string' ? body.address.trim().slice(0, 400) : '',
      items: snapshottedItems,
      subtotal: computedSubtotal,
      deliveryFee,
      deliveryExpense: defaultDeliveryExpense,
      total,
      grossRevenue: total,
      autoCost,
      netProfit,
      method: body.method === 'WhatsApp' ? 'WhatsApp' : 'COD',
      status: 'Pending',
    };

    db.orders = [newOrder, ...db.orders.filter((o) => o.orderId !== orderId)];
    writeStoreDb(db);
    const supabaseSynced = await upsertOrderToSupabase(newOrder, linkedCustomer);
    const supabaseSyncError = supabaseSynced ? undefined : getLastSupabaseError() || undefined;

    const {
      deliveryExpense: _omittedDeliveryExpense,
      grossRevenue: _omittedGrossRevenue,
      autoCost: _omittedAutoCost,
      netProfit: _omittedNetProfit,
      ...publicOrderBase
    } = newOrder;
    const publicOrder: Record<string, unknown> = {
      ...publicOrderBase,
      items: snapshottedItems.map((item) => stripOrderItemPrivateFields(item)),
    };

    res.status(201).json({
      ok: true,
      supabaseSynced,
      ...(supabaseSyncError ? { supabaseSyncWarning: supabaseSyncError } : {}),
      order: publicOrder,
      customer: linkedCustomer
        ? sanitizeCustomerRecord(linkedCustomer, db.orders)
        : null,
    });
  });

  // Public single-order lookup by Order ID (returns non-sensitive tracking fields only)
  app.get(
    '/api/store/orders/track/:orderId',
    async (req: Request, res: Response) => {
      const rawParam = String(req.params.orderId || '')
        .trim()
        .toUpperCase()
        .replace(/^#/, '');
      if (!rawParam) {
        res.status(400).json({ error: 'Order ID is required.' });
        return;
      }

      if (isSupabaseReadConfigured()) {
        const supaTrack = await trackOrderPublicInSupabase(rawParam);
        if (supaTrack) {
          res.json(supaTrack);
          return;
        }
      }

      const db = readStoreDb();
      const matched = db.orders.find(
        (o) =>
          String(o.orderId || '')
            .toUpperCase()
            .replace(/^#/, '') === rawParam
      );
      if (!matched) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      res.json({
        orderId: matched.orderId,
        createdAt: matched.createdAt,
        customerName: matched.customerName,
        zone: matched.zone,
        items: Array.isArray(matched.items)
          ? matched.items.map((item) => stripOrderItemPrivateFields(item))
          : [],
        total: matched.total,
        method: matched.method,
        status: matched.status || 'Pending',
      });
    }
  );

  // Protected Single-Owner: Read Full Product Catalog (including private variant costPrice)
  app.get(
    '/api/admin/store/products',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const supaProducts = isSupabaseWriteConfigured()
        ? await fetchAdminProductsFromSupabase()
        : null;
      res.json({
        products:
          supaProducts && supaProducts.length > 0 ? supaProducts : db.products,
      });
    }
  );

  // Protected Single-Owner: Read All Customer Orders (with COGS & profit snapshot hydration)
  app.get(
    '/api/admin/store/orders',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const [supaOrders, supaProducts] = isSupabaseWriteConfigured()
        ? await Promise.all([
            fetchOrdersFromSupabase(),
            fetchAdminProductsFromSupabase(),
          ])
        : [null, null];
      const mergedOrdersMap = new Map<string, Record<string, unknown>>();
      for (const o of db.orders) {
        if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
      }
      for (const o of supaOrders || []) {
        if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
      }
      const activeOrders = Array.from(mergedOrdersMap.values()).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      const activeProducts =
        supaProducts && supaProducts.length > 0 ? supaProducts : db.products;
      res.json({
        orders: activeOrders.map((order) =>
          enrichOrderForAdmin(order, activeProducts, db.storeSettings)
        ),
      });
    }
  );

  // Protected Single-Owner: Read Registered Customer Directory (passwordHash/salt strictly omitted)
  app.get(
    '/api/admin/customers',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const [supaCustomers, supaOrders] = isSupabaseWriteConfigured()
        ? await Promise.all([
            fetchCustomersFromSupabase(),
            fetchOrdersFromSupabase(),
          ])
        : [null, null];
      const mergedCustomersMap = new Map<string, CustomerAuthRecord>();
      for (const c of readCustomersAuthDb()) mergedCustomersMap.set(c.id, c);
      for (const c of supaCustomers || []) mergedCustomersMap.set(c.id, c);
      const activeCustomers = Array.from(mergedCustomersMap.values());

      const mergedOrdersMap = new Map<string, Record<string, unknown>>();
      for (const o of db.orders) {
        if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
      }
      for (const o of supaOrders || []) {
        if (typeof o.orderId === 'string') mergedOrdersMap.set(o.orderId, o);
      }
      const activeOrders = Array.from(mergedOrdersMap.values());

      const customers = activeCustomers
        .map((c) => sanitizeCustomerRecord(c, activeOrders))
        .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
      res.json({ customers });
    }
  );

  // Protected Single-Owner: Create or Update Product (with dynamic ML variants & private costPrice)
  app.post(
    '/api/admin/store/products',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const rawProduct = req.body as Record<string, unknown> | null;
      if (
        !rawProduct ||
        typeof rawProduct !== 'object' ||
        typeof rawProduct.id !== 'string'
      ) {
        res.status(400).json({ error: 'Invalid product payload.' });
        return;
      }

      const product = ensureProductVariants(rawProduct);
      const db = readStoreDb();
      const exists = db.products.some((p) => p.id === product.id);
      db.products = exists
        ? db.products.map((p) => (p.id === product.id ? product : p))
        : [product, ...db.products];
      writeStoreDb(db);
      await upsertProductToSupabase(product);
      const supaProducts = isSupabaseWriteConfigured()
        ? await fetchAdminProductsFromSupabase()
        : null;
      res.json({
        ok: true,
        products:
          supaProducts && supaProducts.length > 0 ? supaProducts : db.products,
      });
    }
  );

  // Protected Single-Owner: Delete Product
  app.delete(
    '/api/admin/store/products/:id',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const productId = String(req.params.id || '').trim();
      const db = readStoreDb();
      db.products = db.products.filter((p) => p.id !== productId);
      writeStoreDb(db);
      await deleteProductFromSupabase(productId);
      res.json({ ok: true, products: db.products });
    }
  );

  // Protected Single-Owner: Toggle Product Stock
  app.patch(
    '/api/admin/store/products/:id/stock',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const productId = String(req.params.id || '').trim();
      const db = readStoreDb();
      let updatedProduct: Record<string, unknown> | null = null;
      db.products = db.products.map((p) => {
        if (p.id !== productId) return p;
        updatedProduct = { ...p, inStock: !Boolean(p.inStock) };
        return updatedProduct;
      });
      writeStoreDb(db);
      if (updatedProduct) {
        await upsertProductToSupabase(updatedProduct);
      }
      res.json({ ok: true, products: db.products });
    }
  );

  // Protected Single-Owner: Reset Catalog to Defaults
  app.post(
    '/api/admin/store/products/reset',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      db.products = DEFAULT_PRODUCTS.map((p) => ensureProductVariants({ ...p }));
      writeStoreDb(db);
      await replaceAllProductsInSupabase(db.products);
      res.json({ ok: true, products: db.products });
    }
  );

  // Protected Single-Owner: Create or Update Category (also cascades category rename to products)
  app.post(
    '/api/admin/store/categories',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const sanitized = sanitizeCategory(
        req.body as Record<string, unknown> | null,
        SHOP_BANNER_DEFAULT_URL
      );
      if (!sanitized) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }

      const db = readStoreDb();
      const duplicateName = (db.categories || []).find(
        (c) =>
          c.id !== sanitized.id &&
          c.name.trim().toLowerCase() === sanitized.name.trim().toLowerCase()
      );
      if (duplicateName) {
        res.status(400).json({
          error: `Category "${duplicateName.name}" already exists.`,
        });
        return;
      }

      const existing = (db.categories || []).find((c) => c.id === sanitized.id);
      if (existing) {
        if (existing.name !== sanitized.name) {
          db.products = db.products.map((p) =>
            p.category === existing.name ? { ...p, category: sanitized.name } : p
          );
          await replaceAllProductsInSupabase(db.products);
        }
        db.categories = db.categories.map((c) =>
          c.id === sanitized.id ? sanitized : c
        );
      } else {
        db.categories = [...(db.categories || []), sanitized];
      }

      if (sanitized.id === 'cat-oud') {
        db.websiteImages.categoryOudUrl = sanitized.image;
      } else if (sanitized.id === 'cat-fresh') {
        db.websiteImages.categoryFreshUrl = sanitized.image;
      } else if (sanitized.id === 'cat-attars') {
        db.websiteImages.categoryAttarsUrl = sanitized.image;
      } else if (sanitized.id === 'cat-gift-sets') {
        db.websiteImages.categoryGiftSetsUrl = sanitized.image;
      }

      writeStoreDb(db);
      await upsertCategoriesToSupabase(db.categories);
      await upsertWebsiteContentToSupabase(
        db.websiteImages as unknown as Record<string, unknown>
      );
      res.json({
        ok: true,
        categories: db.categories,
        products: db.products,
      });
    }
  );

  // Protected Single-Owner: Delete Category
  app.delete(
    '/api/admin/store/categories/:id',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const categoryId = decodeURIComponent(String(req.params.id || '')).trim();
      const db = readStoreDb();
      db.categories = (db.categories || []).filter((c) => c.id !== categoryId);
      writeStoreDb(db);
      await upsertCategoriesToSupabase(db.categories);
      res.json({ ok: true, categories: db.categories });
    }
  );

  // Protected Single-Owner: Reset Categories to Defaults
  app.post(
    '/api/admin/store/categories/reset',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      db.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      db.websiteImages = {
        ...db.websiteImages,
        categoryOudUrl: DEFAULT_WEBSITE_IMAGES.categoryOudUrl,
        categoryFreshUrl: DEFAULT_WEBSITE_IMAGES.categoryFreshUrl,
        categoryAttarsUrl: DEFAULT_WEBSITE_IMAGES.categoryAttarsUrl,
        categoryGiftSetsUrl: DEFAULT_WEBSITE_IMAGES.categoryGiftSetsUrl,
      };
      writeStoreDb(db);
      await upsertCategoriesToSupabase(db.categories);
      await upsertWebsiteContentToSupabase(
        db.websiteImages as unknown as Record<string, unknown>
      );
      res.json({ ok: true, categories: db.categories });
    }
  );

  // Protected Single-Owner: Update Order Status
  app.patch(
    '/api/admin/store/orders/:orderId/status',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = decodeURIComponent(String(req.params.orderId || ''));
      const status = typeof req.body?.status === 'string' ? req.body.status : '';
      const allowed = [
        'Pending',
        'Confirmed',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
      ];
      if (!allowed.includes(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const db = readStoreDb();
      const supaOrders = isSupabaseWriteConfigured()
        ? await fetchOrdersFromSupabase()
        : null;
      const mergedMap = new Map<string, Record<string, unknown>>();
      for (const o of db.orders) {
        if (typeof o.orderId === 'string') mergedMap.set(o.orderId, o);
      }
      for (const o of supaOrders || []) {
        if (typeof o.orderId === 'string') mergedMap.set(o.orderId, o);
      }
      const baseOrders = Array.from(mergedMap.values()).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      const nextOrders: Record<string, unknown>[] = baseOrders.map((o) =>
        o.orderId === orderId ? { ...o, status } : o
      );
      const updatedOrder = nextOrders.find((o) => o.orderId === orderId) || null;
      db.orders = nextOrders;
      writeStoreDb(db);
      if (updatedOrder) {
        const localCusts = readCustomersAuthDb();
        const cid = updatedOrder.customerId ? String(updatedOrder.customerId) : '';
        const cust = cid ? localCusts.find((c) => c.id === cid) || null : null;
        await upsertOrderToSupabase(updatedOrder, cust);
      }
      res.json({
        ok: true,
        orders: nextOrders.map((o) =>
          enrichOrderForAdmin(o, db.products, db.storeSettings)
        ),
      });
    }
  );

  // Protected Single-Owner: Update Order Delivery Expense (Rs.)
  app.patch(
    '/api/admin/store/orders/:orderId/delivery-expense',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = decodeURIComponent(String(req.params.orderId || ''));
      const rawExpense = Number(req.body?.deliveryExpense);
      if (!Number.isFinite(rawExpense) || rawExpense < 0 || rawExpense > 500000) {
        res.status(400).json({
          error: 'Delivery expense must be a valid non-negative amount.',
        });
        return;
      }

      const db = readStoreDb();
      const supaOrders = isSupabaseWriteConfigured()
        ? await fetchOrdersFromSupabase()
        : null;
      const mergedMap = new Map<string, Record<string, unknown>>();
      for (const o of db.orders) {
        if (typeof o.orderId === 'string') mergedMap.set(o.orderId, o);
      }
      for (const o of supaOrders || []) {
        if (typeof o.orderId === 'string') mergedMap.set(o.orderId, o);
      }
      const baseOrders = Array.from(mergedMap.values()).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      const exists = baseOrders.some((o) => o.orderId === orderId);
      if (!exists) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const sanitizedExpense = Math.round(rawExpense);
      const nextOrders = baseOrders.map((o) =>
        o.orderId === orderId
          ? enrichOrderForAdmin(
              { ...o, deliveryExpense: sanitizedExpense },
              db.products,
              db.storeSettings
            )
          : o
      );
      const updatedOrder = nextOrders.find((o) => o.orderId === orderId) || null;
      db.orders = nextOrders;
      writeStoreDb(db);
      if (updatedOrder) {
        const localCusts = readCustomersAuthDb();
        const cid = updatedOrder.customerId ? String(updatedOrder.customerId) : '';
        const cust = cid ? localCusts.find((c) => c.id === cid) || null : null;
        await upsertOrderToSupabase(updatedOrder, cust);
      }
      res.json({
        ok: true,
        orders: nextOrders.map((o) =>
          enrichOrderForAdmin(o, db.products, db.storeSettings)
        ),
      });
    }
  );

  // Protected Single-Owner: Update Store Settings
  app.put(
    '/api/admin/store/settings',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const raw = req.body as Record<string, unknown> | null;
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({ error: 'Invalid settings payload.' });
        return;
      }
      const db = readStoreDb();
      db.storeSettings = sanitizeStoreSettings(raw, db.storeSettings);
      writeStoreDb(db);
      await upsertStoreSettingsToSupabase(db.storeSettings);
      res.json({ ok: true, storeSettings: db.storeSettings });
    }
  );

  // Protected Single-Owner: Read All Website Images & Full Lookbook Gallery (including hidden photos)
  app.get(
    '/api/admin/store/website-images',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const supa = isSupabaseReadConfigured()
        ? await fetchPublicCatalogFromSupabase()
        : null;
      const websiteImages = supa?.websiteImages
        ? sanitizeWebsiteImages(supa.websiteImages, db.websiteImages)
        : db.websiteImages;
      res.json({ websiteImages });
    }
  );

  // Protected Single-Owner: Update Website Visuals (Hero Slides, Categories, Story, Banners, Gallery & Brand Logo)
  app.put(
    '/api/admin/store/website-images',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const raw = req.body as Record<string, unknown> | null;
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({ error: 'Invalid website images payload.' });
        return;
      }
      const db = readStoreDb();
      db.websiteImages = sanitizeWebsiteImages(raw, db.websiteImages);
      const nextStoreSettings = { ...db.storeSettings };
      if (typeof raw.brandLogoUrl === 'string' && raw.brandLogoUrl.trim()) {
        nextStoreSettings.brandLogoUrl = sanitizeImageUrl(
          raw.brandLogoUrl,
          String(db.storeSettings.brandLogoUrl || BRAND_LOGO_URL)
        );
      }
      if (typeof raw.brandName === 'string' && raw.brandName.trim()) {
        nextStoreSettings.storeName = raw.brandName.trim().slice(0, 80);
      }
      if (typeof raw.brandTagline === 'string' && raw.brandTagline.trim()) {
        nextStoreSettings.brandTagline = raw.brandTagline.trim().slice(0, 140);
      }
      db.storeSettings = nextStoreSettings;
      writeStoreDb(db);
      await upsertWebsiteContentToSupabase(
        db.websiteImages as unknown as Record<string, unknown>
      );
      await upsertStoreSettingsToSupabase(db.storeSettings);
      res.json({
        ok: true,
        websiteImages: db.websiteImages,
        storeSettings: db.storeSettings,
      });
    }
  );

  // Protected Single-Owner: Read All Brand Reviews (including hidden)
  app.get(
    '/api/admin/store/reviews',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const supaReviews = isSupabaseWriteConfigured()
        ? await fetchAllReviewsFromSupabase()
        : null;
      res.json({ reviews: supaReviews ?? db.reviews ?? [] });
    }
  );

  // Protected Single-Owner: Create or Update Brand Review
  app.post(
    '/api/admin/store/reviews',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const sanitized = sanitizeBrandReview(
        req.body as Record<string, unknown> | null
      );
      if (!sanitized) {
        res.status(400).json({
          error: 'Customer name and testimonial feedback quote are required.',
        });
        return;
      }
      const db = readStoreDb();
      const exists = (db.reviews || []).some((r) => r.id === sanitized.id);
      db.reviews = exists
        ? db.reviews.map((r) => (r.id === sanitized.id ? sanitized : r))
        : [sanitized, ...(db.reviews || [])];
      writeStoreDb(db);
      await upsertReviewToSupabase(
        sanitized as unknown as Record<string, unknown>
      );
      res.json({ ok: true, reviews: db.reviews });
    }
  );

  // Protected Single-Owner: Toggle Brand Review Visibility
  app.patch(
    '/api/admin/store/reviews/:id/visibility',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const reviewId = String(req.params.id || '').trim();
      const db = readStoreDb();
      let updatedReview: BrandReviewRecord | null = null;
      db.reviews = (db.reviews || []).map((r) => {
        if (r.id !== reviewId) return r;
        updatedReview = { ...r, visible: !r.visible };
        return updatedReview;
      });
      writeStoreDb(db);
      if (updatedReview) {
        await upsertReviewToSupabase(
          updatedReview as unknown as Record<string, unknown>
        );
      }
      res.json({ ok: true, reviews: db.reviews });
    }
  );

  // Protected Single-Owner: Delete Brand Review
  app.delete(
    '/api/admin/store/reviews/:id',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const reviewId = String(req.params.id || '').trim();
      const db = readStoreDb();
      db.reviews = (db.reviews || []).filter((r) => r.id !== reviewId);
      writeStoreDb(db);
      await deleteReviewFromSupabase(reviewId);
      res.json({ ok: true, reviews: db.reviews });
    }
  );

  // Protected Single-Owner: Import JSON Backup
  app.post(
    '/api/admin/store/import',
    requireSingleOwnerAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        storeSettings?: Record<string, unknown>;
        products?: Record<string, unknown>[];
        categories?: Record<string, unknown>[];
        websiteImages?: Record<string, unknown>;
        reviews?: Record<string, unknown>[];
      } | null;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid backup payload.' });
        return;
      }
      const db = readStoreDb();
      if (body.storeSettings && typeof body.storeSettings === 'object') {
        db.storeSettings = sanitizeStoreSettings(
          body.storeSettings,
          db.storeSettings
        );
        await upsertStoreSettingsToSupabase(db.storeSettings);
      }
      if (body.websiteImages && typeof body.websiteImages === 'object') {
        db.websiteImages = sanitizeWebsiteImages(
          body.websiteImages,
          db.websiteImages
        );
        await upsertWebsiteContentToSupabase(
          db.websiteImages as unknown as Record<string, unknown>
        );
      }
      if (Array.isArray(body.categories)) {
        const sanitizedCategories = body.categories
          .map((item) => sanitizeCategory(item))
          .filter((item): item is StoreCategoryRecord => item !== null);
        if (sanitizedCategories.length > 0) {
          db.categories = sanitizedCategories;
          await upsertCategoriesToSupabase(db.categories);
        }
      }
      if (Array.isArray(body.reviews)) {
        const sanitizedReviews = body.reviews
          .map((item) => sanitizeBrandReview(item))
          .filter((item): item is BrandReviewRecord => item !== null);
        if (sanitizedReviews.length > 0) {
          db.reviews = sanitizedReviews;
          for (const rev of sanitizedReviews) {
            await upsertReviewToSupabase(
              rev as unknown as Record<string, unknown>
            );
          }
        }
      }
      if (Array.isArray(body.products) && body.products.length > 0) {
        db.products = body.products.map((p) => ensureProductVariants(p));
        await replaceAllProductsInSupabase(db.products);
      }
      writeStoreDb(db);
      res.json({
        ok: true,
        products: db.products,
        categories: db.categories,
        storeSettings: db.storeSettings,
        websiteImages: db.websiteImages,
        reviews: db.reviews,
      });
    }
  );

  // Protected Single-Owner: Supabase Database Diagnostics & Manual Sync
  app.get(
    '/api/admin/supabase/status',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const localCustomers = readCustomersAuthDb();
      const diagnostics = await getSupabaseDiagnostics();
      res.json({
        ...diagnostics,
        localOrdersCount: db.orders.length,
        localCustomersCount: localCustomers.length,
      });
    }
  );

  app.post(
    '/api/admin/supabase/sync',
    requireSingleOwnerAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const db = readStoreDb();
      const localCustomers = readCustomersAuthDb();
      const result = await syncLocalStoreToSupabase({
        categories: db.categories,
        products: db.products,
        storeSettings: db.storeSettings,
        websiteImages: db.websiteImages as unknown as Record<string, unknown>,
        reviews: db.reviews as unknown as Record<string, unknown>[],
        customers: localCustomers,
        orders: db.orders,
      });
      const diagnostics = await getSupabaseDiagnostics();
      res.json({
        ...result,
        status: {
          ...diagnostics,
          localOrdersCount: db.orders.length,
          localCustomersCount: localCustomers.length,
        },
      });
    }
  );

  // Frontend Serving (Vite Dev Middleware vs Production Static Build)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AKZ Perfumes server listening on http://0.0.0.0:${PORT}`);
    if (isSupabaseOrderFallbackConfigured()) {
      const db = readStoreDb();
      const localCustomers = readCustomersAuthDb();
      void syncLocalStoreToSupabase({
        categories: db.categories,
        products: db.products,
        storeSettings: db.storeSettings,
        websiteImages: db.websiteImages as unknown as Record<string, unknown>,
        reviews: db.reviews as unknown as Record<string, unknown>[],
        customers: localCustomers,
        orders: db.orders,
      }).then((res) => {
        if (res.error) {
          console.warn(`[AKZ Supabase] Startup sync warning: ${res.error}`);
        } else {
          console.info(
            `[AKZ Supabase] Startup sync complete (${res.syncedOrders} orders, ${res.syncedCustomers} customers).`
          );
        }
      });
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
