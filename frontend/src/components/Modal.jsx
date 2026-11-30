import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl'
};

const focusableSelector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  closeLabel = 'Close dialog',
  disableClose = false,
  footer
}) => {
  const dialogRef = useRef(null);
  const restoreFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    restoreFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const focusable = dialog?.querySelectorAll(focusableSelector);
    (focusable?.[0] || dialog)?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !disableClose) {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const elements = Array.from(dialog.querySelectorAll(focusableSelector))
        .filter((element) => element.offsetParent !== null);
      if (elements.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      restoreFocusRef.current?.focus?.();
    };
  }, [isOpen, disableClose, onClose]);

  if (!isOpen) return null;

  return (
    <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !disableClose) onClose?.();
          }}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-modal-title"
            className={`w-full ${sizeClasses[size] || sizeClasses.md} max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl focus-visible:outline-none`}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <h2 id="app-modal-title" className="text-xl font-heading font-bold text-slate-900">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                disabled={disableClose}
                aria-label={closeLabel}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-50"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div>{children}</div>
            {footer && <div className="mt-6 border-t border-slate-100 pt-4">{footer}</div>}
          </motion.div>
    </motion.div>
  );
};

export default Modal;
