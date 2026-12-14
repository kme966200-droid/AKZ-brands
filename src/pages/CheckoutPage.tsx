import React, { useEffect, useState } from 'react';
import { getDeliveryZones } from '../data/products';
import {
  CartItem,
  CustomerAccount,
  DeliveryZoneId,
  PlacedOrder,
  StoreSettings,
} from '../types';
import {
  buildWhatsAppOrderUrl,
  formatPKR,
  formatPakPhoneInput,
  generateOrderId,
  inferDeliveryZoneFromCity,
  isValidPakPhone,
} from '../utils/format';
import { navigateTo } from '../utils/router';
import { ResilientImage } from '../components/ResilientImage';
import { WhatsAppIcon } from '../components/WhatsAppIcon';

interface CheckoutPageProps {
  items: CartItem[];
  storeSettings: StoreSettings;
  currentCustomer: CustomerAccount | null;
  onRequireCustomerAuth: () => void;
  onClearCart: () => void;
  onOrderPlaced: (order: PlacedOrder) => void;
  onOpenTrackOrder: () => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  storeSettings,
  currentCustomer,
  onRequireCustomerAuth,
  onClearCart,
  onOrderPlaced,
  onOpenTrackOrder,
}) => {
  const [fullName, setFullName] = useState(
    () => currentCustomer?.fullName || ''
  );
  const [phone, setPhone] = useState(() =>
    currentCustomer?.phone ? formatPakPhoneInput(currentCustomer.phone) : ''
  );
  const [zoneId, setZoneId] = useState<DeliveryZoneId>(() =>
    currentCustomer?.city
      ? inferDeliveryZoneFromCity(currentCustomer.city)
      : 'swat-mingora'
  );
  const [address, setAddress] = useState(() => currentCustomer?.address || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmedOrder, setConfirmedOrder] = useState<PlacedOrder | null>(
    null
  );

  useEffect(() => {
    if (!currentCustomer) return;
    setFullName((prev) => prev || currentCustomer.fullName);
    setPhone((prev) => prev || formatPakPhoneInput(currentCustomer.phone));
    setAddress((prev) => prev || currentCustomer.address);
    if (currentCustomer.city) {
      setZoneId(inferDeliveryZoneFromCity(currentCustomer.city));
    }
  }, [currentCustomer]);
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const deliveryZones = getDeliveryZones(
    storeSettings.swatDeliveryFee,
    storeSettings.nationwideShippingFee
  );
  const selectedZone =
    deliveryZones.find((z) => z.id === zoneId) || deliveryZones[0];
  const deliveryFee = items.length > 0 ? selectedZone.fee : 0;
  const grandTotal = subtotal + deliveryFee;

  const validateCheckout = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name.';
    }
    if (!isValidPakPhone(phone)) {
      nextErrors.phone =
        'Enter a valid Pakistani mobile number (e.g., 03XX-XXXXXXX).';
    }
    if (address.trim().length < 8) {
      nextErrors.address =
        'Please enter your complete delivery address and nearby landmark.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const createOrderRecord = (method: 'COD' | 'WhatsApp'): PlacedOrder => {
    const orderId = generateOrderId();
    const defaultDeliveryExpense =
      selectedZone.id === 'nationwide' ? deliveryFee : 0;
    return {
      orderId,
      createdAt: new Date().toISOString(),
      ...(currentCustomer ? { customerId: currentCustomer.id } : {}),
      customerName: fullName.trim(),
      phone: phone.trim(),
      ...(currentCustomer?.email
        ? { customerEmail: currentCustomer.email }
        : {}),
      zone: selectedZone,
      address: address.trim(),
      items: items.map((item) => ({
        ...item,
        sellingPrice: item.unitPrice,
      })),
      subtotal,
      deliveryFee,
      deliveryExpense: defaultDeliveryExpense,
      total: grandTotal,
      method,
      status: 'Pending',
    };
  };

  const handleConfirmCOD = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCustomer) {
      onRequireCustomerAuth();
      return;
    }
    if (!validateCheckout()) return;
    const order = createOrderRecord('COD');
    onOrderPlaced(order);
    onClearCart();
    setConfirmedOrder(order);
    setWhatsappUrl('');
    setWhatsappMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewOrderId = React.useMemo(() => generateOrderId(), []);

  const liveWhatsAppOrder = buildWhatsAppOrderUrl({
    whatsappNumber: storeSettings.whatsappNumber,
    orderId: previewOrderId,
    customerName: fullName.trim() || currentCustomer?.fullName,
    phone: phone.trim() || currentCustomer?.phone,
    customerEmail: currentCustomer?.email,
    zone: selectedZone,
    address: address.trim() || currentCustomer?.address,
    items,
    subtotal,
    deliveryFee,
    total: grandTotal,
  });

  const handleOrderViaWhatsAppClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!currentCustomer) {
      e.preventDefault();
      onRequireCustomerAuth();
      return;
    }
    const defaultDeliveryExpense =
      selectedZone.id === 'nationwide' ? deliveryFee : 0;
    const order: PlacedOrder = {
      orderId: previewOrderId,
      createdAt: new Date().toISOString(),
      customerId: currentCustomer.id,
      customerName: fullName.trim() || currentCustomer.fullName,
      phone: phone.trim() || currentCustomer.phone,
      customerEmail: currentCustomer.email,
      zone: selectedZone,
      address: address.trim() || currentCustomer.address || selectedZone.label,
      items: items.map((item) => ({
        ...item,
        sellingPrice: item.unitPrice,
      })),
      subtotal,
      deliveryFee,
      deliveryExpense: defaultDeliveryExpense,
      total: grandTotal,
      method: 'WhatsApp',
      status: 'Pending',
    };

    onOrderPlaced(order);
    onClearCart();
    setConfirmedOrder(order);
    setWhatsappUrl(liveWhatsAppOrder.url);
    setWhatsappMessage(liveWhatsAppOrder.message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyMessage = async () => {
    if (!whatsappMessage) return;
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  // Dedicated Order Confirmation View
  if (confirmedOrder) {
    return (
      <section className="w-full bg-[#F6F4F0] py-12 lg:py-20">
        <div className="max-w-3xl mx-auto px-margin lg:px-margin-desktop space-y-6">
          <div className="p-7 sm:p-9 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_16px_48px_-16px_rgba(13,15,18,0.1)] space-y-6">
            <div className="p-7 rounded-2xl bg-[#09090B] text-[#F6F4F0] text-center space-y-3 border border-[#D4AF37]/25">
              <div className="h-24 w-24 rounded-xl border border-[#D4AF37]/30 bg-[#09090B] p-1 mx-auto shadow-[0_0_30px_rgba(212,175,55,0.2)]">
                <ResilientImage
                  src={storeSettings.brandLogoUrl || '/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp'}
                  alt={`${storeSettings.storeName} Official Receipt Crest`}
                  fallbackTitle="AKZ"
                  className="h-full w-full object-contain rounded-lg"
                />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#E5C158] text-[10px] uppercase tracking-[0.2em] font-semibold">
                <span className="material-symbols-outlined text-[14px]">
                  check_circle
                </span>
                <span>
                  {confirmedOrder.method === 'WhatsApp'
                    ? 'WhatsApp Order Prepared'
                    : 'Cash on Delivery Confirmed'}
                </span>
              </div>
              <h1 className="font-serif text-[34px] sm:text-[40px] font-semibold text-[#F6F4F0]">
                Order {confirmedOrder.orderId}
              </h1>
              <p className="font-serif italic text-[14px] text-[#E5C158]">
                {storeSettings.storeName} —{' '}
                {storeSettings.brandTagline || 'Elegance in Every Drop'}
              </p>
              <p className="text-[14px] text-[#B4B7BE]">
                Thank you,{' '}
                <strong className="text-[#F6F4F0]">
                  {confirmedOrder.customerName}
                </strong>
                . Your fragrances are being hand-packed at our Swat Valley
                atelier.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
              <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-2">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#B89225] font-semibold">
                  Delivery Details
                </p>
                <p className="font-semibold text-[#0D0F12]">
                  {confirmedOrder.zone.eta}
                </p>
                <p className="text-[#5A5D64]">
                  <strong className="text-[#0D0F12]">Phone:</strong>{' '}
                  {confirmedOrder.phone}
                </p>
                <p className="text-[#5A5D64]">
                  <strong className="text-[#0D0F12]">Zone:</strong>{' '}
                  {confirmedOrder.zone.label}
                </p>
                <p className="text-[#5A5D64]">
                  <strong className="text-[#0D0F12]">Address:</strong>{' '}
                  {confirmedOrder.address}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-2.5">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#B89225] font-semibold">
                  Itemized Receipt
                </p>
                <div className="space-y-1.5">
                  {confirmedOrder.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="flex justify-between text-[#0D0F12]"
                    >
                      <span className="truncate pr-2">
                        {item.name} ({item.size}) × {item.quantity}
                      </span>
                      <span className="tabular-nums font-semibold shrink-0">
                        {formatPKR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2.5 border-t border-[#E5E0D8] space-y-1">
                  <div className="flex justify-between text-[#5A5D64]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatPKR(confirmedOrder.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5A5D64]">
                    <span>Delivery</span>
                    <span className="tabular-nums">
                      {confirmedOrder.deliveryFee === 0
                        ? 'Free'
                        : formatPKR(confirmedOrder.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 font-bold text-[#0D0F12]">
                    <span>Total Payable (COD)</span>
                    <span className="tabular-nums">
                      {formatPKR(confirmedOrder.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {whatsappUrl && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3.5 px-5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    open_in_new
                  </span>
                  <span>Open Order in WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="py-3.5 px-5 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] text-[#0D0F12] hover:bg-[#EAE6DF] text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {copiedMsg ? 'check' : 'content_copy'}
                  </span>
                  <span>
                    {copiedMsg ? 'Order Details Copied' : 'Copy WhatsApp Text'}
                  </span>
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateTo('#/shop')}
                className="flex-1 py-3.5 rounded-xl bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Continue Exploring Scents
              </button>
              <button
                type="button"
                onClick={onOpenTrackOrder}
                className="py-3.5 px-6 rounded-xl border border-[#E5E0D8] text-[#0D0F12] hover:bg-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Track Order Status
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Empty Bag Fallback
  if (items.length === 0) {
    return (
      <section className="w-full bg-[#F6F4F0] py-20 lg:py-28">
        <div className="max-w-xl mx-auto px-margin text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[#D4AF37] mx-auto flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[30px]">
              shopping_bag
            </span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold text-[#0D0F12]">
            Your Checkout Bag is Empty
          </h1>
          <p className="text-[14px] text-[#5A5D64]">
            Add your preferred Swat extraits or concentrated attars to proceed
            with Cash on Delivery checkout.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('#/shop')}
            className="px-8 py-3.5 rounded-full bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-[0.14em] shadow-sm transition-colors cursor-pointer"
          >
            Explore Perfumes
          </button>
        </div>
      </section>
    );
  }

  // 2-Column Checkout
  return (
    <div className="w-full bg-[#F6F4F0]">
      <section className="w-full bg-[#0D0F12] text-[#F6F4F0] py-10 lg:py-12 border-b border-white/10">
        <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-3">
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
            <button
              type="button"
              onClick={() => navigateTo('#/shop')}
              className="hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              Shop
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#D4AF37] font-medium">Checkout</span>
          </nav>

          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AF37]">
              Swat &amp; Nationwide Pakistan
            </p>
            <h1 className="font-serif text-[34px] sm:text-[42px] font-semibold text-[#F6F4F0] mt-1">
              Cash on Delivery Checkout
            </h1>
          </div>
        </div>
      </section>

      <section className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: COD Form */}
          <form
            onSubmit={handleConfirmCOD}
            noValidate
            className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_12px_36px_-14px_rgba(13,15,18,0.08)] space-y-5"
          >
            <h2 className="font-serif text-[26px] font-semibold text-[#0D0F12] border-b border-[#E5E0D8] pb-3">
              Shipping &amp; Contact Information
            </h2>

            {currentCustomer ? (
              <div className="px-4 py-3 rounded-2xl bg-[#F6F4F0] border border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="flex items-center gap-2 text-[#0D0F12]">
                  <span className="material-symbols-outlined text-[18px] text-[#B89225]">
                    verified_user
                  </span>
                  <span>
                    Signed in as <strong>{currentCustomer.fullName}</strong> (
                    {currentCustomer.email})
                  </span>
                </div>
                <span className="text-[11px] uppercase tracking-wider text-[#166534] font-semibold">
                  Details Pre-filled
                </span>
              </div>
            ) : (
              <div className="px-4 py-3.5 rounded-2xl bg-[#09090B] text-[#F6F4F0] border border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[13px]">
                  <p className="font-semibold text-[#E5C158]">
                    Customer Sign-In Required
                  </p>
                  <p className="text-[12px] text-[#B4B7BE]">
                    Sign in or create an account to confirm your order and
                    auto-fill shipping details.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRequireCustomerAuth}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#09090B] text-[11px] font-bold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="checkout-fullname"
                className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="checkout-fullname"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.fullName)
                    setErrors((prev) => ({ ...prev, fullName: '' }));
                }}
                placeholder="e.g., Tariq Khan Yousafzai"
                className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] transition-colors"
              />
              {errors.fullName && (
                <p className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="checkout-phone"
                className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
              >
                Mobile / WhatsApp Number (03XX-XXXXXXX) *
              </label>
              <input
                id="checkout-phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => {
                  setPhone(formatPakPhoneInput(e.target.value));
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                }}
                placeholder="0300-1234567"
                className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12] transition-colors"
              />
              {errors.phone && (
                <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.phone}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="checkout-zone"
                className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
              >
                Delivery Zone *
              </label>
              <select
                id="checkout-zone"
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value as DeliveryZoneId)}
                className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] transition-colors"
              >
                {deliveryZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[12px] text-[#166534] font-medium flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px]">
                  local_shipping
                </span>
                {selectedZone.eta}
              </p>
            </div>

            <div>
              <label
                htmlFor="checkout-address"
                className="block text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0D0F12] mb-1.5"
              >
                Complete Delivery Address &amp; Landmark *
              </label>
              <textarea
                id="checkout-address"
                rows={3}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (errors.address)
                    setErrors((prev) => ({ ...prev, address: '' }));
                }}
                placeholder="House / Street, Mohalla / Sector, City, and nearest landmark (e.g., Near Nishat Chowk, Mingora)"
                className="w-full px-4 py-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[14px] text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] transition-colors resize-none"
              />
              {errors.address && (
                <p className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.address}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                className="w-full py-4 px-5 rounded-xl bg-[#0D0F12] hover:bg-[#1E222A] text-[#F6F4F0] font-sans text-[12px] font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                  verified
                </span>
                <span>Confirm Cash on Delivery</span>
              </button>

              <a
                href={liveWhatsAppOrder.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOrderViaWhatsAppClick}
                className="w-full py-4 px-5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-sans text-[12px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <WhatsAppIcon className="w-[17px] h-[17px]" />
                <span>Order Cart via WhatsApp</span>
              </a>
            </div>
          </form>

          {/* Right Column: Itemized Summary */}
          <aside className="lg:col-span-5 p-6 sm:p-8 rounded-3xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_12px_36px_-14px_rgba(13,15,18,0.08)] space-y-5 lg:sticky lg:top-28">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h2 className="font-serif text-[26px] font-semibold text-[#0D0F12]">
                Order Summary
              </h2>
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#5A5D64] font-semibold tabular-nums">
                {items.reduce((a, b) => a + b.quantity, 0)} Bottles
              </span>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="flex items-center gap-3.5 p-3 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8]"
                >
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    fallbackTitle={item.name}
                    className="w-14 h-16 rounded-lg object-cover shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-serif text-[18px] font-semibold text-[#0D0F12] truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#5A5D64] tabular-nums">
                      {item.size} × {item.quantity}
                    </p>
                  </div>
                  <span className="text-[14px] text-[#0D0F12] font-bold tabular-nums shrink-0">
                    {formatPKR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E5E0D8] space-y-2 text-[13.5px]">
              <div className="flex justify-between text-[#5A5D64]">
                <span>Subtotal</span>
                <span className="tabular-nums font-semibold text-[#0D0F12]">
                  {formatPKR(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#5A5D64]">
                <span>
                  Delivery Fee (
                  {selectedZone.id === 'nationwide'
                    ? 'Nationwide'
                    : 'Swat Valley'}
                  )
                </span>
                <span className="tabular-nums font-semibold text-[#166534]">
                  {deliveryFee === 0 ? 'Free Delivery' : formatPKR(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E0D8] font-bold text-[#0D0F12] items-baseline">
                <span>Grand Total (COD)</span>
                <span className="font-sans text-[24px] text-[#0D0F12] tabular-nums">
                  {formatPKR(grandTotal)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
};
