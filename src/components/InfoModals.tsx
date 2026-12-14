import React, { useState } from 'react';
import { PlacedOrder, StoreSettings } from '../types';
import { formatPKR, formatWhatsAppDisplay } from '../utils/format';

export type InfoModalType = 'track-order' | 'story' | 'privacy' | 'terms' | null;

interface InfoModalsProps {
  activeModal: InfoModalType;
  onClose: () => void;
  orders: PlacedOrder[];
  storeSettings: StoreSettings;
}

export const InfoModals: React.FC<InfoModalsProps> = ({
  activeModal,
  onClose,
  orders,
  storeSettings,
}) => {
  const [lookupId, setLookupId] = useState('');
  const [searched, setSearched] = useState(false);

  if (!activeModal) return null;

  const whatsappDisplay = formatWhatsAppDisplay(storeSettings.whatsappNumber);

  const normalizedLookup = lookupId.trim().toUpperCase();
  const matchedOrder = normalizedLookup
    ? orders.find(
        (o) =>
          o.orderId.toUpperCase() === normalizedLookup ||
          o.orderId.replace('#', '').toUpperCase() === normalizedLookup.replace('#', '')
      )
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0D0F12]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#FFFFFF] shadow-2xl border border-[#E5E0D8] p-6 sm:p-8 text-[#0D0F12]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] border border-[#E5E0D8] flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {activeModal === 'track-order' && (
          <div className="space-y-6">
            <div>
              <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
                AKZ Swat Dispatch
              </span>
              <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12] mt-1">
                Track Your COD Order
              </h2>
              <p className="font-body-sm text-body-sm text-[#5A5D64] mt-1">
                Enter your Order ID (e.g., #AKZ-4821) or review orders placed on this device.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearched(true);
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={lookupId}
                onChange={(e) => {
                  setLookupId(e.target.value);
                  setSearched(false);
                }}
                placeholder="Enter Order ID (e.g. #AKZ-4821)"
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] transition-colors"
              />
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Check Status
              </button>
            </form>

            {searched && lookupId.trim() && (
              <div className="p-4 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8]">
                {matchedOrder ? (
                  <div className="space-y-2 text-body-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0D0F12]">
                        {matchedOrder.orderId}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F5E7BC]/80 border border-[#D4AF37]/40 text-[#6B5210] font-label-caps text-[10px] uppercase">
                        {matchedOrder.status || 'Pending'}
                      </span>
                    </div>
                    <p className="text-[#5A5D64]">
                      {matchedOrder.customerName} · {matchedOrder.zone.eta}
                    </p>
                    <p className="font-semibold text-[#0D0F12] tabular-nums">
                      Total COD: {formatPKR(matchedOrder.total)}
                    </p>
                  </div>
                ) : (
                  <p className="text-body-sm text-[#5A5D64]">
                    No local order matched <strong className="text-[#0D0F12]">{lookupId}</strong>. For orders placed via phone or WhatsApp, message us at <strong className="text-[#0D0F12] tabular-nums">{whatsappDisplay}</strong> with your name and city.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <h3 className="font-label-caps text-label-caps uppercase text-[#5A5D64] tracking-wider">
                Recent Orders on This Device ({orders.length})
              </h3>
              {orders.length === 0 ? (
                <p className="text-body-sm text-[#5A5D64] italic">
                  You have not placed any orders in this browser yet.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {orders.map((order) => (
                    <div
                      key={order.orderId}
                      className="p-4 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-body-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#0D0F12]">
                            {order.orderId} · {order.method}
                          </p>
                          <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E5E0D8] text-[#0D0F12] font-label-caps text-[10px] uppercase">
                            {order.status || 'Pending'}
                          </span>
                        </div>
                        <p className="text-[#5A5D64] mt-0.5">
                          {order.items.map((i) => `${i.name} (${i.size})`).join(', ')}
                        </p>
                        <p className="text-label-sm text-[#7A7C82] mt-0.5">
                          {order.zone.eta}
                        </p>
                      </div>
                      <span className="font-serif font-semibold text-[18px] text-[#0D0F12] tabular-nums shrink-0">
                        {formatPKR(order.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeModal === 'story' && (
          <div className="space-y-4">
            <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
              Our Origin &amp; Artisanal Process
            </span>
            <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12]">
              Handcrafted in the Switzerland of the East
            </h2>
            <p className="font-body-md text-body-md text-[#5A5D64] font-light leading-relaxed">
              Every AKZ flacon begins in our cold-cellar atelier in Mingora, Swat Valley. Wild Himalayan pine resin, damp alpine moss, aged agarwood chips, and Kashmiri saffron are blended in small batches strictly capped at 250 bottles per vintage.
            </p>
            <p className="font-body-md text-body-md text-[#5A5D64] font-light leading-relaxed">
              Our extraits rest for a full 90 days in temperature-controlled vessels before hand-filtration and waxing, guaranteeing 12 to 18 hours of effortless projection even in crisp mountain air.
            </p>
          </div>
        )}

        {activeModal === 'privacy' && (
          <div className="space-y-3">
            <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
              Patron Privacy
            </span>
            <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12]">
              Privacy Policy
            </h2>
            <p className="font-body-md text-body-md text-[#5A5D64] font-light leading-relaxed">
              {storeSettings.storeName} collects your name, mobile number, and delivery address solely to fulfill Cash on Delivery shipments across Swat Valley and nationwide Pakistan. Your shopping bag is stored locally in your browser and never shared with third-party advertisers.
            </p>
          </div>
        )}

        {activeModal === 'terms' && (
          <div className="space-y-3">
            <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
              Delivery &amp; Guarantee
            </span>
            <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12]">
              Terms of Service &amp; 7-Day Exchange
            </h2>
            <p className="font-body-md text-body-md text-[#5A5D64] font-light leading-relaxed">
              Cash on Delivery orders within Swat Valley (Mingora, Saidu Sharif, Bahrain, Kalam, Malam Jabba, Matta, and Kabal) carry{' '}
              {storeSettings.swatDeliveryFee === 0
                ? 'free delivery'
                : `a ${formatPKR(storeSettings.swatDeliveryFee)} delivery fee`}
              . Nationwide Pakistan orders carry a flat{' '}
              {formatPKR(storeSettings.nationwideShippingFee)} tracked courier fee
              {storeSettings.freeShippingThreshold > 0
                ? ` (free for orders over ${formatPKR(
                    storeSettings.freeShippingThreshold
                  )})`
                : ''}
              . Unopened bottles may be exchanged within 7 days of delivery.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
