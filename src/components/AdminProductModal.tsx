import React, { useEffect, useState } from 'react';
import { HERO_IMAGE_URL } from '../data/products';
import {
  BadgeVariant,
  Product,
  ProductCategory,
  ProductVariant,
  StoreCategory,
} from '../types';
import {
  calculateUnitProfit,
  formatPKR,
  normalizeProductVariants,
} from '../utils/format';
import { compressImageFileToBase64 } from '../utils/image';
import { ResilientImage } from './ResilientImage';

interface AdminProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  categories: StoreCategory[];
  defaultProductCostPercent?: number;
  onClose: () => void;
  onSave: (product: Product) => void;
}

interface VariantDraft {
  id: string;
  ml: string;
  price: string;
  costPrice: string;
  inStock: boolean;
}

const BADGE_OPTIONS = [
  { label: 'None', value: '', variant: 'gold' as BadgeVariant },
  { label: 'Best Seller', value: 'Best Seller', variant: 'gold' as BadgeVariant },
  { label: 'New', value: 'New', variant: 'sage' as BadgeVariant },
  { label: 'Oud Special', value: 'Oud Special', variant: 'forest' as BadgeVariant },
];

const QUICK_ML_SIZES = ['10ml', '15ml', '20ml', '25ml', '30ml', '50ml', '100ml'];

const SUGGESTED_PRICES: Record<string, string> = {
  '6ml': '750',
  '10ml': '1000',
  '12ml': '1250',
  '15ml': '1450',
  '20ml': '1800',
  '25ml': '2100',
  '30ml': '2400',
  '50ml': '3500',
  '75ml': '4600',
  '100ml': '5800',
  '200ml': '9500',
};

function parseMlNumber(mlLabel: string): number | null {
  const m = mlLabel.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function estimateDefaultPrice(mlLabel: string, existing: VariantDraft[]): string {
  const key = mlLabel.trim().toLowerCase();
  if (SUGGESTED_PRICES[key]) {
    return SUGGESTED_PRICES[key];
  }
  const targetNum = parseMlNumber(mlLabel);
  if (targetNum && existing.length > 0) {
    for (const draft of existing) {
      const refNum = parseMlNumber(draft.ml);
      const refPrice = Number(draft.price);
      if (refNum && refNum > 0 && Number.isFinite(refPrice) && refPrice > 0) {
        const scaled = Math.max(300, Math.round((refPrice / refNum) * targetNum / 50) * 50);
        return String(scaled);
      }
    }
  }
  return '2500';
}

function normalizeCustomMlLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return `${trimmed}ml`;
  }
  return trimmed;
}

