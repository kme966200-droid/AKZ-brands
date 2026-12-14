export type ProductCategory = string;

export interface StoreCategory {
  id: string;
  name: string;
  tagline: string;
  image: string;
}

export type BottleSize = string;

export interface ProductVariant {
  ml: string;
  price: number;
  costPrice?: number;
  inStock?: boolean;
}

export interface ScentPyramid {
  top: string[];
  heart: string[];
  base: string[];
}

export type BadgeVariant = 'gold' | 'forest' | 'sage' | 'amber';

export interface Product {
  id: string;
  name: string;
  category: string;
  shortNotes: string;
  notes: ScentPyramid;
  badge: string;
  badgeVariant: BadgeVariant;
  image: string;
  imageAlt: string;
  rating: number;
  reviewCount: number;
  longevity: string;
  longevityScore: number; // out of 100
  concentration: string;
  description: string;
  variants: ProductVariant[];
  defaultSize: BottleSize;
  inStock: boolean;
}

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  category: string;
  size: BottleSize;
  unitPrice: number;
  quantity: number;
  sellingPrice?: number;
  costPrice?: number;
  itemProfit?: number;
}

export type DeliveryZoneId =
  | 'swat-mingora'
  | 'swat-upper'
  | 'nationwide';

export interface DeliveryZoneOption {
  id: DeliveryZoneId;
  label: string;
  fee: number;
  eta: string;
  freeThresholdApplied?: boolean;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface CustomerAccount {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  registeredAt: string;
  totalOrders: number;
  totalSpent: number;
}

export interface PlacedOrder {
  orderId: string;
  createdAt: string;
  customerId?: string;
  customerName: string;
  phone: string;
  customerEmail?: string;
  sendEmailReceipt?: boolean;
  zone: DeliveryZoneOption;
  address: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  deliveryExpense?: number;
  total: number;
  grossRevenue?: number;
  autoCost?: number;
  netProfit?: number;
  method: 'COD' | 'WhatsApp';
  status: OrderStatus;
}

export interface StoreSettings {
  storeName: string;
  brandTagline: string;
  brandLogoUrl: string;
  whatsappNumber: string;
  defaultWhatsappMessage: string;
  sameAsWhatsapp: boolean;
  callNumber: string;
  email: string;
  address: string;
  businessHours: string;
  announcementText: string;
  swatDeliveryFee: number;
  nationwideShippingFee: number;
  freeShippingThreshold: number;
  defaultProductCostPercent: number;
  autoCourierDeductionNationwide: number;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  googleMapsUrl: string;
}

export type SecurityRejectionReason =
  | 'Unauthorized Email'
  | 'Incorrect Password'
  | 'Invalid Verification Code'
  | 'Rate Limit Lockout';

export interface SecurityLogEntry {
  id: string;
  timestampIso: string;
  timestampPkt: string;
  attemptedEmail: string;
  reason: SecurityRejectionReason;
  deviceInfo: string;
  ipAddress: string;
  emailAlertSent: boolean;
  emailProvider: 'resend' | 'emailjs' | 'none';
}

export interface HeroSlide {
  id: string;
  imageUrl: string;
  headline?: string;
  subtext?: string;
  active: boolean;
}

export interface GalleryPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  visible: boolean;
  createdAt: string;
}

export type PatronsOverlayMode = 'light-veil' | 'dark-obsidian';

export interface OurStoryData {
  eyebrow: string;
  heading: string;
  paragraph1: string;
  paragraph2: string;
  quote: string;
  imageUrl: string;
}

export interface WebsiteImages {
  heroBannerUrl: string;
  heroSlides: HeroSlide[];
  shopBannerUrl: string;
  promoGiftBannerUrl: string;
  categoryOudUrl: string;
  categoryFreshUrl: string;
  categoryAttarsUrl: string;
  categoryGiftSetsUrl: string;
  aboutStoryUrl: string;
  aboutCraftUrl: string;
  contactBoutiqueUrl: string;
  galleryPhotos: GalleryPhoto[];
  patronsEyebrow: string;
  patronsHeading: string;
  patronsBgImageUrl: string;
  patronsBgOverlayMode: PatronsOverlayMode;
  patronsBgOpacity: number;
  ourStory: OurStoryData;
}

export interface BrandReview {
  id: string;
  customerName: string;
  location: string;
  rating: number;
  perfumePurchased: string;
  quote: string;
  avatarUrl?: string;
  verifiedBuyer: boolean;
  visible: boolean;
  createdAt: string;
}
