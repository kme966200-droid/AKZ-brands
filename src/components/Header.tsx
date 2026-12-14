import React, { useState } from 'react';
import { BRAND_LOGO_URL } from '../data/products';
import { CustomerAccount } from '../types';
import { AppRoute, navigateTo } from '../utils/router';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  storeName: string;
  brandTagline?: string;
  brandLogoUrl?: string;
  announcementText: string;
  currentPage: AppRoute['page'];
  cartCount: number;
  currentCustomer: CustomerAccount | null;
  onOpenCustomerAuth: () => void;
  onCustomerLogout: () => void;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenTrackOrder: () => void;
  onResetShopFilters?: () => void;
}

const PAGE_NAV_ITEMS: {
  label: string;
  page: AppRoute['page'];
  hash: string;
}[] = [
  { label: 'Home', page: 'home', hash: '#/' },
  { label: 'Shop', page: 'shop', hash: '#/shop' },
  { label: 'Our Story', page: 'about', hash: '#/about' },
  { label: 'Contact', page: 'contact', hash: '#/contact' },
];

export const Header: React.FC<HeaderProps> = ({
  storeName,
  brandTagline = 'Elegance in Every Drop',
  brandLogoUrl = BRAND_LOGO_URL,
  announcementText,
  currentPage,
  cartCount,
  currentCustomer,
  onOpenCustomerAuth,
  onCustomerLogout,
  onOpenCart,
  searchQuery,
  onSearchChange,
  onOpenTrackOrder,
  onResetShopFilters,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isNavItemActive = (itemPage: AppRoute['page']) => {
    if (
      itemPage === 'shop' &&
      (currentPage === 'shop' || currentPage === 'product')
    ) {
      return true;
    }
    return currentPage === itemPage;
  };

  const handlePageNavClick = (hash: string, page: AppRoute['page']) => {
    setMobileMenuOpen(false);
    if (page === 'shop' && hash === '#/shop' && onResetShopFilters) {
      onResetShopFilters();
    }
    navigateTo(hash);
  };

  const handleSearchToggle = () => {
    const next = !searchOpen;
    setSearchOpen(next);
    if (next) {
      setTimeout(() => {
        const input = document.getElementById('header-live-search');
        input?.focus();
      }, 60);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (currentPage !== 'shop') {
      navigateTo('#/shop');
    }
  };

  const displayBrandTitle = storeName.trim() || 'AKZ PERFUMES';
  const displayTagline = brandTagline.trim() || 'Elegance in Every Drop';

  return (
    <header className="fixed top-0 left-0 right-0 z-40 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.65)]">
      {/* Slim Top Announcement Strip */}
      <div className="w-full bg-[#09090B] py-1.5 px-margin lg:px-margin-desktop text-center border-b border-white/10">
        <p className="font-label-caps text-[10px] sm:text-label-caps tracking-[0.16em] uppercase text-[#E5C158] truncate max-w-[1200px] mx-auto">
          {announcementText}
        </p>
      </div>

      {/* Main Dark Obsidian Glassmorphic Navbar */}
      <div className="h-[72px] md:h-[76px] w-full bg-[#09090B]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1380px] h-full mx-auto px-margin lg:px-margin-desktop flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Official Brand Logo + Brand Wordmark + Tagline */}
          <button
            type="button"
            onClick={() => handlePageNavClick('#/', 'home')}
            className="flex items-center gap-3 transition-opacity hover:opacity-90 text-left cursor-pointer shrink-0 whitespace-nowrap"
            aria-label={`${displayBrandTitle} — Go to Home Page`}
          >
            <span className="p-0.5 rounded-lg bg-[#09090B] border border-[#D4AF37]/30 shadow-[0_0_18px_rgba(212,175,55,0.16)] flex items-center justify-center shrink-0">
              <ResilientImage
                src={brandLogoUrl || BRAND_LOGO_URL}
                alt={`${displayBrandTitle} Official Emblem`}
                fallbackTitle={displayBrandTitle}
                className="h-12 md:h-14 w-auto object-contain rounded-lg"
              />
            </span>
            <span className="hidden sm:flex flex-col justify-center">
              <span className="font-serif text-[18px] md:text-[20px] font-semibold tracking-[0.12em] text-[#F6F4F0] leading-none whitespace-nowrap">
                {displayBrandTitle}
              </span>
              <span className="font-serif italic text-[12px] md:text-[13px] tracking-[0.06em] text-[#E5C158] mt-1 leading-none whitespace-nowrap">
                {displayTagline}
              </span>
            </span>
          </button>

          {/* Zone 2: Minimal Uppercase Tracked Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-8"
            aria-label="Main Navigation"
          >
            {PAGE_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.page);
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handlePageNavClick(item.hash, item.page)}
                  aria-current={active ? 'page' : undefined}
                  className={`font-sans text-[12px] font-medium tracking-[0.18em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer py-1 border-b-2 ${
                    active
                      ? 'text-[#E5C158] border-[#D4AF37]'
                      : 'text-[#F6F4F0]/80 hover:text-[#F6F4F0] border-transparent hover:border-[#D4AF37]/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Utility Icons + Glowing Gold Bag Counter */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              aria-label="Search Fragrances"
              aria-expanded={searchOpen}
              onClick={handleSearchToggle}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                searchOpen
                  ? 'bg-[#D4AF37] text-[#09090B]'
                  : 'text-[#F6F4F0]/80 hover:text-[#E5C158] hover:bg-white/[0.06]'
              }`}
              type="button"
            >
              <span className="material-symbols-outlined text-[21px]">
                {searchOpen ? 'close' : 'search'}
              </span>
            </button>

            <button
              aria-label="Track Order"
              title="Track COD Orders"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTrackOrder();
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#F6F4F0]/80 hover:text-[#E5C158] hover:bg-white/[0.06] transition-colors cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[21px]">
                local_shipping
              </span>
            </button>

            <button
              aria-label={`Shopping Cart (${cartCount} items)`}
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCart();
              }}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#F6F4F0] hover:text-[#E5C158] hover:bg-white/[0.06] transition-colors cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[21px]">
                shopping_bag
              </span>
              <span className="absolute top-0.5 right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-gradient-to-br from-[#E5C158] via-[#D4AF37] to-[#AA7C11] text-[#09090B] text-[10px] flex items-center justify-center font-bold tabular-nums shadow-[0_0_12px_rgba(212,175,55,0.65)]">
                {cartCount}
              </span>
            </button>

            {currentCustomer ? (
              <div className="hidden sm:inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full bg-white/[0.06] border border-[#D4AF37]/40 text-[#F6F4F0]">
                <span className="material-symbols-outlined text-[16px] text-[#E5C158]">
                  person
                </span>
                <span className="text-[11.5px] font-medium max-w-[110px] truncate">
                  {currentCustomer.fullName.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={onCustomerLogout}
                  title="Sign Out Customer Account"
                  aria-label="Sign out of customer account"
                  className="w-7 h-7 rounded-full hover:bg-white/[0.12] flex items-center justify-center text-[#B4B7BE] hover:text-[#E5C158] transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    logout
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenCustomerAuth}
                aria-label="Customer Sign In"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-[#D4AF37] border border-white/15 hover:border-[#D4AF37] text-[#F6F4F0] hover:text-[#09090B] text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]">
                  person
                </span>
                <span>Sign In</span>
              </button>
            )}

            <button
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center text-[#F6F4F0]/80 hover:text-[#E5C158] hover:bg-white/[0.06] transition-colors cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[22px]">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Dark Glass Live Search Bar */}
      {searchOpen && (
        <div className="w-full bg-[#0D0F12]/95 backdrop-blur-md border-b border-white/10 shadow-xl">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop py-3 flex items-center gap-3"
          >
            <span className="material-symbols-outlined text-[#D4AF37] text-[20px]">
              search
            </span>
            <input
              id="header-live-search"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (currentPage !== 'shop' && e.target.value.trim().length === 1) {
                  navigateTo('#/shop');
                }
              }}
              placeholder="Search by perfume name or scent note (Oud, Amber, Citrus, Saffron, Pine)..."
              className="w-full bg-transparent text-body-md text-[#F6F4F0] placeholder-[#B4B7BE]/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-label-sm font-medium text-[#B4B7BE] hover:text-[#F6F4F0] px-2.5 py-1 rounded cursor-pointer whitespace-nowrap"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-[#D4AF37] hover:bg-[#AA7C11] hover:text-[#F6F4F0] text-[#09090B] font-semibold text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
            >
              View in Shop
            </button>
          </form>
        </div>
      )}

      {/* Mobile Dark Glass Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden w-full bg-[#09090B]/98 backdrop-blur-md border-b border-white/10 shadow-2xl px-margin py-4">
          <nav className="flex flex-col gap-1.5" aria-label="Mobile Navigation">
            {PAGE_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.page);
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handlePageNavClick(item.hash, item.page)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-[13px] font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer flex items-center justify-between ${
                    active
                      ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                      : 'text-[#F6F4F0]/85 hover:bg-white/[0.06] hover:text-[#E5C158]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                </button>
              );
            })}

            <div className="pt-2 mt-1 border-t border-white/10">
              {currentCustomer ? (
                <div className="px-4 py-3 rounded-xl bg-white/[0.05] border border-[#D4AF37]/30 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#E5C158] font-semibold">
                      Signed In
                    </p>
                    <p className="text-[13px] text-[#F6F4F0] font-medium truncate">
                      {currentCustomer.fullName} · {currentCustomer.city}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onCustomerLogout();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[#F6F4F0] text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      logout
                    </span>
                    <span>Logout</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCustomerAuth();
                  }}
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-[#D4AF37] border border-[#D4AF37]/40 text-[#E5C158] hover:text-[#09090B] text-[12px] font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    person
                  </span>
                  <span>Sign In / Create Account</span>
                </button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
