import React, { useEffect, useState, useCallback } from 'react';
import ConfirmModal from './ConfirmModal';
import { subscribeDialog } from '../utils/dialog';
import { haptics } from '../utils/haptics';

// confirmDialog / alertDialog / choiceDialog chaqiruvlarini chizadi.
// App ichida bir marta joylashtiriladi.
const DialogHost = () => {
  const [stack, setStack] = useState([]);

  useEffect(() => subscribeDialog((item) => setStack((s) => [...s, item])), []);

  const current = stack[0];

  // Har bir dialog faqat bir marta yakunlanadi (onConfirm → onClose ketma-ketligi
  // navbatdagi dialogni noto'g'ri yopib qo'ymasligi uchun).
  const finishItem = useCallback((item, value) => {
    if (item.done) return;
    item.done = true;
    item.resolve(value);
    setStack((s) => s.filter((x) => x !== item));
  }, []);

  if (!current) return null;
  const finish = (value) => finishItem(current, value);

  if (current.kind === 'choice') {
    return (
      <ConfirmModal
        isOpen
        isDanger={false}
        title={current.title}
        message={current.message}
        cancelText={current.cancelText}
        onClose={() => finish(null)}
      >
        <div className="w-full flex flex-col gap-2 mt-1">
          {current.options.map((opt) => {
            const active = opt.value === current.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => { haptics.light(); finish(opt.value); }}
                className={`btn-premium h-11 w-full rounded-xl border text-13 font-[500] flex items-center justify-between px-4 ${
                  active ? 'border-primary bg-subtle text-primary' : 'border-default bg-surface text-primary hover:bg-subtle'
                }`}
              >
                <span>{opt.label}</span>
                {active && <span className="text-11 text-tertiary">joriy</span>}
              </button>
            );
          })}
        </div>
      </ConfirmModal>
    );
  }

  return (
    <ConfirmModal
      key={current.id}
      isOpen
      title={current.title}
      message={current.message}
      confirmText={current.confirmText}
      cancelText={current.cancelText}
      isDanger={current.isDanger}
      hideCancel={current.kind === 'alert'}
      onConfirm={() => finish(true)}
      onClose={() => finish(current.kind === 'alert' ? true : false)}
    />
  );
};

export default DialogHost;
