<template>
  <span v-if="order.paid_at" class="badge b-ready">✓ {{ t('prepaid') }}</span>
  <span v-else-if="order.payment_claimed_at" class="badge b-pending">📱 {{ t('claimed') }}</span>
</template>

<script setup>
import { t } from '../i18n.js';
defineProps({ order: { type: Object, required: true } });
</script>
