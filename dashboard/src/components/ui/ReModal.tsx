import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Global modal stack so nested modals manage body scroll lock and Escape safely
const openModalStack: symbol[] = [];

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClassName?: string;
}

const ReModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClassName = 'max-w-lg',
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const modalIdRef = useRef<symbol>(Symbol('ReModal'));
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const modalId = modalIdRef.current;
    openModalStack.push(modalId);
    if (openModalStack.length === 1) {
      document.body.style.overflow = 'hidden';
    }

    const previousActive = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      const topId = openModalStack[openModalStack.length - 1];
      if (topId !== modalId) return;

      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusable.length === 0) {
          e.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) {
        openModalStack.splice(idx, 1);
      }
      if (openModalStack.length === 0) {
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', handleKeyDown);
      previousActive?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const modalRoot = document.body;

  return createPortal(
    <div className="fixed inset-0 flex items-center justify-center p-4 z-9999">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-[#181c32]/60 backdrop-blur-md animate-in fade-in duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Content */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`relative w-full ${maxWidthClassName} max-h-[90vh] flex flex-col bg-card text-card-foreground rounded-3xl border border-border/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] animate-in zoom-in-95 fade-in duration-300 outline-none overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 p-6 pb-4 shrink-0 border-b border-border/40">
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="text-lg font-bold text-foreground break-words">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="mt-1 text-xs font-semibold text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex items-center justify-center shrink-0 transition-all w-9 h-9 rounded-xl bg-muted/60 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
          {children}
        </div>

        {footer && (
          <div className="flex justify-end gap-3 p-6 pt-4 shrink-0 border-t border-border/40 bg-muted/10">
            {footer}
          </div>
        )}
      </div>
    </div>,
    modalRoot
  );
};

export { ReModal };
export default ReModal;
