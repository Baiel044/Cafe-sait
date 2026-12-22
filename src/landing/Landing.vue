<template>
  <div class="land">
    <header class="top">
      <div class="w top-in">
        <a class="brand" href="#top"><svg viewBox="-36 -50 72 52" aria-hidden="true"><path :d="HORN" /></svg>{{ c.brand }}</a>
        <nav class="nav" :class="{ shown: menuOpen }" :aria-label="c.brand">
          <a v-for="[id, name] in c.nav" :key="id" :href="'#' + id" @click="menuOpen = false">{{ name }}</a>
          <a class="nav-tel num" :href="tel">{{ PHONE }}</a>
        </nav>
        <a class="tel num" :href="tel">{{ PHONE }}</a>
        <div class="langs" role="group" aria-label="Language">
          <button v-for="[l, n] in [['ky', 'KG'], ['ru', 'RU']]" :key="l" type="button" :aria-pressed="locale === l" @click="setLocale(l)">{{ n }}</button>
        </div>
        <a class="cta small" :href="waUrl()" target="_blank" rel="noopener">WhatsApp</a>
        <button type="button" class="burger" :aria-label="menuOpen ? c.closeMenu : c.openMenu" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="menuOpen ? 'M6 6l12 12M18 6 6 18' : 'M4 8h16M4 16h16'" /></svg>
        </button>
      </div>
    </header>

    <main id="top">
      <section class="hero">
        <div class="w hero-in">
          <div>
            <h1>{{ c.h1 }}</h1>
            <p class="lead">{{ c.lead }}</p>
            <div class="acts">
              <a class="cta" href="#contact">{{ c.cta }}</a>
              <a class="ghost" href="./#/" target="_blank" rel="noopener">{{ c.demo }}</a>
            </div>
            <a v-if="promo" class="offer" href="#price"><b>{{ c.promo }} {{ promo.untilText[locale] }}:</b><span>{{ c.promoLine(money(promo.setup), money(PRICE.setup)) }}</span></a>
          </div>
          <OrderSim :key="locale" :s="c.sim" />
        </div>
      </section>

      <section id="features" class="w sec">
        <h2>{{ c.whyTitle }}</h2>
        <ul class="why">
          <li v-for="[ic, title, text] in c.why" :key="ic">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[ic]" /></svg>
            <div><h3>{{ title }}</h3><p>{{ text }}</p></div>
          </li>
        </ul>
      </section>

      <section class="tint">
        <div class="w sec">
          <h2>{{ c.modTitle }}</h2>
          <div class="mods">
            <article v-for="m in c.modules" :key="m.id" class="mod" :class="'m-' + m.id">
              <div class="shot"><img :src="m.img" :alt="m.name" loading="lazy" decoding="async" /></div>
              <div class="mod-txt">
                <h3>{{ m.name }}</h3>
                <p>{{ m.text }}</p>
                <div class="mod-foot"><span>{{ c.included }}</span><button type="button" :aria-label="`${c.more}: ${m.name}`" @click="openModule(m)">{{ c.more }}</button></div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="w sec">
        <h2>{{ c.baTitle }}</h2>
        <p class="sub">{{ c.baText }}</p>
        <BeforeAfter :c="c" />
        <dl class="facts">
          <div v-for="[n, text] in c.facts" :key="text"><dt class="num">{{ n }}</dt><dd>{{ text }}</dd></div>
        </dl>
      </section>

      <section id="steps" class="tint">
        <div class="w sec">
          <h2>{{ c.stepsTitle }}</h2>
          <ol class="steps">
            <li v-for="([title, text], i) in c.steps" :key="i"><b class="num" aria-hidden="true">{{ i + 1 }}</b><h3>{{ title }}</h3><p>{{ text }}</p></li>
          </ol>
        </div>
      </section>

      <section id="price" class="w sec">
        <h2>{{ c.priceTitle }}</h2>
        <div class="prices">
          <div v-for="[name, sum, list, old] in [[c.setup, promo ? promo.setup : PRICE.setup, c.setupList, promo && PRICE.setup], [c.monthly, PRICE.monthly, c.monthlyList]]" :key="name">
            <div class="price-top"><h3>{{ name }}</h3><span v-if="old" class="tag">{{ c.promo }} {{ promo.untilText[locale] }}</span></div>
            <p class="sum num">{{ money(sum) }} <small>{{ c.som }}</small></p>
            <p v-if="old" class="old num">{{ c.oldPrice }}: <s>{{ money(old) }} {{ c.som }}</s></p>
            <ul><li v-for="x in list" :key="x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ x }}</li></ul>
          </div>
        </div>
        <div class="halves">
          <p>{{ c.payTitle }}</p>
          <ul><li v-for="x in c.pay" :key="x"><b class="num">50%</b> {{ x }}</li></ul>
        </div>
        <p class="sub">{{ c.priceNote }}</p>
      </section>

      <section id="faq" class="tint">
        <div class="w sec faq">
          <h2>{{ c.faqTitle }}</h2>
          <div>
            <details v-for="([q, a], i) in c.faq" :key="i" name="faq">
              <summary>{{ q }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></summary>
              <p>{{ a }}</p>
            </details>
          </div>
        </div>
      </section>

      <section id="contact" class="contact">
        <div class="w sec contact-in">
          <div>
            <h2>{{ c.formTitle }}</h2>
            <p class="lead">{{ c.formText }}</p>
            <p class="or">{{ c.orCall }}<a class="num" :href="tel">{{ PHONE }}</a></p>
          </div>
          <div v-if="sentUrl" class="form done" role="status">
            <h3>{{ c.sentTitle }}</h3>
            <p>{{ c.sentText }}</p>
            <a class="cta" :href="sentUrl" target="_blank" rel="noopener">{{ c.sentLink }}</a>
          </div>
          <form v-else ref="formEl" class="form" novalidate @submit.prevent="submit">
            <label><span>{{ c.name }}</span><input v-model="form.name" type="text" autocomplete="name" maxlength="60" :aria-invalid="!!errors.name" /><small v-if="errors.name" role="alert">{{ c.errName }}</small></label>
            <label><span>{{ c.phone }}</span><input v-model="form.phone" type="tel" autocomplete="tel" maxlength="20" placeholder="0555 123 456" :aria-invalid="!!errors.phone" /><small v-if="errors.phone" role="alert">{{ c.errPhone }}</small></label>
            <label><span>{{ c.cafe }}</span><input v-model="form.cafe" type="text" autocomplete="organization" maxlength="60" /></label>
            <button class="cta" type="submit">{{ c.send }}</button>
          </form>
        </div>
      </section>
    </main>

    <footer class="foot">
      <div class="w foot-in">
        <span>© 2026 {{ c.brand }}</span>
        <a href="./#/" target="_blank" rel="noopener">{{ c.liveMenu }}</a>
        <a href="./photo-credits.html" target="_blank" rel="noopener">{{ c.credits }}</a>
        <button type="button" @click="privacyEl.showModal()">{{ c.privacy }}</button>
        <a :href="waUrl()" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </footer>

    <dialog ref="modEl" class="dlg wide" @click="closeOnBack" @close="current = null">
      <div v-if="current" class="dlg-in">
        <img :src="current.img" :alt="current.name" :class="{ tall: current.id === 'menu' }" />
        <div>
          <h2>{{ current.name }}</h2>
          <ul><li v-for="p in current.points" :key="p">{{ p }}</li></ul>
          <button type="button" class="plain" @click="modEl.close()">{{ c.close }}</button>
        </div>
      </div>
    </dialog>
    <dialog ref="privacyEl" class="dlg" @click="closeOnBack">
      <div class="dlg-in one">
        <h2>{{ c.privacy }}</h2>
        <p v-for="p in c.privacyText" :key="p">{{ p }}</p>
        <button type="button" class="plain" @click="privacyEl.close()">{{ c.close }}</button>
      </div>
    </dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, watch } from 'vue';
