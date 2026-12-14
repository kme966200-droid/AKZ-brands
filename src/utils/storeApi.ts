import {
  BrandReview,
  CustomerAccount,
  OrderStatus,
  PlacedOrder,
  Product,
  SecurityLogEntry,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from '../types';
import { AdminAuthError } from './adminAuth';
import {
  fetchSupabasePublicCatalog,
  isSupabaseClientConfigured,
} from './supabaseClient';

async function requestStoreJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (!response.ok) {
    const errorMsg =
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : 'Store request failed.';
    throw new AdminAuthError(errorMsg, response.status);
  }

  return payload as unknown as T;
}

export async function fetchPublicCatalog(): Promise<{
  products: Product[];
  categories?: StoreCategory[];
  storeSettings: Partial<StoreSettings>;
  websiteImages?: Partial<WebsiteImages>;
  reviews?: BrandReview[];
}> {
  try {
    return await requestStoreJson<{
      products: Product[];
      categories?: StoreCategory[];
      storeSettings: Partial<StoreSettings>;
      websiteImages?: Partial<WebsiteImages>;
      reviews?: BrandReview[];
    }>('/api/store/catalog', { method: 'GET' });
  } catch (err) {
    if (isSupabaseClientConfigured()) {
      const supaCatalog = await fetchSupabasePublicCatalog();
      if (supaCatalog && supaCatalog.products.length > 0) {
        return supaCatalog;
      }
    }
    throw err;
  }
}

export async function submitCustomerOrder(
  order: PlacedOrder,
  customerToken?: string | null
): Promise<{
  ok: true;
  supabaseSynced?: boolean;
  supabaseSyncWarning?: string;
  order: PlacedOrder;
  customer?: CustomerAccount | null;
}> {
  return requestStoreJson<{
    ok: true;
    supabaseSynced?: boolean;
    supabaseSyncWarning?: string;
    order: PlacedOrder;
    customer?: CustomerAccount | null;
  }>('/api/store/orders', {
    method: 'POST',
    keepalive: true,
    headers: customerToken
      ? { Authorization: `Bearer ${customerToken}` }
      : undefined,
    body: JSON.stringify(order),
  });
}

export interface CustomerRegisterPayload {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  password: string;
}

