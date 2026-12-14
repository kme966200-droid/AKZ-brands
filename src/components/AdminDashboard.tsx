import React, { useEffect, useMemo, useState } from 'react';
import {
  BRAND_LOGO_URL,
  DEFAULT_CATEGORIES,
  DEFAULT_HERO_SLIDES,
  DEFAULT_OUR_STORY,
  DEFAULT_PATRONS_EYEBROW,
  DEFAULT_PATRONS_HEADING,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_WEBSITE_IMAGES,
  SHOP_BANNER_DEFAULT_URL,
  STORY_IMAGE_URL,
} from '../data/products';
import {
  BrandReview,
  CustomerAccount,
  OrderStatus,
  OurStoryData,
  PlacedOrder,
  Product,
  SecurityLogEntry,
  StoreCategory,
  StoreSettings,
  WebsiteImages,
} from '../types';
import {
  buildCustomersCsv,
  buildProfitReportCsv,
  calculateOrderFinancials,
  calculateUnitProfit,
  formatDateTime,
  formatPKR,
  formatWhatsAppDisplay,
  getEffectiveVariantCost,
  isOrderInPeriod,
  isSwatCity,
  ProfitPeriodFilter,
  toWhatsAppDigits,
} from '../utils/format';
import {
  AdminAuthError,
  changeAdminPassword,
} from '../utils/adminAuth';
import { compressImageFileToBase64 } from '../utils/image';
import { SupabaseSyncStatus } from '../utils/storeApi';
import { AdminCategoryModal } from './AdminCategoryModal';
import { AdminProductModal } from './AdminProductModal';
import { AdminReviewModal } from './AdminReviewModal';
import { ResilientImage } from './ResilientImage';
import { WhatsAppIcon } from './WhatsAppIcon';

type AdminTab =
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'images'
  | 'reviews'
  | 'security'
  | 'settings';

const ADMIN_SHOW_SECURITY_LOGS_KEY = 'akz_admin_show_security_logs';

type StringWebsiteImageSlotKey = 'brandLogoUrl' | 'heroBannerUrl';

interface WebsiteImageSlotMeta {
  key: StringWebsiteImageSlotKey;
  title: string;
  subtitle: string;
  defaultUrl: string;
  isLogo?: boolean;
  aspectClass: string;
}

const WEBSITE_IMAGE_SLOTS: WebsiteImageSlotMeta[] = [
  {
    key: 'brandLogoUrl',
    title: 'Brand Logo',
    subtitle: 'Official emblem shown in the navigation header, footer, and admin login.',
    defaultUrl: BRAND_LOGO_URL,
    isLogo: true,
    aspectClass: 'aspect-square',
  },
  {
    key: 'heroBannerUrl',
    title: 'Home Hero Banner',
    subtitle: 'Main showcase image featured in the Home Page hero section.',
    defaultUrl: BRAND_LOGO_URL,
    isLogo: true,
    aspectClass: 'aspect-square',
  },
];

