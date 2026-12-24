<template>
  <div class="layout">
    <section class="card cats">
      <div class="row"><h2>{{ t('categories') }}</h2><div class="spacer" /><button class="btn btn-sm btn-primary" @click="editCat(null)">＋</button></div>
      <p class="small muted">{{ t('dragHint') }}</p>
      <ul>
        <li
          v-for="(c, i) in cats"
          :key="c.id"
          draggable="true"
          :class="{ sel: sel === c.id, off: !c.is_active, over: overIdx === i }"
          @click="sel = c.id"
          @dragstart="dragIdx = i"
          @dragover.prevent="overIdx = i"
          @dragleave="overIdx = null"
          @drop.prevent="drop(i)"
        >
          <span class="grip" aria-hidden="true">⠿</span>
          <span class="nm">{{ catName(c) }}</span>
          <span class="small muted">{{ countIn(c.id) }}</span>
          <button class="btn btn-ghost btn-sm" :aria-label="t('edit')" @click.stop="editCat(c)">✎</button>
          <span class="mv">
            <button class="btn btn-ghost btn-sm" :disabled="i === 0" aria-label="up" @click.stop="move(i, -1)">↑</button>
            <button class="btn btn-ghost btn-sm" :disabled="i === cats.length - 1" aria-label="down" @click.stop="move(i, 1)">↓</button>
          </span>
        </li>
      </ul>
      <label class="row small"><input v-model="showArchived" type="checkbox" class="sw" /> {{ t('archived') }}</label>
    </section>

    <section class="items">
      <div class="row"><h2>{{ catName(cats.find((c) => c.id === sel)) || t('items') }}</h2><div class="spacer" /><button class="btn btn-primary" :disabled="!sel" @click="editItem(null)">＋ {{ t('addItem') }}</button></div>
      <p v-if="!list.length" class="empty">{{ t('emptyCategory') }}</p>
      <div class="ilist">
        <article v-for="it in list" :key="it.id" class="card irow" :class="{ arch: it.is_archived }">
          <div class="pic"><img v-if="it.image_url" :src="it.image_url" alt="" /><span v-else>{{ it.emoji }}</span></div>
          <div class="body">
            <b>{{ it.name }}</b> <span v-if="!it.name_ru" class="badge b-cancelled">RU: {{ t('ruMissing') }}</span><span v-else class="small muted">{{ it.name_ru }}</span>
            <div class="small muted">{{ it.weight }} · {{ it.description }}</div>
            <div class="num price">{{ formatSom(it.price) }}<span v-for="p in portionsOf(it).slice(1)" :key="p.portion" class="small muted"> · {{ portionLabel(p.portion) }}: {{ formatSom(p.price) }}</span></div>
          </div>
          <div class="ctl">
            <label class="switch" :title="t('available')">
              <input type="checkbox" class="sw" :checked="it.is_available" :disabled="it.is_archived" @change="flag(it, { is_available: $event.target.checked })" />
              <span>{{ it.is_available ? t('available') : t('unavailable') }}</span>
            </label>
            <div class="row">
              <button class="btn btn-sm" @click="editItem(it)">✎ {{ t('edit') }}</button>
              <button v-if="!it.is_archived" class="btn btn-sm" @click="flag(it, { is_archived: true })">{{ t('archive') }}</button>
              <button v-else class="btn btn-sm" @click="flag(it, { is_archived: false })">{{ t('restore') }}</button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- категория -->
    <div v-if="catForm" class="modal-bg" @click.self="catForm = null">
      <form class="modal stack" @submit.prevent="saveCat">
        <h2>{{ catForm.id ? t('edit') : t('addCategory') }}</h2>
        <label class="field"><span>{{ t('name') }} (KG) *</span><input v-model="catForm.name_ky" type="text" required /></label>
        <label class="field"><span>{{ t('name') }} (RU)</span><input v-model="catForm.name_ru" type="text" /></label>
        <label class="row"><input v-model="catForm.is_active" type="checkbox" class="sw" /> {{ t('show') }}</label>
        <div class="row">
          <button v-if="catForm.id" type="button" class="btn btn-danger" @click="delCat">{{ t('delete') }}</button>
          <div class="spacer" />
          <button type="button" class="btn" @click="catForm = null">{{ t('close') }}</button>
          <button class="btn btn-primary">{{ t('save') }}</button>
        </div>
      </form>
    </div>

    <!-- позиция -->
    <div v-if="itemForm" class="modal-bg" @click.self="itemForm = null">
      <form class="modal stack" @submit.prevent="saveItem">
        <h2>{{ itemForm.id ? t('edit') : t('addItem') }}</h2>
        <label class="field"><span>{{ t('name') }} *</span><input v-model="itemForm.name" type="text" required maxlength="80" /></label>
        <label class="field"><span>{{ t('nameRu') }}</span><input v-model="itemForm.name_ru" type="text" maxlength="80" /></label>
        <label class="field"><span>{{ t('category') }}</span>
          <select v-model.number="itemForm.category_id"><option v-for="c in cats" :key="c.id" :value="c.id">{{ catName(c) }}</option></select>
        </label>
        <div class="grid grid-3">
          <label class="field"><span>{{ t('price') }} (сом) *</span><input v-model.number="itemForm.price" type="number" min="0.01" step="0.01" required /></label>
          <label class="field"><span>{{ t('weight') }}</span><input v-model="itemForm.weight" type="text" maxlength="30" /></label>
          <label class="field"><span>{{ t('weightRu') }}</span><input v-model="itemForm.weight_ru" type="text" maxlength="30" :placeholder="itemForm.weight" /></label>
        </div>
        <div class="field">
          <div class="grid grid-2">
            <label class="field"><span>{{ t('portionPrice', { p: '0,7' }) }}</span><input v-model.number="itemForm.price_07" type="number" min="0.01" step="0.01" :placeholder="itemForm.price ? suggestPrice(itemForm.price, 0.7) : ''" /></label>
            <label class="field"><span>{{ t('portionPrice', { p: '0,5' }) }}</span><input v-model.number="itemForm.price_05" type="number" min="0.01" step="0.01" :placeholder="itemForm.price ? suggestPrice(itemForm.price, 0.5) : ''" /></label>
          </div>
          <small class="muted">{{ t('portionHint') }}</small>
        </div>
        <label class="field"><span>{{ t('description') }}</span><textarea v-model="itemForm.description" maxlength="300"></textarea></label>
        <label class="field"><span>{{ t('descriptionRu') }}</span><textarea v-model="itemForm.description_ru" maxlength="300"></textarea></label>
        <div class="field">
          <span>{{ t('image') }} (JPG/PNG/WebP ≤ 2 МБ)</span>
          <div class="row">
            <div class="pic"><img v-if="itemForm.image_url" :src="itemForm.image_url" alt="" /><span v-else>{{ itemForm.emoji }}</span></div>
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="onImage" />
            <button v-if="itemForm.image_url" type="button" class="btn btn-sm" @click="itemForm.image_url = null">✕</button>
            <input v-model="itemForm.emoji" type="text" class="emoji" maxlength="4" aria-label="emoji" />
          </div>
        </div>
        <label class="row"><input v-model="itemForm.is_available" type="checkbox" class="sw" /> {{ t('available') }}</label>
        <div class="row"><div class="spacer" /><button type="button" class="btn" @click="itemForm = null">{{ t('close') }}</button><button class="btn btn-primary">{{ t('save') }}</button></div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../../api/index.js';
