import React, { useEffect, useState } from 'react';
import { SHOP_BANNER_DEFAULT_URL } from '../data/products';
import { StoreCategory } from '../types';
import { compressImageFileToBase64 } from '../utils/image';
import { ResilientImage } from './ResilientImage';

interface AdminCategoryModalProps {
  isOpen: boolean;
  editingCategory: StoreCategory | null;
  existingCategories: StoreCategory[];
  onClose: () => void;
  onSave: (category: StoreCategory) => Promise<void> | void;
}

export const AdminCategoryModal: React.FC<AdminCategoryModalProps> = ({
  isOpen,
  editingCategory,
  existingCategories,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [image, setImage] = useState(SHOP_BANNER_DEFAULT_URL);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setUploadError('');
    setIsSaving(false);

    if (editingCategory) {
      setName(editingCategory.name);
      setTagline(editingCategory.tagline || '');
      setImage(editingCategory.image || SHOP_BANNER_DEFAULT_URL);
    } else {
      setName('');
      setTagline('');
      setImage(SHOP_BANNER_DEFAULT_URL);
    }
  }, [isOpen, editingCategory]);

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
      const compressed = await compressImageFileToBase64(file, 800, 0.82);
      setImage(compressed);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to process category photo.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFormError('Please enter a category name (at least 2 characters).');
      return;
    }

    const duplicate = existingCategories.find(
      (c) =>
        c.id !== editingCategory?.id &&
        c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setFormError(`Category "${duplicate.name}" already exists.`);
      return;
    }

    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);

    const payload: StoreCategory = {
      id:
        editingCategory?.id ||
        `cat-${slug || 'family'}-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      tagline: tagline.trim(),
      image: image.trim() || SHOP_BANNER_DEFAULT_URL,
    };

    try {
      setIsSaving(true);
      await onSave(payload);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save category.'
      );
      setIsSaving(false);
    }
  };

  const isDataUrl = image.startsWith('data:');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0D0F12]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-category-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] shadow-2xl text-[#0D0F12]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#0D0F12] text-[#F6F4F0] flex items-center justify-between border-b border-white/10">
          <div>
            <span className="font-label-caps text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
              Manage Categories
            </span>
            <h2
              id="admin-category-modal-title"
              className="font-headline-sm text-headline-sm font-serif font-semibold text-white"
            >
              {editingCategory
                ? `Edit: ${editingCategory.name}`
                : 'Add New Category'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category editor"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-body-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{formError}</span>
            </div>
          )}

          {/* Category Image */}
          <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-4">
              <div className="aspect-[3/4] w-full max-w-[128px] mx-auto rounded-xl overflow-hidden bg-[#F6F4F0] border border-[#E5E0D8] relative">
                <ResilientImage
                  src={image || SHOP_BANNER_DEFAULT_URL}
                  alt={name || 'Category Preview'}
                  fallbackTitle={name || 'Category'}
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
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#B89225] text-[#0D0F12] font-semibold text-label-sm cursor-pointer transition-colors">
                  <span className="material-symbols-outlined text-[18px]">
                    upload_file
                  </span>
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleFileUpload(e)}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setImage(SHOP_BANNER_DEFAULT_URL)}
                  className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-[#F6F4F0] hover:bg-[#EAE6DF] text-[#0D0F12] text-label-sm font-medium transition-colors cursor-pointer"
                >
                  Reset Default
                </button>
              </div>

              <div>
                <label
                  htmlFor="cat-image-url"
                  className="block font-label-caps text-[10px] uppercase text-[#5A5D64] mb-1"
                >
                  IMAGE URL
                </label>
                <input
                  id="cat-image-url"
                  type="text"
                  value={isDataUrl ? '' : image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder={
                    isDataUrl
                      ? 'Uploaded photo ready (or paste URL)'
                      : 'https://...'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F4F0] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                />
              </div>

              {uploadError && (
                <p className="text-[11px] text-[#B91C1C] font-medium">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          {/* Category Name */}
          <div>
            <label
              htmlFor="cat-name"
              className="block font-label-caps text-[11px] uppercase text-[#0D0F12] mb-1.5"
            >
              CATEGORY NAME *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Winter Warmers or Bridal Collection"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>

          {/* Short Subtitle / Description */}
          <div>
            <label
              htmlFor="cat-tagline"
              className="block font-label-caps text-[11px] uppercase text-[#0D0F12] mb-1.5"
            >
              CATEGORY SUBTITLE / DESCRIPTION
            </label>
            <input
              id="cat-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g., Deep, Resinous & Royal"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] hover:bg-[#EAE6DF]/60 text-[#0D0F12] font-medium text-body-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isCompressing}
              className="px-6 py-2.5 rounded-xl bg-[#0D0F12] hover:bg-[#161920] disabled:opacity-60 text-[#F6F4F0] font-semibold text-body-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[#D4AF37]">
                {isSaving ? 'hourglass_top' : 'check'}
              </span>
              <span>
                {editingCategory ? 'Save Category' : 'Create Category'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
