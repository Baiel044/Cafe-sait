<template>
  <router-view />
  <div v-if="toastState.text" class="toast" :class="{ error: toastState.error }" role="status">{{ toastState.text }}</div>
</template>

<script setup>
import { toastState } from './utils/toast.js';
</script>
