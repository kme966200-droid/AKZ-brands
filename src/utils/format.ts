import { DEFAULT_WHATSAPP_MESSAGE } from '../data/products';
import {
  CartItem,
  CustomerAccount,
  DeliveryZoneId,
  DeliveryZoneOption,
  PlacedOrder,
  Product,
  ProductVariant,
  StoreSettings,
} from '../types';

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(rawEmail: string): boolean {
  const trimmed = (rawEmail || '').trim();
  return (
    trimmed.length >= 5 &&
    trimmed.length <= 160 &&
    EMAIL_FORMAT_REGEX.test(trimmed)
  );
}

export function formatPKR(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-PK')}`;
}

/**
 * Formats a Pakistani mobile number into 03XX-XXXXXXX as the user types.
 */
export function formatPakPhoneInput(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('0092') && digits.length > 4) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('923') && digits.length > 3) {
    digits = `0${digits.slice(2)}`;
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 4) {
    return digits;
  }
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function isValidPakPhone(formatted: string): boolean {
  const digits = normalizePhoneDigits(formatted);
  return /^03\d{9}$/.test(digits);
}

export function normalizePhoneDigits(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0092') && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('92') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `0${digits}`;
  }
  return digits;
}

export function isSwatCity(city: string): boolean {
  const c = (city || '').trim().toLowerCase();
  if (!c) return false;
  return [
    'swat',
    'mingora',
    'saidu',
    'kalam',
    'madyan',
    'bahrain',
    'matta',
    'kabal',
    'khwazakhela',
    'barikot',
    'charbagh',
    'chakdara',
  ].some((keyword) => c.includes(keyword));
}

export function inferDeliveryZoneFromCity(city: string): DeliveryZoneId {
  const c = (city || '').trim().toLowerCase();
  if (
    c.includes('kalam') ||
    c.includes('madyan') ||
    c.includes('bahrain')
  ) {
    return 'swat-upper';
  }
  if (isSwatCity(c)) {
    return 'swat-mingora';
  }
  return 'nationwide';
}

/**
 * Normalizes a Pakistani local phone (0300-1234567), 10-digit (3001234567),
 * or international number (+92 300 1234567) into wa.me digits-only (e.g. 923001234567).
 */
export function toWhatsAppDigits(
  rawPhone: string,
  fallback = '923001234567'
): string {
  let digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return fallback;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits || fallback;
}

export function formatWhatsAppDisplay(rawPhone: string): string {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) return '+92 300 1234567';
  const digits = toWhatsAppDigits(trimmed);
  if (digits.startsWith('92') && digits.length === 12) {
    return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return trimmed.startsWith('+') ? trimmed : `+${digits}`;
}

export function toTelHref(rawPhone: string): string {
  const digits = toWhatsAppDigits(rawPhone);
  return `tel:+${digits}`;
}

export function generateOrderId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `#AKZ-${num}`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function buildGreetingWhatsAppUrl(
  whatsappNumber: string,
  greeting?: string
): string {
  const merchantDigits = toWhatsAppDigits(whatsappNumber);
  const text =
    typeof greeting === 'string' && greeting.trim()
      ? greeting.trim()
      : DEFAULT_WHATSAPP_MESSAGE;
  return `https://wa.me/${merchantDigits}?text=${encodeURIComponent(text)}`;
}

export function buildSingleProductWhatsAppUrl(params: {
  whatsappNumber: string;
  productName: string;
  size: string;
  unitPrice: number;
  quantity: number;
}): string {
  const subtotal = params.unitPrice * params.quantity;
  const priceLines =
    params.quantity > 1
      ? [
          `- Unit Price: ${formatPKR(params.unitPrice)}`,
          `- Quantity: ${params.quantity}`,
          `- Total Price: ${formatPKR(subtotal)}`,
        ]
      : [
          `- Price: ${formatPKR(params.unitPrice)}`,
          `- Quantity: ${params.quantity}`,
        ];

  const message = [
    'Assalam-o-Alaikum AKZ Perfumes! I would like to order:',
    `- Perfume: ${params.productName}`,
    `- Size: ${params.size}`,
    ...priceLines,
    '',
    'Please confirm availability and delivery details.',
  ].join('\n');

  const merchantDigits = toWhatsAppDigits(params.whatsappNumber);
  return `https://wa.me/${merchantDigits}?text=${encodeURIComponent(message)}`;
}

