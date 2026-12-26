import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import './Modal.css';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  ariaLabelledBy?: string;
  children: React.ReactNode;
}

const openModalStack: symbol[] = [];

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, ariaLabelledBy, children }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const hasTitle = Boolean(title && title.trim().length > 0);
  const effectiveLabelledBy = hasTitle ? titleId : ariaLabelledBy;
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const modalToken = Symbol('modal');
    openModalStack.push(modalToken);
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      const isTopModal = openModalStack[openModalStack.length - 1] === modalToken;
      if (!isTopModal) return;

      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key === 'Tab') {
        const focusable = Array.from(modalRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) || []);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openModalStack.lastIndexOf(modalToken);
      if (index !== -1) {
        openModalStack.splice(index, 1);
      }
      if (openModalStack.length === 0) {
        document.body.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="modal-content cute-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={effectiveLabelledBy}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          {hasTitle ? <h2 id={titleId}>{title}</h2> : <span />}
          <button
            ref={closeButtonRef}
            type="button"
            className="close-btn"
            onClick={onClose}
            aria-label={t('common.close_dialog', 'Close dialog')}
          >
            <X size={24} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
