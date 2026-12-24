// Порциялар: толук (1), 0,7 жана 0,5. Баасын админ коёт; баасы жок порция сунушталбайт.
export const PORTIONS = [1, 0.7, 0.5];
const FIELD = { 1: 'price', 0.7: 'price_07', 0.5: 'price_05' };

/** Порциянын баасы; бул тамакта андай порция жок болсо — null. */
export const portionPrice = (item, portion = 1) => {
  const p = item?.[FIELD[portion]];
  return p === null || p === undefined ? null : Number(p);
};

/** Тамактын порциялары, чоңунан кичинесине: [{ portion, price }]. */
export const portionsOf = (item) =>
  PORTIONS.map((portion) => ({ portion, price: portionPrice(item, portion) })).filter(
    (x) => x.price !== null,
  );

export const portionLabel = (portion) => String(portion).replace('.', ',');

/** Чекте, кухняда жана отчетто көрүнгөн ат: «Лагман (0,5)». */
export const withPortion = (name, portion = 1) =>
  name && Number(portion) !== 1 ? `${name} (${portionLabel(portion)})` : name;

/** «400 г» → 0,5 порция үчүн «200 г». Салмагы сан менен жазылбаса, бош сап. */
export function portionWeight(weight, portion = 1) {
  if (portion === 1) return weight;
  const m = /^(\d+)\s*(г|мл)$/i.exec(String(weight || '').trim());
  return m ? `${Math.round(m[1] * portion)} ${m[2]}` : '';
}

/** Админге сунуш: толук баадан пропорция менен, 10 сомго тегеректелген. */
export const suggestPrice = (price, portion) => Math.round((price * portion) / 10) * 10;