import { locale, setLocale } from '../i18n.js';
import { HORN } from '../utils/ornament.js';
import { startOfDayTs, addDays } from '../utils/time.js';
import { content, PHONE, PRICE, PROMO } from './content.js';
import OrderSim from './OrderSim.vue';
import BeforeAfter from './BeforeAfter.vue';

const ICONS = {
  phone: 'M7 3h10a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 17 21H7a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 7 3ZM10.5 18h3',
  ticket: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h12M16 13h.01',
  lang: 'M4 5h10v9H9l-3 3v-3H4V5ZM17 9h3v9h-2v3l-3-3h-4v-1',
};
const c = computed(() => content[locale.value] || content.ky);
const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const number = PHONE.replace(/\D/g, '');
const tel = 'tel:+' + number;
const waUrl = (text) => `https://wa.me/${number}${text ? '?text=' + encodeURIComponent(text) : ''}`;
watch(locale, () => (document.title = c.value.brand + ': ' + c.value.h1), { immediate: true });

// Акциянын акыркы күнү толук кирет, эртеси негизги баа чыгат
const promo = PROMO && Date.now() < startOfDayTs(addDays(PROMO.until, 1)) ? PROMO : null;

const menuOpen = ref(false);

// ---- «Толугураак» жана купуялуулук терезелери ----
const modEl = ref(null);
const privacyEl = ref(null);
const current = ref(null);
async function openModule(m) {
  current.value = m;
  await nextTick();
  modEl.value.showModal();
}
const closeOnBack = (e) => e.target === e.currentTarget && e.currentTarget.close();

