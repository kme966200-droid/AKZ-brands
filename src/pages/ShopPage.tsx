import React, { useMemo, useState } from 'react';
import { SHOP_BANNER_DEFAULT_URL } from '../data/products';
import {
  BottleSize,
  Product,
  ProductCategory,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from '../types';
import { getProductStartingPrice } from '../utils/format';
import { buildShopHash, navigateTo } from '../utils/router';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

type SortOption = 'featured' | 'price-asc' | 'price-desc';

interface ShopPageProps {
  products: Product[];
  categories: StoreCategory[];
  storeSettings: StoreSettings;
  websiteImages: WebsiteImages;
  activeCategory: ProductCategory;
  onSelectCategory: (category: ProductCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isCustomerAuthenticated?: boolean;
  onAddToCart: (product: Product, size: BottleSize, quantity?: number) => void;
  onWhatsAppOrder?: (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number
  ) => void;
}

export const ShopPage: React.FC<ShopPageProps> = ({
  products,
  categories,
  storeSettings,
  websiteImages,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  isCustomerAuthenticated = false,
  onAddToCart,
  onWhatsAppOrder,
}) => {
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const shopBannerSrc = websiteImages.shopBannerUrl || SHOP_BANNER_DEFAULT_URL;

  const categoryTabs = useMemo<ProductCategory[]>(() => {
    const names = categories.map((c) => c.name);
    if (activeCategory !== 'All' && !names.includes(activeCategory)) {
      return ['All', ...names, activeCategory];
    }
    return ['All', ...names];
  }, [categories, activeCategory]);

  const filteredAndSortedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesCategory =
        activeCategory === 'All' || product.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;

      const searchableText = [
        product.name,
        product.category,
        product.shortNotes,
        product.description,
        ...product.notes.top,
        ...product.notes.heart,
        ...product.notes.base,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(q);
    });

    if (sortBy === 'price-asc') {
      return [...filtered].sort(
        (a, b) => getProductStartingPrice(a) - getProductStartingPrice(b)
      );
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort(
        (a, b) => getProductStartingPrice(b) - getProductStartingPrice(a)
      );
    }
    return filtered;
  }, [products, activeCategory, searchQuery, sortBy]);

  const handleCategoryClick = (cat: ProductCategory) => {
    onSelectCategory(cat);
    navigateTo(buildShopHash(cat));
  };

  const handleResetFilters = () => {
    onSelectCategory('All');
    onSearchChange('');
    setSortBy('featured');
    navigateTo('#/shop');
  };

  return (
    <div className="w-full bg-[#F6F4F0]">
      {/* Dark Obsidian Collection Banner */}
      <section className="relative overflow-hidden w-full bg-[#09090B] text-[#F6F4F0] py-14 lg:py-18 border-b border-white/10">
        <ResilientImage
          src={shopBannerSrc}
          alt={`${storeSettings.storeName} Atelier Collection`}
          fallbackTitle={storeSettings.storeName}
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/80 to-[#09090B]/55"
        />
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-4 relative z-10">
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
            <span className="text-[#D4AF37] font-medium">Shop Collection</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AF37]">
                The Atelier Vault
              </p>
              <h1 className="font-serif text-[36px] sm:text-[46px] font-semibold text-[#F6F4F0] mt-1 leading-tight">
                {activeCategory === 'All'
                  ? 'Signature Scents of Swat'
                  : activeCategory}
              </h1>
              <p className="text-[15px] text-[#B4B7BE] mt-2 max-w-2xl leading-relaxed">
                Explore our full archive of 90-day cold-macerated extraits,
                mountain oud blends, and alcohol-free concentrated attars.
              </p>
            </div>

            <div className="text-[13px] text-[#B4B7BE] tabular-nums">
              <strong className="text-[#D4AF37] font-semibold">
                {products.length}
              </strong>{' '}
              creations in vault
            </div>
          </div>
        </div>
      </section>

      {/* Warm Alabaster Catalog Browsing Section */}
      <section className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop py-10 lg:py-14 space-y-8">
        {/* Category Filter Tabs, Search Input & Sort Dropdown */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_8px_24px_-14px_rgba(13,15,18,0.06)] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Segmented Category Filter Tabs */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter fragrances by category"
          >
            {categoryTabs.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategoryClick(cat)}
                  className={`px-4 py-2 rounded-full text-[12px] font-semibold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0D0F12] text-[#F6F4F0] shadow-sm'
                      : 'bg-[#F6F4F0] text-[#5A5D64] hover:text-[#0D0F12] border border-[#E5E0D8]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
            <div className="relative flex-1 sm:w-72">
              <span className="material-symbols-outlined text-[19px] text-[#5A5D64] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Oud, Amber, Citrus, Pine..."
                aria-label="Search perfumes by name or scent note"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[13px] text-[#0D0F12] placeholder-[#7A7C82] focus:outline-none focus:border-[#0D0F12] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="shop-sort-select"
                className="text-[11px] uppercase tracking-[0.14em] text-[#5A5D64] font-medium whitespace-nowrap"
              >
                Sort by
              </label>
              <select
                id="shop-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[13px] text-[#0D0F12] font-medium focus:outline-none focus:border-[#0D0F12] cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Active Filter Status */}
        {(activeCategory !== 'All' ||
          searchQuery.trim() !== '' ||
          sortBy !== 'featured') && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#5A5D64]">
            <p>
              Showing{' '}
              <strong className="text-[#0D0F12] tabular-nums">
                {filteredAndSortedProducts.length}
              </strong>{' '}
              {filteredAndSortedProducts.length === 1
                ? 'fragrance'
                : 'fragrances'}
              {activeCategory !== 'All' && (
                <>
                  {' '}
                  in <strong className="text-[#0D0F12]">{activeCategory}</strong>
                </>
              )}
              {searchQuery.trim() && (
                <>
                  {' '}
                  matching{' '}
                  <strong className="text-[#0D0F12]">
                    “{searchQuery.trim()}”
                  </strong>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[#B89225] hover:text-[#0D0F12] font-semibold underline cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        )}

        {/* Product Grid */}
        {filteredAndSortedProducts.length === 0 ? (
          <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-4">
            <span className="material-symbols-outlined text-[40px] text-[#D4AF37]">
              search_off
            </span>
            <div>
              <h2 className="font-serif text-[26px] font-semibold text-[#0D0F12]">
                No matching fragrances found
              </h2>
              <p className="text-[14px] text-[#5A5D64] mt-1">
                Try searching for another note such as “Oud”, “Amber”, “Cedar”,
                “Rose”, or “Citrus”.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-6 py-2.5 rounded-full bg-[#0D0F12] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] hover:bg-[#1E222A] transition-colors cursor-pointer"
            >
              Show All Fragrances
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
            {filteredAndSortedProducts.map((product) => (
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
        )}
      </section>
    </div>
  );
};
