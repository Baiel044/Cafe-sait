import { reactive } from 'vue';
import { errText } from '../i18n.js';

export const toastState = reactive({ text: '', error: false, timer: null });

export function toast(text, error = false) {
  clearTimeout(toastState.timer);
  toastState.text = text;
  toastState.error = error;
  toastState.timer = setTimeout(() => (toastState.text = ''), error ? 4500 : 2500);
}

export const toastError = (e) => {
  if (!e?.status) console.error(e);
  toast(errText(e), true);
};