export function buildQuickCartWhatsAppUrl(params: {
  whatsappNumber: string;
  items: CartItem[];
  subtotal: number;
  swatDeliveryFee?: number;
}): string {
  const itemLines = params.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (${item.size}) × ${item.quantity} — ${formatPKR(
        item.unitPrice * item.quantity
      )}`
  );

  const deliveryLine =
    params.swatDeliveryFee !== undefined
      ? `Swat Valley Delivery: ${
          params.swatDeliveryFee === 0
            ? 'Free'
            : formatPKR(params.swatDeliveryFee)
        }`
      : '';

  const message = [
    'Assalam-o-Alaikum AKZ Perfumes! I would like to order my cart:',
    '',
    ...itemLines,
    '',
    `Subtotal: ${formatPKR(params.subtotal)}`,
    deliveryLine,
    '',
    'Please confirm availability and delivery details.',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  const merchantDigits = toWhatsAppDigits(params.whatsappNumber);
  return `https://wa.me/${merchantDigits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppOrderUrl(params: {
  whatsappNumber: string;
  orderId?: string;
  customerName?: string;
  phone?: string;
  customerEmail?: string;
  zone: DeliveryZoneOption;
  address?: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}): { url: string; message: string } {
  const lines = params.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (${item.size}) × ${item.quantity} — ${formatPKR(
        item.unitPrice * item.quantity
      )}`
  );

  const feeText =
    params.deliveryFee === 0
      ? 'Free'
      : formatPKR(params.deliveryFee);

  const customerBlock = [
    params.customerName?.trim() ? `*Customer:* ${params.customerName.trim()}` : '',
    params.phone?.trim() ? `*Mobile / WhatsApp:* ${params.phone.trim()}` : '',
    params.customerEmail?.trim()
      ? `*Email:* ${params.customerEmail.trim()}`
      : '',
    `*Delivery Zone:* ${params.zone.label}`,
    params.address?.trim() ? `*Address:* ${params.address.trim()}` : '',
  ].filter(Boolean);

  const headerLine = params.orderId
    ? `*AKZ Perfumes — New Order (${params.orderId})*`
    : '*AKZ Perfumes — New WhatsApp Cart Order*';

  const message = [
    headerLine,
    '',
    ...customerBlock,
    '',
    '*Order Items:*',
    ...lines,
    '',
    `*Subtotal:* ${formatPKR(params.subtotal)}`,
    `*Delivery Fee:* ${feeText}`,
    `*Grand Total (COD):* ${formatPKR(params.total)}`,
  ].join('\n');

  const merchantDigits = toWhatsAppDigits(params.whatsappNumber);
  const url = `https://wa.me/${merchantDigits}?text=${encodeURIComponent(message)}`;
  return { url, message };
}

export function ensureHttpUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildWhatsAppInquiryUrl(params: {
  whatsappNumber: string;
  storeName: string;
  name: string;
  phone: string;
  email?: string;
  topic: string;
  message: string;
}): { url: string; formattedMessage: string } {
  const formattedMessage = [
    `Assalam-o-Alaikum ${params.storeName}!`,
    '',
    `*Inquiry Topic:* ${params.topic}`,
    `*Name:* ${params.name}`,
    params.phone ? `*Phone / WhatsApp:* ${params.phone}` : '',
    params.email ? `*Email:* ${params.email}` : '',
    '',
    '*Message:*',
    params.message,
  ]
    .filter(Boolean)
    .join('\n');

  const merchantDigits = toWhatsAppDigits(params.whatsappNumber);
  const url = `https://wa.me/${merchantDigits}?text=${encodeURIComponent(
    formattedMessage
  )}`;
  return { url, formattedMessage };
}