import { t, catName } from '../../i18n.js';
import { portionsOf, portionLabel, suggestPrice } from '../../../shared/portions.js';
import { formatSom } from '../../utils/money.js';
import { toast, toastError } from '../../utils/toast.js';

const cats = ref([]);
const items = ref([]);
const sel = ref(null);
const showArchived = ref(false);
const catForm = ref(null);
const itemForm = ref(null);
const dragIdx = ref(null);
const overIdx = ref(null);

async function load() {
  try {
    const d = await api.adminData();
    cats.value = d.categories;
    items.value = d.menu_items;
    if (!sel.value || !cats.value.some((c) => c.id === sel.value)) sel.value = cats.value[0]?.id ?? null;
  } catch (e) {
    toastError(e);
  }
}
onMounted(load);

const countIn = (cid) => items.value.filter((i) => i.category_id === cid && !i.is_archived).length;
const list = computed(() => items.value.filter((i) => i.category_id === sel.value && (showArchived.value || !i.is_archived)));

async function persistOrder(arr) {
  cats.value = arr;
  try {
    await api.reorderCategories(arr.map((c) => c.id));
  } catch (e) {
    toastError(e);
  }
}
function move(i, d) {
  const arr = [...cats.value];
  [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
  persistOrder(arr);
}
function drop(i) {
  overIdx.value = null;
  if (dragIdx.value === null || dragIdx.value === i) return;
  const arr = [...cats.value];
  const [x] = arr.splice(dragIdx.value, 1);
  arr.splice(i, 0, x);
  dragIdx.value = null;
  persistOrder(arr);
}

function editCat(c) {
  catForm.value = c
    ? { id: c.id, name_ky: c.name.ky, name_ru: c.name.ru, is_active: c.is_active }
    : { id: null, name_ky: '', name_ru: '', is_active: true };
}
async function saveCat() {
  try {
    const c = await api.saveCategory(catForm.value.id, catForm.value);
    catForm.value = null;
    await load();
    sel.value = c.id;
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
async function delCat() {
  try {
    await api.deleteCategory(catForm.value.id);
    catForm.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function editItem(it) {
  itemForm.value = it
    ? { ...it }
    : { id: null, category_id: sel.value, name: '', name_ru: '', description: '', description_ru: '', price: null, price_07: null, price_05: null, weight: '', weight_ru: '', image_url: null, emoji: '🍽️', is_available: true };
}
async function onImage(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  if (f.size > 2 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(f.type)) {
    toast(t('imageTooBig'), true);
    e.target.value = '';
    return;
  }
  // Демодо — localStorage'ка, серверде — Multer аркылуу /uploads'ка
  try {
    itemForm.value.image_url = await api.uploadImage(f, 480);
  } catch (err) {
    toastError(err);
  }
  e.target.value = '';
}
async function saveItem() {
  const f = itemForm.value;
  try {
    await api.saveMenuItem(f.id, {
      category_id: f.category_id,
      name: f.name,
      name_ru: f.name_ru,
      description: f.description,
      description_ru: f.description_ru,
      price: Number(f.price),
      price_07: Number(f.price_07) || null, // бош талаа — порция жок
      price_05: Number(f.price_05) || null,
      weight: f.weight,
      weight_ru: f.weight_ru,
      image_url: f.image_url,
      emoji: f.emoji || '🍽️',
      is_available: f.is_available,
    });
    itemForm.value = null;
    await load();
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
async function flag(it, flags) {
  try {
    await api.setItemFlags(it.id, flags);
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<style scoped>
.layout { display: grid; gap: 1rem; }
@media (min-width: 900px) { .layout { grid-template-columns: 320px 1fr; align-items: start; } }
.cats ul { list-style: none; padding: 0; margin: 0.5rem 0; }
.cats li { display: flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.4rem 0.35rem 0.6rem; border-radius: 10px; cursor: pointer; border: 1px solid transparent; transition: background 0.15s; }
.cats li:hover { background: var(--bg); }
.cats li.sel { background: var(--night); color: #fff; }
.cats li.sel .muted, .cats li.sel .grip, .cats li.sel .btn-ghost { color: #c9cce0; }
.cats li.off .nm { text-decoration: line-through; color: var(--muted); }
.cats li.over { border-color: var(--brand); border-style: dashed; }
.grip { cursor: grab; color: var(--muted); }
.nm { flex: 1; font-weight: 600; }
.mv { display: inline-flex; }
.ilist { display: grid; gap: 0.6rem; }
.irow { display: grid; grid-template-columns: 64px 1fr auto; gap: 0.5rem 0.9rem; align-items: center; padding: 0.7rem; animation: pop-in 0.3s var(--ease-out) both; }
@media (max-width: 560px) {
  .irow { grid-template-columns: 64px 1fr; }
  .ctl { grid-column: 1 / -1; flex-direction: row !important; justify-content: space-between; align-items: center !important; border-top: 1px solid var(--line); padding-top: 0.6rem; }
}
.irow.arch { opacity: 0.55; }
.pic { width: 64px; height: 64px; border-radius: 12px; background: var(--saffron-soft); display: grid; place-items: center; font-size: 2rem; overflow: hidden; flex: none; }
.pic img { width: 100%; height: 100%; object-fit: cover; }
.body { min-width: 0; }
.price { font-family: var(--font-display); font-weight: 600; margin-top: 0.2rem; }
.ctl { display: flex; flex-direction: column; gap: 0.4rem; align-items: flex-end; }
.switch { display: inline-flex; gap: 0.5rem; align-items: center; font-weight: 600; font-size: 0.9rem; cursor: pointer; }
.emoji { width: 64px !important; text-align: center; }
</style>
