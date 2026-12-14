import React, { useEffect, useState } from 'react';
import { BottleSize, Product } from '../types';
import {
  buildSingleProductWhatsAppUrl,
  formatPKR,
  getProductVariant,
} from '../utils/format';
import { buildProductHash, navigateTo } from '../utils/router';
import { ResilientImage } from './ResilientImage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ProductCardProps {
  product: Product;
  merchantWhatsAppNumber: string;
  isCustomerAuthenticated?: boolean;
  onAddToCart: (product: Product, size: BottleSize, quantity?: number) => void;
  onWhatsAppOrder?: (
    product: Product,
    size: BottleSize,
    unitPrice: number,
    quantity: number
  ) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  merchantWhatsAppNumber,
  isCustomerAuthenticated = false,
  onAddToCart,
  onWhatsAppOrder,
}) => {
  const [selectedSize, setSelectedSize] = useState<BottleSize>(
    () => getProductVariant(product, product.defaultSize).ml
  );
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    const matched = getProductVariant(product, selectedSize);
    if (matched.ml !== selectedSize) {
      setSelectedSize(matched.ml);
    }
  }, [product, selectedSize]);

  const activeVariant = getProductVariant(product, selectedSize);
  const currentPrice = activeVariant.price;
  const whatsappUrl = buildSingleProductWhatsAppUrl({
    whatsappNumber: merchantWhatsAppNumber,
    productName: product.name,
    size: activeVariant.ml,
    unitPrice: currentPrice,
    quantity: 1,
  });

  const handleOpenProductDetails = () => {
    navigateTo(buildProductHash(product.id, selectedSize));
  };

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToCart(product, selectedSize, 1);
    if (!isCustomerAuthenticated) return;
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] p-4 sm:p-5 flex flex-col justify-between shadow-[0_10px_30px_-14px_rgba(13,15,18,0.08)] hover:shadow-[0_24px_48px_-16px_rgba(13,15,18,0.14)] hover:-translate-y-0.5 transition-all duration-300">
      <div>
        {/* 4:5 Portrait Product Image Frame */}
        <button
          type="button"
          onClick={handleOpenProductDetails}
          aria-label={`View details for ${product.name}`}
          className="relative w-full aspect-[4/5] rounded-xl bg-[#F6F4F0] overflow-hidden mb-4 block text-left cursor-pointer"
        >
          {product.badge && (
            <span className="absolute top-3 left-3 z-10 px-3 py-1 rounded-full bg-[#0D0F12]/70 backdrop-blur-md border border-white/15 text-[#F6F4F0] font-sans text-[10px] uppercase tracking-[0.14em] font-medium shadow-sm">
              {product.badge}
            </span>
          )}

          {!product.inStock && (
            <div className="absolute inset-0 z-10 bg-[#0D0F12]/65 backdrop-blur-[2px] flex items-center justify-center">
              <span className="px-4 py-1.5 rounded-full bg-white/95 text-[#0D0F12] text-[11px] uppercase tracking-[0.16em] font-semibold shadow">
                Out of Stock
              </span>
            </div>
          )}

          <ResilientImage
            src={product.image}
            alt={product.imageAlt}
            fallbackTitle={product.name}
            className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 ${
              !product.inStock ? 'grayscale-[35%]' : ''
            }`}
          />

          <div className="absolute inset-x-3 bottom-3 z-10 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0D0F12]/85 backdrop-blur-md text-[#F6F4F0] border border-white/15 text-[10px] uppercase tracking-[0.14em] font-medium shadow-md">
              <span>View Details</span>
              <span className="material-symbols-outlined text-[13px] text-[#D4AF37]">
                arrow_forward
              </span>
            </span>
          </div>
        </button>

        {/* Editorial Metadata & Title */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] text-[#5A5D64] truncate">
            <span className="truncate">{product.shortNotes}</span>
          </div>

          <button
            type="button"
            onClick={handleOpenProductDetails}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-serif text-[23px] leading-[28px] font-semibold text-[#0D0F12] group-hover:text-[#B89225] transition-colors">
              {product.name}
            </h3>
          </button>

          {/* Clean Rating Row */}
          <div className="flex items-center gap-1.5 text-[12px] text-[#5A5D64] tabular-nums">
            <span
              className="material-symbols-outlined text-[15px] text-[#D4AF37]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              star
            </span>
            <span className="font-semibold text-[#0D0F12]">
              {product.rating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{product.reviewCount} reviews</span>
          </div>

          {/* Interactive Bottle Size Pills (Dynamic ML Variants) */}
          <div className="pt-2">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label={`Bottle size for ${product.name}`}
            >
              {product.variants.map((variant) => {
                const isSelected = activeVariant.ml === variant.ml;
                return (
                  <button
                    key={variant.ml}
                    type="button"
                    onClick={() => setSelectedSize(variant.ml)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold tracking-wide border transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#0D0F12] border-[#0D0F12] text-[#F6F4F0] shadow-sm'
                        : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64] hover:text-[#0D0F12] hover:border-[#0D0F12]/40'
                    }`}
                  >
                    {variant.ml}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Price Display & Luxury Action Buttons */}
      <div className="pt-5 mt-4 border-t border-[#E5E0D8] space-y-2.5">
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#5A5D64] font-medium">
            Price · {activeVariant.ml}
          </span>
          <span
            key={activeVariant.ml}
            className="font-sans text-[19px] font-bold text-[#0D0F12] tabular-nums transition-opacity duration-200"
          >
            {formatPKR(currentPrice)}
          </span>
        </div>

        {/* Full-Width Dark Add to Cart */}
        <button
          type="button"
          onClick={handleAdd}
          disabled={!product.inStock}
          className={`w-full py-3 rounded-xl font-sans text-[12px] font-semibold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-all duration-200 ${
            !product.inStock
              ? 'bg-[#EAE6DF] text-[#7A7C82] cursor-not-allowed'
              : justAdded
              ? 'bg-[#D4AF37] text-[#0D0F12] cursor-pointer shadow-sm'
              : 'bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] cursor-pointer shadow-sm'
          }`}
        >
          <span className="material-symbols-outlined text-[17px]">
            {!product.inStock ? 'block' : justAdded ? 'check' : 'shopping_bag'}
          </span>
          <span>
            {!product.inStock
              ? 'Out of Stock'
              : justAdded
              ? 'Added to Bag'
              : 'Add to Cart'}
          </span>
        </button>

        {/* Refined Deep Emerald Outlined Order on WhatsApp */}
        {product.inStock ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!isCustomerAuthenticated) {
                e.preventDefault();
              }
              onWhatsAppOrder?.(product, activeVariant.ml, currentPrice, 1);
            }}
            className="w-full py-2.5 rounded-xl border border-[#166534]/35 bg-transparent hover:bg-[#166534] text-[#166534] hover:text-white font-sans text-[12px] font-semibold tracking-[0.04em] flex items-center justify-center gap-2 transition-colors duration-200"
          >
            <WhatsAppIcon className="w-[16px] h-[16px]" />
            <span>Order on WhatsApp</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="w-full py-2.5 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] text-[#7A7C82] font-sans text-[12px] font-medium flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[16px]">block</span>
            <span>Out of Stock</span>
          </button>
        )}
      </div>
    </article>
  );
};