export function buildOrderReceiptMailtoUrl(
  order: PlacedOrder,
  storeName: string
): string {
  const cleanEmail = (order.customerEmail || '').trim();
  if (!isValidEmail(cleanEmail)) return '';

  const itemLines = order.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (${item.size}) x ${item.quantity} — ${formatPKR(
        item.unitPrice * item.quantity
      )}`
  );

  const subject = `${storeName} — Order Confirmation Receipt (${order.orderId})`;
  const body = [
    `Assalam-o-Alaikum ${order.customerName},`,
    '',
    `Thank you for ordering from ${storeName}! Here is your official order receipt:`,
    '',
    `Order ID: ${order.orderId}`,
    `Order Status: ${order.status || 'Pending'}`,
    `Payment Method: ${order.method}`,
    `Delivery Zone: ${order.zone.label}`,
    `Delivery Address: ${order.address}`,
    '',
    'Itemized Fragrances:',
    ...itemLines,
    '',
    `Subtotal: ${formatPKR(order.subtotal)}`,
    `Delivery Fee: ${
      order.deliveryFee === 0 ? 'Free' : formatPKR(order.deliveryFee)
    }`,
    `Total Payable: ${formatPKR(order.total)}`,
    '',
    `Warm regards,`,
    `${storeName} — Swat Valley Atelier`,
  ].join('\n');

  return `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function normalizeProductVariants(
  raw: Record<string, unknown> | null | undefined
): ProductVariant[] {
  if (!raw || typeof raw !== 'object') {
    return [{ ml: '30ml', price: 2500, inStock: true }];
  }

  const fromArray = Array.isArray(raw.variants)
    ? raw.variants
    : Array.isArray(raw.sizes)
      ? raw.sizes
      : null;

  if (fromArray && fromArray.length > 0) {
    const cleaned: ProductVariant[] = [];
    const seen = new Set<string>();
    for (const entry of fromArray) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const mlRaw =
        typeof item.ml === 'string'
          ? item.ml
          : typeof item.sizeLabel === 'string'
            ? item.sizeLabel
            : '';
      const ml = mlRaw.trim();
      const price = Math.max(
        0,
        Math.round(Number(item.price ?? item.sellingPrice) || 0)
      );
      if (!ml || price <= 0 || seen.has(ml.toLowerCase())) continue;
      seen.add(ml.toLowerCase());
      const rawCost = item.costPrice ?? item.cost;
      const parsedCost =
        rawCost !== undefined && rawCost !== null && rawCost !== ''
          ? Number(rawCost)
          : NaN;
      cleaned.push({
        ml,
        price,
        ...(Number.isFinite(parsedCost) && parsedCost > 0
          ? { costPrice: Math.round(parsedCost) }
          : {}),
        inStock: item.inStock !== undefined ? Boolean(item.inStock) : true,
      });
    }
    if (cleaned.length > 0) return cleaned;
  }

  // Legacy migration: prices map or price50ml / price100ml
  const legacyVariants: ProductVariant[] = [];
  const legacyPrices =
    raw.prices && typeof raw.prices === 'object'
      ? (raw.prices as Record<string, unknown>)
      : {};
  const legacyCosts =
    raw.costPrices && typeof raw.costPrices === 'object'
      ? (raw.costPrices as Record<string, unknown>)
      : {};

  for (const [label, val] of Object.entries(legacyPrices)) {
    const price = Math.round(Number(val) || 0);
    if (price > 0) {
      const costVal = Number(legacyCosts[label]);
      legacyVariants.push({
        ml: label,
        price,
        ...(Number.isFinite(costVal) && costVal > 0
          ? { costPrice: Math.round(costVal) }
          : {}),
        inStock: true,
      });
    }
  }

  if (legacyVariants.length === 0) {
    const p50 = Math.round(Number(raw.price50ml) || 0);
    const p100 = Math.round(Number(raw.price100ml) || 0);
    const c50 = Number(raw.cost50ml);
    const c100 = Number(raw.cost100ml);
    if (p50 > 0) {
      legacyVariants.push({
        ml: '50ml',
        price: p50,
        ...(Number.isFinite(c50) && c50 > 0 ? { costPrice: Math.round(c50) } : {}),
        inStock: true,
      });
    }
    if (p100 > 0) {
      legacyVariants.push({
        ml: '100ml',
        price: p100,
        ...(Number.isFinite(c100) && c100 > 0
          ? { costPrice: Math.round(c100) }
          : {}),
        inStock: true,
      });
    }
  }

  return legacyVariants.length > 0
    ? legacyVariants
    : [
        { ml: '30ml', price: 2400, inStock: true },
        { ml: '50ml', price: 3500, inStock: true },
      ];
}