interface AdminDashboardProps {
  products: Product[];
  categories: StoreCategory[];
  orders: PlacedOrder[];
  customers: CustomerAccount[];
  securityLogs: SecurityLogEntry[];
  storeSettings: StoreSettings;
  websiteImages: WebsiteImages;
  reviews: BrandReview[];
  twoFactorEnabled: boolean;
  emailDeliveryConfigured: boolean;
  emailProvider: 'resend' | 'emailjs' | 'none';
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onToggleStock: (productId: string) => void;
  onResetCatalog: () => void;
  onSaveCategory: (category: StoreCategory) => Promise<void> | void;
  onDeleteCategory: (categoryId: string) => Promise<void> | void;
  onResetCategories: () => Promise<void> | void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onUpdateOrderDeliveryExpense: (
    orderId: string,
    deliveryExpense: number
  ) => Promise<void> | void;
  onSaveSettings: (settings: StoreSettings) => void;
  onSaveWebsiteImages: (
    nextImages: WebsiteImages,
    brandIdentity?: {
      brandLogoUrl?: string;
      brandName?: string;
      brandTagline?: string;
    }
  ) => void;
  onSaveReview: (review: BrandReview) => void;
  onDeleteReview: (reviewId: string) => void;
  onToggleReviewVisibility: (reviewId: string) => void;
  onToggleTwoFactor: (enabled: boolean) => Promise<void>;
  onClearSecurityLogs: () => Promise<void>;
  onRefreshSecurityLogs: () => Promise<void>;
  supabaseStatus?: SupabaseSyncStatus | null;
  onSyncSupabase?: () => Promise<{
    ok: boolean;
    syncedCustomers: number;
    syncedOrders: number;
    syncedProducts: number;
    error: string | null;
    status: SupabaseSyncStatus;
  } | null>;
  adminToken: string;
  adminUsername: string;
  envPasswordManaged: boolean;
  onForceReauth: () => void;
  onBackToStorefront: () => void;
  onLogout: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const STATUS_BADGE_STYLE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-slate-100 text-[#0D0F12] border-slate-300',
  'Out for Delivery': 'bg-[#F5E7BC]/75 text-[#6B5210] border-[#D4AF37]/40',
  Delivered: 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  categories,
  orders,
  customers,
  securityLogs,
  storeSettings,
  websiteImages,
  reviews,
  twoFactorEnabled,
  emailDeliveryConfigured,
  emailProvider,
  onSaveProduct,
  onDeleteProduct,
  onToggleStock,
  onResetCatalog,
  onSaveCategory,
  onDeleteCategory,
  onResetCategories,
  onUpdateOrderStatus,
  onUpdateOrderDeliveryExpense,
  onSaveSettings,
  onSaveWebsiteImages,
  onSaveReview,
  onDeleteReview,
  onToggleReviewVisibility,
  onToggleTwoFactor,
  onClearSecurityLogs,
  onRefreshSecurityLogs,
  supabaseStatus = null,
  onSyncSupabase,
  adminToken,
  adminUsername,
  envPasswordManaged,
  onForceReauth,
  onBackToStorefront,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [syncingSupabase, setSyncingSupabase] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'All'>(
    'All'
  );
  const [profitPeriod, setProfitPeriod] = useState<ProfitPeriodFilter>('all');
  const [expenseDrafts, setExpenseDrafts] = useState<Record<string, string>>({});
  const [savingExpenseOrderId, setSavingExpenseOrderId] = useState<string | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetCatalog, setConfirmResetCatalog] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [logsBusy, setLogsBusy] = useState(false);
  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [showSecurityLogs, setShowSecurityLogs] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_SHOW_SECURITY_LOGS_KEY);
      if (saved === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });

  // Dynamic Categories Manager state
  const [categoryDrafts, setCategoryDrafts] = useState<
    Record<string, StoreCategory>
  >({});
  const [editingCategoryIds, setEditingCategoryIds] = useState<
    Record<string, boolean>
  >({});
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<StoreCategory | null>(
    null
  );
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<
    string | null
  >(null);
  const [confirmResetCategories, setConfirmResetCategories] = useState(false);
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(
    null
  );
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Website Images Manager draft state
  const [imagesDraft, setImagesDraft] = useState<
    WebsiteImages & {
      brandLogoUrl: string;
      brandName: string;
      brandTagline: string;
    }
  >({
    ...websiteImages,
    ourStory: websiteImages.ourStory || {
      ...DEFAULT_OUR_STORY,
      imageUrl: websiteImages.aboutStoryUrl || DEFAULT_OUR_STORY.imageUrl,
    },
    brandLogoUrl: storeSettings.brandLogoUrl || BRAND_LOGO_URL,
    brandName: storeSettings.storeName || DEFAULT_STORE_SETTINGS.storeName,
    brandTagline:
      storeSettings.brandTagline || DEFAULT_STORE_SETTINGS.brandTagline,
  });
  const [uploadingSlotKey, setUploadingSlotKey] = useState<string | null>(null);
  const [slotUploadError, setSlotUploadError] = useState<string | null>(null);

  // Brand Reviews Manager state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<BrandReview | null>(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<
    string | null
  >(null);

  // Streamlined Store Settings form state
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(storeSettings);
  const [settingsToast, setSettingsToast] = useState<string | null>(null);

  // Database-backed Change Admin Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setSettingsDraft(storeSettings);
  }, [storeSettings]);

  useEffect(() => {
    if (!showSecurityLogs && activeTab === 'security') {
      setActiveTab('settings');
    }
  }, [showSecurityLogs, activeTab]);

  const handleToggleShowSecurityLogs = () => {
    setShowSecurityLogs((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_SHOW_SECURITY_LOGS_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (!next && activeTab === 'security') {
        setActiveTab('settings');
      }
      setSettingsToast(
        next
          ? 'Security logs & login alerts are now visible in the dashboard'
          : 'Security logs & login alerts hidden from the dashboard'
      );
      return next;
    });
  };

  useEffect(() => {
    const nextMap: Record<string, StoreCategory> = {};
    for (const cat of categories) {
      nextMap[cat.id] = { ...cat };
    }
    setCategoryDrafts(nextMap);
  }, [categories]);

  useEffect(() => {
    setImagesDraft({
      ...websiteImages,
      ourStory: websiteImages.ourStory || {
        ...DEFAULT_OUR_STORY,
        imageUrl: websiteImages.aboutStoryUrl || DEFAULT_OUR_STORY.imageUrl,
      },
      brandLogoUrl: storeSettings.brandLogoUrl || BRAND_LOGO_URL,
      brandName: storeSettings.storeName || DEFAULT_STORE_SETTINGS.storeName,
      brandTagline:
        storeSettings.brandTagline || DEFAULT_STORE_SETTINGS.brandTagline,
    });
  }, [
    websiteImages,
    storeSettings.brandLogoUrl,
    storeSettings.storeName,
    storeSettings.brandTagline,
  ]);

  useEffect(() => {
    if (!settingsToast) return;
    const timer = setTimeout(() => setSettingsToast(null), 3500);
    return () => clearTimeout(timer);
  }, [settingsToast]);

  useEffect(() => {
    const nextExpenses: Record<string, string> = {};
    for (const order of orders) {
      const fin = calculateOrderFinancials(order, products, storeSettings);
      nextExpenses[order.orderId] = String(fin.deliveryExpense);
    }
    setExpenseDrafts(nextExpenses);
  }, [orders, products, storeSettings]);

  const kpis = useMemo(() => {
    const totalProducts = products.length;
    const inStockCount = products.filter((p) => p.inStock).length;
    const totalOrders = orders.length;
    const pendingCodOrders = orders.filter(
      (o) => (o.status || 'Pending') === 'Pending'
    ).length;

    const periodNonCancelled = orders.filter(
      (o) => o.status !== 'Cancelled' && isOrderInPeriod(o.createdAt, profitPeriod)
    );
    const deliveredOrders = periodNonCancelled.filter(
      (o) => o.status === 'Delivered'
    );
    const pendingOrders = periodNonCancelled.filter(
      (o) => o.status !== 'Delivered'
    );

    let totalRevenue = 0;
    let totalItemsCost = 0;
    let totalDeliveryExpense = 0;

    for (const order of deliveredOrders) {
      const fin = calculateOrderFinancials(order, products, storeSettings);
      totalRevenue += fin.revenue;
      totalItemsCost += fin.itemsCost;
      totalDeliveryExpense += fin.deliveryExpense;
    }

    let pendingProfit = 0;
    let pendingRevenue = 0;
    for (const order of pendingOrders) {
      const fin = calculateOrderFinancials(order, products, storeSettings);
      pendingProfit += fin.netProfit;
      pendingRevenue += fin.revenue;
    }

    const totalCost = totalItemsCost + totalDeliveryExpense;
    const netProfit = totalRevenue - totalCost;
    const profitMargin =
      totalRevenue > 0
        ? Math.round((netProfit / totalRevenue) * 1000) / 10
        : 0;

    const rawCostShare =
      totalRevenue > 0
        ? Math.min(100, Math.max(0, Math.round((totalCost / totalRevenue) * 100)))
        : 0;
    const costSharePercent =
      totalRevenue > 0 ? rawCostShare : 0;
    const profitSharePercent =
      totalRevenue > 0 ? Math.max(0, 100 - costSharePercent) : 0;

    return {
      totalProducts,
      inStockCount,
      totalOrders,
      pendingCodOrders,
      deliveredOrdersCount: deliveredOrders.length,
      pendingOrderCount: pendingOrders.length,
      periodNonCancelled,
      totalRevenue,
      totalItemsCost,
      totalDeliveryExpense,
      totalCost,
      netProfit,
      pendingProfit,
      pendingRevenue,
      profitMargin,
      costSharePercent,
      profitSharePercent,
    };
  }, [products, orders, profitPeriod, storeSettings]);

  const handleDownloadProfitCsv = () => {
    const csv = buildProfitReportCsv(
      kpis.periodNonCancelled,
      products,
      storeSettings
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `akz-profit-report-${profitPeriod}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSettingsToast('Profit breakdown CSV downloaded');
  };

  const handleSaveOrderExpense = async (orderId: string) => {
    const raw = expenseDrafts[orderId];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setSettingsToast('Please enter a valid non-negative delivery expense.');
      return;
    }
    setSavingExpenseOrderId(orderId);
    try {
      await onUpdateOrderDeliveryExpense(orderId, Math.round(parsed));
      setSettingsToast(`Updated delivery expense for ${orderId}`);
    } catch {
      setSettingsToast('Failed to update delivery expense');
    } finally {
      setSavingExpenseOrderId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shortNotes.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'All') return orders;
    return orders.filter(
      (o) => (o.status || 'Pending') === orderStatusFilter
    );
  }, [orders, orderStatusFilter]);

  const customerStats = useMemo(() => {
    let swatLocal = 0;
    let nationwide = 0;
    let repeatBuyers = 0;
    let totalSpent = 0;
    for (const cust of customers) {
      if (isSwatCity(cust.city)) {
        swatLocal += 1;
      } else {
        nationwide += 1;
      }
      if (cust.totalOrders >= 2) {
        repeatBuyers += 1;
      }
      totalSpent += Math.max(0, Number(cust.totalSpent) || 0);
    }
    return {
      total: customers.length,
      swatLocal,
      nationwide,
      repeatBuyers,
      totalSpent,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const handleDownloadCustomersCsv = () => {
    const csv = buildCustomersCsv(filteredCustomers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'akz-customers-directory.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSettingsToast('Customer directory CSV downloaded');
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setModalOpen(true);
  };

  const updateDraft = <K extends keyof StoreSettings>(
    key: K,
    value: StoreSettings[K]
  ) => {
    setSettingsDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleWebsiteImageUpload = async (
    slot: WebsiteImageSlotMeta,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlotUploadError(null);
    setUploadingSlotKey(slot.key);
    try {
      const compressed = await compressImageFileToBase64(
        file,
        slot.isLogo ? 640 : 1080,
        slot.isLogo ? 0.86 : 0.8,
        Boolean(slot.isLogo)
      );
      setImagesDraft((prev) => ({
        ...prev,
        [slot.key]: compressed,
      }));
    } catch (err) {
      setSlotUploadError(
        err instanceof Error ? err.message : 'Failed to process image file.'
      );
    } finally {
      setUploadingSlotKey(null);
    }
  };

  const handlePatronsBgUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlotUploadError(null);
    setUploadingSlotKey('patrons-bg');
    try {
      const compressed = await compressImageFileToBase64(file, 1200, 0.78);
      setImagesDraft((prev) => ({
        ...prev,
        patronsBgImageUrl: compressed,
      }));
    } catch (err) {
      setSlotUploadError(
        err instanceof Error
          ? err.message
          : 'Failed to process Patrons background image.'
      );
    } finally {
      setUploadingSlotKey(null);
    }
  };

  const updateOurStoryDraft = <K extends keyof OurStoryData>(
    key: K,
    value: OurStoryData[K]
  ) => {
    setImagesDraft((prev) => {
      const currentStory = prev.ourStory || DEFAULT_OUR_STORY;
      const nextStory: OurStoryData = {
        ...currentStory,
        [key]: value,
      };
      return {
        ...prev,
        ourStory: nextStory,
        ...(key === 'imageUrl'
          ? {
              aboutStoryUrl:
                String(value).trim() || DEFAULT_OUR_STORY.imageUrl,
            }
          : {}),
      };
    });
  };

  const handleOurStoryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlotUploadError(null);
    setUploadingSlotKey('our-story');
    try {
      const compressed = await compressImageFileToBase64(file, 1080, 0.8);
      updateOurStoryDraft('imageUrl', compressed);
    } catch (err) {
      setSlotUploadError(
        err instanceof Error ? err.message : 'Failed to process Our Story photo.'
      );
    } finally {
      setUploadingSlotKey(null);
    }
  };

  const handleResetOurStory = () => {
    const resetStory: OurStoryData = { ...DEFAULT_OUR_STORY };
    const nextImages: WebsiteImages = {
      ...websiteImages,
      aboutStoryUrl: resetStory.imageUrl,
      ourStory: resetStory,
    };
    setImagesDraft((prev) => ({
      ...prev,
      aboutStoryUrl: resetStory.imageUrl,
      ourStory: resetStory,
    }));
    onSaveWebsiteImages(nextImages);
    setSettingsToast('Our Story restored to defaults');
  };

  const handleSaveOurStory = () => {
    const draftStory = imagesDraft.ourStory || DEFAULT_OUR_STORY;
    const cleanStory: OurStoryData = {
      eyebrow: draftStory.eyebrow.trim() || DEFAULT_OUR_STORY.eyebrow,
      heading: draftStory.heading.trim() || DEFAULT_OUR_STORY.heading,
      paragraph1: draftStory.paragraph1.trim() || DEFAULT_OUR_STORY.paragraph1,
      paragraph2: draftStory.paragraph2.trim(),
      quote: draftStory.quote.trim(),
      imageUrl: draftStory.imageUrl.trim() || DEFAULT_OUR_STORY.imageUrl,
    };
    const nextImages: WebsiteImages = {
      ...websiteImages,
      aboutStoryUrl: cleanStory.imageUrl,
      ourStory: cleanStory,
    };
    setImagesDraft((prev) => ({
      ...prev,
      aboutStoryUrl: cleanStory.imageUrl,
      ourStory: cleanStory,
    }));
    onSaveWebsiteImages(nextImages);
    setSettingsToast('Our Story section saved live');
  };

  const handleCategoryImageUpload = async (
    categoryId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCategoryError(null);
    setUploadingCategoryId(categoryId);
    try {
      const compressed = await compressImageFileToBase64(file, 800, 0.82);
      setCategoryDrafts((prev) => {
        const current = prev[categoryId];
        if (!current) return prev;
        return {
          ...prev,
          [categoryId]: { ...current, image: compressed },
        };
      });
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : 'Failed to process category image.'
      );
    } finally {
      setUploadingCategoryId(null);
    }
  };

  const handleStartEditCategory = (category: StoreCategory) => {
    setCategoryError(null);
    setConfirmDeleteCategoryId(null);
    setCategoryDrafts((prev) => ({
      ...prev,
      [category.id]: { ...category },
    }));
    setEditingCategoryIds((prev) => ({
      ...prev,
      [category.id]: true,
    }));
  };

  const handleCancelEditCategory = (category: StoreCategory) => {
    setCategoryError(null);
    setCategoryDrafts((prev) => ({
      ...prev,
      [category.id]: { ...category },
    }));
    setEditingCategoryIds((prev) => ({
      ...prev,
      [category.id]: false,
    }));
  };

  const handleSaveInlineCategory = async (categoryId: string) => {
    const draft = categoryDrafts[categoryId];
    if (!draft) return;
    setCategoryError(null);
    const cleanName = draft.name.trim();
    if (cleanName.length < 2) {
      setCategoryError('Category name must be at least 2 characters.');
      return;
    }
    const duplicate = categories.find(
      (c) =>
        c.id !== categoryId &&
        c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setCategoryError(`Category "${duplicate.name}" already exists.`);
      return;
    }
    try {
      setSavingCategoryId(categoryId);
      await onSaveCategory({
        ...draft,
        name: cleanName,
        tagline: draft.tagline.trim(),
        image: draft.image.trim() || SHOP_BANNER_DEFAULT_URL,
      });
      setEditingCategoryIds((prev) => ({
        ...prev,
        [categoryId]: false,
      }));
      setSettingsToast(`Category "${cleanName}" saved`);
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : 'Unable to update category.'
      );
    } finally {
      setSavingCategoryId(null);
    }
  };

  const handleResetSingleCategory = (category: StoreCategory) => {
    const def = DEFAULT_CATEGORIES.find((c) => c.id === category.id);
    setCategoryDrafts((prev) => ({
      ...prev,
      [category.id]: def
        ? { ...def }
        : {
            ...category,
            image: SHOP_BANNER_DEFAULT_URL,
          },
    }));
  };

  const handleSaveWebsiteImagesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError(null);

    // Flush any modified category card edits alongside website images
    const dirtyCategories = categories.filter((cat) => {
      const draft = categoryDrafts[cat.id];
      return (
        draft &&
        (draft.name !== cat.name ||
          draft.tagline !== cat.tagline ||
          draft.image !== cat.image)
      );
    });

    for (const cat of dirtyCategories) {
      const draft = categoryDrafts[cat.id];
      const cleanName = draft.name.trim();
      if (cleanName.length < 2) {
        setCategoryError('Each category name must be at least 2 characters.');
        return;
      }
      const duplicate = categories.find(
        (other) =>
          other.id !== cat.id &&
          (categoryDrafts[other.id]?.name ?? other.name).trim().toLowerCase() ===
            cleanName.toLowerCase()
      );
      if (duplicate) {
        setCategoryError(`Duplicate category name "${cleanName}" is not allowed.`);
        return;
      }
    }

    for (const cat of dirtyCategories) {
      const draft = categoryDrafts[cat.id];
      await onSaveCategory({
        ...draft,
        name: draft.name.trim(),
        tagline: draft.tagline.trim(),
        image: draft.image.trim() || SHOP_BANNER_DEFAULT_URL,
      });
    }
    setEditingCategoryIds({});

    const nextHeroBanner =
      imagesDraft.heroBannerUrl.trim() || DEFAULT_WEBSITE_IMAGES.heroBannerUrl;
    const baseSlide = DEFAULT_HERO_SLIDES[0];

    const draftStory = imagesDraft.ourStory || DEFAULT_OUR_STORY;
    const cleanStory: OurStoryData = {
      eyebrow: draftStory.eyebrow.trim() || DEFAULT_OUR_STORY.eyebrow,
      heading: draftStory.heading.trim() || DEFAULT_OUR_STORY.heading,
      paragraph1: draftStory.paragraph1.trim() || DEFAULT_OUR_STORY.paragraph1,
      paragraph2: draftStory.paragraph2.trim(),
      quote: draftStory.quote.trim(),
      imageUrl:
        draftStory.imageUrl.trim() ||
        imagesDraft.aboutStoryUrl.trim() ||
        DEFAULT_OUR_STORY.imageUrl,
    };

    const nextImages: WebsiteImages = {
      ...websiteImages,
      heroBannerUrl: nextHeroBanner,
      heroSlides: [
        {
          id: baseSlide.id,
          imageUrl: nextHeroBanner,
          headline: baseSlide.headline,
          subtext: baseSlide.subtext,
          active: true,
        },
      ],
      aboutStoryUrl: cleanStory.imageUrl,
      ourStory: cleanStory,
      patronsEyebrow:
        imagesDraft.patronsEyebrow?.trim() || DEFAULT_PATRONS_EYEBROW,
      patronsHeading:
        imagesDraft.patronsHeading?.trim() || DEFAULT_PATRONS_HEADING,
      patronsBgImageUrl: (imagesDraft.patronsBgImageUrl || '').trim(),
      patronsBgOverlayMode: 'light-veil',
      patronsBgOpacity: 85,
    };
    const nextBrandLogo = imagesDraft.brandLogoUrl.trim() || BRAND_LOGO_URL;
    const nextBrandName =
      imagesDraft.brandName.trim() || DEFAULT_STORE_SETTINGS.storeName;
    const nextBrandTagline =
      imagesDraft.brandTagline.trim() || DEFAULT_STORE_SETTINGS.brandTagline;
    setImagesDraft({
      ...nextImages,
      brandLogoUrl: nextBrandLogo,
      brandName: nextBrandName,
      brandTagline: nextBrandTagline,
    });
    onSaveWebsiteImages(nextImages, {
      brandLogoUrl: nextBrandLogo,
      brandName: nextBrandName,
      brandTagline: nextBrandTagline,
    });
    setSettingsToast('Website images, story & category cards saved live');
  };

  const handleResetAllWebsiteImages = () => {
    const resetStory: OurStoryData = { ...DEFAULT_OUR_STORY };
    const resetPayload = {
      ...websiteImages,
      heroBannerUrl: DEFAULT_WEBSITE_IMAGES.heroBannerUrl,
      heroSlides: DEFAULT_HERO_SLIDES.map((s) => ({ ...s })),
      aboutStoryUrl: resetStory.imageUrl,
      ourStory: resetStory,
      patronsEyebrow: DEFAULT_PATRONS_EYEBROW,
      patronsHeading: DEFAULT_PATRONS_HEADING,
      patronsBgImageUrl: '',
      brandLogoUrl: BRAND_LOGO_URL,
      brandName: DEFAULT_STORE_SETTINGS.storeName,
      brandTagline: DEFAULT_STORE_SETTINGS.brandTagline,
    };
    setImagesDraft(resetPayload);
    onSaveWebsiteImages(resetPayload, {
      brandLogoUrl: BRAND_LOGO_URL,
      brandName: DEFAULT_STORE_SETTINGS.storeName,
      brandTagline: DEFAULT_STORE_SETTINGS.brandTagline,
    });
    setSettingsToast('Website images, story & brand defaults restored');
  };

  const handleSaveSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanWhatsapp =
      settingsDraft.whatsappNumber.trim() ||
      DEFAULT_STORE_SETTINGS.whatsappNumber;

    const sanitized: StoreSettings = {
      ...storeSettings,
      storeName:
        storeSettings.storeName.trim() || DEFAULT_STORE_SETTINGS.storeName,
      brandTagline:
        storeSettings.brandTagline?.trim() ||
        DEFAULT_STORE_SETTINGS.brandTagline,
      brandLogoUrl:
        storeSettings.brandLogoUrl?.trim() ||
        DEFAULT_STORE_SETTINGS.brandLogoUrl,
      whatsappNumber: cleanWhatsapp,
      defaultWhatsappMessage:
        settingsDraft.defaultWhatsappMessage.trim() ||
        DEFAULT_STORE_SETTINGS.defaultWhatsappMessage,
      sameAsWhatsapp: true,
      callNumber: cleanWhatsapp,
      email: settingsDraft.email.trim() || DEFAULT_STORE_SETTINGS.email,
      address: settingsDraft.address.trim() || DEFAULT_STORE_SETTINGS.address,
      announcementText:
        settingsDraft.announcementText.trim() ||
        DEFAULT_STORE_SETTINGS.announcementText,
      swatDeliveryFee: 0,
      nationwideShippingFee: Math.max(
        0,
        Math.round(Number(settingsDraft.nationwideShippingFee) || 0)
      ),
      freeShippingThreshold: 0,
      defaultProductCostPercent: Math.min(
        100,
        Math.max(
          0,
          Math.round(
            Number(settingsDraft.defaultProductCostPercent ?? 55) || 0
          )
        )
      ),
      autoCourierDeductionNationwide: Math.max(
        0,
        Math.round(
          Number(settingsDraft.autoCourierDeductionNationwide ?? 250) || 0
        )
      ),
    };

    onSaveSettings(sanitized);
    setSettingsDraft(sanitized);
    setSettingsToast('Store settings updated successfully');
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordSaving) return;
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current admin password.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(
        'New password must be different from your current password.'
      );
      return;
    }

    setPasswordSaving(true);
    try {
      const result = await changeAdminPassword(
        adminToken,
        currentPassword,
        newPassword
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setSettingsToast(
        result.message || 'Admin password updated successfully in database'
      );
    } catch (err) {
      if (err instanceof AdminAuthError) {
        if (
          err.status === 401 &&
          err.message.toLowerCase().includes('sign in')
        ) {
          onForceReauth();
          return;
        }
        setPasswordError(err.message);
      } else {
        setPasswordError(
          'Unable to connect to authentication server. Please check your connection.'
        );
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleToggleTwoFactorClick = async () => {
    if (twoFactorSaving) return;
    setTwoFactorSaving(true);
    try {
      const nextValue = !twoFactorEnabled;
      await onToggleTwoFactor(nextValue);
      setSettingsToast(
        nextValue
          ? '2-Step Email Verification enabled for owner login'
          : '2-Step Email Verification disabled'
      );
    } catch {
      setSettingsToast('Failed to update 2-Step Verification preference');
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const handleResetSettings = () => {
    const reset: StoreSettings = {
      ...storeSettings,
      whatsappNumber: DEFAULT_STORE_SETTINGS.whatsappNumber,
      defaultWhatsappMessage: DEFAULT_STORE_SETTINGS.defaultWhatsappMessage,
      sameAsWhatsapp: true,
      callNumber: DEFAULT_STORE_SETTINGS.whatsappNumber,
      email: DEFAULT_STORE_SETTINGS.email,
      address: DEFAULT_STORE_SETTINGS.address,
      announcementText: DEFAULT_STORE_SETTINGS.announcementText,
      swatDeliveryFee: 0,
      nationwideShippingFee: DEFAULT_STORE_SETTINGS.nationwideShippingFee,
      freeShippingThreshold: 0,
      defaultProductCostPercent:
        DEFAULT_STORE_SETTINGS.defaultProductCostPercent,
      autoCourierDeductionNationwide:
        DEFAULT_STORE_SETTINGS.autoCourierDeductionNationwide,
    };
    setSettingsDraft(reset);
    onSaveSettings(reset);
    setSettingsToast('Store settings restored to defaults');
  };

  return (
    <div className="min-h-screen bg-[#F6F4F0] text-[#0D0F12] flex flex-col">
      {/* Clean Obsidian SaaS Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-[#09090B]/95 backdrop-blur-md text-[#F6F4F0] border-b border-white/10 shadow-md">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-lg border border-[#D4AF37]/40 bg-[#09090B] p-0.5 shrink-0 overflow-hidden">
              <ResilientImage
                src={storeSettings.brandLogoUrl || BRAND_LOGO_URL}
                alt={`${storeSettings.storeName} Logo`}
                fallbackTitle="AKZ"
                className="h-full w-full object-contain rounded-md"
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-headline-sm text-[20px] sm:text-[22px] font-serif font-semibold text-white leading-none">
                  {storeSettings.storeName} Admin
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-[#D4AF37]/40 font-label-caps text-[10px] uppercase tracking-wider text-[#D4AF37]">
                  Swat Atelier
                </span>
              </div>
              <p className="font-body-sm text-[12px] text-[#B4B7BE] hidden sm:block mt-0.5">
                Manage fragrances, pricing, photos, COD orders &amp; store settings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-[#F6F4F0] font-medium text-body-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                storefront
              </span>
              <span className="hidden sm:inline">View Live Store</span>
              <span className="sm:hidden">Store</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Admin Workspace */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Top Automated Revenue vs. Profit Breakdown */}
        <section
          aria-label="Automatic Revenue vs. Profit Breakdown"
          className="space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-body-sm text-[#5A5D64]">
              <span className="font-label-caps text-[11px] uppercase tracking-[0.16em] text-[#B89225] font-semibold">
                Automatic Revenue vs. Profit Breakdown
              </span>
              <span className="hidden sm:inline text-[#D6D0C6]">•</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[12px] text-[#0D0F12]">
                <strong className="tabular-nums">{kpis.inStockCount}</strong>/
                {kpis.totalProducts} In Stock
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] text-[12px] text-[#0D0F12]">
                <strong className="tabular-nums">{kpis.totalOrders}</strong>{' '}
                Orders ({kpis.pendingCodOrders} Pending)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex items-center p-1 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm"
                role="group"
                aria-label="Filter profit breakdown by period"
              >
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: 'This Week' },
                    { id: 'month', label: 'This Month' },
                    { id: 'all', label: 'All Time' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProfitPeriod(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      profitPeriod === p.id
                        ? 'bg-[#0D0F12] text-[#D4AF37]'
                        : 'text-[#5A5D64] hover:text-[#0D0F12]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleDownloadProfitCsv}
                className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#0D0F12] text-[#0D0F12] hover:text-[#D4AF37] border border-[#E5E0D8] hover:border-[#0D0F12] font-semibold text-[12px] flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]">
                  download
                </span>
                <span>Download Profit Report (CSV)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* 1. Gross Revenue */}
            <div className="p-5 rounded-2xl bg-[#0D0F12] text-[#F6F4F0] border border-white/10 shadow-[0_14px_34px_-14px_rgba(13,15,18,0.45)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-label-caps text-label-caps uppercase text-[#D4AF37]">
                  Gross Revenue (Rs.)
                </span>
                <p className="font-headline-lg text-headline-md sm:text-headline-lg font-serif text-white font-semibold tabular-nums mt-1">
                  {formatPKR(kpis.totalRevenue)}
                </p>
                <p className="font-body-sm text-[12px] text-[#B4B7BE] mt-1">
                  From {kpis.deliveredOrdersCount} delivered{' '}
                  {kpis.deliveredOrdersCount === 1 ? 'order' : 'orders'}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">
                  payments
                </span>
              </div>
            </div>

            {/* 2. Auto-Deducted Costs */}
            <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-label-caps text-label-caps uppercase text-[#5A5D64]">
                  Auto-Deducted Costs (Rs.)
                </span>
                <p className="font-headline-lg text-headline-md sm:text-headline-lg font-serif text-[#0D0F12] font-semibold tabular-nums mt-1">
                  {formatPKR(kpis.totalCost)}
                </p>
                <p className="font-body-sm text-[12px] text-[#5A5D64] mt-1 tabular-nums">
                  Cost Recovery Pool: COGS {formatPKR(kpis.totalItemsCost)} + Courier{' '}
                  {formatPKR(kpis.totalDeliveryExpense)}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[#B89225] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">
                  inventory_2
                </span>
              </div>
            </div>

            {/* 3. Pure Net Profit (Emerald Green with Gold Border) */}
            <div
              className={`p-5 rounded-2xl border-2 border-[#D4AF37] shadow-[0_14px_34px_-14px_rgba(6,78,59,0.4)] flex items-start justify-between gap-3 ${
                kpis.netProfit >= 0
                  ? 'bg-gradient-to-br from-[#064E3B] to-[#022C22] text-white'
                  : 'bg-gradient-to-br from-[#7F1D1D] to-[#450A0A] text-white'
              }`}
            >
              <div className="min-w-0">
                <span className="font-label-caps text-label-caps uppercase text-[#F5E7BC]">
                  Pure Net Profit (Rs.)
                </span>
                <p className="font-headline-lg text-headline-md sm:text-headline-lg font-serif text-white font-bold tabular-nums mt-1">
                  {kpis.netProfit > 0 ? '+' : ''}
                  {formatPKR(kpis.netProfit)}
                </p>
                <p className="font-body-sm text-[12px] text-[#A7F3D0] mt-1 tabular-nums">
                  Take-Home Profit ({kpis.profitMargin}% margin) · Ready to withdraw
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-[#D4AF37]/60 text-[#D4AF37] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">
                  trending_up
                </span>
              </div>
            </div>

            {/* 4. Pending Profit */}
            <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#D4AF37]/45 shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-label-caps text-label-caps uppercase text-[#B89225]">
                  Pending Profit (Rs.)
                </span>
                <p className="font-headline-lg text-headline-md sm:text-headline-lg font-serif font-semibold tabular-nums mt-1 text-[#0D0F12]">
                  {kpis.pendingProfit > 0 ? '+' : ''}
                  {formatPKR(kpis.pendingProfit)}
                </p>
                <p className="font-body-sm text-[12px] text-[#5A5D64] mt-1 tabular-nums">
                  Locked in {kpis.pendingOrderCount} active{' '}
                  {kpis.pendingOrderCount === 1 ? 'order' : 'orders'} (moves on
                  Delivered)
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#F5E7BC]/50 border border-[#D4AF37]/40 text-[#9A7418] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">
                  hourglass_top
                </span>
              </div>
            </div>
          </div>

          {/* Visual Revenue Split Bar */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="font-label-caps text-[10px] uppercase tracking-[0.16em] text-[#0D0F12] font-semibold">
                Automated Money Separation Split
              </span>
              <div className="flex flex-wrap items-center gap-4 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#5A5D64]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B89225]" />
                  <span>
                    Stock / Cost Recovery:{' '}
                    <strong className="text-[#0D0F12]">
                      {kpis.costSharePercent}%
                    </strong>{' '}
                    ({formatPKR(kpis.totalCost)})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#166534]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#166534]" />
                  <span>
                    Pure Net Profit:{' '}
                    <strong>{kpis.profitSharePercent}%</strong> (
                    {formatPKR(kpis.netProfit)})
                  </span>
                </span>
              </div>
            </div>

            <div className="w-full h-3.5 rounded-full bg-[#F6F4F0] border border-[#E5E0D8] overflow-hidden flex">
              {kpis.totalRevenue > 0 ? (
                <>
                  <div
                    className="h-full bg-gradient-to-r from-[#0D0F12] to-[#B89225] transition-all duration-500"
                    style={{ width: `${kpis.costSharePercent}%` }}
                    title={`Stock / Cost Recovery: ${kpis.costSharePercent}%`}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#166534] to-[#22C55E] transition-all duration-500"
                    style={{ width: `${kpis.profitSharePercent}%` }}
                    title={`Pure Net Profit: ${kpis.profitSharePercent}%`}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-[#EAE6DF]/70" />
              )}
            </div>
          </div>
        </section>

        {/* Tab Navigation */}
        <div
          className="flex flex-wrap items-center gap-2 border-b border-[#E5E0D8] pb-3.5"
          role="tablist"
          aria-label="Admin Sections"
        >
          {(
            [
              { id: 'products', label: 'Manage Perfumes', icon: 'spa' },
              {
                id: 'categories',
                label: `Manage Categories (${categories.length})`,
                icon: 'category',
              },
              {
                id: 'orders',
                label: `Customer Orders (${orders.length})`,
                icon: 'local_shipping',
              },
              {
                id: 'customers',
                label: `Customers (${customers.length})`,
                icon: 'group',
              },
              {
                id: 'images',
                label: 'Website Images',
                icon: 'photo_library',
              },
              {
                id: 'reviews',
                label: `Brand Reviews (${reviews.length})`,
                icon: 'rate_review',
              },
              ...(showSecurityLogs
                ? ([
                    {
                      id: 'security',
                      label: `Security Logs (${securityLogs.length})`,
                      icon: 'shield_lock',
                    },
                  ] as const)
                : []),
              { id: 'settings', label: 'Store Settings', icon: 'tune' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2.5 rounded-xl font-medium text-body-sm flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0D0F12] text-[#F6F4F0] shadow-sm'
                    : 'bg-[#FFFFFF] text-[#5A5D64] hover:text-[#0D0F12] border border-[#E5E0D8]'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    isActive ? 'text-[#D4AF37]' : 'text-[#5A5D64]'
                  }`}
                >
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MANAGE PERFUMES */}
        {activeTab === 'products' && (
          <section className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative w-full md:w-80">
                <span className="material-symbols-outlined text-[20px] text-[#5A5D64] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter perfumes by name or category..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!confirmResetCatalog ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetCatalog(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#EAE6DF]/60 text-[#0D0F12] font-medium text-body-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      restart_alt
                    </span>
                    <span>Reset to Default Catalog</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                    <span className="text-body-sm text-red-800 font-medium">
                      Restore defaults?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetCatalog();
                        setConfirmResetCatalog(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                    >
                      Yes, Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetCatalog(false)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm uppercase tracking-[0.12em] flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    add
                  </span>
                  <span>+ Add New Perfume</span>
                </button>
              </div>
            </div>

            {/* Desktop Product Table */}
            <div className="hidden lg:block rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F4F0] border-b border-[#E5E0D8] font-label-caps text-label-caps uppercase text-[#5A5D64]">
                    <th className="py-3.5 px-5">Perfume</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4" colSpan={2}>
                      Bottle Sizes, Selling Price &amp; Auto-Profit
                    </th>
                    <th className="py-3.5 px-4">Stock Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]/80 text-body-sm">
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-[#F6F4F0]/60 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5">
                          <ResilientImage
                            src={product.image}
                            alt={product.name}
                            fallbackTitle={product.name}
                            className="w-14 h-16 rounded-lg object-cover bg-[#F6F4F0] shrink-0 border border-[#E5E0D8]"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-serif font-semibold text-[18px] text-[#0D0F12]">
                                {product.name}
                              </p>
                              {product.badge && (
                                <span className="px-2 py-0.5 rounded-full bg-[#F5E7BC]/75 border border-[#D4AF37]/40 text-[#6B5210] font-label-caps text-[10px] uppercase">
                                  {product.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[#5A5D64] truncate max-w-xs">
                              {product.shortNotes}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[#0D0F12] font-medium">
                        {product.category}
                      </td>

                      <td className="py-3.5 px-4 tabular-nums" colSpan={2}>
                        <div className="flex flex-wrap gap-2">
                          {product.variants.map((variant) => {
                            const eff = getEffectiveVariantCost(
                              variant,
                              storeSettings.defaultProductCostPercent ?? 55
                            );
                            const unit = calculateUnitProfit(
                              variant.price,
                              eff.cost
                            );
                            return (
                              <div
                                key={variant.ml}
                                className="px-2.5 py-1.5 rounded-lg bg-[#F6F4F0] border border-[#E5E0D8] text-[12px]"
                              >
                                <div className="font-semibold text-[#0D0F12]">
                                  {variant.ml}: {formatPKR(variant.price)}
                                </div>
                                <div className="text-[11px] text-[#5A5D64]">
                                  Cost {formatPKR(eff.cost)}
                                  {eff.isAuto ? ' (Auto)' : ''} ·{' '}
                                  <span className="text-[#166534] font-semibold">
                                    +{formatPKR(unit.profit)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onToggleStock(product.id)}
                          className={`px-3 py-1 rounded-full border font-label-caps text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                            product.inStock
                              ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534] hover:bg-[#BBF7D0]/70'
                              : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {product.inStock ? 'check_circle' : 'cancel'}
                          </span>
                          <span>
                            {product.inStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(product)}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E0D8] hover:border-[#0D0F12] text-[#0D0F12] font-medium text-label-sm flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              edit
                            </span>
                            <span>Edit</span>
                          </button>

                          {confirmDeleteId === product.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProduct(product.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 rounded-lg bg-[#F6F4F0] border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-medium text-label-sm flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                delete
                              </span>
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredProducts.length === 0 && (
                <div className="p-10 text-center text-[#5A5D64]">
                  No perfumes match your search.
                </div>
              )}
            </div>

            {/* Mobile / Tablet Product Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm space-y-4"
                >
                  <div className="flex items-center gap-3.5">
                    <ResilientImage
                      src={product.image}
                      alt={product.name}
                      fallbackTitle={product.name}
                      className="w-16 h-20 rounded-xl object-cover shrink-0 border border-[#E5E0D8]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-label-caps text-[10px] uppercase text-[#5A5D64]">
                        {product.category}
                      </span>
                      <h3 className="font-serif font-semibold text-[18px] text-[#0D0F12] truncate">
                        {product.name}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 mt-1 tabular-nums">
                        {product.variants.map((variant) => {
                          const eff = getEffectiveVariantCost(
                            variant,
                            storeSettings.defaultProductCostPercent ?? 55
                          );
                          const unit = calculateUnitProfit(
                            variant.price,
                            eff.cost
                          );
                          return (
                            <span
                              key={variant.ml}
                              className="px-2 py-0.5 rounded-md bg-[#F6F4F0] border border-[#E5E0D8] text-[11px] text-[#0D0F12]"
                            >
                              <strong>{variant.ml}:</strong>{' '}
                              {formatPKR(variant.price)}{' '}
                              <span className="text-[#166534] font-semibold">
                                (+{formatPKR(unit.profit)})
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
                    <button
                      type="button"
                      onClick={() => onToggleStock(product.id)}
                      className={`px-3 py-1 rounded-full border font-label-caps text-[10px] uppercase cursor-pointer ${
                        product.inStock
                          ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      {product.inStock ? 'In Stock' : 'Out of Stock'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(product)}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E0D8] text-[#0D0F12] text-label-sm font-medium cursor-pointer"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === product.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProduct(product.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-label-sm font-medium cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 1.5: MANAGE CATEGORIES */}
        {activeTab === 'categories' && (
          <section className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
                  Fragrance Collections
                </span>
                <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12] mt-1">
                  Manage Categories
                </h2>
                <p className="font-body-sm text-body-sm text-[#5A5D64] mt-1">
                  Create, rename, upload photos for, or delete product categories synced across the storefront and perfume editor.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {!confirmResetCategories ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetCategories(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#F6F4F0] text-[#0D0F12] font-medium text-body-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      restart_alt
                    </span>
                    <span>Reset Defaults</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                    <span className="text-body-sm text-red-800 font-medium">
                      Restore 4 default categories?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void onResetCategories();
                        setConfirmResetCategories(false);
                        setSettingsToast('Default categories restored');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetCategories(false)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryError(null);
                    setCategoryModalOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm flex items-center gap-2 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    add_circle
                  </span>
                  <span>+ Add New Category</span>
                </button>
              </div>
            </div>

            {categoryError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">
                  error
                </span>
                <span>{categoryError}</span>
              </div>
            )}

            {categories.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-3">
                <span className="material-symbols-outlined text-[40px] text-[#D4AF37]">
                  category
                </span>
                <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                  No Categories Configured
                </h3>
                <p className="font-body-sm text-body-sm text-[#5A5D64] max-w-md mx-auto">
                  Add a new category or restore defaults so customers can browse your fragrance families.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {categories.map((cat) => {
                  const isEditing = Boolean(editingCategoryIds[cat.id]);
                  const draft = isEditing
                    ? categoryDrafts[cat.id] || cat
                    : cat;
                  const currentImg = draft.image || SHOP_BANNER_DEFAULT_URL;
                  const isDataUrl = currentImg.startsWith('data:');
                  const isUploading = uploadingCategoryId === cat.id;
                  const isSaving = savingCategoryId === cat.id;
                  const assignedCount = products.filter(
                    (p) => p.category === cat.name
                  ).length;
                  const hasUnsavedChanges =
                    isEditing &&
                    (draft.name !== cat.name ||
                      draft.tagline !== cat.tagline ||
                      draft.image !== cat.image);

                  return (
                    <article
                      key={cat.id}
                      className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col sm:flex-row gap-5 items-start"
                    >
                      <div className="w-full sm:w-32 shrink-0 space-y-2">
                        <div className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F6F4F0] relative flex items-center justify-center">
                          <ResilientImage
                            src={currentImg}
                            alt={draft.name || cat.name}
                            fallbackTitle={draft.name || cat.name}
                            className="w-full h-full object-cover"
                          />
                          {isUploading && (
                            <div className="absolute inset-0 bg-[#09090B]/80 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                              Optimizing...
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F6F4F0] border border-[#E5E0D8] font-label-caps text-[10px] text-[#5A5D64]">
                            {assignedCount}{' '}
                            {assignedCount === 1 ? 'perfume' : 'perfumes'}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 w-full space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex items-center gap-2">
                            <h3 className="font-serif text-[20px] font-semibold text-[#0D0F12] leading-snug truncate">
                              {draft.name || cat.name}
                            </h3>
                            {hasUnsavedChanges && (
                              <span className="text-[10px] font-label-caps uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                                Unsaved
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => handleStartEditCategory(cat)}
                                aria-label={`Edit ${cat.name}`}
                                className="h-8 px-2.5 rounded-lg border border-[#E5E0D8] bg-[#F6F4F0] hover:border-[#0D0F12] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]">
                                  edit
                                </span>
                                <span>Edit</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteCategoryId(
                                  confirmDeleteCategoryId === cat.id
                                    ? null
                                    : cat.id
                                )
                              }
                              title="Delete Category"
                              aria-label={`Delete ${cat.name}`}
                              className="w-8 h-8 rounded-lg border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-red-50 hover:border-red-200 text-[#5A5D64] hover:text-[#B91C1C] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[17px]">
                                delete
                              </span>
                            </button>
                          </div>
                        </div>

                        {confirmDeleteCategoryId === cat.id && (
                          <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200">
                            <span className="text-[12px] text-[#B91C1C] font-medium flex-1">
                              {assignedCount > 0
                                ? `${assignedCount} perfume(s) are currently assigned to this category. Delete anyway?`
                                : `Delete "${cat.name}" category?`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteCategory(cat.id);
                                setConfirmDeleteCategoryId(null);
                                setSettingsToast(
                                  `Category "${cat.name}" deleted`
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCategoryId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {!isEditing ? (
                          <div className="space-y-2 pt-0.5">
                            <p className="text-body-sm text-[#5A5D64] leading-relaxed">
                              {cat.tagline || 'Signature Fragrance Collection'}
                            </p>
                          </div>
                        ) : (
                          <>
                            <div>
                              <label
                                htmlFor={`cat-name-${cat.id}`}
                                className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                              >
                                CATEGORY NAME
                              </label>
                              <input
                                id={`cat-name-${cat.id}`}
                                type="text"
                                value={draft.name}
                                onChange={(e) =>
                                  setCategoryDrafts((prev) => ({
                                    ...prev,
                                    [cat.id]: {
                                      ...draft,
                                      name: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="e.g., Oriental & Oud"
                                className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`cat-tagline-${cat.id}`}
                                className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                              >
                                CATEGORY SUBTITLE / DESCRIPTION
                              </label>
                              <input
                                id={`cat-tagline-${cat.id}`}
                                type="text"
                                value={draft.tagline}
                                onChange={(e) =>
                                  setCategoryDrafts((prev) => ({
                                    ...prev,
                                    [cat.id]: {
                                      ...draft,
                                      tagline: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="e.g., Deep, Resinous & Royal"
                                className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`cat-url-${cat.id}`}
                                className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                              >
                                IMAGE URL
                              </label>
                              <input
                                id={`cat-url-${cat.id}`}
                                type="text"
                                value={isDataUrl ? '' : draft.image}
                                onChange={(e) =>
                                  setCategoryDrafts((prev) => ({
                                    ...prev,
                                    [cat.id]: {
                                      ...draft,
                                      image: e.target.value,
                                    },
                                  }))
                                }
                                placeholder={
                                  isDataUrl
                                    ? 'Uploaded photo ready (or paste URL)'
                                    : SHOP_BANNER_DEFAULT_URL
                                }
                                className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors shadow-sm">
                                <span className="material-symbols-outlined text-[17px]">
                                  upload_file
                                </span>
                                <span>Upload Photo</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    void handleCategoryImageUpload(cat.id, e)
                                  }
                                  className="hidden"
                                />
                              </label>

                              <button
                                type="button"
                                onClick={() => handleResetSingleCategory(cat)}
                                className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                              >
                                Reset Default
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCancelEditCategory(cat)}
                                className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#F6F4F0] text-[#5A5D64] hover:text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                disabled={isSaving || isUploading}
                                onClick={() =>
                                  void handleSaveInlineCategory(cat.id)
                                }
                                className="px-3.5 py-2 rounded-xl bg-[#0D0F12] hover:bg-[#161920] disabled:opacity-60 text-[#F6F4F0] text-label-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px] text-[#D4AF37]">
                                  {isSaving ? 'hourglass_top' : 'save'}
                                </span>
                                <span>Save</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: CUSTOMER ORDERS */}
        {activeTab === 'orders' && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['All', ...ORDER_STATUSES] as const).map((status) => {
                  const isActive = orderStatusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setOrderStatusFilter(status)}
                      className={`px-3.5 py-1.5 rounded-full font-medium text-label-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0D0F12] text-[#F6F4F0]'
                          : 'bg-[#FFFFFF] border border-[#E5E0D8] text-[#5A5D64] hover:text-[#0D0F12]'
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
              <p className="text-body-sm text-[#5A5D64]">
                Showing{' '}
                <strong className="text-[#0D0F12] tabular-nums">
                  {filteredOrders.length}
                </strong>{' '}
                orders
              </p>
            </div>

            {supabaseStatus &&
              (supabaseStatus.writeMode === 'unconfigured' ||
                (supabaseStatus.supabaseOrdersCount !== null &&
                  supabaseStatus.localOrdersCount >
                    supabaseStatus.supabaseOrdersCount)) && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFBEB] border border-[#F59E0B]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-[13px] text-[#78350F]">
                    <p className="font-semibold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-[#D97706]">
                        cloud_sync
                      </span>
                      <span>
                        {supabaseStatus.writeMode === 'unconfigured'
                          ? 'Supabase database secrets are not configured on the server yet.'
                          : `${supabaseStatus.localOrdersCount - (supabaseStatus.supabaseOrdersCount || 0)} local order(s) not yet synced to Supabase.`}
                      </span>
                    </p>
                    <p className="text-[12px] text-[#92400E]">
                      {supabaseStatus.writeMode === 'unconfigured'
                        ? 'Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SERVICE_ROLE_KEY in AI Studio Settings → Secrets, then click Sync in Store Settings.'
                        : 'Click Sync Now to push your local orders and customers into Supabase.'}
                    </p>
                  </div>
                  {supabaseStatus.writeMode !== 'unconfigured' && onSyncSupabase && (
                    <button
                      type="button"
                      disabled={syncingSupabase}
                      onClick={async () => {
                        setSyncingSupabase(true);
                        try {
                          const res = await onSyncSupabase();
                          setSettingsToast(
                            res?.error
                              ? `Supabase sync warning: ${res.error}`
                              : `Synced ${res?.syncedOrders || 0} orders & ${res?.syncedCustomers || 0} customers to Supabase.`
                          );
                        } finally {
                          setSyncingSupabase(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0D0F12] text-[#F6F4F0] text-[12px] font-semibold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {syncingSupabase ? 'Syncing...' : 'Sync to Supabase'}
                    </button>
                  )}
                </div>
              )}

            {filteredOrders.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-3">
                <span className="material-symbols-outlined text-[40px] text-[#D4AF37]">
                  inbox
                </span>
                <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                  No Customer Orders Yet
                </h3>
                <p className="font-body-sm text-body-sm text-[#5A5D64] max-w-md mx-auto">
                  Orders placed via “Confirm Cash on Delivery Order” or “Order via
                  WhatsApp” on the storefront will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const currentStatus = order.status || 'Pending';
                  const customerWaDigits = toWhatsAppDigits(order.phone);
                  const customerWaText = encodeURIComponent(
                    `Assalam-o-Alaikum ${order.customerName}, thank you for your order ${order.orderId} with ${storeSettings.storeName} (Total: ${formatPKR(
                      order.total
                    )}). Your order status is currently: ${currentStatus}.`
                  );
                  const fin = calculateOrderFinancials(
                    order,
                    products,
                    storeSettings
                  );
                  const draftExpenseStr =
                    expenseDrafts[order.orderId] ?? String(fin.deliveryExpense);
                  const expenseChanged =
                    Number(draftExpenseStr) !== fin.deliveryExpense;
                  const isSavingExpense = savingExpenseOrderId === order.orderId;
                  const profitBadgeLabel =
                    currentStatus === 'Delivered'
                      ? 'Take-Home Profit'
                      : currentStatus === 'Cancelled'
                        ? 'Cancelled'
                        : 'Pending Profit';

                  return (
                    <article
                      key={order.orderId}
                      className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5E0D8]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-headline-sm text-headline-sm font-serif text-[#0D0F12] font-bold">
                              {order.orderId}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border font-label-caps text-[10px] uppercase ${STATUS_BADGE_STYLE[currentStatus]}`}
                            >
                              {currentStatus}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border font-label-caps text-[10px] uppercase ${
                                order.method === 'WhatsApp'
                                  ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                                  : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64]'
                              }`}
                            >
                              {order.method === 'WhatsApp'
                                ? 'WhatsApp Inquiry / Order'
                                : order.method}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#0D0F12] text-[#F6F4F0] font-label-caps text-[11px] font-semibold tabular-nums">
                              Total: {formatPKR(fin.revenue)}
                            </span>
                            {currentStatus !== 'Cancelled' && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full border font-label-caps text-[11px] font-semibold tabular-nums ${
                                  fin.netProfit > 0
                                    ? currentStatus === 'Delivered'
                                      ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                                      : 'bg-amber-50 border-amber-200 text-amber-800'
                                    : fin.netProfit < 0
                                      ? 'bg-red-50 border-red-200 text-red-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-800'
                                }`}
                              >
                                {profitBadgeLabel}:{' '}
                                {fin.netProfit > 0 ? '+' : ''}
                                {formatPKR(fin.netProfit)}
                              </span>
                            )}
                          </div>
                          <p className="text-body-sm text-[#5A5D64]">
                            Placed on {formatDateTime(order.createdAt)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={`https://wa.me/${customerWaDigits}?text=${customerWaText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#15803D] text-white font-medium text-label-sm flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap"
                          >
                            <span className="material-symbols-outlined text-[17px]">
                              chat
                            </span>
                            <span>Message on WhatsApp</span>
                          </a>

                          <div className="flex items-center gap-2">
                            <label
                              htmlFor={`status-${order.orderId}`}
                              className="font-label-caps text-[10px] uppercase text-[#5A5D64]"
                            >
                              Status:
                            </label>
                            <select
                              id={`status-${order.orderId}`}
                              value={currentStatus}
                              onChange={(e) =>
                                onUpdateOrderStatus(
                                  order.orderId,
                                  e.target.value as OrderStatus
                                )
                              }
                              className="px-3 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm font-medium text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] cursor-pointer"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-body-sm">
                        {/* Customer & Shipping Info */}
                        <div className="md:col-span-5 space-y-1.5">
                          <p className="font-label-caps text-[10px] uppercase text-[#B89225] tracking-wider">
                            Customer &amp; Delivery Details
                          </p>
                          <p className="font-semibold text-[#0D0F12]">
                            {order.customerName}
                          </p>
                          <p className="text-[#5A5D64] tabular-nums">
                            Phone / WhatsApp:{' '}
                            <strong className="text-[#0D0F12]">
                              {order.phone}
                            </strong>
                          </p>
                          <p className="text-[#5A5D64]">
                            Zone:{' '}
                            <strong className="text-[#0D0F12]">
                              {order.zone.label}
                            </strong>
                          </p>
                          <p className="text-[#5A5D64]">
                            Address: {order.address}
                          </p>
                        </div>

                        {/* Itemized Perfumes, Cost Snapshot, Delivery Expense & Net Profit */}
                        <div className="md:col-span-7 p-4 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-2.5">
                          <p className="font-label-caps text-[10px] uppercase text-[#B89225] tracking-wider">
                            Itemized Fragrances &amp; Profit Breakdown
                          </p>
                          <div className="space-y-1.5">
                            {order.items.map((item) => {
                              const qty = Math.max(1, Number(item.quantity) || 1);
                              const matchedProd = products.find(
                                (p) => p.id === item.productId
                              );
                              const matchedVar = matchedProd?.variants?.find(
                                (v) => v.ml === item.size
                              );
                              const unitSell =
                                typeof item.sellingPrice === 'number'
                                  ? item.sellingPrice
                                  : item.unitPrice;
                              const defaultPct =
                                storeSettings.defaultProductCostPercent ?? 55;
                              const unitCost =
                                typeof item.costPrice === 'number' &&
                                item.costPrice > 0
                                  ? item.costPrice
                                  : typeof matchedVar?.costPrice === 'number' &&
                                      matchedVar.costPrice > 0
                                    ? matchedVar.costPrice
                                    : Math.max(
                                        0,
                                        Math.round(unitSell * (defaultPct / 100))
                                      );
                              return (
                                <div
                                  key={`${item.productId}-${item.size}`}
                                  className="flex items-start justify-between gap-3 text-[#0D0F12]"
                                >
                                  <div>
                                    <div>
                                      {item.name} ({item.size}) × {qty}
                                    </div>
                                    <div className="text-[11px] text-[#5A5D64] tabular-nums">
                                      COGS: {formatPKR(unitCost)}/bottle · Item Profit:{' '}
                                      <span className="text-[#166534] font-medium">
                                        {formatPKR((unitSell - unitCost) * qty)}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="tabular-nums font-medium shrink-0">
                                    {formatPKR(unitSell * qty)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="pt-2 border-t border-[#E5E0D8] space-y-1.5">
                            <div className="flex justify-between text-[#5A5D64]">
                              <span>Customer Delivery Fee</span>
                              <span className="tabular-nums">
                                {order.deliveryFee === 0
                                  ? 'Free'
                                  : formatPKR(order.deliveryFee)}
                              </span>
                            </div>

                            <div className="flex justify-between text-[#5A5D64]">
                              <span>Product Cost (COGS)</span>
                              <span className="tabular-nums text-[#0D0F12] font-medium">
                                -{formatPKR(fin.itemsCost)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 py-1">
                              <label
                                htmlFor={`expense-${order.orderId}`}
                                className="text-[#5A5D64] flex items-center gap-1.5"
                              >
                                <span>Delivery Expense (Courier Cost)</span>
                              </label>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[12px] text-[#5A5D64]">
                                  Rs.
                                </span>
                                <input
                                  id={`expense-${order.orderId}`}
                                  type="number"
                                  min={0}
                                  step={10}
                                  value={draftExpenseStr}
                                  onChange={(e) =>
                                    setExpenseDrafts((prev) => ({
                                      ...prev,
                                      [order.orderId]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveOrderExpense(order.orderId);
                                    }
                                  }}
                                  className="w-24 px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E5E0D8] text-body-sm text-[#0D0F12] tabular-nums text-right focus:outline-none focus:border-[#D4AF37]"
                                />
                                <button
                                  type="button"
                                  disabled={!expenseChanged || isSavingExpense}
                                  onClick={() =>
                                    void handleSaveOrderExpense(order.orderId)
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                    expenseChanged
                                      ? 'bg-[#0D0F12] hover:bg-[#161920] text-[#D4AF37]'
                                      : 'bg-[#EAE6DF] text-[#5A5D64] cursor-default opacity-70'
                                  }`}
                                >
                                  {isSavingExpense ? '...' : 'Save'}
                                </button>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-[11px] uppercase tracking-wider text-[#5A5D64] block">
                                  Order Total
                                </span>
                                <span className="font-serif text-[18px] font-bold text-[#0D0F12] tabular-nums">
                                  {formatPKR(fin.revenue)}
                                </span>
                              </div>

                              <div className="text-right">
                                <span className="text-[11px] uppercase tracking-wider text-[#166534] font-semibold block">
                                  {profitBadgeLabel} ({fin.marginPercent}%)
                                </span>
                                <span
                                  className={`font-serif text-[19px] font-bold tabular-nums ${
                                    fin.netProfit > 0
                                      ? 'text-[#166534]'
                                      : fin.netProfit < 0
                                        ? 'text-[#B91C1C]'
                                        : 'text-[#0D0F12]'
                                  }`}
                                >
                                  {fin.netProfit > 0 ? '+' : ''}
                                  {formatPKR(fin.netProfit)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2.2: REGISTERED CUSTOMERS DIRECTORY */}
        {activeTab === 'customers' && (
          <section className="space-y-6">
            {/* Customer Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              <div className="p-5 rounded-2xl bg-[#0D0F12] text-[#F6F4F0] border border-white/10 shadow-sm flex items-start justify-between gap-3">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#D4AF37]">
                    Total Registered Customers
                  </span>
                  <p className="font-serif text-[30px] font-semibold text-white tabular-nums mt-1">
                    {customerStats.total}
                  </p>
                  <p className="font-body-sm text-[12px] text-[#B4B7BE] mt-1">
                    Verified storefront accounts
                  </p>
                </div>
                <span className="w-10 h-10 rounded-xl bg-white/[0.08] border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <span className="material-symbols-outlined text-[21px]">
                    group
                  </span>
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm flex items-start justify-between gap-3">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#5A5D64]">
                    Swat vs. Nationwide
                  </span>
                  <p className="font-serif text-[26px] font-semibold text-[#0D0F12] tabular-nums mt-1">
                    {customerStats.swatLocal}{' '}
                    <span className="text-[14px] font-sans font-normal text-[#5A5D64]">
                      Swat
                    </span>{' '}
                    · {customerStats.nationwide}{' '}
                    <span className="text-[14px] font-sans font-normal text-[#5A5D64]">
                      Nationwide
                    </span>
                  </p>
                  <p className="font-body-sm text-[12px] text-[#5A5D64] mt-1">
                    Customer distribution by region
                  </p>
                </div>
                <span className="w-10 h-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] flex items-center justify-center text-[#B89225] shrink-0">
                  <span className="material-symbols-outlined text-[21px]">
                    public
                  </span>
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm flex items-start justify-between gap-3">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#5A5D64]">
                    Repeat Buyers
                  </span>
                  <p className="font-serif text-[30px] font-semibold text-[#166534] tabular-nums mt-1">
                    {customerStats.repeatBuyers}
                  </p>
                  <p className="font-body-sm text-[12px] text-[#5A5D64] mt-1">
                    Customers with 2+ orders placed
                  </p>
                </div>
                <span className="w-10 h-10 rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] flex items-center justify-center text-[#166534] shrink-0">
                  <span className="material-symbols-outlined text-[21px]">
                    loyalty
                  </span>
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm flex items-start justify-between gap-3">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#5A5D64]">
                    Customer Lifetime Spend
                  </span>
                  <p className="font-serif text-[26px] font-semibold text-[#0D0F12] tabular-nums mt-1">
                    {formatPKR(customerStats.totalSpent)}
                  </p>
                  <p className="font-body-sm text-[12px] text-[#5A5D64] mt-1">
                    Combined order value
                  </p>
                </div>
                <span className="w-10 h-10 rounded-xl bg-[#F5E7BC]/60 border border-[#D4AF37]/40 flex items-center justify-center text-[#6B5210] shrink-0">
                  <span className="material-symbols-outlined text-[21px]">
                    payments
                  </span>
                </span>
              </div>
            </div>

            {/* Search & Export Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative w-full md:w-96">
                <span className="material-symbols-outlined text-[20px] text-[#5A5D64] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customers by name, WhatsApp phone, email, or city..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <p className="text-body-sm text-[#5A5D64]">
                  Showing{' '}
                  <strong className="text-[#0D0F12] tabular-nums">
                    {filteredCustomers.length}
                  </strong>{' '}
                  {filteredCustomers.length === 1 ? 'customer' : 'customers'}
                </p>
                <button
                  type="button"
                  disabled={filteredCustomers.length === 0}
                  onClick={handleDownloadCustomersCsv}
                  className="px-4 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] disabled:opacity-50 text-[#F6F4F0] font-semibold text-body-sm flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                    download
                  </span>
                  <span>Export Customers (CSV)</span>
                </button>
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-3">
                <span className="material-symbols-outlined text-[40px] text-[#D4AF37]">
                  group
                </span>
                <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                  {customers.length === 0
                    ? 'No Registered Customers Yet'
                    : 'No Matching Customers Found'}
                </h3>
                <p className="font-body-sm text-body-sm text-[#5A5D64] max-w-md mx-auto">
                  {customers.length === 0
                    ? 'Customers who sign up or sign in when adding fragrances to cart or placing orders will appear here automatically.'
                    : 'Try clearing or adjusting your search query.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Customer Table */}
                <div className="hidden lg:block rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F6F4F0] border-b border-[#E5E0D8] font-label-caps text-label-caps uppercase text-[#5A5D64]">
                        <th className="py-3.5 px-5">Customer</th>
                        <th className="py-3.5 px-4">Phone / WhatsApp</th>
                        <th className="py-3.5 px-4">Email</th>
                        <th className="py-3.5 px-4">City &amp; Address</th>
                        <th className="py-3.5 px-4">Registered</th>
                        <th className="py-3.5 px-4 text-center">Orders</th>
                        <th className="py-3.5 px-5 text-right">Total Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]/80 text-body-sm">
                      {filteredCustomers.map((customer) => {
                        const waDigits = toWhatsAppDigits(customer.phone);
                        const waGreeting = encodeURIComponent(
                          `Assalam-o-Alaikum ${customer.fullName}! Thank you for shopping with ${storeSettings.storeName}.`
                        );
                        const localSwat = isSwatCity(customer.city);
                        return (
                          <tr
                            key={customer.id}
                            className="hover:bg-[#F6F4F0]/60 transition-colors"
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#0D0F12] text-[#D4AF37] font-serif font-bold text-[15px] flex items-center justify-center shrink-0 border border-[#D4AF37]/40">
                                  {customer.fullName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#0D0F12] truncate">
                                    {customer.fullName}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                                        localSwat
                                          ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                                          : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64]'
                                      }`}
                                    >
                                      {localSwat ? 'Swat Local' : 'Nationwide'}
                                    </span>
                                    {customer.totalOrders >= 2 && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#F5E7BC]/80 border border-[#D4AF37]/40 text-[#6B5210] text-[10px] font-semibold uppercase tracking-wider">
                                        Repeat Buyer
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="tabular-nums font-medium text-[#0D0F12]">
                                  {customer.phone}
                                </span>
                                <a
                                  href={`https://wa.me/${waDigits}?text=${waGreeting}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Message ${customer.fullName} on WhatsApp`}
                                  aria-label={`Message ${customer.fullName} on WhatsApp`}
                                  className="w-7 h-7 rounded-lg bg-[#DCFCE7] hover:bg-[#166534] text-[#166534] hover:text-white border border-[#BBF7D0] flex items-center justify-center transition-colors shrink-0"
                                >
                                  <WhatsAppIcon className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-[#5A5D64] break-all">
                              {customer.email}
                            </td>

                            <td className="py-3.5 px-4 max-w-[260px]">
                              <p className="font-medium text-[#0D0F12]">
                                {customer.city}
                              </p>
                              <p className="text-[12px] text-[#5A5D64] line-clamp-2">
                                {customer.address}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 text-[12px] text-[#5A5D64] whitespace-nowrap">
                              {formatDateTime(customer.registeredAt)}
                            </td>

                            <td className="py-3.5 px-4 text-center">
                              <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full bg-[#F6F4F0] border border-[#E5E0D8] font-semibold text-[#0D0F12] tabular-nums">
                                {customer.totalOrders}
                              </span>
                            </td>

                            <td className="py-3.5 px-5 text-right font-serif font-bold text-[16px] text-[#0D0F12] tabular-nums">
                              {formatPKR(customer.totalSpent)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Customer Cards */}
                <div className="lg:hidden space-y-3.5">
                  {filteredCustomers.map((customer) => {
                    const waDigits = toWhatsAppDigits(customer.phone);
                    const waGreeting = encodeURIComponent(
                      `Assalam-o-Alaikum ${customer.fullName}! Thank you for shopping with ${storeSettings.storeName}.`
                    );
                    const localSwat = isSwatCity(customer.city);
                    return (
                      <article
                        key={customer.id}
                        className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#0D0F12] text-[#D4AF37] font-serif font-bold text-[16px] flex items-center justify-center shrink-0 border border-[#D4AF37]/40">
                              {customer.fullName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-semibold text-[16px] text-[#0D0F12] truncate">
                                {customer.fullName}
                              </h3>
                              <p className="text-[12px] text-[#5A5D64] truncate">
                                {customer.email}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 ${
                              localSwat
                                ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                                : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64]'
                            }`}
                          >
                            {localSwat ? 'Swat Local' : 'Nationwide'}
                          </span>
                        </div>

                        <div className="text-[13px] text-[#5A5D64] space-y-1">
                          <p>
                            <strong className="text-[#0D0F12]">City:</strong>{' '}
                            {customer.city} — {customer.address}
                          </p>
                          <p>
                            <strong className="text-[#0D0F12]">
                              Registered:
                            </strong>{' '}
                            {formatDateTime(customer.registeredAt)}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3 text-[13px]">
                            <span>
                              Orders:{' '}
                              <strong className="text-[#0D0F12] tabular-nums">
                                {customer.totalOrders}
                              </strong>
                            </span>
                            <span>
                              Spent:{' '}
                              <strong className="text-[#0D0F12] tabular-nums">
                                {formatPKR(customer.totalSpent)}
                              </strong>
                            </span>
                          </div>

                          <a
                            href={`https://wa.me/${waDigits}?text=${waGreeting}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#15803D] text-white text-[12px] font-semibold"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                            <span>{customer.phone}</span>
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2.5: STREAMLINED WEBSITE IMAGES MANAGER */}
        {activeTab === 'images' && (
          <section className="space-y-6">
            <form onSubmit={handleSaveWebsiteImagesSubmit} className="space-y-6">
              <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
                    Visual Storefront Control
                  </span>
                  <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12] mt-1">
                    Website Images &amp; Content
                  </h2>
                  <p className="font-body-sm text-body-sm text-[#5A5D64] mt-1">
                    Update your Brand Logo, Home Hero Banner, Our Story section, Category cards, and Patrons section.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleResetAllWebsiteImages}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#F6F4F0] text-[#0D0F12] font-medium text-body-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      restart_alt
                    </span>
                    <span>Reset Defaults</span>
                  </button>

                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center gap-2 shadow-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                      save
                    </span>
                    <span>Save Website Images</span>
                  </button>
                </div>
              </div>

              {slotUploadError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-body-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                  <span>{slotUploadError}</span>
                </div>
              )}

              {/* Core Image Slots Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {WEBSITE_IMAGE_SLOTS.map((slot) => {
                  const currentValue = imagesDraft[slot.key] || slot.defaultUrl;
                  const isDataUrl = currentValue.startsWith('data:');
                  const isBusy = uploadingSlotKey === slot.key;

                  return (
                    <article
                      key={slot.key}
                      className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col sm:flex-row gap-5 items-start"
                    >
                      <div className="w-full sm:w-32 shrink-0">
                        <div
                          className={`w-full ${slot.aspectClass} rounded-xl overflow-hidden border border-[#E5E0D8] ${
                            slot.isLogo ? 'bg-[#09090B] p-1.5' : 'bg-[#F6F4F0]'
                          } relative flex items-center justify-center`}
                        >
                          <ResilientImage
                            src={currentValue}
                            alt={slot.title}
                            fallbackTitle={slot.title}
                            className={`w-full h-full ${
                              slot.isLogo
                                ? 'object-contain rounded-lg'
                                : 'object-cover'
                            }`}
                          />
                          {isBusy && (
                            <div className="absolute inset-0 bg-[#09090B]/80 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                              Optimizing...
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 w-full space-y-3">
                        <div>
                          <h3 className="font-serif text-[20px] font-semibold text-[#0D0F12] leading-snug">
                            {slot.title}
                          </h3>
                          <p className="text-body-sm text-[#5A5D64] mt-0.5">
                            {slot.subtitle}
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor={`img-slot-${slot.key}`}
                            className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                          >
                            Image URL
                          </label>
                          <input
                            id={`img-slot-${slot.key}`}
                            type="text"
                            value={isDataUrl ? '' : currentValue}
                            onChange={(e) =>
                              setImagesDraft((prev) => ({
                                ...prev,
                                [slot.key]: e.target.value,
                              }))
                            }
                            placeholder={
                              isDataUrl
                                ? 'Uploaded photo ready (or paste URL)'
                                : slot.defaultUrl
                            }
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                          />
                        </div>

                        {slot.key === 'brandLogoUrl' && (
                          <>
                            <div>
                              <label
                                htmlFor="brand-name-input"
                                className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                              >
                                BRAND NAME
                              </label>
                              <input
                                id="brand-name-input"
                                type="text"
                                value={imagesDraft.brandName}
                                onChange={(e) =>
                                  setImagesDraft((prev) => ({
                                    ...prev,
                                    brandName: e.target.value,
                                  }))
                                }
                                placeholder={DEFAULT_STORE_SETTINGS.storeName}
                                className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="brand-tagline-input"
                                className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                              >
                                BRAND TAGLINE
                              </label>
                              <input
                                id="brand-tagline-input"
                                type="text"
                                value={imagesDraft.brandTagline}
                                onChange={(e) =>
                                  setImagesDraft((prev) => ({
                                    ...prev,
                                    brandTagline: e.target.value,
                                  }))
                                }
                                placeholder={DEFAULT_STORE_SETTINGS.brandTagline}
                                className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                              />
                            </div>
                          </>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors shadow-sm">
                            <span className="material-symbols-outlined text-[17px]">
                              upload_file
                            </span>
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                void handleWebsiteImageUpload(slot, e)
                              }
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              setImagesDraft((prev) => ({
                                ...prev,
                                [slot.key]: slot.defaultUrl,
                                ...(slot.key === 'brandLogoUrl'
                                  ? {
                                      brandName:
                                        DEFAULT_STORE_SETTINGS.storeName,
                                      brandTagline:
                                        DEFAULT_STORE_SETTINGS.brandTagline,
                                    }
                                  : {}),
                              }))
                            }
                            className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                          >
                            Reset Default
                          </button>

                          {isDataUrl && (
                            <span className="text-[11px] font-medium text-[#166534]">
                              Ready
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Dynamic Our Story Section Editor Card (Authenticated Admin Only) */}
              {Boolean(adminToken && adminUsername) && (() => {
                const storyDraft = imagesDraft.ourStory || DEFAULT_OUR_STORY;
                const storyImg =
                  storyDraft.imageUrl ||
                  imagesDraft.aboutStoryUrl ||
                  STORY_IMAGE_URL;
                const isStoryDataUrl = storyImg.startsWith('data:');
                const isStoryUploading = uploadingSlotKey === 'our-story';

                return (
                  <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                      <div>
                        <span className="font-label-caps text-[10px] uppercase tracking-[0.2em] text-[#B89225]">
                          Home Page &amp; Our Story Page (Admin-Only Editor)
                        </span>
                        <h3 className="font-serif text-[22px] font-semibold text-[#0D0F12] mt-0.5">
                          Our Story Section Editor
                        </h3>
                        <p className="text-body-sm text-[#5A5D64]">
                          Customize the read-only story presentation shown to customers on the Home Page and Our Story page.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-4 space-y-3">
                        <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F6F4F0] relative flex items-center justify-center">
                          <ResilientImage
                            src={storyImg}
                            alt={
                              storyDraft.heading ||
                              'AKZ Perfumes Our Story Preview'
                            }
                            fallbackTitle={storyDraft.heading || 'Our Story'}
                            className="w-full h-full object-cover"
                          />
                          {isStoryUploading && (
                            <div className="absolute inset-0 bg-[#09090B]/80 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                              Optimizing...
                            </div>
                          )}
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-1.5">
                          <p className="font-label-caps text-[10px] uppercase tracking-[0.18em] text-[#B89225]">
                            {storyDraft.eyebrow || DEFAULT_OUR_STORY.eyebrow}
                          </p>
                          <p className="font-serif text-[17px] font-semibold text-[#0D0F12] leading-snug">
                            {storyDraft.heading || DEFAULT_OUR_STORY.heading}
                          </p>
                          {storyDraft.quote?.trim() && (
                            <p className="font-serif italic text-[13px] text-[#5A5D64] border-l-2 border-[#D4AF37] pl-2.5">
                              &ldquo;{storyDraft.quote.trim()}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-8 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="our-story-eyebrow"
                              className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                            >
                              SECTION LABEL
                            </label>
                            <input
                              id="our-story-eyebrow"
                              type="text"
                              value={storyDraft.eyebrow}
                              onChange={(e) =>
                                updateOurStoryDraft('eyebrow', e.target.value)
                              }
                              placeholder={DEFAULT_OUR_STORY.eyebrow}
                              className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="our-story-heading"
                              className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                            >
                              MAIN HEADING
                            </label>
                            <input
                              id="our-story-heading"
                              type="text"
                              value={storyDraft.heading}
                              onChange={(e) =>
                                updateOurStoryDraft('heading', e.target.value)
                              }
                              placeholder={DEFAULT_OUR_STORY.heading}
                              className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="our-story-p1"
                            className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                          >
                            STORY PARAGRAPH 1
                          </label>
                          <textarea
                            id="our-story-p1"
                            rows={3}
                            value={storyDraft.paragraph1}
                            onChange={(e) =>
                              updateOurStoryDraft('paragraph1', e.target.value)
                            }
                            placeholder={DEFAULT_OUR_STORY.paragraph1}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-y leading-relaxed"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="our-story-p2"
                            className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                          >
                            STORY PARAGRAPH 2
                          </label>
                          <textarea
                            id="our-story-p2"
                            rows={3}
                            value={storyDraft.paragraph2}
                            onChange={(e) =>
                              updateOurStoryDraft('paragraph2', e.target.value)
                            }
                            placeholder={DEFAULT_OUR_STORY.paragraph2}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-y leading-relaxed"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="our-story-quote"
                            className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                          >
                            BRAND MOTTO / QUOTE (OPTIONAL)
                          </label>
                          <input
                            id="our-story-quote"
                            type="text"
                            value={storyDraft.quote}
                            onChange={(e) =>
                              updateOurStoryDraft('quote', e.target.value)
                            }
                            placeholder={DEFAULT_OUR_STORY.quote}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="our-story-image-url"
                            className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                          >
                            STORY IMAGE URL
                          </label>
                          <input
                            id="our-story-image-url"
                            type="text"
                            value={isStoryDataUrl ? '' : storyImg}
                            onChange={(e) =>
                              updateOurStoryDraft('imageUrl', e.target.value)
                            }
                            placeholder={
                              isStoryDataUrl
                                ? 'Uploaded photo ready (or paste URL)'
                                : STORY_IMAGE_URL
                            }
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors shadow-sm">
                            <span className="material-symbols-outlined text-[17px]">
                              upload_file
                            </span>
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                void handleOurStoryImageUpload(e)
                              }
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={handleResetOurStory}
                            className="px-3.5 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                          >
                            Reset Default
                          </button>

                          <button
                            type="button"
                            disabled={isStoryUploading}
                            onClick={handleSaveOurStory}
                            className="px-4 py-2 rounded-xl bg-[#0D0F12] hover:bg-[#161920] disabled:opacity-60 text-[#F6F4F0] text-label-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                          >
                            <span className="material-symbols-outlined text-[16px] text-[#D4AF37]">
                              save
                            </span>
                            <span>Save</span>
                          </button>

                          {isStoryDataUrl && (
                            <span className="text-[11px] font-medium text-[#166534]">
                              Uploaded photo ready
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Dynamic Category Cards Section (Editable Name, Subtitle, Image, Delete & + Add New Category) */}
              <div className="space-y-4">
                <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <span className="font-label-caps text-[10px] uppercase tracking-[0.2em] text-[#B89225]">
                      Homepage &amp; Shop Collections
                    </span>
                    <h3 className="font-serif text-[22px] font-semibold text-[#0D0F12] mt-0.5">
                      Category Cards ({categories.length})
                    </h3>
                    <p className="text-body-sm text-[#5A5D64]">
                      Edit category names, subtitles, and card images—or add new categories synced across the storefront and perfume editor.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {!confirmResetCategories ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetCategories(true)}
                        className="px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[17px]">
                          restart_alt
                        </span>
                        <span>Reset Defaults</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                        <span className="text-body-sm text-red-800 font-medium">
                          Restore 4 defaults?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void onResetCategories();
                            setConfirmResetCategories(false);
                            setSettingsToast('Default categories restored');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetCategories(false)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(null);
                        setCategoryError(null);
                        setCategoryModalOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        add_circle
                      </span>
                      <span>+ Add New Category</span>
                    </button>
                  </div>
                </div>

                {categoryError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-body-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">
                      error
                    </span>
                    <span>{categoryError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {categories.map((cat) => {
                    const isEditing = Boolean(editingCategoryIds[cat.id]);
                    const draft = isEditing
                      ? categoryDrafts[cat.id] || cat
                      : cat;
                    const currentImg = draft.image || SHOP_BANNER_DEFAULT_URL;
                    const isDataUrl = currentImg.startsWith('data:');
                    const isUploading = uploadingCategoryId === cat.id;
                    const isSaving = savingCategoryId === cat.id;
                    const assignedCount = products.filter(
                      (p) => p.category === cat.name
                    ).length;
                    const hasUnsavedChanges =
                      isEditing &&
                      (draft.name !== cat.name ||
                        draft.tagline !== cat.tagline ||
                        draft.image !== cat.image);

                    return (
                      <article
                        key={cat.id}
                        className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col sm:flex-row gap-5 items-start"
                      >
                        <div className="w-full sm:w-32 shrink-0 space-y-2">
                          <div className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F6F4F0] relative flex items-center justify-center">
                            <ResilientImage
                              src={currentImg}
                              alt={draft.name || cat.name}
                              fallbackTitle={draft.name || cat.name}
                              className="w-full h-full object-cover"
                            />
                            {isUploading && (
                              <div className="absolute inset-0 bg-[#09090B]/80 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                                Optimizing...
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-center">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F6F4F0] border border-[#E5E0D8] font-label-caps text-[10px] text-[#5A5D64]">
                              {assignedCount}{' '}
                              {assignedCount === 1 ? 'perfume' : 'perfumes'}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 w-full space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex items-center gap-2">
                              <h4 className="font-serif text-[20px] font-semibold text-[#0D0F12] leading-snug truncate">
                                {draft.name || cat.name}
                              </h4>
                              {hasUnsavedChanges && (
                                <span className="text-[10px] font-label-caps uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                                  Unsaved
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => handleStartEditCategory(cat)}
                                  aria-label={`Edit ${cat.name}`}
                                  className="h-8 px-2.5 rounded-lg border border-[#E5E0D8] bg-[#F6F4F0] hover:border-[#0D0F12] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    edit
                                  </span>
                                  <span>Edit</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteCategoryId(
                                    confirmDeleteCategoryId === cat.id
                                      ? null
                                      : cat.id
                                  )
                                }
                                title="Delete Category"
                                aria-label={`Delete ${cat.name}`}
                                className="w-8 h-8 rounded-lg border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-red-50 hover:border-red-200 text-[#5A5D64] hover:text-[#B91C1C] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[17px]">
                                  delete
                                </span>
                              </button>
                            </div>
                          </div>

                          {confirmDeleteCategoryId === cat.id && (
                            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200">
                              <span className="text-[12px] text-[#B91C1C] font-medium flex-1">
                                {assignedCount > 0
                                  ? `${assignedCount} perfume(s) are currently assigned to this category. Delete anyway?`
                                  : `Delete "${cat.name}" category?`}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteCategory(cat.id);
                                  setConfirmDeleteCategoryId(null);
                                  setSettingsToast(
                                    `Category "${cat.name}" deleted`
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCategoryId(null)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}

                          {!isEditing ? (
                            <div className="space-y-2 pt-0.5">
                              <p className="text-body-sm text-[#5A5D64] leading-relaxed">
                                {cat.tagline || 'Signature Fragrance Collection'}
                              </p>
                            </div>
                          ) : (
                            <>
                              <div>
                                <label
                                  htmlFor={`img-cat-name-${cat.id}`}
                                  className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                                >
                                  CATEGORY NAME
                                </label>
                                <input
                                  id={`img-cat-name-${cat.id}`}
                                  type="text"
                                  value={draft.name}
                                  onChange={(e) =>
                                    setCategoryDrafts((prev) => ({
                                      ...prev,
                                      [cat.id]: {
                                        ...draft,
                                        name: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="e.g., Oriental & Oud"
                                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor={`img-cat-tagline-${cat.id}`}
                                  className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                                >
                                  CATEGORY SUBTITLE / DESCRIPTION
                                </label>
                                <input
                                  id={`img-cat-tagline-${cat.id}`}
                                  type="text"
                                  value={draft.tagline}
                                  onChange={(e) =>
                                    setCategoryDrafts((prev) => ({
                                      ...prev,
                                      [cat.id]: {
                                        ...draft,
                                        tagline: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="e.g., Deep, Resinous & Royal"
                                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor={`img-cat-url-${cat.id}`}
                                  className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                                >
                                  IMAGE URL
                                </label>
                                <input
                                  id={`img-cat-url-${cat.id}`}
                                  type="text"
                                  value={isDataUrl ? '' : draft.image}
                                  onChange={(e) =>
                                    setCategoryDrafts((prev) => ({
                                      ...prev,
                                      [cat.id]: {
                                        ...draft,
                                        image: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder={
                                    isDataUrl
                                      ? 'Uploaded photo ready (or paste URL)'
                                      : SHOP_BANNER_DEFAULT_URL
                                  }
                                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors shadow-sm">
                                  <span className="material-symbols-outlined text-[17px]">
                                    upload_file
                                  </span>
                                  <span>Upload Photo</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                      void handleCategoryImageUpload(cat.id, e)
                                    }
                                    className="hidden"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => handleResetSingleCategory(cat)}
                                  className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                                >
                                  Reset Default
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCancelEditCategory(cat)}
                                  className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#F6F4F0] text-[#5A5D64] hover:text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>

                                <button
                                  type="button"
                                  disabled={isSaving || isUploading}
                                  onClick={() =>
                                    void handleSaveInlineCategory(cat.id)
                                  }
                                  className="px-3.5 py-2 rounded-xl bg-[#0D0F12] hover:bg-[#161920] disabled:opacity-60 text-[#F6F4F0] text-label-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[16px] text-[#D4AF37]">
                                    {isSaving ? 'hourglass_top' : 'save'}
                                  </span>
                                  <span>Save</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* Patrons Section Image & Headings */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                  <div>
                    <h3 className="font-serif text-[22px] font-semibold text-[#0D0F12]">
                      Patrons Section
                    </h3>
                    <p className="text-body-sm text-[#5A5D64]">
                      Customize the Patrons testimonials heading and optional background photo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setImagesDraft((prev) => ({
                        ...prev,
                        patronsEyebrow: DEFAULT_PATRONS_EYEBROW,
                        patronsHeading: DEFAULT_PATRONS_HEADING,
                        patronsBgImageUrl: '',
                      }))
                    }
                    className="px-3.5 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
                  >
                    Reset Default
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4">
                    <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#E5E0D8] bg-[#F6F4F0] flex flex-col items-center justify-center p-4 text-center">
                      {imagesDraft.patronsBgImageUrl?.trim() && (
                        <>
                          <img
                            src={imagesDraft.patronsBgImageUrl.trim()}
                            alt="Patrons Section Preview"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-[#F6F4F0]/85"
                          />
                        </>
                      )}
                      {uploadingSlotKey === 'patrons-bg' && (
                        <div className="absolute inset-0 z-20 bg-[#09090B]/80 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                          Optimizing...
                        </div>
                      )}
                      <div className="relative z-10 space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#AA7C11]">
                          {imagesDraft.patronsEyebrow?.trim() ||
                            DEFAULT_PATRONS_EYEBROW}
                        </p>
                        <p className="font-serif text-[20px] font-semibold text-[#09090B] leading-tight">
                          {imagesDraft.patronsHeading?.trim() ||
                            DEFAULT_PATRONS_HEADING}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="patrons-eyebrow-input"
                          className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                        >
                          Section Subtitle
                        </label>
                        <input
                          id="patrons-eyebrow-input"
                          type="text"
                          value={imagesDraft.patronsEyebrow ?? ''}
                          onChange={(e) =>
                            setImagesDraft((prev) => ({
                              ...prev,
                              patronsEyebrow: e.target.value,
                            }))
                          }
                          placeholder={DEFAULT_PATRONS_EYEBROW}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="patrons-heading-input"
                          className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                        >
                          Section Heading
                        </label>
                        <input
                          id="patrons-heading-input"
                          type="text"
                          value={imagesDraft.patronsHeading ?? ''}
                          onChange={(e) =>
                            setImagesDraft((prev) => ({
                              ...prev,
                              patronsHeading: e.target.value,
                            }))
                          }
                          placeholder={DEFAULT_PATRONS_HEADING}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="patrons-bg-url"
                        className="block font-label-caps text-[10px] uppercase text-[#0D0F12] mb-1"
                      >
                        Patrons Section Image URL (Optional)
                      </label>
                      <input
                        id="patrons-bg-url"
                        type="text"
                        value={
                          imagesDraft.patronsBgImageUrl?.startsWith('data:')
                            ? ''
                            : imagesDraft.patronsBgImageUrl || ''
                        }
                        onChange={(e) =>
                          setImagesDraft((prev) => ({
                            ...prev,
                            patronsBgImageUrl: e.target.value,
                          }))
                        }
                        placeholder={
                          imagesDraft.patronsBgImageUrl?.startsWith('data:')
                            ? 'Uploaded photo ready (or paste URL)'
                            : 'https://... or upload a photo below'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors shadow-sm">
                        <span className="material-symbols-outlined text-[17px]">
                          upload_file
                        </span>
                        <span>Upload Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handlePatronsBgUpload(e)}
                          className="hidden"
                        />
                      </label>

                      {imagesDraft.patronsBgImageUrl?.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setImagesDraft((prev) => ({
                              ...prev,
                              patronsBgImageUrl: '',
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                        >
                          Clear Photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-7 py-3.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                    save
                  </span>
                  <span>Save Website Images</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 2.6: STREAMLINED BRAND REVIEWS MANAGER */}
        {activeTab === 'reviews' && (
          <section className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
                  Patrons Testimonials
                </span>
                <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12] mt-1">
                  Brand Reviews
                </h2>
                <p className="font-body-sm text-body-sm text-[#5A5D64] mt-1">
                  Manage customer reviews displayed on the Home Page and Our Story page ({reviews.filter((r) => r.visible).length} of {reviews.length} visible).
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingReview(null);
                  setReviewModalOpen(true);
                }}
                className="px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm uppercase tracking-[0.12em] flex items-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[19px]">
                  add
                </span>
                <span>+ Add Review</span>
              </button>
            </div>

            {reviews.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-3">
                <span className="material-symbols-outlined text-[42px] text-[#D4AF37]">
                  rate_review
                </span>
                <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                  No Brand Reviews Yet
                </h3>
                <p className="font-body-sm text-body-sm text-[#5A5D64] max-w-md mx-auto">
                  Click “+ Add Review” to publish your first customer testimonial.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className={`p-6 rounded-2xl border shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col justify-between gap-5 transition-colors ${
                      review.visible
                        ? 'bg-[#FFFFFF] border-[#E5E0D8]'
                        : 'bg-[#F6F4F0]/75 border-[#E5E0D8] opacity-85'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[#D4AF37]">
                          {Array.from({ length: 5 }).map((_, idx) => {
                            const filled = idx < review.rating;
                            return (
                              <span
                                key={idx}
                                className={`material-symbols-outlined text-[18px] ${
                                  filled ? 'text-[#D4AF37]' : 'text-[#D5D1C8]'
                                }`}
                                style={{
                                  fontVariationSettings: filled
                                    ? "'FILL' 1"
                                    : "'FILL' 0",
                                }}
                              >
                                star
                              </span>
                            );
                          })}
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full border font-label-caps text-[10px] uppercase font-semibold ${
                            review.visible
                              ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                              : 'bg-slate-100 border-slate-300 text-[#5A5D64]'
                          }`}
                        >
                          {review.visible ? 'Visible' : 'Hidden'}
                        </span>
                      </div>

                      <p className="font-serif text-[18px] text-[#0D0F12] italic leading-relaxed">
                        “{review.quote}”
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-body-sm text-[#0D0F12] truncate">
                          {review.customerName}
                        </p>
                        <p className="text-[12px] text-[#5A5D64] truncate">
                          {review.location}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleReviewVisibility(review.id)}
                          className={`px-3 py-1.5 rounded-lg border font-medium text-label-sm flex items-center gap-1 transition-colors cursor-pointer ${
                            review.visible
                              ? 'border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12]'
                              : 'border-[#BBF7D0] bg-[#DCFCE7] hover:bg-[#BBF7D0]/70 text-[#166534]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {review.visible ? 'visibility_off' : 'visibility'}
                          </span>
                          <span>{review.visible ? 'Hide' : 'Show'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingReview(review);
                            setReviewModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E0D8] hover:border-[#0D0F12] text-[#0D0F12] font-medium text-label-sm flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            edit
                          </span>
                          <span>Edit</span>
                        </button>

                        {confirmDeleteReviewId === review.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteReview(review.id);
                                setConfirmDeleteReviewId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReviewId(null)}
                              className="px-2 py-1.5 rounded-lg bg-[#F6F4F0] border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReviewId(review.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-medium text-label-sm flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              delete
                            </span>
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: SECURITY LOGS */}
        {activeTab === 'security' && showSecurityLogs && (
          <section className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                    Admin Security &amp; Intrusion Logs
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-label-caps text-[10px] uppercase tracking-wider font-semibold ${
                      emailDeliveryConfigured
                        ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[13px]">
                      {emailDeliveryConfigured ? 'mark_email_read' : 'mail_lock'}
                    </span>
                    <span>
                      {emailDeliveryConfigured
                        ? `Live Alerts via ${emailProvider === 'resend' ? 'Resend' : 'EmailJS'}`
                        : 'Configure Email Secrets for Live Delivery'}
                    </span>
                  </span>
                </div>
                <p className="text-body-sm text-[#5A5D64]">
                  Every failed login attempt triggers an automated alert email to{' '}
                  <strong className="text-[#0D0F12]">{adminUsername}</strong> and
                  is recorded here with Pakistan Standard Time (PKT) and device
                  details.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={logsBusy}
                  onClick={async () => {
                    setLogsBusy(true);
                    try {
                      await onRefreshSecurityLogs();
                      setSettingsToast('Security logs refreshed');
                    } finally {
                      setLogsBusy(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] font-medium text-label-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    refresh
                  </span>
                  <span>Refresh</span>
                </button>

                {securityLogs.length > 0 &&
                  (!confirmClearLogs ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(true)}
                      className="px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 font-medium text-label-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        delete_sweep
                      </span>
                      <span>Clear Logs</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                      <span className="text-label-sm text-red-800 font-medium">
                        Clear all?
                      </span>
                      <button
                        type="button"
                        disabled={logsBusy}
                        onClick={async () => {
                          setLogsBusy(true);
                          try {
                            await onClearSecurityLogs();
                            setConfirmClearLogs(false);
                            setSettingsToast('Security logs cleared');
                          } finally {
                            setLogsBusy(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#B91C1C] text-white text-label-sm font-semibold cursor-pointer"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogs(false)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[#0D0F12] text-label-sm cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            {securityLogs.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] text-center space-y-3">
                <span className="material-symbols-outlined text-[42px] text-[#166534]">
                  verified_user
                </span>
                <h4 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                  No Failed Login Attempts Recorded
                </h4>
                <p className="font-body-sm text-body-sm text-[#5A5D64] max-w-md mx-auto">
                  All recent Admin authentication checks succeeded for{' '}
                  <strong>{adminUsername}</strong>. Any unauthorized email or
                  wrong password attempt will be logged here immediately.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {securityLogs.map((log) => {
                  const isUnauthorizedEmail =
                    log.reason === 'Unauthorized Email';
                  return (
                    <article
                      key={log.id}
                      className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.06)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border font-label-caps text-[10px] uppercase tracking-wider font-semibold ${
                              isUnauthorizedEmail
                                ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {log.reason}
                          </span>
                          <span className="font-semibold text-body-sm text-[#0D0F12] break-all">
                            Attempted: {log.attemptedEmail}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label-caps text-[10px] uppercase border ${
                              log.emailAlertSent
                                ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                                : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64]'
                            }`}
                          >
                            {log.emailAlertSent
                              ? `Alert Sent (${log.emailProvider})`
                              : 'Alert Logged (No Email Key)'}
                          </span>
                        </div>
                        <p className="text-body-sm text-[#5A5D64]">
                          <strong className="text-[#0D0F12]">PKT Time:</strong>{' '}
                          {log.timestampPkt} ·{' '}
                          <strong className="text-[#0D0F12]">IP:</strong>{' '}
                          {log.ipAddress}
                        </p>
                        <p className="text-[12px] text-[#5A5D64] font-mono break-all">
                          Device: {log.deviceInfo}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}            {/* Single-Owner Access Lock, 2-Step Verification & Password */}
            <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[#B89225] text-[22px]">
                    verified_user
                  </span>
                  <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12]">
                    Owner Access &amp; Password Security
                  </h3>
                </div>
                <span className="font-label-caps text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#F6F4F0] border border-[#D4AF37]/40 text-[#0D0F12] font-semibold">
                  {adminUsername}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="font-semibold text-body-md text-[#0D0F12]">
                    2-Step Owner Email Verification
                  </h4>
                  <p className="text-body-sm text-[#5A5D64]">
                    Require a 6-digit verification code sent to <strong>{adminUsername}</strong> on sign-in.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  disabled={twoFactorSaving}
                  onClick={() => void handleToggleTwoFactorClick()}
                  className={`px-4 py-2.5 rounded-xl font-semibold text-label-sm uppercase tracking-[0.12em] flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                    twoFactorEnabled
                      ? 'bg-[#166534] hover:bg-[#15803D] text-white shadow-sm'
                      : 'bg-[#FFFFFF] hover:bg-[#EAE6DF] text-[#0D0F12] border border-[#E5E0D8]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {twoFactorEnabled ? 'toggle_on' : 'toggle_off'}
                  </span>
                  <span>
                    {twoFactorSaving
                      ? 'Updating...'
                      : twoFactorEnabled
                      ? '2-Step ON'
                      : '2-Step OFF'}
                  </span>
                </button>
              </div>

              {!envPasswordManaged && (
                <form
                  onSubmit={handleChangePasswordSubmit}
                  className="pt-2 space-y-4 max-w-2xl"
                >
                  <h4 className="font-semibold text-body-md text-[#0D0F12]">
                    Change Admin Password
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="admin-current-password"
                        className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                      >
                        Current Password
                      </label>
                      <div className="relative">
                        <input
                          id="admin-current-password"
                          type={showCurrentPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => {
                            setCurrentPassword(e.target.value);
                            if (passwordError) setPasswordError(null);
                          }}
                          disabled={passwordSaving}
                          placeholder="Current password"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showCurrentPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-new-password"
                        className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="admin-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (passwordError) setPasswordError(null);
                          }}
                          disabled={passwordSaving}
                          placeholder="Min. 6 characters"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showNewPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-confirm-new-password"
                        className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="admin-confirm-new-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => {
                            setConfirmNewPassword(e.target.value);
                            if (passwordError) setPasswordError(null);
                          }}
                          disabled={passwordSaving}
                          placeholder="Repeat password"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showConfirmPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {passwordError && (
                    <p role="alert" className="text-body-sm text-[#B91C1C]">
                      {passwordError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="px-6 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-label-sm uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px] text-[#D4AF37]">
                      key
                    </span>
                    <span>
                      {passwordSaving ? 'Updating...' : 'Update Admin Password'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: STREAMLINED STORE SETTINGS */}
        {activeTab === 'settings' && (
          <section className="max-w-3xl space-y-6">
            <form onSubmit={handleSaveSettingsSubmit} className="space-y-6">
              <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="font-label-caps text-label-caps uppercase text-[#B89225] tracking-[0.2em]">
                    Store Configuration
                  </span>
                  <h2 className="font-headline-md text-headline-md font-serif font-semibold text-[#0D0F12] mt-1">
                    Store Settings
                  </h2>
                  <p className="font-body-sm text-body-sm text-[#5A5D64] mt-1">
                    Manage your WhatsApp order number, contact email, Swat shop address, announcement bar, and nationwide shipping fee.
                  </p>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                    save
                  </span>
                  <span>Save Settings</span>
                </button>
              </div>

              <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="setting-whatsapp"
                      className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                    >
                      WhatsApp Order Number *
                    </label>
                    <input
                      id="setting-whatsapp"
                      type="text"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) => updateDraft('whatsappNumber', e.target.value)}
                      placeholder="03001234567 or 923001234567"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                    />
                    <p className="mt-1.5 text-label-sm text-[#5A5D64] tabular-nums">
                      Active:{' '}
                      <strong className="text-[#166534]">
                        {formatWhatsAppDisplay(settingsDraft.whatsappNumber)}
                      </strong>{' '}
                      (<code>wa.me/{toWhatsAppDigits(settingsDraft.whatsappNumber)}</code>)
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="setting-email"
                      className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                    >
                      Business Email
                    </label>
                    <input
                      id="setting-email"
                      type="email"
                      value={settingsDraft.email}
                      onChange={(e) => updateDraft('email', e.target.value)}
                      placeholder="orders@akzperfumes.pk"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setting-default-whatsapp-msg"
                    className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                  >
                    Default WhatsApp Message
                  </label>
                  <textarea
                    id="setting-default-whatsapp-msg"
                    rows={4}
                    value={settingsDraft.defaultWhatsappMessage}
                    onChange={(e) =>
                      updateDraft('defaultWhatsappMessage', e.target.value)
                    }
                    placeholder={DEFAULT_STORE_SETTINGS.defaultWhatsappMessage}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-y leading-relaxed"
                  />
                  <p className="mt-1.5 text-label-sm text-[#5A5D64]">
                    Pre-filled automatically when visitors click the floating WhatsApp icon, Contact button, or Footer WhatsApp link. Line breaks are preserved cleanly.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="setting-address"
                      className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                    >
                      Shop Address (Swat)
                    </label>
                    <input
                      id="setting-address"
                      type="text"
                      value={settingsDraft.address}
                      onChange={(e) => updateDraft('address', e.target.value)}
                      placeholder="Main Bazaar, Mingora, Swat, KPK"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-shipping-fee"
                      className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                    >
                      Nationwide Delivery Fee (Rs.)
                    </label>
                    <input
                      id="setting-shipping-fee"
                      type="number"
                      min={0}
                      step={50}
                      value={settingsDraft.nationwideShippingFee}
                      onChange={(e) =>
                        updateDraft(
                          'nationwideShippingFee',
                          Number(e.target.value)
                        )
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setting-announcement"
                    className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                  >
                    Top Announcement Bar Text
                  </label>
                  <textarea
                    id="setting-announcement"
                    rows={2}
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      updateDraft('announcementText', e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-none"
                  />
                </div>

                {/* Default Auto-Profit Rule */}
                <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#D4AF37]/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-label-caps text-[10px] uppercase tracking-[0.18em] text-[#B89225] font-semibold">
                        Default Auto-Profit Rule
                      </span>
                      <h3 className="font-serif text-[20px] font-semibold text-[#0D0F12]">
                        Zero-Effort Cost &amp; Profit Separation
                      </h3>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#DCFCE7] border border-[#BBF7D0] text-[#166534] font-semibold text-[11px] tabular-nums">
                      Auto Margin:{' '}
                      {Math.max(
                        0,
                        100 -
                          Math.min(
                            100,
                            Math.max(
                              0,
                              Math.round(
                                Number(
                                  settingsDraft.defaultProductCostPercent ?? 55
                                ) || 0
                              )
                            )
                          )
                      )}
                      %
                    </span>
                  </div>

                  <p className="text-[12.5px] text-[#5A5D64] leading-relaxed">
                    Automatically separates product COGS and courier deductions
                    from gross revenue on every COD &amp; WhatsApp order whenever
                    a perfume variant doesn&apos;t have a manual custom cost.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="setting-default-cost-pct"
                        className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                      >
                        Default Product Cost Percentage (%)
                      </label>
                      <input
                        id="setting-default-cost-pct"
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={settingsDraft.defaultProductCostPercent ?? 55}
                        onChange={(e) =>
                          updateDraft(
                            'defaultProductCostPercent',
                            Math.min(100, Math.max(0, Number(e.target.value)))
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                      />
                      <p className="mt-1 text-[11px] text-[#5A5D64]">
                        Default 55% COGS = 45% automatic Net Profit per bottle.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="setting-auto-courier"
                        className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                      >
                        Auto-Deduct Nationwide Courier (Rs.)
                      </label>
                      <input
                        id="setting-auto-courier"
                        type="number"
                        min={0}
                        step={10}
                        value={
                          settingsDraft.autoCourierDeductionNationwide ?? 250
                        }
                        onChange={(e) =>
                          updateDraft(
                            'autoCourierDeductionNationwide',
                            Math.max(0, Number(e.target.value))
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                      />
                      <p className="mt-1 text-[11px] text-[#5A5D64]">
                        Deducted automatically outside Swat Valley (Swat stays Rs.
                        0).
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetSettings}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#F6F4F0] text-[#0D0F12] font-medium text-body-sm cursor-pointer transition-colors"
                  >
                    Restore Defaults
                  </button>

                  <button
                    type="submit"
                    className="px-7 py-3 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center gap-2 shadow-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                      save
                    </span>
                    <span>Save Settings</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Dashboard Security Preferences Card */}
            <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3.5">
                <div>
                  <span className="font-label-caps text-[10px] uppercase tracking-[0.18em] text-[#B89225] font-semibold">
                    Security &amp; Dashboard Preferences
                  </span>
                  <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12] mt-0.5">
                    Security Logs &amp; Login Alerts Visibility
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label-caps text-[10px] uppercase tracking-wider font-semibold border ${
                    showSecurityLogs
                      ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                      : 'bg-[#F6F4F0] border-[#E5E0D8] text-[#5A5D64]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    {showSecurityLogs ? 'visibility' : 'visibility_off'}
                  </span>
                  <span>{showSecurityLogs ? 'Visible' : 'Hidden'}</span>
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="toggle-show-security-logs"
                    className="block font-semibold text-body-md text-[#0D0F12] cursor-pointer"
                  >
                    Display Security Logs &amp; Login Alerts in Dashboard
                  </label>
                  <p className="text-body-sm text-[#5A5D64] leading-relaxed">
                    When turned off, the Security Logs tab, recent login IP
                    history, and unauthorized login alert feed are completely
                    hidden so your dashboard stays focused on store management.
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-label-caps text-[11px] uppercase tracking-wider font-semibold text-[#5A5D64]">
                    {showSecurityLogs ? 'On' : 'Off'}
                  </span>
                  <button
                    id="toggle-show-security-logs"
                    type="button"
                    role="switch"
                    aria-checked={showSecurityLogs}
                    aria-label="Display Security Logs & Login Alerts in Dashboard"
                    onClick={handleToggleShowSecurityLogs}
                    className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60 ${
                      showSecurityLogs
                        ? 'bg-[#0D0F12] border-[#D4AF37]/60'
                        : 'bg-[#D6D0C6] border-[#C6BEB2]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full transition-transform shadow-sm ${
                        showSecurityLogs
                          ? 'translate-x-7 bg-[#D4AF37]'
                          : 'translate-x-1 bg-white'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {!showSecurityLogs && (
                <div className="pt-2 space-y-5 border-t border-[#E5E0D8]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#B89225] text-[20px]">
                        verified_user
                      </span>
                      <h4 className="font-serif text-[18px] font-semibold text-[#0D0F12]">
                        Owner Access &amp; Password Security
                      </h4>
                    </div>
                    <span className="font-label-caps text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#F6F4F0] border border-[#D4AF37]/40 text-[#0D0F12] font-semibold">
                      {adminUsername}
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h5 className="font-semibold text-body-md text-[#0D0F12]">
                        2-Step Owner Email Verification
                      </h5>
                      <p className="text-body-sm text-[#5A5D64]">
                        Require a 6-digit verification code sent to{' '}
                        <strong>{adminUsername}</strong> on sign-in.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={twoFactorEnabled}
                      disabled={twoFactorSaving}
                      onClick={() => void handleToggleTwoFactorClick()}
                      className={`px-4 py-2.5 rounded-xl font-semibold text-label-sm uppercase tracking-[0.12em] flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                        twoFactorEnabled
                          ? 'bg-[#166534] hover:bg-[#15803D] text-white shadow-sm'
                          : 'bg-[#FFFFFF] hover:bg-[#EAE6DF] text-[#0D0F12] border border-[#E5E0D8]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {twoFactorEnabled ? 'toggle_on' : 'toggle_off'}
                      </span>
                      <span>
                        {twoFactorSaving
                          ? 'Updating...'
                          : twoFactorEnabled
                          ? '2-Step ON'
                          : '2-Step OFF'}
                      </span>
                    </button>
                  </div>

                  {!envPasswordManaged && (
                    <form
                      onSubmit={handleChangePasswordSubmit}
                      className="space-y-4"
                    >
                      <h5 className="font-semibold text-body-md text-[#0D0F12]">
                        Change Admin Password
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label
                            htmlFor="settings-current-password"
                            className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                          >
                            Current Password
                          </label>
                          <div className="relative">
                            <input
                              id="settings-current-password"
                              type={showCurrentPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={currentPassword}
                              onChange={(e) => {
                                setCurrentPassword(e.target.value);
                                if (passwordError) setPasswordError(null);
                              }}
                              disabled={passwordSaving}
                              placeholder="Current password"
                              className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowCurrentPassword((v) => !v)
                              }
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                {showCurrentPassword
                                  ? 'visibility_off'
                                  : 'visibility'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="settings-new-password"
                            className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                          >
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              id="settings-new-password"
                              type={showNewPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={newPassword}
                              onChange={(e) => {
                                setNewPassword(e.target.value);
                                if (passwordError) setPasswordError(null);
                              }}
                              disabled={passwordSaving}
                              placeholder="Min. 6 characters"
                              className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword((v) => !v)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                {showNewPassword
                                  ? 'visibility_off'
                                  : 'visibility'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="settings-confirm-new-password"
                            className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                          >
                            Confirm Password
                          </label>
                          <div className="relative">
                            <input
                              id="settings-confirm-new-password"
                              type={showConfirmPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={confirmNewPassword}
                              onChange={(e) => {
                                setConfirmNewPassword(e.target.value);
                                if (passwordError) setPasswordError(null);
                              }}
                              disabled={passwordSaving}
                              placeholder="Repeat password"
                              className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowConfirmPassword((v) => !v)
                              }
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A5D64] hover:text-[#0D0F12] cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                {showConfirmPassword
                                  ? 'visibility_off'
                                  : 'visibility'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {passwordError && (
                        <p role="alert" className="text-body-sm text-[#B91C1C]">
                          {passwordError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={passwordSaving}
                        className="px-6 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-label-sm uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px] text-[#D4AF37]">
                          key
                        </span>
                        <span>
                          {passwordSaving
                            ? 'Updating...'
                            : 'Update Admin Password'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Supabase Database Connection & Sync Card */}
            <div className="p-6 sm:p-7 rounded-2xl bg-[#FFFFFF] border border-[#E5E0D8] shadow-[0_6px_24px_-12px_rgba(13,15,18,0.08)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3.5">
                <div>
                  <span className="font-label-caps text-[10px] uppercase tracking-[0.18em] text-[#B89225] font-semibold">
                    Cloud PostgreSQL Sync
                  </span>
                  <h3 className="font-headline-sm text-headline-sm font-serif font-semibold text-[#0D0F12] mt-0.5">
                    Supabase Database Connection
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label-caps text-[10px] uppercase tracking-wider font-semibold border ${
                    supabaseStatus?.databaseReachable &&
                    supabaseStatus?.writeMode === 'service_role'
                      ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                      : supabaseStatus?.databaseReachable
                        ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                        : 'bg-[#FEE2E2] border-[#FECACA] text-[#991B1B]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    {supabaseStatus?.databaseReachable ? 'cloud_done' : 'cloud_off'}
                  </span>
                  <span>
                    {supabaseStatus?.writeMode === 'service_role' &&
                    supabaseStatus?.databaseReachable
                      ? 'Full Read/Write Active'
                      : supabaseStatus?.writeMode === 'public_rpc' &&
                          supabaseStatus?.databaseReachable
                        ? 'Public Order RPC Mode'
                        : 'Not Connected'}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
                <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8]">
                  <p className="text-[10px] uppercase tracking-wider text-[#5A5D64] font-semibold">
                    SUPABASE_URL
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      supabaseStatus?.urlConfigured
                        ? 'text-[#166534]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {supabaseStatus?.urlConfigured ? 'Configured' : 'Missing'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8]">
                  <p className="text-[10px] uppercase tracking-wider text-[#5A5D64] font-semibold">
                    PUBLISHABLE KEY
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      supabaseStatus?.publishableKeyConfigured
                        ? 'text-[#166534]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {supabaseStatus?.publishableKeyConfigured
                      ? 'Configured'
                      : 'Missing'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8]">
                  <p className="text-[10px] uppercase tracking-wider text-[#5A5D64] font-semibold">
                    SERVICE_ROLE_KEY
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      supabaseStatus?.serviceRoleKeyConfigured
                        ? 'text-[#166534]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {supabaseStatus?.serviceRoleKeyConfigured
                      ? 'Configured'
                      : 'Missing (Add in Secrets)'}
                  </p>
                </div>
              </div>

              {supabaseStatus && (
                <div className="p-4 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-[12.5px] text-[#5A5D64] space-y-1.5">
                  <p>
                    Local Orders: <strong className="text-[#0D0F12]">{supabaseStatus.localOrdersCount}</strong>
                    {supabaseStatus.supabaseOrdersCount !== null && (
                      <>
                        {' · '}Supabase Orders:{' '}
                        <strong className="text-[#0D0F12]">
                          {supabaseStatus.supabaseOrdersCount}
                        </strong>
                      </>
                    )}
                    {' · '}Local Customers:{' '}
                    <strong className="text-[#0D0F12]">
                      {supabaseStatus.localCustomersCount}
                    </strong>
                    {supabaseStatus.supabaseCustomersCount !== null && (
                      <>
                        {' · '}Supabase Customers:{' '}
                        <strong className="text-[#0D0F12]">
                          {supabaseStatus.supabaseCustomersCount}
                        </strong>
                      </>
                    )}
                  </p>
                  {supabaseStatus.lastSyncError && (
                    <p className="text-[#B91C1C] font-medium">
                      Last Sync Note: {supabaseStatus.lastSyncError}
                    </p>
                  )}
                  <p className="text-[12px]">
                    Add <code>SUPABASE_URL</code>, <code>SUPABASE_PUBLISHABLE_KEY</code>, <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code>, and <code>SUPABASE_SERVICE_ROLE_KEY</code> in AI Studio <strong>Settings → Secrets</strong> for full bidirectional sync.
                  </p>
                </div>
              )}

              {onSyncSupabase && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={syncingSupabase || supabaseStatus?.writeMode === 'unconfigured'}
                    onClick={async () => {
                      setSyncingSupabase(true);
                      try {
                        const res = await onSyncSupabase();
                        setSettingsToast(
                          res?.error
                            ? `Supabase sync note: ${res.error}`
                            : `Synced ${res?.syncedOrders || 0} orders & ${res?.syncedCustomers || 0} customers to Supabase.`
                        );
                      } catch {
                        setSettingsToast('Failed to reach server for Supabase sync.');
                      } finally {
                        setSyncingSupabase(false);
                      }
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-label-sm uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[17px] text-[#D4AF37]">
                      cloud_upload
                    </span>
                    <span>
                      {syncingSupabase
                        ? 'Syncing to Supabase...'
                        : 'Sync Local Data to Supabase'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Settings Confirmation Toast */}
      {settingsToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0D0F12] text-[#F6F4F0] shadow-2xl border border-[#D4AF37]/40"
        >
          <span className="material-symbols-outlined text-[#D4AF37] text-[20px]">
            check_circle
          </span>
          <span className="font-body-sm text-body-sm font-medium">
            {settingsToast}
          </span>
        </div>
      )}

      {/* Add / Edit Perfume Modal */}
      <AdminProductModal
        isOpen={modalOpen}
        editingProduct={editingProduct}
        categories={categories}
        defaultProductCostPercent={storeSettings.defaultProductCostPercent ?? 55}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={(saved) => {
          onSaveProduct(saved);
          setModalOpen(false);
          setEditingProduct(null);
        }}
      />

      {/* Add / Edit Category Modal */}
      <AdminCategoryModal
        isOpen={categoryModalOpen}
        editingCategory={editingCategory}
        existingCategories={categories}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={async (savedCategory) => {
          await onSaveCategory(savedCategory);
          setCategoryModalOpen(false);
          setEditingCategory(null);
          setSettingsToast(
            editingCategory
              ? `Category "${savedCategory.name}" updated`
              : `New category "${savedCategory.name}" added`
          );
        }}
      />

      {/* Add / Edit Brand Review Modal */}
      <AdminReviewModal
        isOpen={reviewModalOpen}
        editingReview={editingReview}
        onClose={() => {
          setReviewModalOpen(false);
          setEditingReview(null);
        }}
        onSave={(savedReview) => {
          onSaveReview(savedReview);
          setReviewModalOpen(false);
          setEditingReview(null);
          setSettingsToast(
            editingReview
              ? 'Customer review updated successfully'
              : 'New brand review published'
          );
        }}
      />
    </div>
  );
};
