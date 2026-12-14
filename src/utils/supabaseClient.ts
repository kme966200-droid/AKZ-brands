import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  BadgeVariant,
  BrandReview,
  GalleryPhoto,
  HeroSlide,
  OurStoryData,
  PatronsOverlayMode,
  Product,
  ProductVariant,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from '../types';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_PUBLISHABLE_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

let cachedClient: SupabaseClient | null = null;

export function isSupabaseClientConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseClientConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export async function fetchSupabasePublicCatalog(): Promise<{
  products: Product[];
  categories?: StoreCategory[];
  storeSettings: Partial<StoreSettings>;
  websiteImages?: Partial<WebsiteImages>;
  reviews?: BrandReview[];
} | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const [
      productsRes,
      variantsRes,
      categoriesRes,
      settingsRes,
      websiteRes,
      reviewsRes,
    ] = await Promise.all([
      client.from('products').select('*').order('id', { ascending: true }),
      client
        .from('product_variants')
        .select('product_id, ml, price, in_stock, sort_order')
        .order('sort_order', { ascending: true }),
      client
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true }),
      client.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
      client.from('website_content').select('*').eq('id', 'default').maybeSingle(),
      client
        .from('brand_reviews')
        .select('*')
        .eq('visible', true)
        .order('created_at', { ascending: false }),
    ]);

    if (productsRes.error) {
      return null;
    }

    const variantsByProduct = new Map<string, ProductVariant[]>();
    if (Array.isArray(variantsRes.data)) {
      for (const row of variantsRes.data) {
        const pid = String(row.product_id || '');
        if (!pid) continue;
        const list = variantsByProduct.get(pid) || [];
        list.push({
          ml: String(row.ml || ''),
          price: Math.max(0, Math.round(Number(row.price) || 0)),
          inStock: row.in_stock !== undefined ? Boolean(row.in_stock) : true,
        });
        variantsByProduct.set(pid, list);
      }
    }

    const products: Product[] = (productsRes.data || []).map((row) => {
      const id = String(row.id);
      const variants = variantsByProduct.get(id) || [
        { ml: '50ml', price: 3500, inStock: true },
      ];
      return {
        id,
        name: String(row.name || ''),
        category: String(row.category || 'Oriental & Oud'),
        shortNotes: String(row.short_notes || ''),
        notes: (row.notes && typeof row.notes === 'object'
          ? row.notes
          : { top: [], heart: [], base: [] }) as Product['notes'],
        badge: String(row.badge || ''),
        badgeVariant: (row.badge_variant || 'gold') as BadgeVariant,
        image: String(row.image || ''),
        imageAlt: String(row.image_alt || ''),
        rating: Number(row.rating) || 5.0,
        reviewCount: Number(row.review_count) || 0,
        longevity: String(row.longevity || ''),
        longevityScore: Number(row.longevity_score) || 90,
        concentration: String(row.concentration || ''),
        description: String(row.description || ''),
        variants,
        defaultSize: String(row.default_size || variants[0]?.ml || '50ml'),
        inStock: row.in_stock !== undefined ? Boolean(row.in_stock) : true,
      };
    });

    const categories: StoreCategory[] | undefined = Array.isArray(
      categoriesRes.data
    )
      ? categoriesRes.data.map((c) => ({
          id: String(c.id),
          name: String(c.name),
          tagline: String(c.tagline || ''),
          image: String(c.image || ''),
        }))
      : undefined;

    const s = settingsRes.data;
    const storeSettings: Partial<StoreSettings> = s
      ? {
          storeName: s.store_name,
          brandTagline: s.brand_tagline,
          brandLogoUrl: s.brand_logo_url,
          whatsappNumber: s.whatsapp_number,
          defaultWhatsappMessage: s.default_whatsapp_message,
          sameAsWhatsapp: s.same_as_whatsapp,
          callNumber: s.call_number,
          email: s.email,
          address: s.address,
          businessHours: s.business_hours,
          announcementText: s.announcement_text,
          swatDeliveryFee: s.swat_delivery_fee,
          nationwideShippingFee: s.nationwide_shipping_fee,
          freeShippingThreshold: s.free_shipping_threshold,
          instagramUrl: s.instagram_url,
          facebookUrl: s.facebook_url,
          tiktokUrl: s.tiktok_url,
          googleMapsUrl: s.google_maps_url,
        }
      : {};

    const w = websiteRes.data;
    const websiteImages: Partial<WebsiteImages> | undefined = w
      ? {
          heroBannerUrl: w.hero_banner_url,
          heroSlides: Array.isArray(w.hero_slides)
            ? (w.hero_slides as HeroSlide[])
            : undefined,
          shopBannerUrl: w.shop_banner_url,
          promoGiftBannerUrl: w.promo_gift_banner_url,
          categoryOudUrl: w.category_oud_url,
          categoryFreshUrl: w.category_fresh_url,
          categoryAttarsUrl: w.category_attars_url,
          categoryGiftSetsUrl: w.category_gift_sets_url,
          aboutStoryUrl: w.about_story_url,
          aboutCraftUrl: w.about_craft_url,
          contactBoutiqueUrl: w.contact_boutique_url,
          galleryPhotos: Array.isArray(w.gallery_photos)
            ? (w.gallery_photos as GalleryPhoto[]).filter((p) => p.visible)
            : undefined,
          patronsEyebrow: w.patrons_eyebrow,
          patronsHeading: w.patrons_heading,
          patronsBgImageUrl: w.patrons_bg_image_url,
          patronsBgOverlayMode: w.patrons_bg_overlay_mode as PatronsOverlayMode,
          patronsBgOpacity: w.patrons_bg_opacity,
          ourStory: (w.our_story || undefined) as OurStoryData | undefined,
        }
      : undefined;

    const reviews: BrandReview[] | undefined = Array.isArray(reviewsRes.data)
      ? reviewsRes.data.map((r) => ({
          id: String(r.id),
          customerName: String(r.customer_name),
          location: String(r.location || 'Pakistan'),
          rating: Number(r.rating) || 5,
          perfumePurchased: String(r.perfume_purchased || ''),
          quote: String(r.quote || ''),
          avatarUrl: String(r.avatar_url || ''),
          verifiedBuyer: Boolean(r.verified_buyer),
          visible: Boolean(r.visible),
          createdAt: String(r.created_at || new Date().toISOString()),
        }))
      : undefined;

    return {
      products,
      categories,
      storeSettings,
      websiteImages,
      reviews,
    };
  } catch {
    return null;
  }
}
