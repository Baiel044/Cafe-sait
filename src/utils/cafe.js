// Кафенин аты: билдде VITE конфигинен (CAFE_NAME), андан кийин базадагы жөндөөдөн.
import { ref, watchEffect } from 'vue';

const KEY = 'cafe-name';
export const cafeName = ref(localStorage.getItem(KEY) || __CAFE_NAME__);
watchEffect(() => (document.title = `${cafeName.value} — онлайн заказ`));

export function setCafeName(name) {
  if (!name) return;
  cafeName.value = name;
  localStorage.setItem(KEY, name);
}
