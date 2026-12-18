import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

/**
 * Panel that slides up from the bottom (Facebook-style comments).
 * Close it with the ✕, a tap on the backdrop, Escape, or by dragging the handle down.
 * Children should be a flex column that fills the remaining height.
 */
export default function BottomSheet({ open, onClose, title, children }) {
  const { t } = useTranslation();
  const [dragY, setDragY] = useState(0);
  const startY = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      setDragY(0);
    };
  }, [open, onClose]);

  if (!open) return null;

  const onTouchStart = e => { startY.current = e.touches[0].clientY; };
  const onTouchMove  = e => {
    if (startY.current === null) return;
    setDragY(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    startY.current = null;
    if (dragY > 110) onClose(); else setDragY(0);
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/50 motion-safe:animate-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
        className="relative bg-card rounded-t-2xl shadow-2xl max-h-[85dvh] min-h-[40dvh] flex flex-col pb-[env(safe-area-inset-bottom)] transition-transform duration-200 motion-safe:animate-sheet-up"
      >
        {/* Drag area: handle + title */}
        <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} className="touch-none">
          <div className="pt-2.5 pb-1 flex justify-center">
            <span className="w-10 h-1.5 rounded-full bg-border" />
          </div>
          <div className="flex items-center justify-between px-4 pb-2.5 border-b border-border">
            <h2 className="text-base font-bold text-foreground">{title}</h2>
            <button
              onClick={onClose}
              aria-label={t('close')}
              className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-foreground active:scale-90 transition-transform"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 flex flex-col">{children}</div>
      </div>
    </div>,
    document.body
  );
}
