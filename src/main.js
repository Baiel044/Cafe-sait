import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router.js';
import { locale } from './i18n.js';
import { setOnUnauthorized } from './api/index.js';
import { useAuth } from './stores/auth.js';
import '@fontsource-variable/manrope';
import '@fontsource-variable/unbounded';
import './styles/main.css';

document.documentElement.lang = locale.value;
const pinia = createPinia();
createApp(App).use(pinia).use(router).mount('#app');

// Токен эскирсе же кызматкер бөгөттөлсө — кирүү барагына
setOnUnauthorized(() => {
  useAuth(pinia).logout();
  if (router.currentRoute.value.meta.roles) router.push({ path: '/login', query: { next: router.currentRoute.value.fullPath } });
});
