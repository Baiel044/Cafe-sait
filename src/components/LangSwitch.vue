<template>
  <div class="seg lang" role="group" aria-label="Language">
    <button :class="{ on: locale === 'ky' }" @click="setLocale('ky')">KG</button>
    <button :class="{ on: locale === 'ru' }" @click="setLocale('ru')">RU</button>
  </div>
</template>

<script setup>
import { locale, setLocale } from '../i18n.js';
</script>

<style scoped>
.lang button { padding: 0.3rem 0.6rem; min-height: 30px; font-size: 0.8rem; }
</style>