export function migrateLegacyProduct(
  raw: Record<string, unknown> | Product
): Product {
  const rec = raw as unknown as Record<string, unknown>;
  const variants = normalizeProductVariants(rec);
  const rawDefaultSize =
    typeof rec.defaultSize === 'string' ? rec.defaultSize.trim() : '';
  const defaultSize =
    variants.find((v) => v.ml === rawDefaultSize)?.ml ||
    variants[0]?.ml ||
    '30ml';

  const {
    prices: _omitPrices,
    costPrices: _omitCostPrices,
    price50ml: _omitP50,
    price100ml: _omitP100,
    cost50ml: _omitC50,
    cost100ml: _omitC100,
    sizes: _omitSizes,
    ...rest
  } = rec;

  return {
    ...(rest as unknown as Product),
    variants,
    defaultSize,
    inStock: rec.inStock !== undefined ? Boolean(rec.inStock) : true,
  };
}

export function getProductVariant(
  product: Product,
  size?: string
): ProductVariant {
  const variants =
    Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants
      : [{ ml: '30ml', price: 2500, inStock: true }];
  if (size) {
    const exact = variants.find((v) => v.ml === size);
    if (exact) return exact;
  }
  const def = variants.find((v) => v.ml === product.defaultSize);
  return def || variants[0];
}

export function getProductStartingPrice(product: Product): number {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (variants.length === 0) return 0;
  return Math.min(...variants.map((v) => Number(v.price) || 0));
}

export interface OrderFinancialSummary {
  revenue: number;
  itemsCost: number;
  deliveryExpense: number;
  totalCost: number;
  netProfit: number;
  marginPercent: number;
}

export function calculateUnitProfit(
  sellingPrice: number,
  costPrice: number
): { profit: number; marginPercent: number } {
  const sell = Number.isFinite(sellingPrice) ? Math.max(0, sellingPrice) : 0;
  const cost = Number.isFinite(costPrice) ? Math.max(0, costPrice) : 0;
  const profit = Math.round(sell - cost);
  const marginPercent = sell > 0 ? Math.round((profit / sell) * 100) : 0;
  return { profit, marginPercent };
}

export function getEffectiveVariantCost(
  variant: ProductVariant,
  defaultProductCostPercent = 55
): { cost: number; isAuto: boolean } {
  if (
    typeof variant.costPrice === 'number' &&
    Number.isFinite(variant.costPrice) &&
    variant.costPrice > 0
  ) {
    return { cost: Math.round(variant.costPrice), isAuto: false };
  }
  const pct = Number.isFinite(defaultProductCostPercent)
    ? Math.min(100, Math.max(0, defaultProductCostPercent))
    : 55;
  return {
    cost: Math.max(0, Math.round(variant.price * (pct / 100))),
    isAuto: true,
  };
}

export function calculateOrderFinancials(
  order: PlacedOrder,
  products: Product[] = [],
  storeSettings?: Partial<StoreSettings>
): OrderFinancialSummary {
  const productMap = new Map<string, Product>();
  for (const p of products) {
    productMap.set(p.id, p);
  }

  const defaultCostPct = Number.isFinite(
    Number(storeSettings?.defaultProductCostPercent)
  )
    ? Math.min(100, Math.max(0, Number(storeSettings?.defaultProductCostPercent)))
    : 55;
  const autoNationwideCourier = Number.isFinite(
    Number(storeSettings?.autoCourierDeductionNationwide)
  )
    ? Math.max(0, Math.round(Number(storeSettings?.autoCourierDeductionNationwide)))
    : 250;

  let itemsCost = 0;
  for (const item of order.items || []) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const matched = productMap.get(item.productId);
    const matchedVariant = matched?.variants?.find((v) => v.ml === item.size);
    const unitSell = Math.max(
      0,
      Math.round(
        Number(item.sellingPrice ?? item.unitPrice ?? matchedVariant?.price) || 0
      )
    );

    let unitCost = 0;
    if (
      typeof item.costPrice === 'number' &&
      Number.isFinite(item.costPrice) &&
      item.costPrice > 0
    ) {
      unitCost = Math.round(item.costPrice);
    } else if (
      typeof matchedVariant?.costPrice === 'number' &&
      Number.isFinite(matchedVariant.costPrice) &&
      matchedVariant.costPrice > 0
    ) {
      unitCost = Math.round(matchedVariant.costPrice);
    } else {
      unitCost = Math.max(0, Math.round(unitSell * (defaultCostPct / 100)));
    }

    itemsCost += unitCost * qty;
  }

  const defaultDeliveryExpense =
    order.zone?.id === 'nationwide' ? autoNationwideCourier : 0;
  const deliveryExpense =
    typeof order.deliveryExpense === 'number' &&
    Number.isFinite(order.deliveryExpense)
      ? Math.max(0, Math.round(order.deliveryExpense))
      : Math.round(defaultDeliveryExpense);

  const revenue = Math.max(
    0,
    Math.round(
      Number.isFinite(Number(order.grossRevenue ?? order.total))
        ? Number(order.grossRevenue ?? order.total)
        : (Number(order.subtotal) || 0) + (Number(order.deliveryFee) || 0)
    )
  );
  const roundedItemsCost = Math.round(itemsCost);
  const totalCost = roundedItemsCost + deliveryExpense;
  const netProfit = revenue - totalCost;
  const marginPercent =
    revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;

  return {
    revenue,
    itemsCost: roundedItemsCost,
    deliveryExpense,
    totalCost,
    netProfit,
    marginPercent,
  };
}

