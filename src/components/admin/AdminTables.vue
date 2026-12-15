<template>
  <section class="stack">
    <div class="row">
      <h2>{{ t('tables') }} ({{ tables.length }})</h2><div class="spacer" />
      <button class="btn" @click="printAll">🖨 {{ t('printQr') }} (PDF)</button>
      <button class="btn btn-primary" @click="add">＋ {{ t('addTable') }}</button>
    </div>
    <div class="tgrid">
      <article v-for="tb in tables" :key="tb.id" class="card tcard">
        <b class="tn">{{ t('tableNo') }}{{ tb.number }}</b>
        <img v-if="qrs[tb.id]" :src="qrs[tb.id]" :alt="'QR ' + tb.number" width="160" height="160" />
        <a :href="tableUrl(tb.qr_token)" target="_blank" class="small link">{{ t('customerSite') }} ↗</a>
        <div class="row">
          <button class="btn btn-sm" @click="regen(tb)">↻ {{ t('regenerate') }}</button>
          <button class="btn btn-sm btn-danger" @click="del(tb)">🗑</button>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { qrDataUrl, tableUrl } from '../../utils/qr.js';
import { printHtml, esc } from '../../utils/print.js';
import { toastError } from '../../utils/toast.js';

const tables = ref([]);
const qrs = reactive({});
const cafeName = ref('');

async function load() {
  try {
    const d = await api.adminData();
    tables.value = d.tables;
    cafeName.value = d.settings.name;
    for (const tb of d.tables) qrs[tb.id] = await qrDataUrl(tableUrl(tb.qr_token), 320);
  } catch (e) {
    toastError(e);
  }
}
onMounted(load);

const wrap = (fn) => async (...a) => {
  try {
    await fn(...a);
    await load();
  } catch (e) {
    toastError(e);
  }
};
const add = wrap(() => api.addTable());
const regen = wrap((tb) => api.regenerateTableQr(tb.id));
const del = wrap((tb) => confirm(`${t('delete')}: ${t('tableNo')}${tb.number}?`) && api.deleteTable(tb.id));

function printAll() {
  const cards = tables.value
    .map(
      (tb) => `<div class="q"><div class="cafe">${esc(cafeName.value)}</div><img src="${qrs[tb.id]}"><div class="n">Стол № ${tb.number}</div><div class="h">Сканерлеп, заказ бериңиз<br>Отсканируйте, чтобы заказать</div></div>`,
    )
    .join('');
  printHtml(`<div class="g">${cards}</div>`, {
    title: 'QR столдор',
    css: `@page{size:A4;margin:10mm}body{font-family:Arial,sans-serif;margin:0}.g{display:grid;grid-template-columns:1fr 1fr;gap:8mm}
      .q{border:1px dashed #999;border-radius:6mm;padding:6mm;text-align:center;break-inside:avoid}.q img{width:55mm;height:55mm}
      .cafe{font-weight:bold;font-size:14pt}.n{font-size:22pt;font-weight:bold;margin:2mm 0}.h{font-size:10pt;color:#444}`,
  });
}
</script>

<style scoped>
.tgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 0.8rem; }
.tcard { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
.tn { font-size: 1.2rem; }
</style>
