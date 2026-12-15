<template>
  <div>
    <StaffBar :title="t('admin')" />
    <div class="container">
      <div class="seg tabs">
        <button v-for="tb in tabs" :key="tb" :class="{ on: tab === tb }" @click="tab = tb">{{ t(tb) }}</button>
      </div>
      <component :is="comp" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { t } from '../i18n.js';
import StaffBar from '../components/StaffBar.vue';
import AdminMenu from '../components/admin/AdminMenu.vue';
import AdminTables from '../components/admin/AdminTables.vue';
import AdminStaff from '../components/admin/AdminStaff.vue';
import AdminSettings from '../components/admin/AdminSettings.vue';
import AdminRefunds from '../components/admin/AdminRefunds.vue';
import AdminAudit from '../components/admin/AdminAudit.vue';

const map = { menu: AdminMenu, tables: AdminTables, staff: AdminStaff, settings: AdminSettings, refunds: AdminRefunds, auditLog: AdminAudit };
const tabs = Object.keys(map);
const tab = ref(sessionStorage.getItem('admin-tab') || 'menu');
const comp = computed(() => {
  sessionStorage.setItem('admin-tab', tab.value);
  return map[tab.value] || AdminMenu;
});
</script>

<style scoped>
.tabs { margin-bottom: 1rem; }
</style>
