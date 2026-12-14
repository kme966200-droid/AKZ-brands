import React, { useEffect, useMemo, useState } from 'react';
import { BottleSize, Product, StoreSettings } from '../types';
import {
  buildSingleProductWhatsAppUrl,
  formatPKR,
  getProductVariant,
} from '../utils/format';
import { buildShopHash, navigateTo } from '../utils/router';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { WhatsAppIcon } from '../components/WhatsAppIcon';

interface ProductDetailsPageProps {
  productId: string;
  initialSize?: BottleSize;
  products: Product[];
  storeSettings: StoreSettings;
  isCustomerAuthenticated?: boolean;
  onAddToCart: (product: Product, size: BottleSize, quantity?: number) => void;
  onWhatsAppOrder?: (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number
  ) => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  productId,
  initialSize,
  products,
  storeSettings,
  isCustomerAuthenticated = false,
  onAddToCart,
  onWhatsAppOrder,
}) => {
  const product = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId]
  );

  const [size, setSize] = useState<BottleSize>(
    () =>
      product
        ? getProductVariant(product, initialSize ?? product.defaultSize).ml
        : initialSize ?? '30ml'
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSize(getProductVariant(product, initialSize ?? product.defaultSize).ml);
      setQuantity(1);
      setJustAdded(false);
    }
  }, [product, initialSize]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) => p.id !== product.id && p.category === product.category
    );
    const others = products.filter(
      (p) => p.id !== product.id && p.category !== product.category
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [products, product]);

  if (!product) {
    return (
      <section className="w-full bg-[#F6F4F0] py-20 lg:py-28">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop">
          <div className="max-w-xl mx-auto p-10 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#F6F4F0] text-[#D4AF37] mx-auto flex items-center justify-center border border-[#E5E0D8]">
              <span className="material-symbols-outlined text-[30px]">
                inventory_2
              </span>
            </div>
            <h1 className="font-serif text-[30px] font-semibold text-[#0D0F12]">
              Fragrance Not Found
            </h1>
            <p className="text-[14px] text-[#5A5D64]">
              This fragrance may have been archived or removed from our current
              harvest catalog.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('#/shop')}
              className="px-7 py-3 rounded-full bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              Return to Shop Collection
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activeVariant = getProductVariant(product, size);
  const unitPrice = activeVariant.price;
  const subtotal = unitPrice * quantity;
  const whatsappUrl = buildSingleProductWhatsAppUrl({
    whatsappNumber: storeSettings.whatsappNumber,
    productName: product.name,
    size: activeVariant.ml,
    unitPrice,
    quantity,
  });

  const sillageScore =
    product.category === 'Oriental & Oud'
      ? 92
      : product.category === 'Attars'
      ? 86
      : product.category === 'Gift Sets'
      ? 90
      : 80;
  const sillageLabel =
    sillageScore >= 90 ? 'Strong & Enveloping' : 'Moderate to Strong';

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToCart(product, size, quantity);
    if (!isCustomerAuthenticated) return;
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <div className="w-full bg-[#F6F4F0]">
      {/* Two-Column Luxury Boutique Details */}
      <section className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop py-10 lg:py-16 space-y-8">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#5A5D64]"
        >
          <button
            type="button"
            onClick={() => navigateTo('#/')}
            className="hover:text-[#0D0F12] transition-colors cursor-pointer"
          >
            Home
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => navigateTo(buildShopHash(product.category))}
            className="hover:text-[#0D0F12] transition-colors cursor-pointer"
          >
            Shop
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#0D0F12] font-semibold">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Sticky Left Product Showcase */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="p-4 sm:p-5 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_18px_48px_-20px_rgba(13,15,18,0.1)]">
              <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-[#F6F4F0]">
                {product.badge && (
                  <span className="absolute top-4 left-4 z-10 px-3.5 py-1.5 rounded-full bg-[#0D0F12]/70 backdrop-blur-md border border-white/15 text-[#F6F4F0] text-[10px] uppercase tracking-[0.16em] font-medium shadow">
                    {product.badge}
                  </span>
                )}
                {!product.inStock && (
                  <div className="absolute inset-0 z-10 bg-[#0D0F12]/65 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="px-5 py-2 rounded-full bg-white text-[#0D0F12] text-[11px] uppercase tracking-[0.18em] font-bold shadow">
                      Out of Stock
                    </span>
                  </div>
                )}
                <ResilientImage
                  src={product.image}
                  alt={product.imageAlt}
                  fallbackTitle={product.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="pt-4 px-1 flex items-center justify-between text-[12px] text-[#5A5D64]">
                <span>{product.concentration}</span>
                <span aria-hidden="true">·</span>
                <span>Hand-Macerated in Swat</span>
              </div>
            </div>
          </div>

          {/* Structured Right Boutique Panel */}
          <div className="lg:col-span-7 space-y-6">
            {/* Unboxed Metadata Line */}
            <div className="flex flex-wrap items-center gap-2.5 text-[12px] text-[#5A5D64]">
              <button
                type="button"
                onClick={() => navigateTo(buildShopHash(product.category))}
                className="uppercase tracking-[0.14em] text-[#B89225] font-semibold hover:text-[#0D0F12] transition-colors cursor-pointer"
              >
                {product.category}
              </button>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  product.inStock ? 'text-[#166534]' : 'text-[#B91C1C]'
                }`}
              >
                {product.inStock ? 'In Stock — Ready to Dispatch' : 'Out of Stock'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#0D0F12] font-medium tabular-nums">
                <span
                  className="material-symbols-outlined text-[15px] text-[#D4AF37]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  star
                </span>
                {product.rating.toFixed(1)} ({product.reviewCount} reviews)
              </span>
            </div>

            {/* Title & Editorial Copy */}
            <div className="space-y-3">
              <h1 className="font-serif text-[38px] sm:text-[48px] font-semibold text-[#0D0F12] leading-[1.1]">
                {product.name}
              </h1>
              <p className="text-[14px] font-medium text-[#5A5D64] tracking-wide">
                {product.shortNotes}
              </p>
              <p className="text-[16px] text-[#2A2E35] leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Purchase Module Card */}
            <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_12px_36px_-14px_rgba(13,15,18,0.08)] space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-end">
                {/* Dynamic ML Size Selector */}
                <div className="sm:col-span-8">
                  <span className="block text-[11px] uppercase tracking-[0.16em] text-[#5A5D64] font-semibold mb-2">
                    Select Bottle Size
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = activeVariant.ml === variant.ml;
                      return (
                        <button
                          key={variant.ml}
                          type="button"
                          onClick={() => setSize(variant.ml)}
                          className={`py-2.5 px-4 rounded-full text-[13px] font-semibold border transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#0D0F12] border-[#0D0F12] text-[#F6F4F0] shadow-sm'
                              : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64] hover:text-[#0D0F12] hover:border-[#0D0F12]/40'
                          }`}
                        >
                          {variant.ml} · {formatPKR(variant.price)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quantity Counter */}
                <div className="sm:col-span-4">
                  <span className="block text-[11px] uppercase tracking-[0.16em] text-[#5A5D64] font-semibold mb-2">
                    Quantity
                  </span>
                  <div className="inline-flex items-center justify-between w-full rounded-full border border-[#E5E0D8] bg-[#F6F4F0] p-1">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#0D0F12] hover:bg-white transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        remove
                      </span>
                    </button>
                    <span className="text-center font-semibold text-[15px] text-[#0D0F12] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#0D0F12] hover:bg-white transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        add
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5E0D8] flex items-baseline justify-between gap-4">
                <div>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#5A5D64] font-medium block">
                    Total ({quantity} × {size})
                  </span>
                  <span className="text-[12px] text-[#166534] font-medium">
                    {storeSettings.swatDeliveryFee === 0
                      ? 'Free Cash on Delivery across Swat Valley'
                      : `Swat COD: ${formatPKR(storeSettings.swatDeliveryFee)}`}
                  </span>
                </div>
                <span className="font-sans text-[28px] sm:text-[32px] font-bold text-[#0D0F12] tabular-nums">
                  {formatPKR(subtotal)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleAdd}
                  className={`px-6 py-4 rounded-xl font-sans text-[12px] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-sm transition-colors ${
                    !product.inStock
                      ? 'bg-[#EAE6DF] text-[#7A7C82] cursor-not-allowed'
                      : justAdded
                      ? 'bg-[#D4AF37] text-[#0D0F12] cursor-pointer'
                      : 'bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] cursor-pointer'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">
                    {!product.inStock
                      ? 'block'
                      : justAdded
                      ? 'check'
                      : 'shopping_bag'}
                  </span>
                  <span>
                    {!product.inStock
                      ? 'Out of Stock'
                      : justAdded
                      ? 'Added to Bag'
                      : 'Add to Cart'}
                  </span>
                </button>

                {product.inStock ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!isCustomerAuthenticated) {
                        e.preventDefault();
                      }
                      onWhatsAppOrder?.(
                        product,
                        activeVariant.ml,
                        unitPrice,
                        quantity
                      );
                    }}
                    className="px-6 py-4 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2.5 shadow-sm transition-colors"
                  >
                    <WhatsAppIcon className="w-[17px] h-[17px]" />
                    <span>Order This on WhatsApp</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="px-6 py-4 rounded-xl bg-[#EAE6DF] text-[#7A7C82] font-sans text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      block
                    </span>
                    <span>Out of Stock</span>
                  </button>
                )}
              </div>
            </div>

            {/* Structured Performance & Scent Notes Panel with Horizontal Progress Bars */}
            <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_10px_30px_-14px_rgba(13,15,18,0.06)] space-y-6">
              <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
                <h2 className="font-serif text-[24px] font-semibold text-[#0D0F12]">
                  Longevity, Sillage &amp; Scent Notes
                </h2>
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#B89225] font-semibold">
                  Olfactory Architecture
                </span>
              </div>

              {/* Horizontal Performance Meters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#0D0F12]">
                      Longevity
                    </span>
                    <span className="text-[#5A5D64] font-medium tabular-nums">
                      {product.longevity}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F6F4F0] overflow-hidden border border-[#E5E0D8]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0D0F12] to-[#D4AF37]"
                      style={{ width: `${product.longevityScore}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#0D0F12]">
                      Sillage (Projection)
                    </span>
                    <span className="text-[#5A5D64] font-medium">
                      {sillageLabel}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F6F4F0] overflow-hidden border border-[#E5E0D8]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#B89225] to-[#D4AF37]"
                      style={{ width: `${sillageScore}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Scent Notes Breakdown with Horizontal Intensity Bars */}
              <div className="pt-2 border-t border-[#E5E0D8] space-y-4">
                {[
                  {
                    tier: 'Top Notes',
                    subtitle: 'First Impression · 0–30 Mins',
                    notes: product.notes.top.join(' · '),
                    level: 72,
                  },
                  {
                    tier: 'Heart Notes',
                    subtitle: 'Core Signature · 1–5 Hours',
                    notes: product.notes.heart.join(' · '),
                    level: 86,
                  },
                  {
                    tier: 'Base Notes',
                    subtitle: 'Deep Dry-Down · 6–16+ Hours',
                    notes: product.notes.base.join(' · '),
                    level: 96,
                  },
                ].map((layer) => (
                  <div key={layer.tier} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#0D0F12]">
                        {layer.tier}
                      </span>
                      <span className="text-[11px] text-[#5A5D64]">
                        {layer.subtitle}
                      </span>
                    </div>
                    <p className="text-[14px] text-[#2A2E35] font-medium">
                      {layer.notes}
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-[#F6F4F0] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0D0F12]/80"
                        style={{ width: `${layer.level}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Perfumes Section */}
      {relatedProducts.length > 0 && (
        <section className="w-full bg-[#FFFFFF] py-16 border-t border-[#E5E0D8]">
          <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#B89225] font-medium">
                  Pair &amp; Explore
                </p>
                <h2 className="font-serif text-[32px] sm:text-[38px] font-semibold text-[#0D0F12] mt-1">
                  Related Perfumes
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('#/shop')}
                className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0D0F12] hover:text-[#B89225] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>Browse All Perfumes</span>
                <span className="material-symbols-outlined text-[17px]">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
              {relatedProducts.map((related) => (
                <ProductCard
                  key={related.id}
                  product={related}
                  merchantWhatsAppNumber={storeSettings.whatsappNumber}
                  isCustomerAuthenticated={isCustomerAuthenticated}
                  onAddToCart={onAddToCart}
                  onWhatsAppOrder={onWhatsAppOrder}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
