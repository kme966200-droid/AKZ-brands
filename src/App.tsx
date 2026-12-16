/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginSuccessPayload } from './components/AdminLoginModal';
import { AdminRouteGuard } from './components/AdminRouteGuard';
import { CartDrawer } from './components/CartDrawer';
import { CustomerAuthModal } from './components/CustomerAuthModal';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { InfoModalType, InfoModals } from './components/InfoModals';
import {
  BRAND_LOGO_URL,
  DEFAULT_BRAND_REVIEWS,
  DEFAULT_CATEGORIES,
  DEFAULT_GALLERY_PHOTOS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_OUR_STORY,
  DEFAULT_PATRONS_EYEBROW,
  DEFAULT_PATRONS_HEADING,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_WEBSITE_IMAGES,
  PRODUCTS,
  SHOP_BANNER_DEFAULT_URL,
} from './data/products';
import { AboutPage } from './pages/AboutPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { ShopPage } from './pages/ShopPage';
import {
  BottleSize,
  BrandReview,
  CartItem,
  CustomerAccount,
  OrderStatus,
  OurStoryData,
  PlacedOrder,
  Product,
  ProductCategory,
  SecurityLogEntry,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from './types';
import {
  AdminAuthError,
  logoutAdmin,
  toggleAdminTwoFactor,
  verifyAdminSession,
} from './utils/adminAuth';
import {
  buildQuickCartWhatsAppUrl,
  buildSingleProductWhatsAppUrl,
  generateOrderId,
  getProductVariant,
  inferDeliveryZoneFromCity,
  isSwatCity,
  migrateLegacyProduct,
} from './utils/format';
import { AppRoute, navigateTo, parseHashRoute } from './utils/router';
import {
  adminDeleteCategory,
  adminDeleteProduct,
  adminDeleteReview,
  adminResetCatalog,
  adminResetCategories,
  adminSaveCategory,
  adminSaveProduct,
  adminSaveReview,
  adminSaveSettings,
  adminSaveWebsiteImages,
  adminToggleProductStock,
  adminToggleReviewVisibility,
  adminUpdateOrderDeliveryExpense,
  adminUpdateOrderStatus,
  clearSecurityLogs,
  fetchAdminCustomers,
  fetchAdminOrders,
  fetchAdminProducts,
  fetchAdminReviews,
  fetchAdminSupabaseStatus,
  fetchAdminWebsiteImages,
  fetchPublicCatalog,
  fetchSecurityLogs,
  logoutCustomerAccount,
  submitCustomerOrder,
  SupabaseSyncStatus,
  syncAdminDataToSupabase,
  verifyCustomerSession,
} from './utils/storeApi';

const CART_STORAGE_KEY = 'akz_swat_cart_v1';
const ORDERS_STORAGE_KEY = 'akz_swat_orders_v1';
const CUSTOMERS_STORAGE_KEY = 'akz_customers';
const CUSTOMER_TOKEN_STORAGE_KEY = 'akz_customer_token';
const CURRENT_CUSTOMER_STORAGE_KEY = 'akz_current_customer';
const PRODUCTS_STORAGE_KEY = 'akz_perfumes_v3_variants';
const LEGACY_PRODUCTS_STORAGE_KEY = 'akz_swat_products_v1';
const CATEGORIES_STORAGE_KEY = 'akz_swat_categories_v1';
const SETTINGS_STORAGE_KEY = 'akz_swat_settings_v1';
const WEBSITE_IMAGES_STORAGE_KEY = 'akz_swat_website_images_v1';
const OUR_STORY_STORAGE_KEY = 'akz_our_story';
const LEGACY_OUR_STORY_STORAGE_KEY = 'akz_our_story_v1';
const REVIEWS_STORAGE_KEY = 'akz_swat_reviews_v1';

function loadInitialCustomerToken(): string | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_TOKEN_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function loadInitialCurrentCustomer(): CustomerAccount | null {
  try {
    const raw = localStorage.getItem(CURRENT_CUSTOMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeCustomerForStorage(parsed);
  } catch {
    return null;
  }
}

type PendingCustomerAction =
  | {
      type: 'add-to-cart';
      product: Product;
      size: BottleSize;
      quantity: number;
      description: string;
    }
  | {
      type: 'checkout';
      description: string;
    }
  | {
      type: 'whatsapp-single';
      product: Product;
      size: BottleSize;
      unitPrice: number;
      quantity: number;
      description: string;
    }
  | {
      type: 'whatsapp-cart';
      cartItems: CartItem[];
      description: string;
    };

function sanitizeCustomerForStorage(raw: unknown): CustomerAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  const fullName = typeof rec.fullName === 'string' ? rec.fullName.trim() : '';
  const email =
    typeof rec.email === 'string' ? rec.email.trim().toLowerCase() : '';
  if (!id || !fullName || !email) return null;
  return {
    id,
    fullName,
    phone: typeof rec.phone === 'string' ? rec.phone.trim() : '',
    email,
    city: typeof rec.city === 'string' ? rec.city.trim() : '',
    address: typeof rec.address === 'string' ? rec.address.trim() : '',
    registeredAt:
      typeof rec.registeredAt === 'string' && rec.registeredAt.trim()
        ? rec.registeredAt
        : new Date().toISOString(),
    totalOrders: Math.max(0, Math.round(Number(rec.totalOrders) || 0)),
    totalSpent: Math.max(0, Math.round(Number(rec.totalSpent) || 0)),
  };
}

function loadInitialCustomers(): CustomerAccount[] {
  try {
    const raw = localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeCustomerForStorage)
      .filter((c): c is CustomerAccount => c !== null);
  } catch {
    return [];
  }
}

function stripPrivateVariantCosts(product: Product): Product {
  return {
    ...product,
    variants: (product.variants || []).map(({ costPrice: _omit, ...pub }) => pub),
  };
}

function loadInitialProducts(): Product[] {
  try {
    const rawV3 = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    const rawLegacy = localStorage.getItem(LEGACY_PRODUCTS_STORAGE_KEY);
    const raw = rawV3 || rawLegacy;
    if (!raw) return PRODUCTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((p) =>
        stripPrivateVariantCosts(migrateLegacyProduct(p as Record<string, unknown>))
      );
    }
    return PRODUCTS;
  } catch {
    return PRODUCTS;
  }
}

function loadInitialCategories(): StoreCategory[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .filter((c) => c && typeof c === 'object' && typeof c.name === 'string')
        .map((c, idx) => ({
          id:
            typeof c.id === 'string' && c.id.trim()
              ? c.id.trim()
              : `cat-${idx}`,
          name: String(c.name).trim(),
          tagline: typeof c.tagline === 'string' ? c.tagline.trim() : '',
          image:
            typeof c.image === 'string' && c.image.trim()
              ? c.image.trim()
              : SHOP_BANNER_DEFAULT_URL,
        }))
        .filter((c) => c.name.length > 0);
    }
    return DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

