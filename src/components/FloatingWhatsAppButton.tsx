import React, { useEffect, useRef, useState } from 'react';
import { buildGreetingWhatsAppUrl } from '../utils/format';
import { WhatsAppIcon } from './WhatsAppIcon';

interface FloatingWhatsAppButtonProps {
  whatsappNumber: string;
  defaultMessage?: string;
}

interface DragPosition {
  x: number;
  y: number;
}

const BUTTON_SIZE = 56; // w-14 h-14 (56px)
const EDGE_MARGIN = 12;
const DRAG_THRESHOLD_PX = 5;

export const FloatingWhatsAppButton: React.FC<FloatingWhatsAppButtonProps> = ({
  whatsappNumber,
  defaultMessage,
}) => {
  const whatsappUrl = buildGreetingWhatsAppUrl(whatsappNumber, defaultMessage);

  const buttonRef = useRef<HTMLAnchorElement | null>(null);
  const [position, setPosition] = useState<DragPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    movedBeyondThreshold: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originLeft: 0,
    originTop: 0,
    movedBeyondThreshold: false,
  });

  const suppressNextClickRef = useRef(false);

  const clampToViewport = (x: number, y: number): DragPosition => {
    const maxX = Math.max(EDGE_MARGIN, window.innerWidth - BUTTON_SIZE - EDGE_MARGIN);
    const maxY = Math.max(EDGE_MARGIN, window.innerHeight - BUTTON_SIZE - EDGE_MARGIN);
    return {
      x: Math.min(Math.max(EDGE_MARGIN, x), maxX),
      y: Math.min(Math.max(EDGE_MARGIN, y), maxY),
    };
  };

  useEffect(() => {
    if (!position) return;
    const handleResize = () => {
      setPosition((prev) => (prev ? clampToViewport(prev.x, prev.y) : null));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [position]);

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = buttonRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      movedBeyondThreshold: false,
    };

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture unsupported in some environments
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const distance = Math.hypot(dx, dy);

    if (!state.movedBeyondThreshold && distance >= DRAG_THRESHOLD_PX) {
      state.movedBeyondThreshold = true;
      setIsDragging(true);
    }

    if (state.movedBeyondThreshold) {
      const next = clampToViewport(state.originLeft + dx, state.originTop + dy);
      setPosition(next);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const didDrag = state.movedBeyondThreshold;
    state.active = false;
    state.pointerId = null;
    state.movedBeyondThreshold = false;
    setIsDragging(false);

    if (didDrag) {
      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 150);
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  };

  const isOnRightHalf =
    position !== null &&
    typeof window !== 'undefined' &&
    position.x + BUTTON_SIZE / 2 > window.innerWidth / 2;

  return (
    <div
      style={
        position
          ? { left: `${position.x}px`, top: `${position.y}px` }
          : undefined
      }
      className={`fixed z-40 group flex items-center gap-3 select-none ${
        position ? '' : 'bottom-4 left-4 md:bottom-6 md:left-6'
      } ${isOnRightHalf ? 'flex-row-reverse' : 'flex-row'}`}
    >
      <div className={`animate-akz-float ${isDragging ? 'is-dragging' : ''}`}>
        <a
          ref={buttonRef}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClick={handleClick}
          aria-label="Chat on WhatsApp"
          title="Chat on WhatsApp"
          className={`touch-none w-14 h-14 rounded-full bg-[#15803D] hover:bg-[#166534] text-white border-2 border-[#D4AF37]/60 hover:border-[#E5C158] shadow-[0_12px_32px_-6px_rgba(21,128,61,0.55),0_0_18px_rgba(212,175,55,0.28)] flex items-center justify-center transition-transform duration-300 ${
            isDragging ? 'scale-105 cursor-grabbing' : 'hover:scale-110 cursor-pointer'
          }`}
        >
          <WhatsAppIcon className="w-7 h-7 pointer-events-none" />
        </a>
      </div>

      {/* Slide-out Gold-Bordered Label Pill on Hover / Focus */}
      <span
        role="tooltip"
        className={`pointer-events-none inline-flex items-center px-3.5 py-2 rounded-full bg-[#09090B]/95 backdrop-blur-md border border-[#D4AF37]/60 text-[#F6F4F0] text-[12px] font-medium tracking-wide shadow-[0_10px_28px_-6px_rgba(0,0,0,0.6)] transition-all duration-300 whitespace-nowrap ${
          isDragging
            ? 'opacity-0'
            : isOnRightHalf
            ? 'opacity-0 translate-x-3 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0'
            : 'opacity-0 -translate-x-3 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0'
        }`}
      >
        Chat on WhatsApp
      </span>
    </div>
  );
};