// ---- Заявка: барак маалыматты сактабайт, WhatsApp'та даяр билдирүү ачат ----
const form = reactive({ name: '', phone: '', cafe: '' });
const errors = reactive({ name: false, phone: false });
const formEl = ref(null);
const sentUrl = ref('');
for (const k of ['name', 'phone']) watch(() => form[k], () => (errors[k] = false));
async function submit() {
  errors.name = form.name.trim().length < 2;
  errors.phone = !/^\+?[\d\s\-()]+$/.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length < 9;
  if (errors.name || errors.phone) {
    await nextTick();
    formEl.value.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  sentUrl.value = waUrl(c.value.message(form.name.trim(), form.phone.trim(), form.cafe.trim()));
  window.open(sentUrl.value, '_blank', 'noopener');
}
</script>

<style>
/* Бир фон (ак), бир кошумча (индиго), баскычтарга бир акцент (шафран) */
html { scroll-behavior: smooth; scroll-padding-top: 84px; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
</style>
<style scoped>
.land { background: #fff; color: var(--ink); font-size: 1.05rem; line-height: 1.55; }
.w { max-width: 1152px; margin: 0 auto; padding-left: 1.25rem; padding-right: 1.25rem; }
.sec { padding-top: clamp(4rem, 9vw, 7rem); padding-bottom: clamp(4rem, 9vw, 7rem); }
.tint { background: var(--bg); }
h1, h2, h3, p { margin: 0; }
h2 { font-size: clamp(1.65rem, 4.2vw, 2.5rem); font-weight: 700; line-height: 1.18; max-width: 20ch; text-wrap: balance; }
h3 { font-size: 1.2rem; font-weight: 700; line-height: 1.3; }
svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.sub { margin-top: 0.7rem; color: var(--muted); }
.cta, .ghost { display: inline-flex; align-items: center; justify-content: center; min-height: 54px; padding: 0.5rem 1.5rem; border-radius: 12px; font: inherit; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; transition: background 0.2s, border-color 0.2s; }
.cta { border: 0; background: var(--saffron); color: var(--ink); }
.cta:hover { background: #ffc355; }
.cta.small { min-height: 44px; padding: 0 1.1rem; }
.ghost { border: 1.5px solid #5a608a; color: #fff; }
.ghost:hover { border-color: #fff; }
a:focus-visible, button:focus-visible, summary:focus-visible { outline: 3px solid #c98a0c; outline-offset: 3px; border-radius: 8px; }

/* ---- Шапка ---- */
.top { position: sticky; top: 0; z-index: 20; background: #fff; border-bottom: 1px solid var(--line); }
.top-in { display: flex; align-items: center; gap: 1.4rem; min-height: 68px; }
.brand { display: inline-flex; align-items: center; gap: 0.6rem; font-family: var(--font-display); font-weight: 700; font-size: 1.05rem; color: var(--ink); text-decoration: none; white-space: nowrap; }
.brand svg { width: 34px; stroke-width: 7; }
.nav { display: flex; gap: 1.5rem; margin: 0 auto; }
.nav a { color: var(--ink); text-decoration: none; font-weight: 600; font-size: 1rem; white-space: nowrap; }
.nav a:hover { text-decoration: underline; text-underline-offset: 6px; text-decoration-thickness: 2px; text-decoration-color: var(--saffron); }
.nav .nav-tel { display: none; }
.tel { color: var(--ink); font-weight: 700; text-decoration: none; white-space: nowrap; }
.langs { display: flex; }
.langs button { min-width: 38px; min-height: 44px; border: 0; background: none; font: inherit; font-size: 0.92rem; font-weight: 700; color: var(--muted); cursor: pointer; }
.langs button[aria-pressed='true'] { color: var(--ink); text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 2px; }
.burger { display: none; flex: none; width: 44px; height: 44px; border: 0; background: none; color: var(--ink); padding: 8px; cursor: pointer; }
.burger svg { stroke-width: 2.2; }
@media (max-width: 1240px) { .nav { gap: 1.2rem; } .top-in { gap: 1rem; } }
@media (max-width: 1140px) { .tel { display: none; } }
@media (max-width: 940px) {
  .top-in { gap: 0.5rem; min-height: 62px; }
  .burger { display: block; margin-right: -8px; }
  .langs { margin-left: auto; }
  .nav { position: absolute; left: 0; right: 0; top: 100%; margin: 0; flex-direction: column; gap: 0; padding: 0.4rem 1.25rem 1rem; background: #fff; border-bottom: 1px solid var(--line); visibility: hidden; opacity: 0; transform: translateY(-8px); transition: opacity 0.2s, transform 0.25s var(--ease-out), visibility 0.2s; }
  .nav.shown { visibility: visible; opacity: 1; transform: none; }
  .nav a { padding: 0.85rem 0; border-bottom: 1px solid var(--line); font-size: 1.1rem; }
  .nav .nav-tel { display: block; border: 0; font-weight: 700; }
}
@media (max-width: 520px) { .cta.small { display: none; } .brand { font-size: 0.95rem; } }
@media (max-width: 359px) { .brand { font-size: 0.82rem; } .brand svg { display: none; } .langs button { min-width: 32px; } }

/* ---- Биринчи экран ---- */
.hero { background: var(--night); color: #fff; }
.hero-in { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 4rem; align-items: center; padding-top: clamp(2.5rem, 6vw, 5rem); padding-bottom: clamp(3rem, 7vw, 6rem); }
h1 { font-size: clamp(2.05rem, 5.1vw, 3.6rem); font-weight: 700; line-height: 1.1; letter-spacing: -0.025em; text-wrap: balance; }
.lead { margin-top: 1.3rem; font-size: 1.15rem; max-width: 34em; }
.hero .lead, .contact .lead { color: #d5d8e8; }
.acts { display: flex; flex-wrap: wrap; gap: 0.8rem; margin-top: 2rem; }
.offer { display: flex; flex-wrap: wrap; gap: 0 0.6rem; margin-top: 1.4rem; width: fit-content; color: #fff; text-decoration: none; }
.offer b { color: var(--saffron); }
.offer:hover span { text-decoration: underline; text-underline-offset: 4px; }
@media (max-width: 900px) { .hero-in { grid-template-columns: minmax(0, 1fr); gap: 2.8rem; } }
@media (max-width: 520px) { .acts > * { width: 100%; } }

/* ---- Артыкчылыктар: карточкасыз, сөлөкөт жана текст ---- */
.why { list-style: none; margin: clamp(2rem, 5vw, 3.5rem) 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); gap: 2.4rem 4rem; }
.why li { display: flex; gap: 1.2rem; }
.why svg { width: 34px; height: 34px; flex: none; margin-top: 0.1rem; stroke-width: 1.5; }
.why p { margin-top: 0.35rem; color: var(--muted); }

/* ---- Экрандар ---- */
.mods { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.5rem; margin-top: clamp(2rem, 5vw, 3.5rem); }
.mod { display: flex; flex-direction: column; background: #fff; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.shot { overflow: hidden; background: var(--night); }
.shot img { display: block; width: 100%; aspect-ratio: 1280 / 560; object-fit: cover; object-position: 0 0; }
.mod-txt { padding: 1.4rem 1.5rem 1.2rem; display: flex; flex-direction: column; flex: 1; }
.mod-txt p { margin: 0.4rem 0 1rem; color: var(--muted); }
.mod-foot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: 1rem; font-weight: 700; }
.mod-foot button { min-height: 44px; border: 0; background: none; font: inherit; font-weight: 700; color: var(--ink); text-decoration: underline; text-decoration-color: var(--saffron); text-decoration-thickness: 2px; text-underline-offset: 6px; cursor: pointer; }
.m-menu { grid-column: 1 / -1; flex-direction: row; background: var(--night); color: #fff; border: 0; }
.m-menu .shot { order: 2; width: 46%; height: 380px; padding: 2.4rem 0 0; display: grid; justify-items: center; }
.m-menu .shot img { width: min(300px, 82%); aspect-ratio: auto; height: auto; align-self: start; border-radius: 28px 28px 0 0; border: 7px solid #0d1022; border-bottom: 0; }
.m-menu .mod-txt { padding: 2.6rem; justify-content: center; }
.m-menu h3 { font-size: 1.7rem; font-family: var(--font-display); }
.m-menu p { color: #d5d8e8; font-size: 1.12rem; max-width: 24em; }
.m-menu .mod-foot { margin-top: 0.6rem; justify-content: flex-start; gap: 2rem; }
.m-menu button { color: #fff; }
@media (max-width: 720px) {
  .mods { grid-template-columns: minmax(0, 1fr); }
  .m-menu { flex-direction: column; }
  .m-menu .shot { order: 0; width: 100%; height: 320px; padding-top: 1.8rem; }
  .m-menu .mod-txt { padding: 1.5rem; }
}

/* ---- Мурун / азыр ---- */
.ba { margin-top: 2rem; }
.facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem 2rem; margin: 2.5rem 0 0; }
.facts dt { font-family: var(--font-display); font-weight: 700; font-size: 2.6rem; line-height: 1; }
.facts dd { margin: 0.5rem 0 0; color: var(--muted); }
@media (max-width: 720px) { .facts { grid-template-columns: 1fr 1fr; } }

/* ---- Кадамдар ---- */
.steps { list-style: none; margin: clamp(2rem, 5vw, 3.5rem) 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2rem; }
.steps li { position: relative; }
.steps b { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 12px; background: var(--night); color: #fff; font-family: var(--font-display); font-size: 1.15rem; margin-bottom: 1.1rem; }
.steps li:not(:last-child)::before { content: ''; position: absolute; left: 60px; right: -1.4rem; top: 22px; height: 2px; background: #c5c9d8; }
.steps p { margin-top: 0.35rem; color: var(--muted); }
@media (max-width: 860px) {
  .steps { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .steps li { padding: 0 0 2rem 4rem; }
  .steps li:last-child { padding-bottom: 0; }
  .steps b { position: absolute; left: 0; top: 0; margin: 0; }
  .steps li:not(:last-child)::before { left: 22px; right: auto; top: 54px; bottom: 8px; width: 2px; height: auto; }
}

/* ---- Баасы ---- */
.prices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: clamp(2rem, 5vw, 3rem); border: 1px solid var(--line); border-radius: 16px; }
.prices > div { padding: clamp(1.5rem, 4vw, 2.6rem); }
.prices > div + div { border-left: 1px solid var(--line); }
.sum { font-family: var(--font-display); font-weight: 700; font-size: clamp(2.3rem, 6vw, 3.6rem); line-height: 1.1; letter-spacing: -0.03em; margin: 0.8rem 0 1.4rem; white-space: nowrap; }
.sum small { font-size: 0.4em; letter-spacing: 0; }
.price-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; min-height: 34px; }
.tag { background: var(--saffron); font-weight: 700; font-size: 0.95rem; padding: 0.2rem 0.7rem; border-radius: 8px; }
.old { margin: -0.9rem 0 1.4rem; color: var(--muted); }
.old s { text-decoration-thickness: 2px; }
.halves { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem 2rem; margin-top: 1.6rem; }
.halves p { font-weight: 700; }
.halves ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.3rem 2rem; }
.halves b { font-weight: 800; }
.prices ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
.prices li { display: flex; align-items: center; gap: 0.7rem; }
.prices svg { width: 22px; height: 22px; flex: none; stroke: #b57a05; stroke-width: 2.6; }
@media (max-width: 720px) { .prices { grid-template-columns: minmax(0, 1fr); } .prices > div + div { border-left: 0; border-top: 1px solid var(--line); } }

/* ---- Суроолор ---- */
.faq { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.7fr); gap: 2rem 4rem; align-items: start; }
details { border-bottom: 1px solid #cfd3e0; }
summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.15rem 0; font-weight: 700; font-size: 1.12rem; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary svg { width: 24px; height: 24px; flex: none; stroke-width: 2.2; transition: transform 0.25s var(--ease-out); }
details[open] summary svg { transform: rotate(180deg); }
details p { padding: 0 2.5rem 1.3rem 0; color: #454a62; }
@supports (interpolate-size: allow-keywords) {
  details { interpolate-size: allow-keywords; }
  details::details-content { height: 0; overflow: clip; transition: height 0.3s var(--ease-out), content-visibility 0.3s allow-discrete; }
  details[open]::details-content { height: auto; }
}
@media (max-width: 860px) { .faq { grid-template-columns: minmax(0, 1fr); } }

/* ---- Заявка ---- */
.contact { background: var(--night); color: #fff; }
.contact-in { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 3rem 5rem; align-items: center; }
.or { margin-top: 2rem; color: #d5d8e8; }
.or a { display: block; width: fit-content; font-size: 1.5rem; font-weight: 700; color: #fff; text-decoration: none; }
.or a:hover { text-decoration: underline; text-underline-offset: 5px; text-decoration-color: var(--saffron); }
.form { display: grid; gap: 1.1rem; background: #fff; color: var(--ink); border-radius: 16px; padding: clamp(1.4rem, 4vw, 2.2rem); }
.form label { display: grid; gap: 0.35rem; }
.form span { font-weight: 700; font-size: 0.98rem; }
.form input { min-height: 50px; border-color: #a9aec2; }
.form input[aria-invalid='true'] { border-color: var(--danger); }
.form small { color: var(--danger); font-weight: 600; font-size: 0.92rem; }
.done .cta { justify-self: start; }
@media (max-width: 860px) { .contact-in { grid-template-columns: minmax(0, 1fr); } }

/* ---- Футер ---- */
.foot { background: var(--night); color: #c9cce0; border-top: 1px solid #343a5c; }
.foot-in { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 1.8rem; padding-top: 1.3rem; padding-bottom: calc(1.3rem + env(safe-area-inset-bottom)); font-size: 0.95rem; }
.foot-in > span { margin-right: auto; }
.foot a, .foot button { min-height: 44px; display: inline-flex; align-items: center; border: 0; background: none; padding: 0; font: inherit; color: inherit; text-decoration: none; cursor: pointer; }
.foot a:hover, .foot button:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }
@media (max-width: 720px) { .foot-in > span { width: 100%; } }

/* ---- Терезелер ---- */
.dlg { width: min(560px, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); padding: 0; border: 0; border-radius: 16px; color: var(--ink); overflow: auto; }
.dlg.wide { width: min(980px, calc(100vw - 2rem)); }
.dlg::backdrop { background: rgba(20, 23, 42, 0.6); }
.dlg[open] { animation: pop-in 0.3s var(--ease-out); }
.dlg-in > img { display: block; width: 100%; }
.dlg-in > img.tall { width: auto; max-width: 100%; height: min(56vh, 560px); margin: 0 auto; }
.dlg-in > div, .one { padding: 1.5rem; }
.dlg h2 { font-size: 1.5rem; }
.dlg ul { margin: 0.9rem 0 1.4rem; padding-left: 1.2rem; }
.dlg li { margin-bottom: 0.35rem; }
.one p { margin-top: 0.9rem; }
.one .plain { margin-top: 1.4rem; }
.plain { min-height: 46px; padding: 0 1.4rem; border: 1.5px solid var(--ink); border-radius: 12px; background: #fff; font: inherit; font-weight: 700; cursor: pointer; }
</style>
