<template>
  <div>
    <StaffBar :title="t('admin')" />
    <div class="container">
      <nav class="atabs" role="tablist">
        <button v-for="tb in tabs" :key="tb" role="tab" :aria-selected="tab === tb" :class="{ on: tab === tb }" @click="tab = tb">{{ t(tb) }}</button>
      </nav>
      <Transition name="tabfade" mode="out-in">
        <component :is="comp" :key="tab" />
      </Transition>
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
.atabs { display: flex; gap: 0.2rem; margin: 0.2rem 0 1.4rem; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
.atabs::-webkit-scrollbar { display: none; }
.atabs button { position: relative; flex: none; border: 0; background: none; font: inherit; font-weight: 700; color: var(--muted); padding: 0.75rem 0.9rem; cursor: pointer; border-radius: 10px 10px 0 0; transition: color 0.2s, background 0.2s; }
.atabs button:hover { color: var(--ink); background: rgba(28, 32, 56, 0.04); }
.atabs button::after { content: ''; position: absolute; left: 0.6rem; right: 0.6rem; bottom: -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--brand); transform: scaleX(0); transition: transform 0.3s var(--ease-out); }
.atabs button.on { color: var(--ink); }
.atabs button.on::after { transform: scaleX(1); }
.atabs button:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }
.tabfade-enter-active, .tabfade-leave-active { transition: opacity 0.18s, transform 0.18s var(--ease-out); }
.tabfade-enter-from { opacity: 0; transform: translateY(6px); }
.tabfade-leave-to { opacity: 0; }
</style>