export async function registerCustomerAccount(
  payload: CustomerRegisterPayload
): Promise<{ ok: true; token: string; customer: CustomerAccount }> {
  return requestStoreJson<{
    ok: true;
    token: string;
    customer: CustomerAccount;
  }>('/api/customer/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginCustomerAccount(
  identifier: string,
  password: string
): Promise<{ ok: true; token: string; customer: CustomerAccount }> {
  return requestStoreJson<{
    ok: true;
    token: string;
    customer: CustomerAccount;
  }>('/api/customer/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export async function verifyCustomerSession(
  token: string
): Promise<{ authenticated: boolean; customer?: CustomerAccount }> {
  return requestStoreJson<{ authenticated: boolean; customer?: CustomerAccount }>(
    '/api/customer/session',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export async function logoutCustomerAccount(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/customer/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function fetchAdminCustomers(
  token: string
): Promise<CustomerAccount[]> {
  const res = await requestStoreJson<{ customers: CustomerAccount[] }>(
    '/api/admin/customers',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.customers) ? res.customers : [];
}

export async function fetchAdminProducts(token: string): Promise<Product[]> {
  const res = await requestStoreJson<{ products: Product[] }>(
    '/api/admin/store/products',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.products) ? res.products : [];
}

export async function fetchAdminOrders(token: string): Promise<PlacedOrder[]> {
  const res = await requestStoreJson<{ orders: PlacedOrder[] }>(
    '/api/admin/store/orders',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.orders) ? res.orders : [];
}

export async function adminSaveProduct(
  token: string,
  product: Product
): Promise<Product[]> {
  const res = await requestStoreJson<{ products: Product[] }>(
    '/api/admin/store/products',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(product),
    }
  );
  return res.products;
}

export async function adminDeleteProduct(
  token: string,
  productId: string
): Promise<Product[]> {
  const res = await requestStoreJson<{ products: Product[] }>(
    `/api/admin/store/products/${encodeURIComponent(productId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return res.products;
}

export async function adminToggleProductStock(
  token: string,
  productId: string
): Promise<Product[]> {
  const res = await requestStoreJson<{ products: Product[] }>(
    `/api/admin/store/products/${encodeURIComponent(productId)}/stock`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return res.products;
}

export async function adminResetCatalog(token: string): Promise<Product[]> {
  const res = await requestStoreJson<{ products: Product[] }>(
    '/api/admin/store/products/reset',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return res.products;
}

export async function adminSaveCategory(
  token: string,
  category: StoreCategory
): Promise<{ categories: StoreCategory[]; products: Product[] }> {
  const res = await requestStoreJson<{
    categories: StoreCategory[];
    products: Product[];
  }>('/api/admin/store/categories', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(category),
  });
  return {
    categories: Array.isArray(res.categories) ? res.categories : [],
    products: Array.isArray(res.products) ? res.products : [],
  };
}

export async function adminDeleteCategory(
  token: string,
  categoryId: string
): Promise<StoreCategory[]> {
  const res = await requestStoreJson<{ categories: StoreCategory[] }>(
    `/api/admin/store/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.categories) ? res.categories : [];
}

export async function adminResetCategories(
  token: string
): Promise<StoreCategory[]> {
  const res = await requestStoreJson<{ categories: StoreCategory[] }>(
    '/api/admin/store/categories/reset',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.categories) ? res.categories : [];
}

export async function adminUpdateOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus
): Promise<PlacedOrder[]> {
  const res = await requestStoreJson<{ orders: PlacedOrder[] }>(
    `/api/admin/store/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    }
  );
  return res.orders;
}

export async function adminUpdateOrderDeliveryExpense(
  token: string,
  orderId: string,
  deliveryExpense: number
): Promise<PlacedOrder[]> {
  const res = await requestStoreJson<{ orders: PlacedOrder[] }>(
    `/api/admin/store/orders/${encodeURIComponent(orderId)}/delivery-expense`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ deliveryExpense }),
    }
  );
  return Array.isArray(res.orders) ? res.orders : [];
}

export async function adminSaveSettings(
  token: string,
  settings: StoreSettings
): Promise<StoreSettings> {
  const res = await requestStoreJson<{ storeSettings: StoreSettings }>(
    '/api/admin/store/settings',
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(settings),
    }
  );
  return res.storeSettings;
}

export async function fetchAdminWebsiteImages(
  token: string
): Promise<WebsiteImages> {
  const res = await requestStoreJson<{ websiteImages: WebsiteImages }>(
    '/api/admin/store/website-images',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return res.websiteImages;
}

export async function adminSaveWebsiteImages(
  token: string,
  images: WebsiteImages & {
    brandLogoUrl?: string;
    brandName?: string;
    brandTagline?: string;
  }
): Promise<{ websiteImages: WebsiteImages; storeSettings: StoreSettings }> {
  return requestStoreJson<{
    websiteImages: WebsiteImages;
    storeSettings: StoreSettings;
  }>('/api/admin/store/website-images', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(images),
  });
}

export async function fetchAdminReviews(
  token: string
): Promise<BrandReview[]> {
  const res = await requestStoreJson<{ reviews: BrandReview[] }>(
    '/api/admin/store/reviews',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.reviews) ? res.reviews : [];
}

export async function adminSaveReview(
  token: string,
  review: BrandReview
): Promise<BrandReview[]> {
  const res = await requestStoreJson<{ reviews: BrandReview[] }>(
    '/api/admin/store/reviews',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(review),
    }
  );
  return Array.isArray(res.reviews) ? res.reviews : [];
}

export async function adminToggleReviewVisibility(
  token: string,
  reviewId: string
): Promise<BrandReview[]> {
  const res = await requestStoreJson<{ reviews: BrandReview[] }>(
    `/api/admin/store/reviews/${encodeURIComponent(reviewId)}/visibility`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.reviews) ? res.reviews : [];
}

export async function adminDeleteReview(
  token: string,
  reviewId: string
): Promise<BrandReview[]> {
  const res = await requestStoreJson<{ reviews: BrandReview[] }>(
    `/api/admin/store/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.reviews) ? res.reviews : [];
}

export async function adminImportBackup(
  token: string,
  data: {
    storeSettings?: Partial<StoreSettings>;
    products?: Product[];
    categories?: StoreCategory[];
    websiteImages?: Partial<WebsiteImages>;
    reviews?: BrandReview[];
  }
): Promise<{
  products: Product[];
  categories?: StoreCategory[];
  storeSettings: StoreSettings;
  websiteImages?: WebsiteImages;
  reviews?: BrandReview[];
}> {
  return requestStoreJson<{
    products: Product[];
    categories?: StoreCategory[];
    storeSettings: StoreSettings;
    websiteImages?: WebsiteImages;
    reviews?: BrandReview[];
  }>('/api/admin/store/import', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });
}

export async function fetchSecurityLogs(
  token: string
): Promise<SecurityLogEntry[]> {
  const res = await requestStoreJson<{ logs: SecurityLogEntry[] }>(
    '/api/admin/security-logs',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.logs) ? res.logs : [];
}

export async function clearSecurityLogs(
  token: string
): Promise<SecurityLogEntry[]> {
  const res = await requestStoreJson<{ logs: SecurityLogEntry[] }>(
    '/api/admin/security-logs',
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return Array.isArray(res.logs) ? res.logs : [];
}

export interface SupabaseSyncStatus {
  urlConfigured: boolean;
  publishableKeyConfigured: boolean;
  serviceRoleKeyConfigured: boolean;
  writeMode: 'service_role' | 'public_rpc' | 'unconfigured';
  databaseReachable: boolean;
  supabaseOrdersCount: number | null;
  supabaseCustomersCount: number | null;
  localOrdersCount: number;
  localCustomersCount: number;
  lastSyncError: string | null;
}

export async function fetchAdminSupabaseStatus(
  token: string
): Promise<SupabaseSyncStatus> {
  return requestStoreJson<SupabaseSyncStatus>('/api/admin/supabase/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function syncAdminDataToSupabase(token: string): Promise<{
  ok: boolean;
  syncedCustomers: number;
  syncedOrders: number;
  syncedProducts: number;
  error: string | null;
  status: SupabaseSyncStatus;
}> {
  return requestStoreJson('/api/admin/supabase/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}
