import React, { useEffect, useRef, useState } from 'react';
import { X, AlertTriangle, Info, Check } from 'lucide-react';
import { haptics } from '../utils/haptics';

/**
 * Premium dialog oynasi.
 * - Esc → yopadi, Enter → tasdiqlaydi
 * - Ochilganda asosiy tugmaga fokus beradi (klaviatura bilan ishlash qulay)
 * - onConfirm Promise qaytarsa — tugma "yuklanmoqda" holatiga o'tadi va
 *   qayta bosilishdan himoyalanadi (ikki marta o'chirish/yuborish bo'lmaydi)
 */
const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = "Tasdiqlash",
  message = "Rostdan o'chirishni istaysizmi?",
  confirmText = "O'chirish",
  cancelText = "Bekor qilish",
  isDanger = true,
  hideCancel = false,
  children,
}) => {
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef(null);
  const busyRef = useRef(false);

  const handleConfirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (isDanger) haptics.delete(); else haptics.medium();
      await onConfirm?.();
      onClose?.();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement;
    const t = setTimeout(() => confirmRef.current?.focus(), 30);
    const onKey = (e) => {
      if (e.key === 'Escape' && !busyRef.current) { e.preventDefault(); onClose?.(); }
      if (e.key === 'Enter' && confirmRef.current && !children) { e.preventDefault(); confirmRef.current.click(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    };
  }, [isOpen, onClose, children]);

  if (!isOpen) return null;

  const Icon = isDanger ? AlertTriangle : hideCancel ? Info : Check;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[3px] animate-fade-in p-0 sm:p-4"
      role="presentation"
    >
      <div className="absolute inset-0" onClick={() => !busy && onClose?.()} />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
        className="relative bg-overlay border border-default w-full sm:w-[92%] sm:max-w-[400px] rounded-t-2xl sm:rounded-2xl flex flex-col animate-scale-up shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0"
      >
        <button
          type="button"
          aria-label="Yopish"
          title="Yopish"
          onClick={onClose}
          disabled={busy}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center text-tertiary hover:text-primary hover:bg-subtle rounded-full transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>

        <div className="px-6 pt-6 pb-5 flex flex-col items-center text-center gap-3">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center border ${
              isDanger
                ? 'bg-state-danger-bg border-state-danger-border text-state-danger-text'
                : 'bg-subtle border-subtle text-primary'
            }`}
          >
            <Icon className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <h2 id="confirm-modal-title" className="text-15 font-[600] text-primary leading-snug pr-2 pl-2">
            {title}
          </h2>
          {message && (
            <p id="confirm-modal-message" className="text-13 text-secondary leading-relaxed whitespace-pre-line">
              {message}
            </p>
          )}
          {children}
        </div>

        <div className={`px-5 pb-5 grid gap-2.5 ${hideCancel || !onConfirm ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {!hideCancel && (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="btn-premium h-11 rounded-xl text-13 font-[500] text-primary border border-default bg-surface hover:bg-subtle"
            >
              {cancelText}
            </button>
          )}
          {onConfirm && (
            <button
              ref={confirmRef}
              type="button"
              onClick={handleConfirm}
              disabled={busy}
              aria-busy={busy}
              className={`btn-premium h-11 rounded-xl text-13 font-[600] flex items-center justify-center gap-2 ${
                isDanger
                  ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-[0_6px_16px_-6px_rgba(220,38,38,0.6)]'
                  : 'bg-primary text-inverse hover:opacity-90 shadow-[0_6px_16px_-8px_rgba(0,0,0,0.5)]'
              }`}
            >
              {busy && <span className="w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin" />}
              {confirmText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
