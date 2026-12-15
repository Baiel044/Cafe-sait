import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router.js';
import { locale } from './i18n.js';
import './styles/main.css';

document.documentElement.lang = locale.value;
createApp(App).use(createPinia()).use(router).mount('#app');
