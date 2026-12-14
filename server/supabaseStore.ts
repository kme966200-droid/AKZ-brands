import { createClient, SupabaseClient } from '@supabase/supabase-js';

let publicClient: SupabaseClient | null = null;
let serviceClient: SupabaseClient | null = null;
let lastSupabaseError: string | null = null;

function setLastSupabaseError(context: string, err: unknown): void {
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err || 'Unknown Supabase error');
  lastSupabaseError = `${context}: ${msg}`;
  console.error(`[AKZ Supabase] ${lastSupabaseError}`);
}

export function clearLastSupabaseError(): void {
  lastSupabaseError = null;
}

export function getLastSupabaseError(): string | null {
  return lastSupabaseError;
}

function getSupabaseUrl(): string {
  const explicit = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  if (explicit) return explicit;
  const projectId = (
    process.env.SUPABASE_PROJECT_ID ||
    process.env.VITE_SUPABASE_PROJECT_ID ||
    ''
  ).trim();
  return projectId ? `https://${projectId}.supabase.co` : '';
}

function getPublishableKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
}

function getServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isSupabaseReadConfigured(): boolean {
  return Boolean(getSupabaseUrl() && (getServiceRoleKey() || getPublishableKey()));
}

export function isSupabaseWriteConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getServiceRoleKey());
}

export function isSupabaseOrderFallbackConfigured(): boolean {
  return Boolean(getSupabaseUrl() && (getServiceRoleKey() || getPublishableKey()));
}

export interface SupabaseDiagnostics {
  urlConfigured: boolean;
  publishableKeyConfigured: boolean;
  serviceRoleKeyConfigured: boolean;
  writeMode: 'service_role' | 'public_rpc' | 'unconfigured';
  databaseReachable: boolean;
  supabaseOrdersCount: number | null;
  supabaseCustomersCount: number | null;
  lastSyncError: string | null;
}

export async function getSupabaseDiagnostics(): Promise<SupabaseDiagnostics> {
  const urlConfigured = Boolean(getSupabaseUrl());
  const publishableKeyConfigured = Boolean(getPublishableKey());
  const serviceRoleKeyConfigured = Boolean(getServiceRoleKey());
  const writeMode: SupabaseDiagnostics['writeMode'] = serviceRoleKeyConfigured && urlConfigured
    ? 'service_role'
    : publishableKeyConfigured && urlConfigured
      ? 'public_rpc'
      : 'unconfigured';

  let databaseReachable = false;
  let supabaseOrdersCount: number | null = null;
  let supabaseCustomersCount: number | null = null;

  const service = getServiceClient();
  const read = getReadClient();

  if (service) {
    try {
      const [ordersRes, customersRes] = await Promise.all([
        service.from('orders').select('order_id', { count: 'exact', head: true }),
        service.from('customers').select('id', { count: 'exact', head: true }),
      ]);
      if (!ordersRes.error) {
        databaseReachable = true;
        supabaseOrdersCount = ordersRes.count ?? 0;
      } else {
        setLastSupabaseError('Diagnostics orders check', ordersRes.error);
      }
      if (!customersRes.error) {
        supabaseCustomersCount = customersRes.count ?? 0;
      }
    } catch (err) {
      setLastSupabaseError('Diagnostics connection check', err);
    }
  } else if (read) {
    try {
      const { error } = await read.from('products').select('id').limit(1);
      if (!error) {
        databaseReachable = true;
        const { error: rpcErr } = await read.rpc('submit_order_public', {
          p_order: {},
        });
        if (rpcErr && rpcErr.code === 'PGRST202') {
          lastSupabaseError =
            'Order sync RPC is not installed in Supabase yet. Run the updated supabase/schema.sql in Supabase SQL Editor, or add SUPABASE_SERVICE_ROLE_KEY in Secrets.';
        } else if (!rpcErr) {
          clearLastSupabaseError();
        }
      } else {
        setLastSupabaseError('Diagnostics read check', error);
      }
    } catch (err) {
      setLastSupabaseError('Diagnostics connection check', err);
    }
  }

  return {
    urlConfigured,
    publishableKeyConfigured,
    serviceRoleKeyConfigured,
    writeMode,
    databaseReachable,
    supabaseOrdersCount,
    supabaseCustomersCount,
    lastSyncError: lastSupabaseError,
  };
}

function getReadClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getServiceRoleKey() || getPublishableKey();
  if (!url || !key) return null;
  if (getServiceRoleKey()) {
    return getServiceClient();
  }
  if (!publicClient) {
    publicClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publicClient;
}

function getServiceClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getServiceRoleKey();
  if (!url || !key) return null;
  if (!serviceClient) {
    serviceClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return serviceClient;
}

function mapProductRow(
  row: Record<string, unknown>,
  variants: Array<Record<string, unknown>>
): Record<string, unknown> {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    category: String(row.category || 'Oriental & Oud'),
    shortNotes: String(row.short_notes || ''),
    notes:
      row.notes && typeof row.notes === 'object'
        ? row.notes
        : { top: [], heart: [], base: [] },
    badge: String(row.badge || ''),
    badgeVariant: String(row.badge_variant || 'gold'),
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
}

function mapStoreSettingsRow(
  s: Record<string, unknown>
): Record<string, unknown> {
  return {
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
    defaultProductCostPercent: s.default_product_cost_percent,
    autoCourierDeductionNationwide: s.auto_courier_deduction_nationwide,
    instagramUrl: s.instagram_url,
    facebookUrl: s.facebook_url,
    tiktokUrl: s.tiktok_url,
    googleMapsUrl: s.google_maps_url,
  };
}

function mapWebsiteContentRow(
  w: Record<string, unknown>
): Record<string, unknown> {
  return {
    heroBannerUrl: w.hero_banner_url,
    heroSlides: Array.isArray(w.hero_slides) ? w.hero_slides : [],
    shopBannerUrl: w.shop_banner_url,
    promoGiftBannerUrl: w.promo_gift_banner_url,
    categoryOudUrl: w.category_oud_url,
    categoryFreshUrl: w.category_fresh_url,
    categoryAttarsUrl: w.category_attars_url,
    categoryGiftSetsUrl: w.category_gift_sets_url,
    aboutStoryUrl: w.about_story_url,
    aboutCraftUrl: w.about_craft_url,
    contactBoutiqueUrl: w.contact_boutique_url,
    galleryPhotos: Array.isArray(w.gallery_photos) ? w.gallery_photos : [],
    patronsEyebrow: w.patrons_eyebrow,
    patronsHeading: w.patrons_heading,
    patronsBgImageUrl: w.patrons_bg_image_url,
    patronsBgOverlayMode: w.patrons_bg_overlay_mode,
    patronsBgOpacity: w.patrons_bg_opacity,
    ourStory: w.our_story,
  };
}

function mapReviewRow(r: Record<string, unknown>): Record<string, unknown> {
  return {
    id: String(r.id || ''),
    customerName: String(r.customer_name || ''),
    location: String(r.location || 'Pakistan'),
    rating: Number(r.rating) || 5,
    perfumePurchased: String(r.perfume_purchased || ''),
    quote: String(r.quote || ''),
    avatarUrl: String(r.avatar_url || ''),
    verifiedBuyer: Boolean(r.verified_buyer),
    visible: Boolean(r.visible),
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function fetchPublicCatalogFromSupabase(): Promise<{
  products: Record<string, unknown>[];
  categories: Array<{ id: string; name: string; tagline: string; image: string }>;
  storeSettings: Record<string, unknown> | null;
  websiteImages: Record<string, unknown> | null;
  reviews: Record<string, unknown>[];
} | null> {
  const client = getReadClient();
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
        .select('id, name, tagline, image, sort_order')
        .order('sort_order', { ascending: true }),
      client.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
      client.from('website_content').select('*').eq('id', 'default').maybeSingle(),
      client
        .from('brand_reviews')
        .select('*')
        .eq('visible', true)
        .order('created_at', { ascending: false }),
    ]);

    if (productsRes.error) return null;

    const variantMap = new Map<string, Array<Record<string, unknown>>>();
    for (const v of variantsRes.data || []) {
      const pid = String(v.product_id || '');
      if (!pid) continue;
      const list = variantMap.get(pid) || [];
      list.push({
        ml: String(v.ml || ''),
        price: Math.max(0, Math.round(Number(v.price) || 0)),
        inStock: v.in_stock !== undefined ? Boolean(v.in_stock) : true,
      });
      variantMap.set(pid, list);
    }

    const products = (productsRes.data || []).map((row) =>
      mapProductRow(
        row as Record<string, unknown>,
        variantMap.get(String(row.id)) || []
      )
    );

    const categories = (categoriesRes.data || []).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      tagline: String(c.tagline || ''),
      image: String(c.image || ''),
    }));

    return {
      products,
      categories,
      storeSettings: settingsRes.data
        ? mapStoreSettingsRow(settingsRes.data as Record<string, unknown>)
        : null,
      websiteImages: websiteRes.data
        ? mapWebsiteContentRow(websiteRes.data as Record<string, unknown>)
        : null,
      reviews: (reviewsRes.data || []).map((r) =>
        mapReviewRow(r as Record<string, unknown>)
      ),
    };
  } catch {
    return null;
  }
}