function sanitizeSettings(
  raw: Partial<StoreSettings> | null | undefined,
  fallback: StoreSettings = DEFAULT_STORE_SETTINGS
): StoreSettings {
  if (!raw || typeof raw !== 'object') return fallback;
  const pickStr = (val: unknown, def: string, allowEmpty = false): string => {
    if (typeof val !== 'string') return def;
    const trimmed = val.trim();
    return allowEmpty ? trimmed : trimmed || def;
  };
  const pickNum = (val: unknown, def: number): number => {
    return typeof val === 'number' && Number.isFinite(val) && val >= 0
      ? val
      : def;
  };

  return {
    storeName: pickStr(raw.storeName, fallback.storeName),
    brandTagline: pickStr(raw.brandTagline, fallback.brandTagline),
    brandLogoUrl: pickStr(raw.brandLogoUrl, fallback.brandLogoUrl),
    whatsappNumber: pickStr(raw.whatsappNumber, fallback.whatsappNumber),
    defaultWhatsappMessage: pickStr(
      raw.defaultWhatsappMessage,
      fallback.defaultWhatsappMessage
    ),
    sameAsWhatsapp:
      typeof raw.sameAsWhatsapp === 'boolean'
        ? raw.sameAsWhatsapp
        : fallback.sameAsWhatsapp,
    callNumber: pickStr(raw.callNumber, fallback.callNumber, true),
    email: pickStr(raw.email, fallback.email, true),
    address: pickStr(raw.address, fallback.address, true),
    businessHours: pickStr(raw.businessHours, fallback.businessHours, true),
    announcementText: pickStr(raw.announcementText, fallback.announcementText),
    swatDeliveryFee: pickNum(raw.swatDeliveryFee, fallback.swatDeliveryFee),
    nationwideShippingFee: pickNum(
      raw.nationwideShippingFee,
      fallback.nationwideShippingFee
    ),
    freeShippingThreshold: pickNum(
      raw.freeShippingThreshold,
      fallback.freeShippingThreshold
    ),
    defaultProductCostPercent:
      typeof raw.defaultProductCostPercent === 'number' &&
      Number.isFinite(raw.defaultProductCostPercent) &&
      raw.defaultProductCostPercent >= 0 &&
      raw.defaultProductCostPercent <= 100
        ? Math.round(raw.defaultProductCostPercent)
        : fallback.defaultProductCostPercent,
    autoCourierDeductionNationwide: pickNum(
      raw.autoCourierDeductionNationwide,
      fallback.autoCourierDeductionNationwide
    ),
    instagramUrl: pickStr(raw.instagramUrl, fallback.instagramUrl, true),
    facebookUrl: pickStr(raw.facebookUrl, fallback.facebookUrl, true),
    tiktokUrl: pickStr(raw.tiktokUrl, fallback.tiktokUrl, true),
    googleMapsUrl: pickStr(raw.googleMapsUrl, fallback.googleMapsUrl, true),
  };
}

function loadInitialSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    const parsed = JSON.parse(raw);
    return sanitizeSettings(parsed, DEFAULT_STORE_SETTINGS);
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialOrders(): PlacedOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((o) => ({
      ...o,
      status: o.status || 'Pending',
    }));
  } catch {
    return [];
  }
}

function sanitizeWebsiteImagesState(
  raw: Partial<WebsiteImages> | null | undefined,
  fallback: WebsiteImages = DEFAULT_WEBSITE_IMAGES
): WebsiteImages {
  if (!raw || typeof raw !== 'object') return fallback;
  const pickUrl = (val: unknown, def: string): string => {
    if (typeof val !== 'string') return def;
    const trimmed = val.trim();
    return trimmed || def;
  };

  const fallbackSlides =
    Array.isArray(fallback.heroSlides) && fallback.heroSlides.length > 0
      ? fallback.heroSlides
      : DEFAULT_HERO_SLIDES;

  const rawSlides = Array.isArray(raw.heroSlides) ? raw.heroSlides : null;
  const heroSlides = rawSlides
    ? [0, 1, 2].map((idx) => {
        const def = fallbackSlides[idx] || DEFAULT_HERO_SLIDES[idx];
        const s = rawSlides[idx];
        if (!s || typeof s !== 'object') return { ...def };
        return {
          id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : def.id,
          imageUrl: pickUrl(s.imageUrl, def.imageUrl),
          headline:
            typeof s.headline === 'string' ? s.headline : def.headline || '',
          subtext:
            typeof s.subtext === 'string' ? s.subtext : def.subtext || '',
          active: typeof s.active === 'boolean' ? s.active : def.active,
        };
      })
    : fallbackSlides.map((s) => ({ ...s }));

  if (!heroSlides.some((s) => s.active)) {
    heroSlides[0].active = true;
  }

  const gallerySource = Array.isArray(raw.galleryPhotos)
    ? raw.galleryPhotos
    : Array.isArray(fallback.galleryPhotos)
    ? fallback.galleryPhotos
    : DEFAULT_GALLERY_PHOTOS;

  const galleryPhotos = gallerySource
    .filter((g) => g && typeof g === 'object' && typeof g.imageUrl === 'string')
    .map((g, idx) => ({
      id:
        typeof g.id === 'string' && g.id.trim()
          ? g.id.trim()
          : `gal-${Date.now()}-${idx}`,
      imageUrl: g.imageUrl.trim(),
      caption: typeof g.caption === 'string' ? g.caption.trim() : '',
      visible: typeof g.visible === 'boolean' ? g.visible : true,
      createdAt:
        typeof g.createdAt === 'string' && g.createdAt.trim()
          ? g.createdAt
          : new Date().toISOString(),
    }))
    .filter((g) => g.imageUrl.length > 0);

  const sanitizeOurStoryState = (
    storyRaw: unknown,
    storyFallback: OurStoryData = DEFAULT_OUR_STORY,
    legacyStoryUrl?: unknown
  ): OurStoryData => {
    const baseFallback = storyFallback || DEFAULT_OUR_STORY;
    const resolvedLegacyUrl = pickUrl(legacyStoryUrl, baseFallback.imageUrl);
    if (!storyRaw || typeof storyRaw !== 'object') {
      return {
        ...baseFallback,
        imageUrl: resolvedLegacyUrl,
      };
    }
    const rec = storyRaw as Partial<OurStoryData>;
    return {
      eyebrow:
        typeof rec.eyebrow === 'string' && rec.eyebrow.trim()
          ? rec.eyebrow.trim()
          : baseFallback.eyebrow || DEFAULT_OUR_STORY.eyebrow,
      heading:
        typeof rec.heading === 'string' && rec.heading.trim()
          ? rec.heading.trim()
          : baseFallback.heading || DEFAULT_OUR_STORY.heading,
      paragraph1:
        typeof rec.paragraph1 === 'string' && rec.paragraph1.trim()
          ? rec.paragraph1.trim()
          : baseFallback.paragraph1 || DEFAULT_OUR_STORY.paragraph1,
      paragraph2:
        typeof rec.paragraph2 === 'string'
          ? rec.paragraph2.trim()
          : baseFallback.paragraph2 || DEFAULT_OUR_STORY.paragraph2,
      quote:
        typeof rec.quote === 'string'
          ? rec.quote.trim()
          : baseFallback.quote ?? DEFAULT_OUR_STORY.quote,
      imageUrl: pickUrl(rec.imageUrl ?? legacyStoryUrl, resolvedLegacyUrl),
    };
  };

  const ourStory = sanitizeOurStoryState(
    raw.ourStory,
    fallback.ourStory || DEFAULT_OUR_STORY,
    raw.aboutStoryUrl ?? fallback.aboutStoryUrl
  );

  return {
    heroBannerUrl: pickUrl(
      raw.heroBannerUrl,
      heroSlides.find((s) => s.active)?.imageUrl || fallback.heroBannerUrl
    ),
    heroSlides,
    shopBannerUrl: pickUrl(raw.shopBannerUrl, fallback.shopBannerUrl),
    promoGiftBannerUrl: pickUrl(
      raw.promoGiftBannerUrl,
      fallback.promoGiftBannerUrl
    ),
    categoryOudUrl: pickUrl(raw.categoryOudUrl, fallback.categoryOudUrl),
    categoryFreshUrl: pickUrl(raw.categoryFreshUrl, fallback.categoryFreshUrl),
    categoryAttarsUrl: pickUrl(raw.categoryAttarsUrl, fallback.categoryAttarsUrl),
    categoryGiftSetsUrl: pickUrl(
      raw.categoryGiftSetsUrl,
      fallback.categoryGiftSetsUrl
    ),
    aboutStoryUrl: ourStory.imageUrl,
    aboutCraftUrl: pickUrl(raw.aboutCraftUrl, fallback.aboutCraftUrl),
    contactBoutiqueUrl: pickUrl(
      raw.contactBoutiqueUrl,
      fallback.contactBoutiqueUrl
    ),
    galleryPhotos,
    patronsEyebrow:
      typeof raw.patronsEyebrow === 'string' && raw.patronsEyebrow.trim()
        ? raw.patronsEyebrow.trim()
        : fallback.patronsEyebrow || DEFAULT_PATRONS_EYEBROW,
    patronsHeading:
      typeof raw.patronsHeading === 'string' && raw.patronsHeading.trim()
        ? raw.patronsHeading.trim()
        : fallback.patronsHeading || DEFAULT_PATRONS_HEADING,
    patronsBgImageUrl:
      typeof raw.patronsBgImageUrl === 'string'
        ? raw.patronsBgImageUrl.trim()
        : fallback.patronsBgImageUrl || '',
    patronsBgOverlayMode:
      raw.patronsBgOverlayMode === 'dark-obsidian'
        ? 'dark-obsidian'
        : raw.patronsBgOverlayMode === 'light-veil'
        ? 'light-veil'
        : fallback.patronsBgOverlayMode || 'light-veil',
    patronsBgOpacity:
      typeof raw.patronsBgOpacity === 'number' &&
      Number.isFinite(raw.patronsBgOpacity) &&
      raw.patronsBgOpacity >= 15 &&
      raw.patronsBgOpacity <= 95
        ? Math.round(raw.patronsBgOpacity)
        : fallback.patronsBgOpacity ?? 85,
    ourStory,
  };
}