export const AdminProductModal: React.FC<AdminProductModalProps> = ({
  isOpen,
  editingProduct,
  categories,
  defaultProductCostPercent = 55,
  onClose,
  onSave,
}) => {
  const defaultCategoryName = categories[0]?.name || 'Oriental & Oud';
  const [name, setName] = useState('');
  const [category, setCategory] =
    useState<Exclude<ProductCategory, 'All'>>(defaultCategoryName);
  const [badge, setBadge] = useState<string>('');
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);
  const [defaultSize, setDefaultSize] = useState<string>('30ml');
  const [customMlInput, setCustomMlInput] = useState<string>('');
  const [fragranceNotes, setFragranceNotes] = useState('');
  const [image, setImage] = useState('');
  const [inStock, setInStock] = useState(true);
  const [uploadError, setUploadError] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [formError, setFormError] = useState('');

  const safeCostPct = Number.isFinite(defaultProductCostPercent)
    ? Math.min(100, Math.max(0, Math.round(defaultProductCostPercent)))
    : 55;

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setUploadError('');
    setCustomMlInput('');

    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setBadge(editingProduct.badge || '');
      const normalized = normalizeProductVariants(
        editingProduct as unknown as Record<string, unknown>
      );
      const drafts: VariantDraft[] = normalized.map((v, idx) => ({
        id: `var-${idx}-${v.ml}`,
        ml: v.ml,
        price: String(v.price),
        costPrice:
          typeof v.costPrice === 'number' && v.costPrice > 0
            ? String(v.costPrice)
            : '',
        inStock: v.inStock !== undefined ? v.inStock : true,
      }));
      setVariantDrafts(drafts);
      const matchedDef = drafts.find(
        (d) => d.ml.toLowerCase() === (editingProduct.defaultSize || '').toLowerCase()
      );
      setDefaultSize(matchedDef?.ml || drafts[0]?.ml || '30ml');
      setFragranceNotes(
        editingProduct.shortNotes ||
          [
            editingProduct.notes.top[0],
            editingProduct.notes.heart[0],
            editingProduct.notes.base[0],
          ]
            .filter(Boolean)
            .join(' • ')
      );
      setImage(editingProduct.image);
      setInStock(editingProduct.inStock);
    } else {
      setName('');
      setCategory(categories[0]?.name || 'Oriental & Oud');
      setBadge('New');
      const initialDrafts: VariantDraft[] = [
        { id: 'init-10ml', ml: '10ml', price: '1000', costPrice: '', inStock: true },
        { id: 'init-30ml', ml: '30ml', price: '2400', costPrice: '', inStock: true },
        { id: 'init-50ml', ml: '50ml', price: '3500', costPrice: '', inStock: true },
        { id: 'init-100ml', ml: '100ml', price: '5800', costPrice: '', inStock: true },
      ];
      setVariantDrafts(initialDrafts);
      setDefaultSize('30ml');
      setFragranceNotes('Oud • Amber • Cedar');
      setImage(HERO_IMAGE_URL);
      setInStock(true);
    }
  }, [isOpen, editingProduct, categories]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setIsCompressing(true);
    try {
      const compressedBase64 = await compressImageFileToBase64(file, 640, 0.78);
      setImage(compressedBase64);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to process image.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const getBadgeVariant = (b: string): BadgeVariant => {
    const match = BADGE_OPTIONS.find((opt) => opt.value === b);
    if (match) return match.variant;
    if (b.toLowerCase().includes('attar')) return 'amber';
    if (b.toLowerCase().includes('new')) return 'sage';
    if (b.toLowerCase().includes('oud')) return 'forest';
    return 'gold';
  };

  const handleQuickToggleMl = (mlLabel: string) => {
    setFormError('');
    const existingIdx = variantDrafts.findIndex(
      (d) => d.ml.toLowerCase() === mlLabel.toLowerCase()
    );
    if (existingIdx >= 0) {
      if (variantDrafts.length <= 1) {
        setFormError('Each perfume must have at least one bottle size.');
        return;
      }
      const next = variantDrafts.filter((_, idx) => idx !== existingIdx);
      setVariantDrafts(next);
      if (defaultSize.toLowerCase() === mlLabel.toLowerCase()) {
        setDefaultSize(next[0]?.ml || '');
      }
      return;
    }

    const newDraft: VariantDraft = {
      id: `var-${Date.now()}-${mlLabel}`,
      ml: mlLabel,
      price: estimateDefaultPrice(mlLabel, variantDrafts),
      costPrice: '',
      inStock: true,
    };

    const next = [...variantDrafts, newDraft].sort((a, b) => {
      const na = parseMlNumber(a.ml);
      const nb = parseMlNumber(b.ml);
      if (na !== null && nb !== null) return na - nb;
      return a.ml.localeCompare(b.ml);
    });
    setVariantDrafts(next);
    if (!defaultSize) {
      setDefaultSize(mlLabel);
    }
  };

  const handleAddCustomMl = () => {
    setFormError('');
    const normalized = normalizeCustomMlLabel(customMlInput);
    if (!normalized) {
      setFormError('Enter a custom size such as 6ml, 12ml, 75ml, or 200ml.');
      return;
    }
    const exists = variantDrafts.some(
      (d) => d.ml.toLowerCase() === normalized.toLowerCase()
    );
    if (exists) {
      setFormError(`Size "${normalized}" is already added.`);
      return;
    }
    const newDraft: VariantDraft = {
      id: `var-custom-${Date.now()}`,
      ml: normalized,
      price: estimateDefaultPrice(normalized, variantDrafts),
      costPrice: '',
      inStock: true,
    };
    const next = [...variantDrafts, newDraft].sort((a, b) => {
      const na = parseMlNumber(a.ml);
      const nb = parseMlNumber(b.ml);
      if (na !== null && nb !== null) return na - nb;
      return a.ml.localeCompare(b.ml);
    });
    setVariantDrafts(next);
    setCustomMlInput('');
    if (!defaultSize) {
      setDefaultSize(normalized);
    }
  };

  const handleUpdateVariantField = (
    id: string,
    field: 'price' | 'costPrice',
    value: string
  ) => {
    setVariantDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  };

  const handleRemoveVariant = (id: string) => {
    if (variantDrafts.length <= 1) {
      setFormError('At least one bottle size is required per perfume.');
      return;
    }
    setFormError('');
    const target = variantDrafts.find((d) => d.id === id);
    const next = variantDrafts.filter((d) => d.id !== id);
    setVariantDrafts(next);
    if (target && defaultSize.toLowerCase() === target.ml.toLowerCase()) {
      setDefaultSize(next[0]?.ml || '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim().length < 2) {
      setFormError('Please enter a perfume name.');
      return;
    }
    if (variantDrafts.length === 0) {
      setFormError('Please add at least one bottle size.');
      return;
    }

    const cleanedVariants: ProductVariant[] = [];
    for (const draft of variantDrafts) {
      const ml = draft.ml.trim();
      const sell = Number(draft.price);
      const rawCostStr = draft.costPrice.trim();
      const costVal = rawCostStr === '' ? undefined : Number(rawCostStr);

      if (!ml) {
        setFormError('Each bottle size needs a valid ML label.');
        return;
      }
      if (!Number.isFinite(sell) || sell <= 0) {
        setFormError(`Please enter a valid positive selling price for ${ml}.`);
        return;
      }
      if (costVal !== undefined && (!Number.isFinite(costVal) || costVal < 0)) {
        setFormError(`Cost price for ${ml} must be zero or positive.`);
        return;
      }

      cleanedVariants.push({
        ml,
        price: Math.round(sell),
        ...(costVal !== undefined && costVal > 0
          ? { costPrice: Math.round(costVal) }
          : {}),
        inStock: draft.inStock,
      });
    }

    if (!image.trim()) {
      setFormError('Please provide an image URL or upload a product photo.');
      return;
    }

    const resolvedDefault =
      cleanedVariants.find(
        (v) => v.ml.toLowerCase() === defaultSize.toLowerCase()
      )?.ml || cleanedVariants[0].ml;

    const cleanNotes = fragranceNotes.trim() || 'Oud • Amber • Cedar';
    const noteTokens = cleanNotes
      .split(/[•,|/]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const preserveExistingPyramid =
      editingProduct && cleanNotes === editingProduct.shortNotes;
    const derivedNotes = preserveExistingPyramid
      ? editingProduct.notes
      : {
          top: [noteTokens[0] || 'Bergamot'],
          heart: [noteTokens[1] || noteTokens[0] || 'Cedarwood'],
          base: [noteTokens[2] || noteTokens[1] || noteTokens[0] || 'Agarwood'],
        };

    const newProduct: Product = {
      id: editingProduct ? editingProduct.id : `akz-${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      category,
      shortNotes: cleanNotes,
      notes: derivedNotes,
      badge: badge.trim(),
      badgeVariant: getBadgeVariant(badge.trim()),
      image: image.trim(),
      imageAlt: `${name.trim()} bottle by AKZ Perfumes Swat`,
      rating: editingProduct ? editingProduct.rating : 4.9,
      reviewCount: editingProduct ? editingProduct.reviewCount : 12,
      longevity: editingProduct?.longevity || '12+ Hours',
      longevityScore: editingProduct?.longevityScore || 90,
      concentration:
        editingProduct?.concentration ||
        (category === 'Attars'
          ? '100% Pure Concentrated Oil'
          : '30% Extrait de Parfum'),
      description:
        editingProduct?.description ||
        'Handcrafted in small batches in Swat Valley using cold-macerated natural aromatics.',
      variants: cleanedVariants,
      defaultSize: resolvedDefault,
      inStock,
    };

    onSave(newProduct);
  };

  const hasLegacyBadge =
    badge !== '' && !BADGE_OPTIONS.some((opt) => opt.value === badge);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0D0F12]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-product-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] shadow-2xl text-[#0D0F12]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#0D0F12] text-[#F6F4F0] flex items-center justify-between border-b border-white/10">
          <div>
            <span className="font-label-caps text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
              Manage Perfumes
            </span>
            <h2
              id="admin-product-modal-title"
              className="font-headline-sm text-headline-sm font-serif font-semibold text-white"
            >
              {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Perfume'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product editor"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-body-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{formError}</span>
            </div>
          )}

          {/* Product Image */}
          <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-4">
              <div className="aspect-[4/5] w-full max-w-[136px] mx-auto rounded-xl overflow-hidden bg-[#F6F4F0] border border-[#E5E0D8] relative">
                <ResilientImage
                  src={image}
                  alt={name || 'Perfume Preview'}
                  fallbackTitle={name || 'Preview'}
                  className="w-full h-full object-cover"
                />
                {isCompressing && (
                  <div className="absolute inset-0 bg-[#0D0F12]/75 text-[#F6F4F0] flex items-center justify-center text-label-sm">
                    Optimizing...
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-8 space-y-3">
              <div>
                <label
                  htmlFor="prod-img-url"
                  className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1"
                >
                  Product Image URL
                </label>
                <input
                  id="prod-img-url"
                  type="url"
                  value={image.startsWith('data:') ? '' : image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder={
                    image.startsWith('data:')
                      ? 'Uploaded photo ready (or paste image URL)'
                      : 'https://...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-body-sm cursor-pointer transition-colors shadow-sm">
                  <span className="material-symbols-outlined text-[18px]">
                    upload_file
                  </span>
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {image.startsWith('data:') && (
                  <span className="text-label-sm text-[#166534] font-medium">
                    Photo ready
                  </span>
                )}
              </div>

              {uploadError && (
                <p className="text-body-sm text-[#B91C1C]">{uploadError}</p>
              )}
            </div>
          </div>

          {/* Perfume Name, Category, Badge */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="prod-name"
                className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
              >
                Perfume Name *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Swat Valley Saffron Oud"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
              >
                Category
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<ProductCategory, 'All'>)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
                {category &&
                  !categories.some((cat) => cat.name === category) && (
                    <option value={category}>{category}</option>
                  )}
              </select>
            </div>

            <div>
              <label
                htmlFor="prod-badge"
                className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
              >
                Badge
              </label>
              <select
                id="prod-badge"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              >
                {BADGE_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {hasLegacyBadge && <option value={badge}>{badge}</option>}
              </select>
            </div>
          </div>

          {/* Dynamic ML Selector Bar + Unit Economics Cards */}
          <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label-caps text-label-caps uppercase text-[#0D0F12]">
                Bottle Sizes, Pricing &amp; Private Cost (COGS)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0D0F12] text-[#D4AF37] font-label-caps text-[10px] uppercase tracking-wider">
                <span className="material-symbols-outlined text-[12px]">
                  lock
                </span>
                <span>Cost Hidden from Customers</span>
              </span>
            </div>

            {/* ML Selector Bar */}
            <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label-caps text-[10px] uppercase tracking-wider text-[#5A5D64]">
                  Select Bottle Sizes (ML)
                </span>
                <span className="text-[11px] text-[#5A5D64]">
                  Leave Cost blank for Auto {safeCostPct}% rule
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_ML_SIZES.map((mlOpt) => {
                  const isActive = variantDrafts.some(
                    (d) => d.ml.toLowerCase() === mlOpt.toLowerCase()
                  );
                  return (
                    <button
                      key={mlOpt}
                      type="button"
                      onClick={() => handleQuickToggleMl(mlOpt)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#D4AF37] border-[#B89225] text-[#0D0F12] shadow-sm'
                          : 'bg-[#FFFFFF] border-[#E5E0D8] text-[#5A5D64] hover:border-[#0D0F12] hover:text-[#0D0F12]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {isActive ? 'check' : 'add'}
                      </span>
                      <span>{mlOpt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customMlInput}
                  onChange={(e) => setCustomMlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomMl();
                    }
                  }}
                  placeholder="Custom ML (e.g. 6, 12, 75, or 200)"
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomMl}
                  className="px-4 py-2 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#D4AF37] font-semibold text-[12px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    add_circle
                  </span>
                  <span>+ Add ML</span>
                </button>
              </div>
            </div>

            {/* Dynamic Unit Economics Cards */}
            <div className="space-y-3">
              {variantDrafts.map((draft) => {
                const sellNum = Math.max(0, Number(draft.price) || 0);
                const hasCustomCost =
                  draft.costPrice.trim() !== '' && Number(draft.costPrice) > 0;
                const autoCostEstimate = Math.round(
                  sellNum * (safeCostPct / 100)
                );
                const effectiveCost = hasCustomCost
                  ? Math.round(Number(draft.costPrice))
                  : autoCostEstimate;
                const live = calculateUnitProfit(sellNum, effectiveCost);
                const isDefault =
                  defaultSize.toLowerCase() === draft.ml.toLowerCase();
                const upperMl = draft.ml.toUpperCase();

                return (
                  <div
                    key={draft.id}
                    className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#0D0F12] text-[#D4AF37] font-semibold text-[12px]">
                          {draft.ml}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDefaultSize(draft.ml)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                            isDefault
                              ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#0D0F12]'
                              : 'bg-[#FFFFFF] border-[#E5E0D8] text-[#5A5D64] hover:border-[#0D0F12]'
                          }`}
                        >
                          {isDefault ? 'Default Size' : 'Set as Default'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(draft.id)}
                        disabled={variantDrafts.length <= 1}
                        title={
                          variantDrafts.length <= 1
                            ? 'At least one size is required'
                            : `Remove ${draft.ml}`
                        }
                        className="w-7 h-7 rounded-full bg-[#FFFFFF] border border-[#E5E0D8] hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-[#5A5D64] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          close
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor={`prod-price-${draft.id}`}
                          className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
                        >
                          Price {upperMl} (Rs.) *
                        </label>
                        <input
                          id={`prod-price-${draft.id}`}
                          type="number"
                          min={100}
                          step={50}
                          required
                          value={draft.price}
                          onChange={(e) =>
                            handleUpdateVariantField(
                              draft.id,
                              'price',
                              e.target.value
                            )
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#0D0F12]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prod-cost-${draft.id}`}
                          className="block font-label-caps text-label-caps uppercase text-[#5A5D64] mb-1.5"
                        >
                          Cost Price {upperMl} (Rs.)
                        </label>
                        <input
                          id={`prod-cost-${draft.id}`}
                          type="number"
                          min={0}
                          step={50}
                          value={draft.costPrice}
                          onChange={(e) =>
                            handleUpdateVariantField(
                              draft.id,
                              'costPrice',
                              e.target.value
                            )
                          }
                          placeholder={`Auto ${safeCostPct}% (${formatPKR(
                            autoCostEstimate
                          )})`}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5E0D8]/80">
                      <span className="text-[11px] text-[#5A5D64]">
                        {draft.ml} Unit Economics (Bottle + Oil + Box)
                        {!hasCustomCost && ` · Auto ${safeCostPct}% Cost`}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums ${
                          live.profit > 0
                            ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          trending_up
                        </span>
                        <span>
                          Profit: {formatPKR(live.profit)} ({live.marginPercent}%
                          margin)
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Stock Status Toggle */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="font-label-caps text-label-caps uppercase text-[#0D0F12]">
                Availability Status
              </span>
              <button
                type="button"
                onClick={() => setInStock((v) => !v)}
                className={`px-4 py-2 rounded-xl border font-semibold text-body-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  inStock
                    ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {inStock ? 'check_circle' : 'cancel'}
                </span>
                <span>{inStock ? 'In Stock' : 'Out of Stock'}</span>
              </button>
            </div>
          </div>

          {/* Single Fragrance Notes Input */}
          <div>
            <label
              htmlFor="prod-notes"
              className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
            >
              Fragrance Notes
            </label>
            <input
              id="prod-notes"
              type="text"
              value={fragranceNotes}
              onChange={(e) => setFragranceNotes(e.target.value)}
              placeholder="Oud • Amber • Cedar"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 flex flex-wrap items-center justify-end gap-3 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-[#0D0F12] hover:bg-[#EAE6DF] font-medium text-body-sm cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-7 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center gap-2 shadow-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                save
              </span>
              <span>{editingProduct ? 'Save Changes' : 'Publish Perfume'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
