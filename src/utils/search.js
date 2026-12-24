// Менюдан издөө: аты, курамы жана алардын орусчасы боюнча. Кыргыз тамгасы жок клавиатура үчүн
// ө/ү/ң ордуна о/у/н жазса да табылат: «гош» → «гөштү», «Гөш-кесме».
const FOLD = { ө: 'о', ү: 'у', ң: 'н', ё: 'е' };
const fold = (s) => String(s || '').toLowerCase().replace(/[өүңё]/g, (c) => FOLD[c]);

/** Суроонун ар бир сөзү тамакта болушу керек. Кыска сөз сөздүн башынан гана изделет («уй» ≠ «буудай»). */
export function matcher(query) {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (item) => {
    const text = ' ' + fold([item.name, item.name_ru, item.description, item.description_ru].join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' ');
    return words.every((w) => text.includes(w.length < 3 ? ' ' + w : w));
  };
}