export async function fetchAdminProductsFromSupabase(): Promise<
  Record<string, unknown>[] | null
> {
  const client = getServiceClient();
  if (!client) return null;

  try {
    const [productsRes, variantsRes, costsRes] = await Promise.all([
      client.from('products').select('*').order('id', { ascending: true }),
      client
        .from('product_variants')
        .select('product_id, ml, price, in_stock, sort_order')
        .order('sort_order', { ascending: true }),
      client
        .from('product_variant_costs')
        .select('product_id, ml, cost_price'),
    ]);

    if (productsRes.error) return null;

    const costLookup = new Map<string, number>();
    for (const c of costsRes.data || []) {
      const key = `${String(c.product_id)}::${String(c.ml).toLowerCase()}`;
      const val = Number(c.cost_price);
      if (Number.isFinite(val) && val > 0) {
        costLookup.set(key, Math.round(val));
      }
    }

    const variantMap = new Map<string, Array<Record<string, unknown>>>();
    for (const v of variantsRes.data || []) {
      const pid = String(v.product_id || '');
      const ml = String(v.ml || '');
      if (!pid || !ml) continue;
      const cost = costLookup.get(`${pid}::${ml.toLowerCase()}`);
      const list = variantMap.get(pid) || [];
      list.push({
        ml,
        price: Math.max(0, Math.round(Number(v.price) || 0)),
        ...(cost !== undefined ? { costPrice: cost } : {}),
        inStock: v.in_stock !== undefined ? Boolean(v.in_stock) : true,
      });
      variantMap.set(pid, list);
    }

    return (productsRes.data || []).map((row) =>
      mapProductRow(
        row as Record<string, unknown>,
        variantMap.get(String(row.id)) || []
      )
    );
  } catch {
    return null;
  }
}

export async function upsertProductToSupabase(
  product: Record<string, unknown>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  const productId = String(product.id || '').trim();
  if (!productId) return false;

  try {
    const { error: prodErr } = await client.from('products').upsert(
      {
        id: productId,
        name: String(product.name || ''),
        category: String(product.category || 'Oriental & Oud'),
        short_notes: String(product.shortNotes || ''),
        notes: product.notes || { top: [], heart: [], base: [] },
        badge: String(product.badge || ''),
        badge_variant: String(product.badgeVariant || 'gold'),
        image: String(product.image || ''),
        image_alt: String(product.imageAlt || ''),
        rating: Number(product.rating) || 5.0,
        review_count: Math.max(0, Math.round(Number(product.reviewCount) || 0)),
        longevity: String(product.longevity || ''),
        longevity_score: Math.min(
          100,
          Math.max(0, Math.round(Number(product.longevityScore) || 90))
        ),
        concentration: String(product.concentration || ''),
        description: String(product.description || ''),
        default_size: String(product.defaultSize || '50ml'),
        in_stock: product.inStock !== undefined ? Boolean(product.inStock) : true,
      },
      { onConflict: 'id' }
    );
    if (prodErr) return false;

    const variants = Array.isArray(product.variants)
      ? (product.variants as Array<Record<string, unknown>>)
      : [];

    await client.from('product_variants').delete().eq('product_id', productId);
    await client
      .from('product_variant_costs')
      .delete()
      .eq('product_id', productId);

    if (variants.length > 0) {
      await client.from('product_variants').insert(
        variants.map((v, idx) => ({
          product_id: productId,
          ml: String(v.ml || ''),
          price: Math.max(1, Math.round(Number(v.price) || 1)),
          in_stock: v.inStock !== undefined ? Boolean(v.inStock) : true,
          sort_order: idx + 1,
        }))
      );

      const costRows = variants
        .filter(
          (v) =>
            typeof v.costPrice === 'number' &&
            Number.isFinite(v.costPrice) &&
            v.costPrice > 0
        )
        .map((v) => ({
          product_id: productId,
          ml: String(v.ml || ''),
          cost_price: Math.round(Number(v.costPrice)),
        }));
      if (costRows.length > 0) {
        await client.from('product_variant_costs').insert(costRows);
      }
    }

    return true;
  } catch {
    return false;
  }
}

export async function deleteProductFromSupabase(
  productId: string
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client
      .from('products')
      .delete()
      .eq('id', productId);
    return !error;
  } catch {
    return false;
  }
}