function loadInitialWebsiteImages(): WebsiteImages {
  try {
    const raw = localStorage.getItem(WEBSITE_IMAGES_STORAGE_KEY);
    const rawStory =
      localStorage.getItem(OUR_STORY_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_OUR_STORY_STORAGE_KEY);
    const parsedImages = raw ? JSON.parse(raw) : {};
    const parsedStory = rawStory ? JSON.parse(rawStory) : undefined;
    if (!raw && !rawStory) return DEFAULT_WEBSITE_IMAGES;
    return sanitizeWebsiteImagesState(
      {
        ...(parsedImages && typeof parsedImages === 'object' ? parsedImages : {}),
        ...(parsedStory && typeof parsedStory === 'object'
          ? { ourStory: parsedStory }
          : {}),
      },
      DEFAULT_WEBSITE_IMAGES
    );
  } catch {
    return DEFAULT_WEBSITE_IMAGES;
  }
}

function loadInitialReviews(): BrandReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_REVIEWS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_BRAND_REVIEWS;
    return parsed
      .filter((r) => r && typeof r === 'object' && typeof r.customerName === 'string')
      .map((r) => ({
        id: String(r.id || `rev-${Date.now()}`),
        customerName: String(r.customerName),
        location: String(r.location || 'Pakistan'),
        rating:
          typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5
            ? Math.round(r.rating)
            : 5,
        perfumePurchased: String(r.perfumePurchased || 'AKZ Signature'),
        quote: String(r.quote || ''),
        avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl.trim() : '',
        verifiedBuyer:
          r.verifiedBuyer !== undefined ? Boolean(r.verifiedBuyer) : true,
        visible: r.visible !== undefined ? Boolean(r.visible) : true,
        createdAt: String(r.createdAt || new Date().toISOString()),
      }));
  } catch {
    return DEFAULT_BRAND_REVIEWS;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(window.location.hash)
  );
  const [products, setProducts] = useState<Product[]>(loadInitialProducts);
  const [categories, setCategories] = useState<StoreCategory[]>(
    loadInitialCategories
  );
  const [storeSettings, setStoreSettings] =
    useState<StoreSettings>(loadInitialSettings);
  const [websiteImages, setWebsiteImages] = useState<WebsiteImages>(
    loadInitialWebsiteImages
  );
  const [reviews, setReviews] = useState<BrandReview[]>(loadInitialReviews);
  const [activeCategory, setActiveCategory] = useState<ProductCategory>(() => {
    const initial = parseHashRoute(window.location.hash);
    return initial.page === 'shop' && initial.category ? initial.category : 'All';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [orders, setOrders] = useState<PlacedOrder[]>(loadInitialOrders);
  const [customers, setCustomers] = useState<CustomerAccount[]>(
    loadInitialCustomers
  );
  const [currentCustomer, setCurrentCustomer] =
    useState<CustomerAccount | null>(loadInitialCurrentCustomer);
  const [customerToken, setCustomerToken] = useState<string | null>(
    loadInitialCustomerToken
  );
  const [customerAuthModalOpen, setCustomerAuthModalOpen] = useState(false);
  const [pendingCustomerAction, setPendingCustomerAction] =
    useState<PendingCustomerAction | null>(null);
  const [readyWhatsAppOrder, setReadyWhatsAppOrder] = useState<{
    orderId: string;
    summary: string;
    whatsappUrl: string;
  } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastState, setToastState] = useState<{
    message: string;
    showViewBag?: boolean;
  } | null>(null);
  const [activeInfoModal, setActiveInfoModal] = useState<InfoModalType>(null);

  // Admin Session State (held strictly in JS/React memory; cleared on refresh/logout)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');
  const [envPasswordManaged, setEnvPasswordManaged] = useState<boolean>(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const logoutTimerRef = useRef<number | null>(null);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] =
    useState<boolean>(false);
  const [emailProvider, setEmailProvider] = useState<
    'resend' | 'emailjs' | 'none'
  >('none');
  const [securityLogs, setSecurityLogs] = useState<SecurityLogEntry[]>([]);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseSyncStatus | null>(
    null
  );

  // Client-side Hash Routing + Browser Back/Forward + Scroll-to-Top
  useEffect(() => {
    const handleHashChange = () => {
      const nextRoute = parseHashRoute(window.location.hash);
      setRoute(nextRoute);
      if (nextRoute.page === 'shop') {
        setActiveCategory(nextRoute.category ?? 'All');
      }
      setIsCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Load authoritative catalog & public store settings from server database
  useEffect(() => {
    let cancelled = false;
    fetchPublicCatalog()
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.products) && res.products.length > 0) {
          setProducts(
            res.products.map((p) =>
              migrateLegacyProduct(p as unknown as Record<string, unknown>)
            )
          );
        }
        if (Array.isArray(res.categories)) {
          setCategories(res.categories);
        }
        if (res.storeSettings && typeof res.storeSettings === 'object') {
          setStoreSettings((prev) => sanitizeSettings(res.storeSettings, prev));
        }
        if (res.websiteImages && typeof res.websiteImages === 'object') {
          setWebsiteImages((prev) =>
            sanitizeWebsiteImagesState(res.websiteImages, prev)
          );
        }
        if (Array.isArray(res.reviews)) {
          setReviews(res.reviews);
        }
      })
      .catch(() => {
        // Keep local cache fallback if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Revalidate saved customer session token on startup so signed-in customers stay logged in across refreshes
  useEffect(() => {
    if (!customerToken) return;
    let cancelled = false;
    verifyCustomerSession(customerToken)
      .then((res) => {
        if (cancelled) return;
        if (res.authenticated && res.customer) {
          const clean = sanitizeCustomerForStorage(res.customer);
          if (clean) {
            setCurrentCustomer(clean);
            upsertSanitizedCustomer(clean);
          }
        } else if (res.authenticated === false) {
          setCustomerToken(null);
          setCurrentCustomer(null);
        }
      })
      .catch(() => {
        // Keep cached customer session if server is momentarily unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [customerToken]);

  // Load full customer orders, all brand reviews (including hidden), 2FA status & security logs exclusively when authenticated as the single owner
  useEffect(() => {
    if (!adminToken) {
      setSecurityLogs([]);
      return;
    }
    let cancelled = false;

    fetchAdminProducts(adminToken)
      .then((serverProducts) => {
        if (!cancelled && Array.isArray(serverProducts) && serverProducts.length > 0) {
          setProducts(
            serverProducts.map((p) =>
              migrateLegacyProduct(p as unknown as Record<string, unknown>)
            )
          );
        }
      })
      .catch(() => {
        // Keep current products fallback
      });

    fetchAdminOrders(adminToken)
      .then((serverOrders) => {
        if (!cancelled) setOrders(serverOrders);
      })
      .catch(() => {
        // Keep local cache fallback
      });

    fetchAdminCustomers(adminToken)
      .then((serverCustomers) => {
        if (!cancelled) {
          setCustomers(
            serverCustomers
              .map(sanitizeCustomerForStorage)
              .filter((c): c is CustomerAccount => c !== null)
          );
        }
      })
      .catch(() => {
        // Keep local cache fallback
      });

    fetchAdminReviews(adminToken)
      .then((serverReviews) => {
        if (!cancelled) setReviews(serverReviews);
      })
      .catch(() => {
        // Keep local cache fallback
      });

    fetchAdminWebsiteImages(adminToken)
      .then((serverImages) => {
        if (!cancelled && serverImages && typeof serverImages === 'object') {
          setWebsiteImages((prev) =>
            sanitizeWebsiteImagesState(serverImages, prev)
          );
        }
      })
      .catch(() => {
        // Keep local cache fallback
      });

    fetchSecurityLogs(adminToken)
      .then((logs) => {
        if (!cancelled) setSecurityLogs(logs);
      })
      .catch(() => {
        // Ignore transient sync error
      });

    verifyAdminSession(adminToken)
      .then((sessionInfo) => {
        if (cancelled) return;
        setTwoFactorEnabled(Boolean(sessionInfo.twoFactorEnabled));
        setEmailDeliveryConfigured(Boolean(sessionInfo.emailDeliveryConfigured));
        setEmailProvider(sessionInfo.emailProvider || 'none');
      })
      .catch(() => {
        // Guard verifies session independently
      });

    fetchAdminSupabaseStatus(adminToken)
      .then((status) => {
        if (!cancelled) setSupabaseStatus(status);
      })
      .catch(() => {
        // Ignore transient status error
      });

    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  // Persist products to localStorage (without private costPrice)
  useEffect(() => {
    try {
      const publicOnlyProducts = products.map(stripPrivateVariantCosts);
      localStorage.setItem(
        PRODUCTS_STORAGE_KEY,
        JSON.stringify(publicOnlyProducts)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [products]);

  // Persist categories to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch {
      // Ignore storage quota errors
    }
  }, [categories]);

  // Persist store settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(storeSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [storeSettings]);

  // Persist website images & akz_our_story to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        WEBSITE_IMAGES_STORAGE_KEY,
        JSON.stringify(websiteImages)
      );
      if (websiteImages.ourStory) {
        localStorage.setItem(
          OUR_STORY_STORAGE_KEY,
          JSON.stringify(websiteImages.ourStory)
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [websiteImages]);

  // Live cross-tab sync when admin saves akz_our_story or websiteImages in another tab
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (
        e.key !== OUR_STORY_STORAGE_KEY &&
        e.key !== WEBSITE_IMAGES_STORAGE_KEY
      ) {
        return;
      }
      if (!e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!parsed || typeof parsed !== 'object') return;
        if (e.key === OUR_STORY_STORAGE_KEY) {
          setWebsiteImages((prev) =>
            sanitizeWebsiteImagesState({ ...prev, ourStory: parsed }, prev)
          );
        } else {
          setWebsiteImages((prev) => sanitizeWebsiteImagesState(parsed, prev));
        }
      } catch {
        // Ignore malformed storage payload
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Persist brand reviews to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(reviews));
    } catch {
      // Ignore storage quota errors
    }
  }, [reviews]);

  // Dynamic Page Title per Route
  useEffect(() => {
    const name = storeSettings.storeName || DEFAULT_STORE_SETTINGS.storeName;
    const tagline =
      storeSettings.brandTagline || DEFAULT_STORE_SETTINGS.brandTagline;
    if (route.page === 'shop') {
      document.title = `Shop Collection | ${name} — ${tagline}`;
    } else if (route.page === 'product') {
      const matched = products.find((p) => p.id === route.productId);
      document.title = matched
        ? `${matched.name} | ${name} — ${tagline}`
        : `Perfume | ${name} — ${tagline}`;
    } else if (route.page === 'about') {
      document.title = `Our Story | ${name} — ${tagline}`;
    } else if (route.page === 'contact') {
      document.title = `Contact & Swat Store | ${name} — ${tagline}`;
    } else if (route.page === 'checkout') {
      document.title = `Checkout | ${name} — ${tagline}`;
    } else if (route.page === 'admin') {
      document.title = `Admin Dashboard | ${name}`;
    } else {
      document.title = `${name} — ${tagline}`;
    }
  }, [route, storeSettings.storeName, storeSettings.brandTagline, products]);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Persist orders to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  // Persist sanitized customer directory (no passwords/secrets) to akz_customers
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(customers));
    } catch {
      // Ignore storage quota errors
    }
  }, [customers]);

  // Persist active customer token & sanitized profile across page reloads
  useEffect(() => {
    try {
      if (customerToken && currentCustomer) {
        localStorage.setItem(CUSTOMER_TOKEN_STORAGE_KEY, customerToken);
        localStorage.setItem(
          CURRENT_CUSTOMER_STORAGE_KEY,
          JSON.stringify(currentCustomer)
        );
      } else {
        localStorage.removeItem(CUSTOMER_TOKEN_STORAGE_KEY);
        localStorage.removeItem(CURRENT_CUSTOMER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [customerToken, currentCustomer]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastState) return;
    const timer = setTimeout(() => setToastState(null), 3500);
    return () => clearTimeout(timer);
  }, [toastState]);

  useEffect(() => {
    return () => {
      if (logoutTimerRef.current !== null) {
        window.clearTimeout(logoutTimerRef.current);
      }
    };
  }, []);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const upsertSanitizedCustomer = useCallback((rawCustomer: CustomerAccount) => {
    const clean = sanitizeCustomerForStorage(rawCustomer);
    if (!clean) return;
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === clean.id);
      if (exists) {
        return prev.map((c) => (c.id === clean.id ? clean : c));
      }
      return [clean, ...prev];
    });
  }, []);

  const executeAddToCart = (
    product: Product,
    size: BottleSize,
    quantity: number = 1,
    welcomePrefix?: string
  ) => {
    if (!product.inStock) return;
    const matchedVariant = getProductVariant(product, size);
    const resolvedSize = matchedVariant.ml;
    const unitPrice = matchedVariant.price;
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && item.size === resolvedSize
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          image: product.image,
          category: product.category,
          size: resolvedSize,
          unitPrice,
          quantity,
        },
      ];
    });
    setToastState({
      message: welcomePrefix
        ? `${welcomePrefix} Added ${quantity}× ${product.name} (${resolvedSize}) to your bag.`
        : `Added ${quantity}× ${product.name} (${resolvedSize}) to your bag`,
      showViewBag: true,
    });
  };

  const handleAddToCart = (
    product: Product,
    size: BottleSize,
    quantity: number = 1
  ) => {
    if (!product.inStock) return;
    const matchedVariant = getProductVariant(product, size);
    if (!currentCustomer) {
      setPendingCustomerAction({
        type: 'add-to-cart',
        product,
        size: matchedVariant.ml,
        quantity,
        description: `Sign in to add ${product.name} (${matchedVariant.ml}) to your bag.`,
      });
      setCustomerAuthModalOpen(true);
      return;
    }
    executeAddToCart(product, matchedVariant.ml, quantity);
  };

  const handleUpdateQuantity = (
    productId: string,
    size: BottleSize,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId === productId && item.size === size) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: BottleSize) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size)
      )
    );
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleOrderPlaced = (
    order: PlacedOrder,
    customerOverride?: CustomerAccount | null,
    tokenOverride?: string | null
  ) => {
    const activeCust = customerOverride ?? currentCustomer;
    const activeTok = tokenOverride ?? customerToken;
    const linkedOrder: PlacedOrder = activeCust
      ? {
          ...order,
          customerId: order.customerId || activeCust.id,
          customerEmail: order.customerEmail || activeCust.email,
        }
      : order;

    setOrders((prev) => [linkedOrder, ...prev]);

    if (activeCust) {
      const updatedCustomer: CustomerAccount = {
        ...activeCust,
        totalOrders: activeCust.totalOrders + 1,
        totalSpent: activeCust.totalSpent + Math.max(0, Math.round(linkedOrder.total || 0)),
      };
      setCurrentCustomer(updatedCustomer);
      upsertSanitizedCustomer(updatedCustomer);
    }

    void submitCustomerOrder(linkedOrder, activeTok)
      .then((res) => {
        if (res.customer) {
          upsertSanitizedCustomer(res.customer);
          setCurrentCustomer((curr) =>
            curr && curr.id === res.customer?.id ? res.customer : curr
          );
        }
        if (adminToken) {
          return fetchAdminOrders(adminToken).then((serverOrders) => {
            setOrders(serverOrders);
          });
        }
        return undefined;
      })
      .catch(() => {
        // Order remains stored locally if server is momentarily unreachable
      });
  };

  const buildCustomerZoneOption = (customer: CustomerAccount) => {
    const zoneId = inferDeliveryZoneFromCity(customer.city);
    const fee =
      zoneId === 'nationwide'
        ? storeSettings.nationwideShippingFee
        : storeSettings.swatDeliveryFee;
    return {
      id: zoneId,
      label: customer.city
        ? `${customer.city} (WhatsApp Order)`
        : 'Swat Valley / WhatsApp Inquiry',
      fee,
      eta: isSwatCity(customer.city)
        ? 'Same-Day / Next-Day in Swat'
        : 'Confirmed via WhatsApp',
    };
  };

  const recordWhatsAppSingleOrder = (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number,
    customer: CustomerAccount,
    token?: string | null
  ): PlacedOrder => {
    const subtotal = Math.max(0, Math.round(unitPrice * quantity));
    const waOrder: PlacedOrder = {
      orderId: generateOrderId(),
      createdAt: new Date().toISOString(),
      customerId: customer.id,
      customerName: customer.fullName,
      phone: customer.phone,
      customerEmail: customer.email,
      zone: buildCustomerZoneOption(customer),
      address: customer.address
        ? `${customer.address}, ${customer.city}`
        : customer.city || 'Ordered directly via WhatsApp',
      items: [
        {
          productId: product.id,
          name: product.name,
          image: product.image,
          category: product.category,
          size,
          unitPrice,
          quantity,
        },
      ],
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      method: 'WhatsApp',
      status: 'Pending',
    };
    handleOrderPlaced(waOrder, customer, token);
    return waOrder;
  };

  const recordWhatsAppCartOrder = (
    cartItems: CartItem[],
    customer: CustomerAccount,
    token?: string | null
  ): PlacedOrder => {
    const subtotal = cartItems.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0
    );
    const fee = isSwatCity(customer.city)
      ? Math.max(0, Math.round(storeSettings.swatDeliveryFee || 0))
      : Math.max(0, Math.round(storeSettings.nationwideShippingFee || 0));
    const waOrder: PlacedOrder = {
      orderId: generateOrderId(),
      createdAt: new Date().toISOString(),
      customerId: customer.id,
      customerName: customer.fullName,
      phone: customer.phone,
      customerEmail: customer.email,
      zone: buildCustomerZoneOption(customer),
      address: customer.address
        ? `${customer.address}, ${customer.city}`
        : customer.city || 'Cart submitted directly via WhatsApp',
      items: cartItems,
      subtotal,
      deliveryFee: fee,
      total: subtotal + fee,
      method: 'WhatsApp',
      status: 'Pending',
    };
    handleOrderPlaced(waOrder, customer, token);
    return waOrder;
  };

  const handleWhatsAppProductOrder = (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number = 1
  ) => {
    if (!currentCustomer) {
      setPendingCustomerAction({
        type: 'whatsapp-single',
        product,
        size,
        unitPrice,
        quantity,
        description: `Sign in to send your WhatsApp order for ${product.name} (${size}).`,
      });
      setCustomerAuthModalOpen(true);
      return;
    }
    recordWhatsAppSingleOrder(
      product,
      size,
      unitPrice,
      quantity,
      currentCustomer
    );
  };

  const handleWhatsAppCartOrder = (cartItems: CartItem[]) => {
    if (!cartItems || cartItems.length === 0) return;
    if (!currentCustomer) {
      setIsCartOpen(false);
      const totalBottles = cartItems.reduce((s, i) => s + i.quantity, 0);
      setPendingCustomerAction({
        type: 'whatsapp-cart',
        cartItems,
        description: `Sign in to send your ${totalBottles}-item WhatsApp cart order.`,
      });
      setCustomerAuthModalOpen(true);
      return;
    }
    recordWhatsAppCartOrder(cartItems, currentCustomer);
  };

  const handleProceedToCheckout = () => {
    if (!currentCustomer) {
      setPendingCustomerAction({
        type: 'checkout',
        description:
          'Sign in or create an account to continue to Cash on Delivery checkout.',
      });
      setCustomerAuthModalOpen(true);
      return;
    }
    navigateTo('#/checkout');
  };

  const handleCustomerAuthSuccess = ({
    token,
    customer,
  }: {
    token: string;
    customer: CustomerAccount;
  }) => {
    setCustomerToken(token);
    setCurrentCustomer(customer);
    upsertSanitizedCustomer(customer);
    setCustomerAuthModalOpen(false);

    const action = pendingCustomerAction;
    setPendingCustomerAction(null);

    if (!action) {
      if (cart.length > 0 && route.page !== 'checkout') {
        navigateTo('#/checkout');
        setToastState({
          message: `Welcome, ${customer.fullName}! Your bag is ready for checkout.`,
          showViewBag: true,
        });
        return;
      }
      if (
        route.page !== 'shop' &&
        route.page !== 'product' &&
        route.page !== 'checkout'
      ) {
        navigateTo('#/shop');
      }
      setToastState({
        message: `Welcome, ${customer.fullName}! You can now add fragrances and order.`,
        showViewBag: cart.length > 0,
      });
      return;
    }

    if (action.type === 'add-to-cart') {
      executeAddToCart(
        action.product,
        action.size,
        action.quantity,
        `Welcome, ${customer.fullName}!`
      );
      setIsCartOpen(true);
      return;
    }

    if (action.type === 'checkout') {
      if (cart.length === 0) {
        setToastState({
          message: `Welcome, ${customer.fullName}! Browse the collection to add a fragrance.`,
          showViewBag: false,
        });
        navigateTo('#/shop');
        return;
      }
      setToastState({
        message: `Welcome, ${customer.fullName}! Shipping details pre-filled.`,
        showViewBag: false,
      });
      navigateTo('#/checkout');
      return;
    }

    if (action.type === 'whatsapp-single') {
      const waOrder = recordWhatsAppSingleOrder(
        action.product,
        action.size,
        action.unitPrice,
        action.quantity,
        customer,
        token
      );
      const whatsappUrl = buildSingleProductWhatsAppUrl({
        whatsappNumber: storeSettings.whatsappNumber,
        productName: action.product.name,
        size: action.size,
        unitPrice: action.unitPrice,
        quantity: action.quantity,
      });
      setToastState({
        message: `Welcome, ${customer.fullName}! Order ${waOrder.orderId} is ready.`,
        showViewBag: false,
      });
      setReadyWhatsAppOrder({
        orderId: waOrder.orderId,
        summary: `${action.quantity}× ${action.product.name} (${action.size})`,
        whatsappUrl,
      });
      return;
    }

    if (action.type === 'whatsapp-cart') {
      const waOrder = recordWhatsAppCartOrder(
        action.cartItems,
        customer,
        token
      );
      const subtotal = action.cartItems.reduce(
        (sum, it) => sum + it.unitPrice * it.quantity,
        0
      );
      const whatsappUrl = buildQuickCartWhatsAppUrl({
        whatsappNumber: storeSettings.whatsappNumber,
        items: action.cartItems,
        subtotal,
        swatDeliveryFee: storeSettings.swatDeliveryFee,
      });
      setToastState({
        message: `Welcome, ${customer.fullName}! Order ${waOrder.orderId} is ready.`,
        showViewBag: false,
      });
      setReadyWhatsAppOrder({
        orderId: waOrder.orderId,
        summary: `${action.cartItems.reduce((s, i) => s + i.quantity, 0)} Items in Cart`,
        whatsappUrl,
      });
    }
  };

  const handleCustomerLogout = () => {
    void logoutCustomerAccount(customerToken);
    setCustomerToken(null);
    setCurrentCustomer(null);
    setPendingCustomerAction(null);
    setReadyWhatsAppOrder(null);
    setToastState({
      message: 'Signed out of your customer account.',
      showViewBag: false,
    });
  };

  const handleForceReauth = useCallback(() => {
    setAdminToken(null);
    setAdminUsername('');
    setToastState({
      message: 'Your admin session expired. Please sign in again.',
      showViewBag: false,
    });
  }, []);

  const handleAdminError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminAuthError && (err.status === 401 || err.status === 403)) {
        handleForceReauth();
      }
    },
    [handleForceReauth]
  );

  // Admin Product CRUD handlers (enforced server-side by single-owner Bearer auth)
  const handleSaveProduct = (savedProduct: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === savedProduct.id);
      if (exists) {
        return prev.map((p) => (p.id === savedProduct.id ? savedProduct : p));
      }
      return [savedProduct, ...prev];
    });

    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== savedProduct.id) return item;
        const nextVariant = getProductVariant(savedProduct, item.size);
        return {
          ...item,
          name: savedProduct.name,
          image: savedProduct.image,
          category: savedProduct.category,
          size: nextVariant.ml,
          unitPrice: nextVariant.price,
        };
      })
    );

    if (adminToken) {
      void adminSaveProduct(adminToken, savedProduct)
        .then((serverProducts) => {
          if (Array.isArray(serverProducts) && serverProducts.length > 0) {
            setProducts(serverProducts);
          }
        })
        .catch(handleAdminError);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    if (adminToken) {
      void adminDeleteProduct(adminToken, productId).catch(handleAdminError);
    }
  };

  const handleToggleStock = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, inStock: !p.inStock } : p))
    );
    if (adminToken) {
      void adminToggleProductStock(adminToken, productId).catch(handleAdminError);
    }
  };

  const handleResetCatalog = () => {
    setProducts(PRODUCTS);
    if (adminToken) {
      void adminResetCatalog(adminToken)
        .then((serverProducts) => {
          if (Array.isArray(serverProducts) && serverProducts.length > 0) {
            setProducts(serverProducts);
          }
        })
        .catch(handleAdminError);
    }
  };

  // Dynamic Category CRUD handlers
  const handleSaveCategory = async (savedCategory: StoreCategory) => {
    const existing = categories.find((c) => c.id === savedCategory.id);
    if (existing && existing.name !== savedCategory.name) {
      setProducts((prev) =>
        prev.map((p) =>
          p.category === existing.name
            ? { ...p, category: savedCategory.name }
            : p
        )
      );
      setCart((prev) =>
        prev.map((item) =>
          item.category === existing.name
            ? { ...item, category: savedCategory.name }
            : item
        )
      );
      setActiveCategory((prev) =>
        prev === existing.name ? savedCategory.name : prev
      );
    }

    if (adminToken) {
      try {
        const res = await adminSaveCategory(adminToken, savedCategory);
        setCategories(res.categories);
        if (Array.isArray(res.products) && res.products.length > 0) {
          setProducts(
            res.products.map((p) =>
              migrateLegacyProduct(p as unknown as Record<string, unknown>)
            )
          );
        }
        return;
      } catch (err) {
        handleAdminError(err);
        throw err;
      }
    }

    setCategories((prev) =>
      existing
        ? prev.map((c) => (c.id === savedCategory.id ? savedCategory : c))
        : [...prev, savedCategory]
    );
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    if (adminToken) {
      try {
        const serverCats = await adminDeleteCategory(adminToken, categoryId);
        setCategories(serverCats);
      } catch (err) {
        handleAdminError(err);
      }
    }
  };

  const handleResetCategories = async () => {
    setCategories(DEFAULT_CATEGORIES);
    if (adminToken) {
      try {
        const serverCats = await adminResetCategories(adminToken);
        setCategories(serverCats);
      } catch (err) {
        handleAdminError(err);
      }
    }
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId ? { ...order, status } : order
      )
    );
    if (adminToken) {
      void adminUpdateOrderStatus(adminToken, orderId, status)
        .then((serverOrders) => {
          if (Array.isArray(serverOrders)) setOrders(serverOrders);
        })
        .catch(handleAdminError);
    }
  };

  const handleUpdateOrderDeliveryExpense = async (
    orderId: string,
    deliveryExpense: number
  ) => {
    const cleanExpense = Math.max(0, Math.round(Number(deliveryExpense) || 0));
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? { ...order, deliveryExpense: cleanExpense }
          : order
      )
    );
    if (adminToken) {
      try {
        const serverOrders = await adminUpdateOrderDeliveryExpense(
          adminToken,
          orderId,
          cleanExpense
        );
        if (Array.isArray(serverOrders)) {
          setOrders(serverOrders);
        }
      } catch (err) {
        handleAdminError(err);
        throw err;
      }
    }
  };

  const handleSaveSettings = (nextSettings: StoreSettings) => {
    setStoreSettings(nextSettings);
    if (adminToken) {
      void adminSaveSettings(adminToken, nextSettings).catch(handleAdminError);
    }
  };

  const handleSaveWebsiteImages = (
    nextImages: WebsiteImages,
    brandIdentity?: {
      brandLogoUrl?: string;
      brandName?: string;
      brandTagline?: string;
    }
  ) => {
    const cleanImages = sanitizeWebsiteImagesState(nextImages, websiteImages);
    setWebsiteImages(cleanImages);
    const nextLogo = brandIdentity?.brandLogoUrl?.trim();
    const nextName = brandIdentity?.brandName?.trim();
    const nextTagline = brandIdentity?.brandTagline?.trim();
    if (nextLogo || nextName || nextTagline) {
      setStoreSettings((prev) => ({
        ...prev,
        ...(nextLogo ? { brandLogoUrl: nextLogo } : {}),
        ...(nextName ? { storeName: nextName } : {}),
        ...(nextTagline ? { brandTagline: nextTagline } : {}),
      }));
    }
    if (adminToken) {
      void adminSaveWebsiteImages(adminToken, {
        ...cleanImages,
        ...(nextLogo ? { brandLogoUrl: nextLogo } : {}),
        ...(nextName ? { brandName: nextName } : {}),
        ...(nextTagline ? { brandTagline: nextTagline } : {}),
      }).catch(handleAdminError);
    }
  };

  const handleSaveReview = (savedReview: BrandReview) => {
    setReviews((prev) => {
      const exists = prev.some((r) => r.id === savedReview.id);
      if (exists) {
        return prev.map((r) => (r.id === savedReview.id ? savedReview : r));
      }
      return [savedReview, ...prev];
    });
    if (adminToken) {
      void adminSaveReview(adminToken, savedReview)
        .then((serverReviews) => setReviews(serverReviews))
        .catch(handleAdminError);
    }
  };

  const handleDeleteReview = (reviewId: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    if (adminToken) {
      void adminDeleteReview(adminToken, reviewId)
        .then((serverReviews) => setReviews(serverReviews))
        .catch(handleAdminError);
    }
  };

  const handleToggleReviewVisibility = (reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, visible: !r.visible } : r))
    );
    if (adminToken) {
      void adminToggleReviewVisibility(adminToken, reviewId)
        .then((serverReviews) => setReviews(serverReviews))
        .catch(handleAdminError);
    }
  };

  const handleToggleTwoFactor = async (enabled: boolean) => {
    if (!adminToken) return;
    const res = await toggleAdminTwoFactor(adminToken, enabled);
    setTwoFactorEnabled(res.twoFactorEnabled);
  };

  const handleRefreshSecurityLogs = async () => {
    if (!adminToken) return;
    const logs = await fetchSecurityLogs(adminToken);
    setSecurityLogs(logs);
  };

  const handleClearSecurityLogs = async () => {
    if (!adminToken) return;
    const logs = await clearSecurityLogs(adminToken);
    setSecurityLogs(logs);
  };

  const handleAdminLoginSuccess = (payload: AdminLoginSuccessPayload) => {
    setAdminToken(payload.token);
    setAdminUsername(payload.username);
    setEnvPasswordManaged(payload.envConfigured);
    navigateTo('#/admin');
  };

  const handleAdminLogout = () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    void logoutAdmin(adminToken);
    setAdminToken(null);
    setAdminUsername('');
    setSecurityLogs([]);
    setTwoFactorEnabled(false);
    setProducts((prev) => prev.map(stripPrivateVariantCosts));

    if (logoutTimerRef.current !== null) {
      window.clearTimeout(logoutTimerRef.current);
    }

    logoutTimerRef.current = window.setTimeout(() => {
      logoutTimerRef.current = null;
      setIsLoggingOut(false);
      navigateTo('#/');
      setToastState({
        message: 'Logged out safely. Have a wonderful day!',
        showViewBag: false,
      });
    }, 1000);
  };

  const handleBackToStorefront = () => {
    navigateTo('#/');
  };

  // Dedicated Protected Admin Panel Route (#/admin) guarded against unauthorized direct URL access
  if (route.page === 'admin') {
    if (isLoggingOut) {
      return (
        <div
          className="min-h-screen bg-[#09090B] text-[#F6F4F0] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-logout-title"
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.14),transparent_62%)]" />
          <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-[#14161C] to-[#0D0F12] border border-[#D4AF37]/40 shadow-[0_24px_80px_-16px_rgba(212,175,55,0.24)] p-8 sm:p-10 text-center animate-akz-modal-enter">
            <div className="relative h-20 w-20 mx-auto mb-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-[#D4AF37]/25 border-t-[#D4AF37] animate-spin" />
              <div className="h-14 w-14 rounded-full bg-[#09090B] border border-[#D4AF37]/40 flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.2)]">
                <span className="material-symbols-outlined text-[26px] text-[#E5C158]">
                  lock
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/35 text-[#E5C158] font-label-caps text-[10px] uppercase tracking-[0.2em]">
              <img
                src={storeSettings.brandLogoUrl || BRAND_LOGO_URL}
                alt=""
                className="w-3.5 h-3.5 rounded-sm object-contain"
              />
              <span>{storeSettings.storeName}</span>
            </span>

            <h2
              id="admin-logout-title"
              className="font-serif text-[28px] sm:text-[32px] font-semibold text-[#F6F4F0] leading-tight mt-4"
            >
              Safely Logging Out...
            </h2>
            <p className="font-body-sm text-body-sm text-[#D4AF37] mt-1.5">
              Securing Session &amp; Clearing Cache...
            </p>

            <div className="mt-6 space-y-2">
              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-full bg-gradient-to-r from-[#AA7C11] via-[#D4AF37] to-[#F5E7BC] animate-akz-bar-1000" />
              </div>
              <p className="font-label-caps text-[10px] uppercase tracking-[0.16em] text-[#B4B7BE]">
                Returning to storefront safely...
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <AdminRouteGuard
        adminToken={adminToken}
        adminUsername={adminUsername}
        brandName={storeSettings.storeName}
        brandTagline={storeSettings.brandTagline}
        brandLogoUrl={storeSettings.brandLogoUrl}
        onLoginSuccess={handleAdminLoginSuccess}
        onUnauthorized={handleForceReauth}
        onCancelToHome={handleBackToStorefront}
      >
        <AdminDashboard
          products={products}
          categories={categories}
          orders={orders}
          customers={customers}
          securityLogs={securityLogs}
          storeSettings={storeSettings}
          websiteImages={websiteImages}
          reviews={reviews}
          twoFactorEnabled={twoFactorEnabled}
          emailDeliveryConfigured={emailDeliveryConfigured}
          emailProvider={emailProvider}
          onSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          onToggleStock={handleToggleStock}
          onResetCatalog={handleResetCatalog}
          onSaveCategory={handleSaveCategory}
          onDeleteCategory={handleDeleteCategory}
          onResetCategories={handleResetCategories}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onUpdateOrderDeliveryExpense={handleUpdateOrderDeliveryExpense}
          onSaveSettings={handleSaveSettings}
          onSaveWebsiteImages={handleSaveWebsiteImages}
          onSaveReview={handleSaveReview}
          onDeleteReview={handleDeleteReview}
          onToggleReviewVisibility={handleToggleReviewVisibility}
          onToggleTwoFactor={handleToggleTwoFactor}
          onClearSecurityLogs={handleClearSecurityLogs}
          onRefreshSecurityLogs={handleRefreshSecurityLogs}
          supabaseStatus={supabaseStatus}
          onSyncSupabase={async () => {
            if (!adminToken) return null;
            const res = await syncAdminDataToSupabase(adminToken);
            setSupabaseStatus(res.status);
            return res;
          }}
          adminToken={adminToken || ''}
          adminUsername={adminUsername}
          envPasswordManaged={envPasswordManaged}
          onForceReauth={handleForceReauth}
          onBackToStorefront={handleBackToStorefront}
          onLogout={handleAdminLogout}
        />
      </AdminRouteGuard>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4F0] text-[#0D0F12]">
      {/* Persistent Top Announcement Bar & Sticky Header */}
      <Header
        storeName={storeSettings.storeName}
        brandTagline={storeSettings.brandTagline}
        brandLogoUrl={storeSettings.brandLogoUrl}
        announcementText={storeSettings.announcementText}
        currentPage={route.page}
        cartCount={totalCartItems}
        currentCustomer={currentCustomer}
        onOpenCustomerAuth={() => {
          setPendingCustomerAction(null);
          setCustomerAuthModalOpen(true);
        }}
        onCustomerLogout={handleCustomerLogout}
        onOpenCart={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenTrackOrder={() => setActiveInfoModal('track-order')}
        onResetShopFilters={() => {
          setActiveCategory('All');
          setSearchQuery('');
        }}
      />

      {/* Dedicated Page Views */}
      <main className="w-full pt-[102px] md:pt-[106px] bg-[#F6F4F0] flex-1">
        {route.page === 'shop' && (
          <ShopPage
            products={products}
            categories={categories}
            storeSettings={storeSettings}
            websiteImages={websiteImages}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isCustomerAuthenticated={Boolean(currentCustomer)}
            onAddToCart={handleAddToCart}
            onWhatsAppOrder={handleWhatsAppProductOrder}
          />
        )}

        {route.page === 'product' && (
          <ProductDetailsPage
            productId={route.productId}
            initialSize={route.size}
            products={products}
            storeSettings={storeSettings}
            isCustomerAuthenticated={Boolean(currentCustomer)}
            onAddToCart={handleAddToCart}
            onWhatsAppOrder={handleWhatsAppProductOrder}
          />
        )}

        {route.page === 'about' && (
          <AboutPage
            storeSettings={storeSettings}
            websiteImages={websiteImages}
            reviews={reviews}
          />
        )}

        {route.page === 'contact' && (
          <ContactPage
            storeSettings={storeSettings}
            websiteImages={websiteImages}
          />
        )}

        {route.page === 'checkout' && (
          <CheckoutPage
            items={cart}
            storeSettings={storeSettings}
            currentCustomer={currentCustomer}
            onRequireCustomerAuth={() => {
              setPendingCustomerAction({
                type: 'checkout',
                description:
                  'Sign in or create an account to confirm your Cash on Delivery order.',
              });
              setCustomerAuthModalOpen(true);
            }}
            onClearCart={handleClearCart}
            onOrderPlaced={(order) => handleOrderPlaced(order)}
            onOpenTrackOrder={() => setActiveInfoModal('track-order')}
          />
        )}

        {route.page === 'home' && (
          <HomePage
            products={products}
            categories={categories}
            storeSettings={storeSettings}
            websiteImages={websiteImages}
            reviews={reviews}
            isCustomerAuthenticated={Boolean(currentCustomer)}
            onAddToCart={handleAddToCart}
            onWhatsAppOrder={handleWhatsAppProductOrder}
            onSelectCategoryForShop={setActiveCategory}
          />
        )}
      </main>

      {/* Persistent Footer */}
      <Footer
        storeSettings={storeSettings}
        categories={categories}
        onOpenInfoModal={setActiveInfoModal}
        onOpenAdmin={() => navigateTo('#/admin')}
      />

      {/* Confirmation Toast */}
      {toastState && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0D0F12] text-[#F6F4F0] shadow-2xl border border-[#D4AF37]/40 max-w-sm"
        >
          <span className="material-symbols-outlined text-[#D4AF37] text-[20px]">
            check_circle
          </span>
          <span className="font-body-sm text-body-sm flex-1">
            {toastState.message}
          </span>
          {toastState.showViewBag && (
            <button
              type="button"
              onClick={() => {
                setToastState(null);
                setIsCartOpen(true);
              }}
              className="font-label-caps text-[10px] uppercase tracking-wider text-[#D4AF37] hover:text-[#F5E7BC] whitespace-nowrap cursor-pointer"
            >
              View Bag
            </button>
          )}
        </div>
      )}

      {/* Post-Auth WhatsApp Order Ready Dialog */}
      {readyWhatsAppOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-ready-title"
          onClick={() => setReadyWhatsAppOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#0D0F12] text-[#F6F4F0] border border-[#D4AF37]/45 shadow-2xl p-6 sm:p-7 space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-full bg-[#166534]/20 border border-[#22C55E]/40 text-[#4ADE80] mx-auto flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]">
                check_circle
              </span>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#E5C158] font-semibold">
                Order {readyWhatsAppOrder.orderId} Recorded
              </p>
              <h2
                id="wa-ready-title"
                className="font-serif text-[26px] font-semibold text-[#F6F4F0] mt-1"
              >
                Ready to Send on WhatsApp
              </h2>
              <p className="text-[13.5px] text-[#B4B7BE] mt-1">
                {readyWhatsAppOrder.summary}
              </p>
            </div>
            <div className="space-y-2.5">
              <a
                href={readyWhatsAppOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setReadyWhatsAppOrder(null)}
                className="w-full py-3.5 px-5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  open_in_new
                </span>
                <span>Open Order in WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setReadyWhatsAppOrder(null)}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#B4B7BE] text-[12px] font-medium cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Quick-Chat Button (All Customer Pages) */}
      <FloatingWhatsAppButton
        whatsappNumber={storeSettings.whatsappNumber}
        defaultMessage={storeSettings.defaultWhatsappMessage}
      />

      {/* Persistent Slide-Over Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        storeSettings={storeSettings}
        isCustomerAuthenticated={Boolean(currentCustomer)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={handleProceedToCheckout}
        onWhatsAppCartOrder={handleWhatsAppCartOrder}
      />

      {/* Customer Authentication Modal (Sign In / Quick Account Creation) */}
      <CustomerAuthModal
        isOpen={customerAuthModalOpen}
        onClose={() => {
          setCustomerAuthModalOpen(false);
          setPendingCustomerAction(null);
        }}
        brandName={storeSettings.storeName}
        brandLogoUrl={storeSettings.brandLogoUrl}
        pendingActionDescription={pendingCustomerAction?.description || null}
        onSuccess={handleCustomerAuthSuccess}
      />

      {/* Track Order & Legal Modals */}
      <InfoModals
        activeModal={activeInfoModal}
        onClose={() => setActiveInfoModal(null)}
        orders={orders}
        storeSettings={storeSettings}
      />
    </div>
  );
}
