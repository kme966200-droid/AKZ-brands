import React, { useEffect } from 'react';
import { BottleSize, CartItem, StoreSettings } from '../types';
import { buildQuickCartWhatsAppUrl, formatPKR } from '../utils/format';
import { buildProductHash, navigateTo } from '../utils/router';
import { ResilientImage } from './ResilientImage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  storeSettings: StoreSettings;
  isCustomerAuthenticated?: boolean;
  onUpdateQuantity: (productId: string, size: BottleSize, delta: number) => void;
  onRemoveItem: (productId: string, size: BottleSize) => void;
  onProceedToCheckout: () => void;
  onWhatsAppCartOrder?: (items: CartItem[]) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  storeSettings,
  isCustomerAuthenticated = false,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  onWhatsAppCartOrder,
}) => {
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const quickCartWhatsappUrl = buildQuickCartWhatsAppUrl({
    whatsappNumber: storeSettings.whatsappNumber,
    items,
    subtotal,
    swatDeliveryFee: storeSettings.swatDeliveryFee,
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0D0F12]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-[#FFFFFF] shadow-2xl flex flex-col justify-between border-l border-[#E5E0D8]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Drawer Header */}
        <div className="px-6 py-5 bg-[#0D0F12] text-[#F6F4F0] flex items-center justify-between border-b border-white/10">
          <div>
            <h2 className="font-serif text-[24px] font-semibold text-[#F6F4F0] leading-none">
              Your Atelier Bag
            </h2>
            <p className="font-sans text-[11px] uppercase tracking-[0.18em] text-[#D4AF37] mt-1.5 tabular-nums">
              {items.reduce((a, b) => a + b.quantity, 0)} Items Selected
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center text-[#F6F4F0] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F6F4F0]">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] flex items-center justify-center text-[#D4AF37] shadow-sm">
                <span className="material-symbols-outlined text-[30px]">
                  shopping_bag
                </span>
              </div>
              <div>
                <h3 className="font-serif text-[24px] font-semibold text-[#0D0F12]">
                  Your fragrance bag is empty
                </h3>
                <p className="text-[13px] text-[#5A5D64] mt-1 max-w-xs mx-auto">
                  Explore our Swat Valley extraits and alcohol-free attars to
                  begin your collection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigateTo('#/shop');
                }}
                className="px-7 py-3 rounded-full bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] font-sans text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Browse Fragrances
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] flex gap-4 items-center shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigateTo(buildProductHash(item.productId, item.size));
                  }}
                  className="shrink-0 cursor-pointer"
                >
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    fallbackTitle={item.name}
                    className="w-20 h-24 rounded-xl object-cover bg-[#F6F4F0]"
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigateTo(buildProductHash(item.productId, item.size));
                      }}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#5A5D64]">
                        {item.category} · {item.size}
                      </p>
                      <h3 className="font-serif text-[19px] font-semibold text-[#0D0F12] truncate hover:text-[#B89225] transition-colors">
                        {item.name}
                      </h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId, item.size)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#5A5D64] hover:text-[#B91C1C] transition-colors p-1 cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        delete
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center rounded-lg border border-[#E5E0D8] bg-[#F6F4F0]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() =>
                          onUpdateQuantity(item.productId, item.size, -1)
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#0D0F12] hover:bg-[#E5E0D8]/60 transition-colors cursor-pointer rounded-l-lg"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          remove
                        </span>
                      </button>
                      <span className="w-8 text-center text-[13px] font-semibold text-[#0D0F12] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() =>
                          onUpdateQuantity(item.productId, item.size, 1)
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#0D0F12] hover:bg-[#E5E0D8]/60 transition-colors cursor-pointer rounded-r-lg"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          add
                        </span>
                      </button>
                    </div>

                    <span className="font-sans text-[15px] text-[#0D0F12] font-bold tabular-nums">
                      {formatPKR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div className="p-6 bg-[#FFFFFF] border-t border-[#E5E0D8] space-y-3">
            <div className="space-y-2 pb-1">
              <div className="flex items-center justify-between text-[13px] text-[#5A5D64]">
                <span>Subtotal</span>
                <span className="font-bold text-[#0D0F12] tabular-nums text-[15px]">
                  {formatPKR(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[13px] text-[#5A5D64]">
                <span>Swat Valley Delivery</span>
                <span className="font-semibold text-[#166534]">
                  {storeSettings.swatDeliveryFee === 0
                    ? 'Complimentary (Free)'
                    : formatPKR(storeSettings.swatDeliveryFee)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
              className="w-full py-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-sans text-[12px] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <span className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
            </button>

            <a
              href={quickCartWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!isCustomerAuthenticated) {
                  e.preventDefault();
                }
                onWhatsAppCartOrder?.(items);
              }}
              className="w-full py-3.5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2.5 shadow-sm transition-colors"
            >
              <WhatsAppIcon className="w-[17px] h-[17px]" />
              <span>Order Cart via WhatsApp</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
};
