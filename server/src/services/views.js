// Заказдын ар кандай көрүнүштөрү (ким эмнени көрөт).
export const ORDER_INCLUDE = {
  items: { orderBy: { id: 'asc' } },
  status_history: { orderBy: { id: 'asc' }, select: { status: true, at: true } },
};

export const fullView = (o) => ({ ...o, order_day: undefined });

// Кардарга: аты/телефону жана ички маалыматсыз
export const statusView = (o) => ({
  id: o.id,
  order_number: o.order_number,
  status: o.status,
  type: o.type,
  table_number: o.table_number,
  total_amount: o.total_amount,
  payment_method: o.payment_method,
  paid_at: o.paid_at,
  payment_claimed_at: o.payment_claimed_at,
  created_at: o.created_at,
  status_history: o.status_history,
  items: o.items.map((i) => ({
    item_name: i.item_name,
    item_name_ru: i.item_name_ru,
    quantity: i.quantity,
    line_total: i.line_total,
  })),
});

// Кухня экранында баалар жана суммалар көрсөтүлбөйт
export const kitchenView = (o) => ({
  id: o.id,
  order_number: o.order_number,
  type: o.type,
  table_number: o.table_number,
  comment: o.comment,
  status: o.status,
  created_at: o.created_at,
  paid_at: o.paid_at,
  updated_at: o.updated_at,
  items: o.items.map((i) => ({
    item_name: i.item_name,
    item_name_ru: i.item_name_ru,
    quantity: i.quantity,
    category_id: i.category_id,
  })),
});
