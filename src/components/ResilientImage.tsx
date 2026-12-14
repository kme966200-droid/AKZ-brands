import React, { useEffect, useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  invertOnFallback?: boolean;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'AKZ',
  invertOnFallback = false,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#09090B] via-[#0D0F12] to-[#241E14] text-center p-4 ${className}`}
      >
        <span
          className={`material-symbols-outlined text-[32px] mb-1 ${
            invertOnFallback ? 'text-[#F6F4F0]' : 'text-[#D4AF37]'
          }`}
        >
          spa
        </span>
        <span className="font-serif text-sm tracking-wide text-[#F6F4F0]/90 line-clamp-2">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