export type ProfitPeriodFilter = 'today' | 'week' | 'month' | 'all';

export function isOrderInPeriod(
  createdAtIso: string,
  period: ProfitPeriodFilter
): boolean {
  if (period === 'all') return true;
  const date = new Date(createdAtIso);
  if (Number.isNaN(date.getTime())) return true;
  const now = new Date();
  if (period === 'today') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }
  if (period === 'week') {
    const startOfWeek = new Date(now);
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(now.getDate() - 6);
    return date >= startOfWeek;
  }
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  );
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildProfitReportCsv(
  orders: PlacedOrder[],
  products: Product[],
  storeSettings?: Partial<StoreSettings>
): string {
  const headers = [
    'Order ID',
    'Date',
    'Customer Name',
    'Phone',
    'Order Channel',
    'Status',
    'Delivery Zone',
    'Items',
    'Gross Revenue (Rs.)',
    'Product Cost (Rs.)',
    'Courier Cost (Rs.)',
    'Total Auto Cost (Rs.)',
    'Net Profit (Rs.)',
    'Profit Margin (%)',
  ];

  let totalRevenue = 0;
  let totalItemsCost = 0;
  let totalCourier = 0;
  let totalAutoCost = 0;
  let totalProfit = 0;

  const rows = orders.map((order) => {
    const fin = calculateOrderFinancials(order, products, storeSettings);
    totalRevenue += fin.revenue;
    totalItemsCost += fin.itemsCost;
    totalCourier += fin.deliveryExpense;
    totalAutoCost += fin.totalCost;
    totalProfit += fin.netProfit;

    const itemSummary = (order.items || [])
      .map((it) => `${it.name} (${it.size}) x${it.quantity}`)
      .join(' | ');

    return [
      order.orderId,
      formatDateTime(order.createdAt),
      order.customerName,
      order.phone,
      order.method === 'WhatsApp' ? 'WhatsApp Inquiry / Order' : 'Website COD',
      order.status || 'Pending',
      order.zone?.label || 'Swat Valley',
      itemSummary,
      fin.revenue,
      fin.itemsCost,
      fin.deliveryExpense,
      fin.totalCost,
      fin.netProfit,
      `${fin.marginPercent}%`,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const overallMargin =
    totalRevenue > 0
      ? `${Math.round((totalProfit / totalRevenue) * 1000) / 10}%`
      : '0%';
  const summaryRow = [
    'TOTAL',
    '',
    '',
    '',
    '',
    `${orders.length} Orders`,
    '',
    '',
    totalRevenue,
    totalItemsCost,
    totalCourier,
    totalAutoCost,
    totalProfit,
    overallMargin,
  ]
    .map(escapeCsvCell)
    .join(',');

  return [headers.map(escapeCsvCell).join(','), ...rows, summaryRow].join('\n');
}

export function buildCustomersCsv(customers: CustomerAccount[]): string {
  const headers = [
    'Customer ID',
    'Full Name',
    'Phone / WhatsApp',
    'Email',
    'City',
    'Delivery Address',
    'Registration Date',
    'Total Orders',
    'Total Spent (Rs.)',
  ];

  const rows = customers.map((customer) =>
    [
      customer.id,
      customer.fullName,
      customer.phone,
      customer.email,
      customer.city,
      customer.address,
      formatDateTime(customer.registeredAt),
      customer.totalOrders,
      customer.totalSpent,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
