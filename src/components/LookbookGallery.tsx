import React, { useEffect, useState } from 'react';
import { GalleryPhoto } from '../types';
import { navigateTo } from '../utils/router';
import { ResilientImage } from './ResilientImage';

interface LookbookGalleryProps {
  photos: GalleryPhoto[];
  variant: 'full' | 'strip';
  storeName?: string;
}

export const LookbookGallery: React.FC<LookbookGalleryProps> = ({
  photos,
  variant,
  storeName = 'AKZ Perfumes',
}) => {
  const visiblePhotos = photos.filter((photo) => photo.visible);
  const displayedPhotos =
    variant === 'strip' ? visiblePhotos.slice(0, 4) : visiblePhotos;

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % visiblePhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + visiblePhotos.length) % visiblePhotos.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, visiblePhotos.length]);

  if (visiblePhotos.length === 0) return null;

  const activePhoto =
    lightboxIndex !== null && visiblePhotos[lightboxIndex]
      ? visiblePhotos[lightboxIndex]
      : null;

  return (
    <>
      {variant === 'strip' ? (
        <section className="w-full bg-[#09090B] text-[#F6F4F0] py-14 lg:py-20 border-t border-white/10">
          <div className="max-w-[1380px] mx-auto px-margin lg:px-margin-desktop space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E5C158]">
                  Behind the Craft &amp; Unboxing
                </p>
                <h2 className="font-serif text-[32px] sm:text-[38px] font-semibold text-[#F6F4F0] mt-1 leading-tight">
                  AKZ Lookbook &amp; Packaging
                </h2>
              </div>

              <button
                type="button"
                onClick={() => navigateTo('#/about')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/[0.06] hover:bg-[#D4AF37] text-[#F6F4F0] hover:text-[#09090B] border border-[#D4AF37]/35 font-sans text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                <span>View Full Lookbook ({visiblePhotos.length})</span>
                <span className="material-symbols-outlined text-[16px]">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {displayedPhotos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 bg-[#0D0F12] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                >
                  <ResilientImage
                    src={photo.imageUrl}
                    alt={photo.caption || `${storeName} lookbook photograph`}
                    fallbackTitle={storeName}
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/20 to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />
                  <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#09090B]/70 border border-white/15 text-[#E5C158] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="material-symbols-outlined text-[16px]">
                      zoom_in
                    </span>
                  </div>
                  {photo.caption && (
                    <p className="absolute bottom-3 left-3.5 right-3.5 text-[12px] text-[#F6F4F0] line-clamp-2 leading-snug">
                      {photo.caption}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <div className="space-y-8 pt-6">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#AA7C11] font-semibold">
              Editorial Gallery &amp; Unboxing
            </p>
            <h2 className="font-serif text-[32px] sm:text-[40px] font-semibold text-[#09090B] mt-1">
              AKZ Lookbook &amp; Packaging
            </h2>
            <p className="text-[14.5px] text-[#5A5D64] mt-2">
              Click any photograph below to inspect packaging textures, raw botanicals, and our Mingora consultation space.
            </p>
          </div>

          <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
            {displayedPhotos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative w-full break-inside-avoid rounded-2xl overflow-hidden border border-[#E5E0D8] bg-[#0D0F12] shadow-[0_12px_30px_-14px_rgba(13,15,18,0.16)] block text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <div className={idx % 3 === 1 ? 'aspect-[4/5]' : 'aspect-[4/3]'}>
                  <ResilientImage
                    src={photo.imageUrl}
                    alt={photo.caption || `${storeName} gallery visual`}
                    fallbackTitle={storeName}
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/20 to-transparent" />
                <span className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#09090B]/75 backdrop-blur-md border border-[#D4AF37]/35 text-[#E5C158] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="material-symbols-outlined text-[18px]">
                    open_in_full
                  </span>
                </span>
                {photo.caption && (
                  <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5">
                    <p className="text-[13px] sm:text-[14px] text-[#F6F4F0] leading-snug">
                      {photo.caption}
                    </p>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Click-to-Enlarge Lightbox Modal */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption || 'Lookbook photo preview'}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-[#09090B]/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl flex flex-col items-center gap-4"
          >
            <div className="w-full flex items-center justify-between text-[#F6F4F0]">
              <span className="text-[12px] uppercase tracking-[0.18em] text-[#E5C158] font-medium tabular-nums">
                Lookbook {lightboxIndex + 1} / {visiblePhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close photo preview"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="relative w-full max-h-[75vh] aspect-[4/3] rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-[#0D0F12] shadow-2xl flex items-center justify-center">
              <ResilientImage
                src={activePhoto.imageUrl}
                alt={activePhoto.caption || `${storeName} lookbook preview`}
                fallbackTitle={storeName}
                className="w-full h-full object-contain"
              />

              {visiblePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + visiblePhotos.length) %
                          visiblePhotos.length
                      )
                    }
                    aria-label="Previous lookbook photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#09090B]/80 hover:bg-[#D4AF37] text-[#F6F4F0] hover:text-[#09090B] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      chevron_left
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex + 1) % visiblePhotos.length
                      )
                    }
                    aria-label="Next lookbook photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#09090B]/80 hover:bg-[#D4AF37] text-[#F6F4F0] hover:text-[#09090B] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      chevron_right
                    </span>
                  </button>
                </>
              )}
            </div>

            {activePhoto.caption && (
              <p className="text-center font-serif text-[18px] text-[#F6F4F0] max-w-2xl">
                {activePhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};
