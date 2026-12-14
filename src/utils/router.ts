import { BottleSize, ProductCategory } from '../types';

export type AppRoute =
  | { page: 'home' }
  | { page: 'shop'; category?: ProductCategory }
  | { page: 'product'; productId: string; size?: BottleSize }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'checkout' }
  | { page: 'admin' };

export function parseHashRoute(hash: string): AppRoute {
  const raw = (hash || '').trim();
  if (!raw || raw === '#' || raw === '#/') {
    return { page: 'home' };
  }

  // Support legacy #admin as well as #/admin
  if (raw === '#admin' || raw === '#/admin') {
    return { page: 'admin' };
  }

  const withoutHash = raw.startsWith('#') ? raw.slice(1) : raw;
  const [pathPart, queryPart = ''] = withoutHash.split('?');
  const normalizedPath = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const params = new URLSearchParams(queryPart);

  if (normalizedPath === '/' || normalizedPath === '') {
    return { page: 'home' };
  }

  if (normalizedPath === '/shop') {
    const catParam = params.get('category')?.trim() || '';
    const category = catParam ? (catParam as ProductCategory) : undefined;
    return { page: 'shop', category };
  }

  if (normalizedPath.startsWith('/product/')) {
    const productId = decodeURIComponent(
      normalizedPath.slice('/product/'.length).split('/')[0] || ''
    ).trim();
    if (!productId) {
      return { page: 'shop' };
    }
    const sizeParam = params.get('size')?.trim();
    const size = sizeParam ? (sizeParam as BottleSize) : undefined;
    return { page: 'product', productId, size };
  }

  if (normalizedPath === '/about' || normalizedPath === '/story') {
    return { page: 'about' };
  }

  if (normalizedPath === '/contact') {
    return { page: 'contact' };
  }

  if (normalizedPath === '/checkout') {
    return { page: 'checkout' };
  }

  if (normalizedPath === '/admin') {
    return { page: 'admin' };
  }

  return { page: 'home' };
}

export function buildShopHash(category?: ProductCategory): string {
  if (!category || category === 'All') {
    return '#/shop';
  }
  return `#/shop?category=${encodeURIComponent(category)}`;
}

export function buildProductHash(
  productId: string,
  size?: BottleSize
): string {
  const base = `#/product/${encodeURIComponent(productId)}`;
  return size ? `${base}?size=${encodeURIComponent(size)}` : base;
}

export function navigateTo(hashPath: string): void {
  const target = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.location.hash = target;
}
