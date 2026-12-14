import React, { useEffect, useState } from 'react';
import { BrandReview } from '../types';

interface AdminReviewModalProps {
  isOpen: boolean;
  editingReview: BrandReview | null;
  onClose: () => void;
  onSave: (review: BrandReview) => void;
}

export const AdminReviewModal: React.FC<AdminReviewModalProps> = ({
  isOpen,
  editingReview,
  onClose,
  onSave,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('Mingora, Swat');
  const [rating, setRating] = useState<number>(5);
  const [quote, setQuote] = useState('');
  const [visible, setVisible] = useState(true);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');

    if (editingReview) {
      setCustomerName(editingReview.customerName);
      setLocation(editingReview.location);
      setRating(Math.min(5, Math.max(1, Math.round(editingReview.rating || 5))));
      setQuote(editingReview.quote);
      setVisible(Boolean(editingReview.visible));
    } else {
      setCustomerName('');
      setLocation('Mingora, Swat');
      setRating(5);
      setQuote('');
      setVisible(true);
    }
  }, [isOpen, editingReview]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    const trimmedLocation = location.trim() || 'Pakistan';
    const trimmedQuote = quote.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter the customer name.');
      return;
    }
    if (trimmedQuote.length < 10) {
      setFormError('Please enter review text (at least 10 characters).');
      return;
    }

    const reviewPayload: BrandReview = {
      id: editingReview ? editingReview.id : `rev-${Date.now().toString(36)}`,
      customerName: trimmedName,
      location: trimmedLocation,
      rating: Math.min(5, Math.max(1, Math.round(rating))),
      perfumePurchased: '',
      quote: trimmedQuote,
      avatarUrl: '',
      verifiedBuyer: false,
      visible,
      createdAt: editingReview?.createdAt || new Date().toISOString(),
    };

    onSave(reviewPayload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0D0F12]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-review-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#F6F4F0] border border-[#E5E0D8] shadow-2xl text-[#0D0F12]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#0D0F12] text-[#F6F4F0] flex items-center justify-between border-b border-white/10">
          <div>
            <span className="font-label-caps text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
              Brand Reviews / Patrons
            </span>
            <h2
              id="admin-review-modal-title"
              className="font-headline-sm text-headline-sm font-serif font-semibold text-white"
            >
              {editingReview ? `Edit Review: ${editingReview.customerName}` : 'Add Customer Review'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review editor"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="review-customer-name"
                className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
              >
                Customer Name *
              </label>
              <input
                id="review-customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Tariq Khan"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>

            <div>
              <label
                htmlFor="review-location"
                className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
              >
                City *
              </label>
              <input
                id="review-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Mingora, Swat"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-md text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <span className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5">
                Star Rating (1–5) *
              </span>
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8]">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = starValue <= rating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => setRating(starValue)}
                      aria-label={`Set ${starValue} star rating`}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <span
                        className={`material-symbols-outlined text-[24px] ${
                          active ? 'text-[#D4AF37]' : 'text-[#D5D1C8]'
                        }`}
                        style={{
                          fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0",
                        }}
                      >
                        star
                      </span>
                    </button>
                  );
                })}
                <span className="ml-2 text-body-sm font-semibold text-[#0D0F12] tabular-nums">
                  {rating}.0 / 5
                </span>
              </div>
            </div>

            <div>
              <span className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5">
                Visibility
              </span>
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className={`w-full px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  visible
                    ? 'bg-[#F5E7BC]/65 border-[#D4AF37]/50 text-[#6B5210]'
                    : 'bg-[#FFFFFF] border-[#E5E0D8] text-[#5A5D64]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[19px]">
                    {visible ? 'visibility' : 'visibility_off'}
                  </span>
                  <span className="text-body-sm font-semibold">
                    {visible ? 'Show on Website' : 'Hidden'}
                  </span>
                </div>
                <span className="font-label-caps text-[10px] uppercase font-bold">
                  {visible ? 'SHOW' : 'HIDE'}
                </span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="review-quote"
              className="block font-label-caps text-label-caps uppercase text-[#0D0F12] mb-1.5"
            >
              Review Text *
            </label>
            <textarea
              id="review-quote"
              rows={4}
              required
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="Write the customer review here..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D8] text-body-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12] resize-none"
            />
          </div>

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
              <span>{editingReview ? 'Save Changes' : 'Publish Review'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
