import { createApp } from 'vue';
import Landing from './Landing.vue';
import { locale } from '../i18n.js';
import '@fontsource-variable/manrope';
import '@fontsource-variable/unbounded';
import '../styles/main.css';

document.documentElement.lang = locale.value;
createApp(Landing).mount('#app');