export async function replaceAllProductsInSupabase(
  products: Record<string, unknown>[]
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const ids = products.map((p) => String(p.id || '')).filter(Boolean);
    const { data: existingRows } = await client.from('products').select('id');
    for (const row of existingRows || []) {
      if (!ids.includes(String(row.id))) {
        await client.from('products').delete().eq('id', String(row.id));
      }
    }
    for (const product of products) {
      await upsertProductToSupabase(product);
    }
    return true;
  } catch {
    return false;
  }
}

export async function upsertCategoriesToSupabase(
  categories: Array<{ id: string; name: string; tagline: string; image: string }>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const ids = categories.map((c) => c.id);
    const { data: existing } = await client.from('categories').select('id');
    for (const row of existing || []) {
      if (!ids.includes(String(row.id))) {
        await client.from('categories').delete().eq('id', String(row.id));
      }
    }
    if (categories.length > 0) {
      const { error } = await client.from('categories').upsert(
        categories.map((c, idx) => ({
          id: c.id,
          name: c.name,
          tagline: c.tagline,
          image: c.image,
          sort_order: idx + 1,
        })),
        { onConflict: 'id' }
      );
      return !error;
    }
    return true;
  } catch {
    return false;
  }
}

export async function upsertStoreSettingsToSupabase(
  settings: Record<string, unknown>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client.from('store_settings').upsert(
      {
        id: 'default',
        store_name: String(settings.storeName || 'AKZ PERFUMES'),
        brand_tagline: String(settings.brandTagline || ''),
        brand_logo_url: String(settings.brandLogoUrl || ''),
        whatsapp_number: String(settings.whatsappNumber || ''),
        default_whatsapp_message: String(settings.defaultWhatsappMessage || ''),
        same_as_whatsapp: Boolean(settings.sameAsWhatsapp),
        call_number: String(settings.callNumber || ''),
        email: String(settings.email || ''),
        address: String(settings.address || ''),
        business_hours: String(settings.businessHours || ''),
        announcement_text: String(settings.announcementText || ''),
        swat_delivery_fee: Math.max(
          0,
          Math.round(Number(settings.swatDeliveryFee) || 0)
        ),
        nationwide_shipping_fee: Math.max(
          0,
          Math.round(Number(settings.nationwideShippingFee) || 0)
        ),
        free_shipping_threshold: Math.max(
          0,
          Math.round(Number(settings.freeShippingThreshold) || 0)
        ),
        default_product_cost_percent: Math.min(
          100,
          Math.max(0, Math.round(Number(settings.defaultProductCostPercent ?? 55)))
        ),
        auto_courier_deduction_nationwide: Math.max(
          0,
          Math.round(Number(settings.autoCourierDeductionNationwide ?? 250))
        ),
        instagram_url: String(settings.instagramUrl || ''),
        facebook_url: String(settings.facebookUrl || ''),
        tiktok_url: String(settings.tiktokUrl || ''),
        google_maps_url: String(settings.googleMapsUrl || ''),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function upsertWebsiteContentToSupabase(
  websiteImages: Record<string, unknown>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client.from('website_content').upsert(
      {
        id: 'default',
        hero_banner_url: String(websiteImages.heroBannerUrl || ''),
        hero_slides: Array.isArray(websiteImages.heroSlides)
          ? websiteImages.heroSlides
          : [],
        shop_banner_url: String(websiteImages.shopBannerUrl || ''),
        promo_gift_banner_url: String(websiteImages.promoGiftBannerUrl || ''),
        category_oud_url: String(websiteImages.categoryOudUrl || ''),
        category_fresh_url: String(websiteImages.categoryFreshUrl || ''),
        category_attars_url: String(websiteImages.categoryAttarsUrl || ''),
        category_gift_sets_url: String(websiteImages.categoryGiftSetsUrl || ''),
        about_story_url: String(websiteImages.aboutStoryUrl || ''),
        about_craft_url: String(websiteImages.aboutCraftUrl || ''),
        contact_boutique_url: String(websiteImages.contactBoutiqueUrl || ''),
        gallery_photos: Array.isArray(websiteImages.galleryPhotos)
          ? websiteImages.galleryPhotos
          : [],
        patrons_eyebrow: String(websiteImages.patronsEyebrow || ''),
        patrons_heading: String(websiteImages.patronsHeading || ''),
        patrons_bg_image_url: String(websiteImages.patronsBgImageUrl || ''),
        patrons_bg_overlay_mode:
          websiteImages.patronsBgOverlayMode === 'dark-obsidian'
            ? 'dark-obsidian'
            : 'light-veil',
        patrons_bg_opacity: Math.min(
          95,
          Math.max(15, Math.round(Number(websiteImages.patronsBgOpacity ?? 85)))
        ),
        our_story: websiteImages.ourStory || {},
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchAllReviewsFromSupabase(): Promise<
  Record<string, unknown>[] | null
> {
  const client = getServiceClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('brand_reviews')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data) return null;
    return data.map((r) => mapReviewRow(r as Record<string, unknown>));
  } catch {
    return null;
  }
}

export async function upsertReviewToSupabase(
  review: Record<string, unknown>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client.from('brand_reviews').upsert(
      {
        id: String(review.id || ''),
        customer_name: String(review.customerName || ''),
        location: String(review.location || 'Pakistan'),
        rating: Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5))),
        perfume_purchased: String(review.perfumePurchased || ''),
        quote: String(review.quote || ''),
        avatar_url: String(review.avatarUrl || ''),
        verified_buyer: Boolean(review.verifiedBuyer),
        visible: review.visible !== undefined ? Boolean(review.visible) : true,
        created_at: String(review.createdAt || new Date().toISOString()),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteReviewFromSupabase(id: string): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client.from('brand_reviews').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchCustomersFromSupabase(): Promise<
  Array<{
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
  }> | null
> {
  const client = getServiceClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('customers')
      .select('*')
      .order('registered_at', { ascending: false });
    if (error || !data) return null;
    return data
      .filter((row) => row.password_hash && row.password_salt)
      .map((row) => ({
        id: String(row.id),
        fullName: String(row.full_name || ''),
        phone: String(row.phone || ''),
        phoneDigits: String(row.phone_digits || ''),
        email: String(row.email || ''),
        city: String(row.city || ''),
        address: String(row.address || ''),
        registeredAt: String(row.registered_at || new Date().toISOString()),
        passwordHash: String(row.password_hash || ''),
        salt: String(row.password_salt || ''),
      }));
  } catch {
    return null;
  }
}

export async function upsertCustomerToSupabase(customer: {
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
  totalOrders?: number;
  totalSpent?: number;
}): Promise<boolean> {
  const cleanEmail = customer.email.trim().toLowerCase();
  const cleanPhoneDigits = customer.phoneDigits.replace(/\D/g, '');

  const client = getServiceClient();
  if (!client) {
    const readClient = getReadClient();
    if (!readClient) return false;
    try {
      const { data, error } = await readClient.rpc('register_customer_public', {
        p_customer: {
          id: customer.id,
          full_name: customer.fullName,
          phone: customer.phone,
          phone_digits: cleanPhoneDigits,
          email: cleanEmail,
          city: customer.city,
          address: customer.address,
          password_hash: customer.passwordHash,
          password_salt: customer.salt,
          total_orders: customer.totalOrders ?? 0,
          total_spent: customer.totalSpent ?? 0,
          registered_at: customer.registeredAt,
        },
      });
      if (error) {
        setLastSupabaseError('Customer RPC upsert', error);
        return false;
      }
      if (data && typeof data === 'object' && (data as { ok?: boolean }).ok === false) {
        setLastSupabaseError(
          'Customer RPC validation',
          (data as { error?: string }).error || 'Rejected'
        );
        return false;
      }
      return true;
    } catch (err) {
      setLastSupabaseError('Customer RPC exception', err);
      return false;
    }
  }

  try {
    // Check if an account already exists by email or phone_digits under a different ID
    const { data: existingByEmail } = await client
      .from('customers')
      .select('id')
      .ilike('email', cleanEmail)
      .maybeSingle();

    const { data: existingByPhone } =
      !existingByEmail && cleanPhoneDigits.length >= 10
        ? await client
            .from('customers')
            .select('id')
            .eq('phone_digits', cleanPhoneDigits)
            .maybeSingle()
        : { data: null };

    const targetId =
      existingByEmail?.id || existingByPhone?.id || customer.id;

    const { error } = await client.from('customers').upsert(
      {
        id: targetId,
        full_name: customer.fullName,
        phone: customer.phone,
        phone_digits: cleanPhoneDigits,
        email: cleanEmail,
        city: customer.city,
        address: customer.address,
        password_hash: customer.passwordHash,
        password_salt: customer.salt,
        registered_at: customer.registeredAt,
        total_orders: customer.totalOrders ?? 0,
        total_spent: customer.totalSpent ?? 0,
      },
      { onConflict: 'id' }
    );
    if (error) {
      setLastSupabaseError('Customer upsert', error);
      return false;
    }
    return true;
  } catch (err) {
    setLastSupabaseError('Customer upsert exception', err);
    return false;
  }
}

export async function fetchOrdersFromSupabase(): Promise<
  Record<string, unknown>[] | null
> {
  const client = getServiceClient();
  if (!client) return null;
  try {
    const [ordersRes, itemsRes] = await Promise.all([
      client
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false }),
      client.from('order_items').select('*'),
    ]);
    if (ordersRes.error || !ordersRes.data) {
      if (ordersRes.error) setLastSupabaseError('Fetch orders', ordersRes.error);
      return null;
    }

    const itemsByOrder = new Map<string, Array<Record<string, unknown>>>();
    for (const item of itemsRes.data || []) {
      const oid = String(item.order_id || '');
      if (!oid) continue;
      const list = itemsByOrder.get(oid) || [];
      list.push({
        productId: String(item.product_id || ''),
        name: String(item.name || ''),
        image: String(item.image || ''),
        category: String(item.category || ''),
        size: String(item.size || ''),
        unitPrice: Number(item.unit_price) || 0,
        quantity: Number(item.quantity) || 1,
        ...(item.selling_price !== null
          ? { sellingPrice: Number(item.selling_price) }
          : {}),
        ...(item.cost_price !== null
          ? { costPrice: Number(item.cost_price) }
          : {}),
        ...(item.item_profit !== null
          ? { itemProfit: Number(item.item_profit) }
          : {}),
      });
      itemsByOrder.set(oid, list);
    }

    return ordersRes.data.map((o) => ({
      orderId: String(o.order_id),
      createdAt: String(o.created_at),
      ...(o.customer_id ? { customerId: String(o.customer_id) } : {}),
      customerName: String(o.customer_name || ''),
      phone: String(o.phone || ''),
      ...(o.customer_email ? { customerEmail: String(o.customer_email) } : {}),
      sendEmailReceipt: Boolean(o.send_email_receipt),
      zone: o.zone || {},
      address: String(o.address || ''),
      items: itemsByOrder.get(String(o.order_id)) || [],
      subtotal: Number(o.subtotal) || 0,
      deliveryFee: Number(o.delivery_fee) || 0,
      deliveryExpense: Number(o.delivery_expense) || 0,
      total: Number(o.total) || 0,
      grossRevenue: Number(o.gross_revenue) || 0,
      autoCost: Number(o.auto_cost) || 0,
      netProfit: Number(o.net_profit) || 0,
      method: o.method === 'WhatsApp' ? 'WhatsApp' : 'COD',
      status: String(o.status || 'Pending'),
    }));
  } catch (err) {
    setLastSupabaseError('Fetch orders exception', err);
    return null;
  }
}

export async function upsertOrderToSupabase(
  order: Record<string, unknown>,
  customerFallback?: {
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
  } | null
): Promise<boolean> {
  const orderId = String(order.orderId || '').trim();
  if (!orderId) return false;

  const items = Array.isArray(order.items)
    ? (order.items as Array<Record<string, unknown>>)
    : [];

  const client = getServiceClient();
  if (!client) {
    // Fallback to safe SECURITY DEFINER RPC when only publishable key is configured
    const readClient = getReadClient();
    if (!readClient) return false;
    try {
      if (customerFallback) {
        await upsertCustomerToSupabase(customerFallback);
      }
      const { data, error } = await readClient.rpc('submit_order_public', {
        p_order: {
          order_id: orderId,
          customer_id: order.customerId ? String(order.customerId) : null,
          customer_name: String(order.customerName || ''),
          phone: String(order.phone || ''),
          customer_email: order.customerEmail
            ? String(order.customerEmail)
            : null,
          send_email_receipt: Boolean(order.sendEmailReceipt),
          zone: order.zone || {},
          address: String(order.address || ''),
          subtotal: Math.round(Number(order.subtotal) || 0),
          delivery_fee: Math.round(Number(order.deliveryFee) || 0),
          delivery_expense: Math.round(Number(order.deliveryExpense) || 0),
          total: Math.round(Number(order.total) || 0),
          gross_revenue: Math.round(Number(order.grossRevenue ?? order.total) || 0),
          auto_cost: Math.round(Number(order.autoCost) || 0),
          net_profit: Math.round(Number(order.netProfit) || 0),
          method: order.method === 'WhatsApp' ? 'WhatsApp' : 'COD',
          created_at: String(order.createdAt || new Date().toISOString()),
          items: items.map((item) => ({
            product_id: item.productId ? String(item.productId) : null,
            name: String(item.name || 'Perfume'),
            image: String(item.image || ''),
            category: String(item.category || ''),
            size: String(item.size || '50ml'),
            unit_price: Math.round(Number(item.unitPrice) || 0),
            quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
            selling_price:
              item.sellingPrice !== undefined
                ? Math.round(Number(item.sellingPrice))
                : null,
            cost_price:
              item.costPrice !== undefined
                ? Math.round(Number(item.costPrice))
                : null,
            item_profit:
              item.itemProfit !== undefined
                ? Math.round(Number(item.itemProfit))
                : null,
          })),
        },
      });
      if (error) {
        setLastSupabaseError('Order RPC upsert', error);
        return false;
      }
      if (data && typeof data === 'object' && (data as { ok?: boolean }).ok === false) {
        setLastSupabaseError(
          'Order RPC validation',
          (data as { error?: string }).error || 'Rejected'
        );
        return false;
      }
      clearLastSupabaseError();
      return true;
    } catch (err) {
      setLastSupabaseError('Order RPC exception', err);
      return false;
    }
  }

  try {
    // Ensure customer row exists before inserting order so FK never crashes
    let resolvedCustomerId: string | null = order.customerId
      ? String(order.customerId).trim()
      : null;

    if (resolvedCustomerId) {
      const { data: existingCust } = await client
        .from('customers')
        .select('id')
        .eq('id', resolvedCustomerId)
        .maybeSingle();

      if (!existingCust) {
        if (customerFallback) {
          await upsertCustomerToSupabase(customerFallback);
          const { data: recheckCust } = await client
            .from('customers')
            .select('id')
            .or(
              `id.eq.${resolvedCustomerId},email.ilike.${customerFallback.email.trim().toLowerCase()}`
            )
            .limit(1)
            .maybeSingle();
          resolvedCustomerId = recheckCust?.id ? String(recheckCust.id) : null;
        } else {
          resolvedCustomerId = null;
        }
      }
    }

    const { error: orderErr } = await client.from('orders').upsert(
      {
        order_id: orderId,
        customer_id: resolvedCustomerId,
        customer_name: String(order.customerName || ''),
        phone: String(order.phone || ''),
        customer_email: order.customerEmail
          ? String(order.customerEmail)
          : null,
        send_email_receipt: Boolean(order.sendEmailReceipt),
        zone: order.zone || {},
        address: String(order.address || ''),
        subtotal: Math.round(Number(order.subtotal) || 0),
        delivery_fee: Math.round(Number(order.deliveryFee) || 0),
        delivery_expense: Math.round(Number(order.deliveryExpense) || 0),
        total: Math.round(Number(order.total) || 0),
        gross_revenue: Math.round(Number(order.grossRevenue ?? order.total) || 0),
        auto_cost: Math.round(Number(order.autoCost) || 0),
        net_profit: Math.round(Number(order.netProfit) || 0),
        method: order.method === 'WhatsApp' ? 'WhatsApp' : 'COD',
        status: String(order.status || 'Pending'),
        created_at: String(order.createdAt || new Date().toISOString()),
      },
      { onConflict: 'order_id' }
    );
    if (orderErr) {
      setLastSupabaseError(`Order upsert (${orderId})`, orderErr);
      return false;
    }

    await client.from('order_items').delete().eq('order_id', orderId);
    if (items.length > 0) {
      // Only link product_id FK if the product exists in public.products
      const productIds = items
        .map((it) => (it.productId ? String(it.productId).trim() : ''))
        .filter(Boolean);
      const validProductIds = new Set<string>();
      if (productIds.length > 0) {
        const { data: existingProds } = await client
          .from('products')
          .select('id')
          .in('id', productIds);
        for (const p of existingProds || []) {
          validProductIds.add(String(p.id));
        }
      }

      const { error: itemsErr } = await client.from('order_items').insert(
        items.map((item) => {
          const rawPid = item.productId ? String(item.productId).trim() : '';
          return {
            order_id: orderId,
            product_id: rawPid && validProductIds.has(rawPid) ? rawPid : null,
            name: String(item.name || ''),
            image: String(item.image || ''),
            category: String(item.category || ''),
            size: String(item.size || ''),
            unit_price: Math.round(Number(item.unitPrice) || 0),
            quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
            selling_price:
              item.sellingPrice !== undefined
                ? Math.round(Number(item.sellingPrice))
                : null,
            cost_price:
              item.costPrice !== undefined
                ? Math.round(Number(item.costPrice))
                : null,
            item_profit:
              item.itemProfit !== undefined
                ? Math.round(Number(item.itemProfit))
                : null,
          };
        })
      );
      if (itemsErr) {
        setLastSupabaseError(`Order items insert (${orderId})`, itemsErr);
        return false;
      }
    }

    if (resolvedCustomerId) {
      const { data: custOrders } = await client
        .from('orders')
        .select('total, status')
        .eq('customer_id', resolvedCustomerId);
      if (custOrders) {
        const active = custOrders.filter((o) => o.status !== 'Cancelled');
        const totalOrders = active.length;
        const totalSpent = active.reduce(
          (sum, o) => sum + Math.round(Number(o.total) || 0),
          0
        );
        await client
          .from('customers')
          .update({ total_orders: totalOrders, total_spent: totalSpent })
          .eq('id', resolvedCustomerId);
      }
    }

    clearLastSupabaseError();
    return true;
  } catch (err) {
    setLastSupabaseError(`Order upsert exception (${orderId})`, err);
    return false;
  }
}

export async function trackOrderPublicInSupabase(
  rawOrderId: string
): Promise<Record<string, unknown> | null> {
  const client = getReadClient();
  if (!client) return null;
  try {
    const { data, error } = await client.rpc('track_order_public', {
      p_order_id: rawOrderId,
    });
    if (error || !data) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function insertSecurityLogToSupabase(
  entry: Record<string, unknown>
): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client.from('security_logs').insert({
      id: String(entry.id || ''),
      timestamp_iso: String(entry.timestampIso || new Date().toISOString()),
      timestamp_pkt: String(entry.timestampPkt || ''),
      attempted_email: String(entry.attemptedEmail || ''),
      reason: String(entry.reason || ''),
      device_info: String(entry.deviceInfo || ''),
      ip_address: String(entry.ipAddress || ''),
      email_alert_sent: Boolean(entry.emailAlertSent),
      email_provider: String(entry.emailProvider || 'none'),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchSecurityLogsFromSupabase(): Promise<
  Record<string, unknown>[] | null
> {
  const client = getServiceClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('security_logs')
      .select('*')
      .order('timestamp_iso', { ascending: false })
      .limit(200);
    if (error || !data) return null;
    return data.map((row) => ({
      id: String(row.id),
      timestampIso: String(row.timestamp_iso),
      timestampPkt: String(row.timestamp_pkt),
      attemptedEmail: String(row.attempted_email),
      reason: String(row.reason),
      deviceInfo: String(row.device_info || ''),
      ipAddress: String(row.ip_address || ''),
      emailAlertSent: Boolean(row.email_alert_sent),
      emailProvider: String(row.email_provider || 'none'),
    }));
  } catch {
    return null;
  }
}

export async function clearSecurityLogsInSupabase(): Promise<boolean> {
  const client = getServiceClient();
  if (!client) return false;
  try {
    const { error } = await client
      .from('security_logs')
      .delete()
      .neq('id', '');
    return !error;
  } catch {
    return false;
  }
}

export async function syncLocalStoreToSupabase(params: {
  categories: Array<{ id: string; name: string; tagline: string; image: string }>;
  products: Record<string, unknown>[];
  storeSettings: Record<string, unknown>;
  websiteImages: Record<string, unknown>;
  reviews: Record<string, unknown>[];
  customers: Array<{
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
  }>;
  orders: Record<string, unknown>[];
}): Promise<{
  ok: boolean;
  syncedCustomers: number;
  syncedOrders: number;
  syncedProducts: number;
  error: string | null;
}> {
  if (!isSupabaseOrderFallbackConfigured()) {
    return {
      ok: false,
      syncedCustomers: 0,
      syncedOrders: 0,
      syncedProducts: 0,
      error: 'Supabase environment variables (SUPABASE_URL + key) are not configured.',
    };
  }

  let syncedProducts = 0;
  let syncedCustomers = 0;
  let syncedOrders = 0;

  if (isSupabaseWriteConfigured()) {
    await upsertCategoriesToSupabase(params.categories);
    await upsertStoreSettingsToSupabase(params.storeSettings);
    await upsertWebsiteContentToSupabase(params.websiteImages);
    for (const product of params.products) {
      if (await upsertProductToSupabase(product)) syncedProducts += 1;
    }
    for (const review of params.reviews) {
      await upsertReviewToSupabase(review);
    }
  }

  const customerMap = new Map(params.customers.map((c) => [c.id, c]));
  for (const customer of params.customers) {
    if (await upsertCustomerToSupabase(customer)) {
      syncedCustomers += 1;
    }
  }

  for (const order of params.orders) {
    const cid = order.customerId ? String(order.customerId) : '';
    const cust = cid ? customerMap.get(cid) || null : null;
    if (await upsertOrderToSupabase(order, cust)) {
      syncedOrders += 1;
    }
  }

  return {
    ok: syncedOrders === params.orders.length && !lastSupabaseError,
    syncedCustomers,
    syncedOrders,
    syncedProducts,
    error: lastSupabaseError,
  };
}
