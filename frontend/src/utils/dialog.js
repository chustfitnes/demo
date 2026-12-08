// ─── Imperative dialog API ───────────────────────────────────────────────────
// Brauzerning window.confirm / alert / prompt oynalari o'rniga ilova uslubidagi
// premium dialog. Istalgan joydan chaqiriladi va Promise qaytaradi:
//
//   if (await confirmDialog({ title, message })) { ... }
//   await alertDialog({ title, message });
//   const v = await choiceDialog({ title, options: [{ value, label }] });
//
// Dialogni <DialogHost /> (App.jsx ichida bir marta) chizadi.

let listener = null;
let queue = [];
let seq = 0;

const open = (config) =>
  new Promise((resolve) => {
    const item = { ...config, id: ++seq, resolve };
    if (listener) listener(item);
    else queue.push(item);
  });

export const subscribeDialog = (fn) => {
  listener = fn;
  queue.forEach(fn);
  queue = [];
  return () => {
    if (listener === fn) listener = null;
  };
};

export const confirmDialog = ({
  title = 'Tasdiqlash',
  message = '',
  confirmText = 'Tasdiqlash',
  cancelText = 'Bekor qilish',
  isDanger = false,
} = {}) => open({ kind: 'confirm', title, message, confirmText, cancelText, isDanger });

export const alertDialog = ({ title = 'Diqqat', message = '', confirmText = 'Tushunarli', isDanger = false } = {}) =>
  open({ kind: 'alert', title, message, confirmText, isDanger });

export const choiceDialog = ({ title = 'Tanlang', message = '', options = [], cancelText = 'Bekor qilish', value } = {}) =>
  open({ kind: 'choice', title, message, options, cancelText, value });
