import { ref } from 'vue';

export const locale = ref(localStorage.getItem('cafe-lang') || 'ky');
export function setLocale(l) {
  locale.value = l;
  localStorage.setItem('cafe-lang', l);
  document.documentElement.lang = l;
}

const ky = {
  menu: 'Меню', search: 'Тамак издөө…', all: 'Баары', add: 'Кошуу', unavailable: 'Жок',
  cart: 'Себет', cartEmpty: 'Себет бош', total: 'Жалпы', checkout: 'Заказ берүү', clear: 'Тазалоо',
  orderType: 'Заказдын түрү', dine_in: 'Кафеде', takeaway: 'Алып кетүү', table: 'Стол', tableNo: 'Стол №',
  yourName: 'Атыңыз', phone: 'Телефон', comment: 'Комментарий', commentHint: 'мисалы, «пиязсыз»',
  paymentMethod: 'Төлөм ыкмасы', cash: 'Накталай', card: 'Карта', qr: 'QR-төлөм',
  cashAtDesk: 'Кассада накталай', cardAtDesk: 'Кассада карта менен', qrPay: 'QR-төлөм (которуу)',
  qrHint: 'Төлөм келгенин банк тиркемесинен текшерип, анан ырастаңыз.', qrNext: 'Төлөм QR-коду заказ берилгенден кийин чыгат.',
  placeOrder: 'Заказ берүү', back: 'Артка', orderNo: 'Заказ №', notAccepting: 'Азыр заказ кабыл алынбайт',
  st_accepted: 'Кабыл алынды', st_paid: 'Төлөндү', st_cooking: 'Даярдалууда', st_ready: 'Даяр',
  st_served: 'Берилди', st_cancelled: 'Жокко чыгарылды', st_refunded: 'Кайтарылды', st_new: 'Жаңы',
  statusTitle: 'Заказдын статусу', newOrder: 'Жаңы заказ', toMenu: 'Менюга',
  payAtDeskMsg: 'Кассага барып, заказдын номерин айтып төлөңүз.',
  tagline: 'Кыргыз ашканасы', photoCredits: 'Сүрөттөрдүн авторлору', openNow: 'Азыр ачык', closedNow: 'Азыр жабык', itemsCount: 'тамак', addToCart: 'Себетке кошуу', yourOrder: 'Себетти ачуу',
  openMap: 'Картадан ачуу', toTop: 'Өйдө', weAreOpen: 'Азыр ачыкпыз', weAreClosed: 'Азыр жабыкпыз', callUs: 'Чалуу',
  login: 'Кирүү', logout: 'Чыгуу', password: 'Сырсөз', loginName: 'Логин', staffLogin: 'Кызматкерлер үчүн',
  loginTitle: 'Кызматкерлер үчүн кирүү', loginSub: 'Касса, ашкана жана башкаруу', showPw: 'Сырсөздү көрсөтүү', hidePw: 'Сырсөздү жашыруу', demoPick: 'Бир басуу менен кирүү',
  cashier: 'Касса', kitchen: 'Кухня', admin: 'Админ', owner: 'Ээси', customerSite: 'Кардар сайты',
  role_cashier: 'Кассир', role_cook: 'Ашпозчу', role_admin: 'Админ', role_owner: 'Ээси',
  shift: 'Смена', openShift: 'Сменаны ачуу', closeShift: 'Сменаны жабуу', openingCash: 'Кассадагы баштапкы накталай',
  closingCash: 'Кассадагы иш жүзүндөгү накталай', shiftClosedHint: 'Заказ кабыл алуу үчүн сменаны ачыңыз',
  orders: 'Заказдар', ordersCount: 'Заказдар', cancelled: 'Жокко чыгарылган', refunded: 'Кайтарылган',
  pay: 'Төлөө', paid: 'Төлөндү', cancel: 'Жокко чыгаруу', reason: 'Себеби', received: 'Алынган сумма',
  change: 'Сдача', receipt: 'Чек', print: 'Басып чыгаруу', close: 'Жабуу', save: 'Сактоо', delete: 'Өчүрүү',
  edit: 'Түзөтүү', create: 'Түзүү', served: 'Берилди', markServed: 'Берилди деп белгилөө', createOrder: 'Заказ түзүү',
  waiting: 'Төлөм күтүүдө', inKitchen: 'Кухняда', readyToServe: 'Даяр — берүү керек', history: 'Тарых',
  start: 'Баштоо', ready: 'Даяр', elapsed: 'өттү', noOrders: 'Заказ жок',
  categories: 'Категориялар', items: 'Позициялар', tables: 'Столдор', staff: 'Кызматкерлер', settings: 'Жөндөөлөр',
  auditLog: 'Аракеттер журналы', refunds: 'Кайтаруу', name: 'Аты', price: 'Баасы', weight: 'Салмагы/көлөмү',
  description: 'Курамы', category: 'Категория', image: 'Сүрөт', available: 'Бар', archive: 'Архивге', restore: 'Кайтаруу',
  archived: 'Архив', hidden: 'Жашырылган', show: 'Көрсөтүү', hide: 'Жашыруу', role: 'Ролу', active: 'Активдүү',
  blocked: 'Бөгөттөлгөн', block: 'Бөгөттөө', unblock: 'Бөгөттөн чыгаруу', newPassword: 'Жаңы сырсөз',
  cafeName: 'Кафенин аты', address: 'Дареги', hours: 'Иш убактысы', logo: 'Логотип (эмодзи же сүрөт)',
  acceptingOrders: 'Заказ кабыл алынат', hideUnavailable: 'Жок позицияларды сайттан жашыруу',
  kitchenAlert: 'Кухняда кызыл түскө боёо (мүнөт)', dayStart: 'Күндүн башталышы (саат)', paymentQr: 'Төлөм QR-коду',
  printQr: 'QR-коддорду басып чыгаруу', regenerate: 'Жаңыртуу', addTable: 'Стол кошуу',
  dashboard: 'Башкы панель', reports: 'Отчеттор', shifts: 'Сменалар', day: 'Күндүк', week: 'Жумалык', month: 'Айлык',
  turnover: 'Оборот', avgCheck: 'Орточо чек', byMethod: 'Төлөм ыкмасы боюнча', vsPrev: 'мурунку мезгилге карата',
  byHour: 'Саат боюнча оборот (бүгүн)', byDay: 'Күн боюнча оборот', top10: 'ТОП-10 позиция', byCategory: 'Категориялар боюнча үлүш',
  byCashier: 'Кассирлер боюнча сатуу', from: 'Баштап', to: 'Чейин', apply: 'Көрсөтүү', exportXlsx: 'Excel', exportPdf: 'PDF',
  qty: 'Саны', sum: 'Суммасы', date: 'Күнү', time: 'Убактысы', status: 'Статусу', method: 'Ыкмасы', opened: 'Ачылды',
  closed: 'Жабылды', expectedCash: 'Кассада болушу керек', difference: 'Айырма', zReport: 'Z-отчёт', xReport: 'X-отчёт',
  demoData: 'Демо тарых түзүү (45 күн)', resetDemo: 'Демону баштапкы абалга келтирүү', confirmReset: 'Бардык маалымат өчөт. Улантасызбы?',
  demoBanner: 'Демо: маалымат ушул браузерде гана сакталат. Касса, кухня жана админди башка өтмөктөрдө ачыңыз.',
  demoAccounts: 'Демо аккаунттар', soundOn: 'Үн күйгүзүү', required: 'Милдеттүү талаа', error: 'Ката',
  refundNeedsOwner: 'Кайтаруу ээсинин же админдин уруксаты менен гана', orderList: 'Заказдардын тизмеси',
  cashierCol: 'Кассир', allF: 'Баары', items_: 'позиция', customer: 'Кардар', noData: 'Маалымат жок',
  today: 'Бүгүн', last7: 'Акыркы 7 күн', thisMonth: 'Ушул ай', percentNA: 'салыштыруу жок', search2: 'Издөө',
  dragHint: 'Тартибин сүйрөп алмаштырыңыз', imageTooBig: 'Сүрөт 2 МБ дан ашпашы керек', addCategory: 'Категория кошуу',
  addItem: 'Позиция кошуу', addUser: 'Кызматкер кошуу', action: 'Аракет', user: 'Колдонуучу', when: 'Качан',
  oldValue: 'Мурунку', newValue: 'Жаңы', entity: 'Объект', walkIn: 'Кассадан', changeDue: 'Кайтарылуучу акча',
  openShiftFirst: 'Адегенде сменаны ачыңыз', printReceipt: 'Чекти басуу', reprint: 'Кайра басуу',
  tables_count: 'стол', scanToOrder: 'Сканерлеп, заказ бериңиз', emptyCategory: 'Бул категорияда позиция жок',
  madeBy: 'Сайтты жасаган:', nextCat: 'Кийинкиси:', unavailableNow: 'Бул тамак азыр жок', tableWord: 'Стол', tableFromQr: 'стол, QR-коддон белгиленди', closeSearch: 'Издөөнү жабуу', nothingFound: 'Мындай тамак жок. Башка сөз менен издеп көрүңүз.', clearSearch: 'Издөөнү тазалоо',
  cartHint: 'Менюдан тамак тандаңыз, ал ушул жерге түшөт.', errName: 'Атыңызды жазыңыз, кеминде 2 тамга', errPhone: 'Номерди толук жазыңыз, мисалы 0555\u00a0123\u00a0456', errTable: 'Столдун QR-кодун сканерлеңиз',
  now_accepted: 'Заказыңыз кабыл алынды', now_cooking: 'Тамагыңыз даярдалып жатат', now_ready: 'Тамагыңыз даяр', now_served: 'Тамагыңыз берилди', now_paid: 'Төлөндү, рахмат', now_cancelled: 'Заказ жокко чыгарылды', now_refunded: 'Акчаңыз кайтарылды',
  next_accepted: 'Кийинкиси: даярдалат. Барак өзү жаңырат.', next_cooking: 'Кийинкиси: даяр болот. Барак өзү жаңырат.', next_ready: 'Кассадан алыңыз.', next_cancelled: 'Суроо болсо, кассирге кайрылыңыз.', orderMore: 'Дагы заказ берүү', orderNotFound: 'Мындай заказ табылган жок. Шилтемени текшериңиз же менюга кайтыңыз.', orderSteps: 'Заказдын кадамдары',
  st_pending: 'Ырастоо күтүүдө', now_pending: 'Заказыңыз кассада', next_pending: 'Кассир чалып ырастайт, андан кийин даярдай баштайбыз.',
  toConfirm: 'Ырастоо керек', confirmOrder: 'Ырастоо', reject: 'Четке кагуу', confirmHint: 'Кардарга чалып тактаңыз. Ырасталганда заказ кухняга кетет.',
  closedOrders: 'Азыр жабыкпыз, заказ {from} – {to} аралыгында алынат', noShift: 'Касса азыр ачык эмес, ошондуктан заказ алынбайт. Кассирге кайрылыңыз.', noShiftDemo: 'Касса ачык эмес. Демо: «Кызматкерлер үчүн» бөлүмүнөн кассир болуп кирип, сменаны ачыңыз.',
  scanTable: 'Столдогу QR-кодду телефондун камерасы менен сканерлеңиз, меню ушул столго ачылат. Заказ ошондон кийин берилет.', takeawayHint: 'Кассир чалып ырастайт, ошондуктан номерди туура жазыңыз.',
  payQrTitle: 'QR менен төлөө', payQrMsg: 'Банк тиркемеси менен сканерлеп, {sum} которуңуз. Андан кийин «Төлөдүм» басыңыз.', iPaid: 'Төлөдүм', payClaimed: 'Кассага билдирдик. Кассир төлөмдү текшерип жатат.', prepaid: 'Төлөндү',
  claimed: '«Төлөдүм» басты, текшериңиз', prepay: 'Алдын ала төлөө', saveQr: 'QR-кодду сактоо',
  adminPin: 'Админдин PIN’и', adminPinHint: 'Тамак даяр же берилген. Жокко чыгарууну админ же ээси өз PIN’и менен ырастайт.', setPin: 'PIN', newPin: 'Жаңы PIN (4–8 сан)', pinHint: 'Берилген заказды жокко чыгарганда кассир ушул PIN’ди админден сурайт. Бош калтырсаңыз, PIN өчөт.',
  nameRu: 'Аты орусча', descriptionRu: 'Курамы орусча', weightRu: 'Салмагы орусча', ruMissing: 'орусчасы жок',
  hoursOn: 'Сайттан заказ {from} – {to} аралыгында гана кабыл алынат.', hoursOff: 'Бул жазуудан убакыт окулбады, заказ тегерек саат алынат. Мисалы: 09:00 – 23:00',
};

const ru = {
  menu: 'Меню', search: 'Поиск блюда…', all: 'Все', add: 'Добавить', unavailable: 'Нет в наличии',
  cart: 'Корзина', cartEmpty: 'Корзина пуста', total: 'Итого', checkout: 'Оформить заказ', clear: 'Очистить',
  orderType: 'Тип заказа', dine_in: 'В кафе', takeaway: 'С собой', table: 'Стол', tableNo: 'Стол №',
  yourName: 'Ваше имя', phone: 'Телефон', comment: 'Комментарий', commentHint: 'например, «без лука»',
  paymentMethod: 'Способ оплаты', cash: 'Наличные', card: 'Карта', qr: 'QR-оплата',
  cashAtDesk: 'Наличными на кассе', cardAtDesk: 'Картой на кассе', qrPay: 'QR-оплата (перевод)',
  qrHint: 'Проверьте поступление в приложении банка, затем подтвердите.', qrNext: 'QR-код для оплаты появится после оформления заказа.',
  placeOrder: 'Заказать', back: 'Назад', orderNo: 'Заказ №', notAccepting: 'Сейчас заказы не принимаются',
  st_accepted: 'Принят', st_paid: 'Оплачен', st_cooking: 'Готовится', st_ready: 'Готов',
  st_served: 'Выдан', st_cancelled: 'Отменён', st_refunded: 'Возврат', st_new: 'Новый',
  statusTitle: 'Статус заказа', newOrder: 'Новый заказ', toMenu: 'В меню',
  payAtDeskMsg: 'Подойдите к кассе, назовите номер заказа и оплатите.',
  tagline: 'Кыргызская кухня', photoCredits: 'Авторы фотографий', openNow: 'Сейчас открыто', closedNow: 'Сейчас закрыто', itemsCount: 'блюд', addToCart: 'Добавить в корзину', yourOrder: 'Открыть корзину',
  openMap: 'Открыть на карте', toTop: 'Наверх', weAreOpen: 'Сейчас открыто', weAreClosed: 'Сейчас закрыто', callUs: 'Позвонить',
  login: 'Войти', logout: 'Выйти', password: 'Пароль', loginName: 'Логин', staffLogin: 'Для сотрудников',
  loginTitle: 'Вход для сотрудников', loginSub: 'Касса, кухня и управление', showPw: 'Показать пароль', hidePw: 'Скрыть пароль', demoPick: 'Вход в один клик',
  cashier: 'Касса', kitchen: 'Кухня', admin: 'Админ', owner: 'Владелец', customerSite: 'Сайт для гостей',
  role_cashier: 'Кассир', role_cook: 'Повар', role_admin: 'Админ', role_owner: 'Владелец',
  shift: 'Смена', openShift: 'Открыть смену', closeShift: 'Закрыть смену', openingCash: 'Начальная наличность в кассе',
  closingCash: 'Фактическая наличность в кассе', shiftClosedHint: 'Откройте смену, чтобы принимать заказы',
  orders: 'Заказы', ordersCount: 'Заказов', cancelled: 'Отменено', refunded: 'Возвраты',
  pay: 'Оплатить', paid: 'Оплачено', cancel: 'Отменить', reason: 'Причина', received: 'Получено',
  change: 'Сдача', receipt: 'Чек', print: 'Печать', close: 'Закрыть', save: 'Сохранить', delete: 'Удалить',
  edit: 'Изменить', create: 'Создать', served: 'Выдан', markServed: 'Отметить выданным', createOrder: 'Создать заказ',
  waiting: 'Ожидают оплаты', inKitchen: 'На кухне', readyToServe: 'Готовы — выдать', history: 'История',
  start: 'Начать', ready: 'Готово', elapsed: 'прошло', noOrders: 'Заказов нет',
  categories: 'Категории', items: 'Позиции', tables: 'Столы', staff: 'Сотрудники', settings: 'Настройки',
  auditLog: 'Журнал действий', refunds: 'Возвраты', name: 'Название', price: 'Цена', weight: 'Вес/объём',
  description: 'Состав', category: 'Категория', image: 'Фото', available: 'Есть', archive: 'В архив', restore: 'Вернуть',
  archived: 'Архив', hidden: 'Скрыта', show: 'Показать', hide: 'Скрыть', role: 'Роль', active: 'Активен',
  blocked: 'Заблокирован', block: 'Заблокировать', unblock: 'Разблокировать', newPassword: 'Новый пароль',
  cafeName: 'Название кафе', address: 'Адрес', hours: 'Часы работы', logo: 'Логотип (эмодзи или фото)',
  acceptingOrders: 'Заказы принимаются', hideUnavailable: 'Скрывать отсутствующие позиции на сайте',
  kitchenAlert: 'Подсветка красным на кухне (мин)', dayStart: 'Начало дня (час)', paymentQr: 'QR-код для оплаты',
  printQr: 'Печать QR-кодов', regenerate: 'Обновить', addTable: 'Добавить стол',
  dashboard: 'Дашборд', reports: 'Отчёты', shifts: 'Смены', day: 'День', week: 'Неделя', month: 'Месяц',
  turnover: 'Оборот', avgCheck: 'Средний чек', byMethod: 'По способу оплаты', vsPrev: 'к прошлому периоду',
  byHour: 'Оборот по часам (сегодня)', byDay: 'Оборот по дням', top10: 'ТОП-10 позиций', byCategory: 'Доля категорий',
  byCashier: 'Продажи по кассирам', from: 'С', to: 'По', apply: 'Показать', exportXlsx: 'Excel', exportPdf: 'PDF',
  qty: 'Кол-во', sum: 'Сумма', date: 'Дата', time: 'Время', status: 'Статус', method: 'Способ', opened: 'Открыта',
  closed: 'Закрыта', expectedCash: 'Должно быть в кассе', difference: 'Разница', zReport: 'Z-отчёт', xReport: 'X-отчёт',
  demoData: 'Создать демо-историю (45 дней)', resetDemo: 'Сбросить демо', confirmReset: 'Все данные будут удалены. Продолжить?',
  demoBanner: 'Демо: данные хранятся только в этом браузере. Откройте кассу, кухню и админку в других вкладках.',
  demoAccounts: 'Демо-аккаунты', soundOn: 'Включить звук', required: 'Обязательное поле', error: 'Ошибка',
  refundNeedsOwner: 'Возврат только с разрешения владельца или админа', orderList: 'Список заказов',
  cashierCol: 'Кассир', allF: 'Все', items_: 'поз.', customer: 'Гость', noData: 'Нет данных',
  today: 'Сегодня', last7: 'Последние 7 дней', thisMonth: 'Этот месяц', percentNA: 'нет сравнения', search2: 'Поиск',
  dragHint: 'Перетащите, чтобы изменить порядок', imageTooBig: 'Фото не больше 2 МБ', addCategory: 'Добавить категорию',
  addItem: 'Добавить позицию', addUser: 'Добавить сотрудника', action: 'Действие', user: 'Пользователь', when: 'Когда',
  oldValue: 'Было', newValue: 'Стало', entity: 'Объект', walkIn: 'С кассы', changeDue: 'Сдача',
  openShiftFirst: 'Сначала откройте смену', printReceipt: 'Печать чека', reprint: 'Повторить печать',
  tables_count: 'столов', scanToOrder: 'Отсканируйте, чтобы заказать', emptyCategory: 'В этой категории нет позиций',
  madeBy: 'Разработка сайта:', nextCat: 'Дальше:', unavailableNow: 'Этого блюда сейчас нет', tableWord: 'Стол', tableFromQr: 'стол, определён по QR-коду', closeSearch: 'Закрыть поиск', nothingFound: 'Такого блюда нет. Попробуйте другое слово.', clearSearch: 'Очистить поиск',
  cartHint: 'Выберите блюдо в меню, оно появится здесь.', errName: 'Напишите имя, хотя бы 2 буквы', errPhone: 'Напишите номер полностью, например 0555\u00a0123\u00a0456', errTable: 'Отсканируйте QR-код на столе',
  now_accepted: 'Заказ принят', now_cooking: 'Ваше блюдо готовится', now_ready: 'Ваш заказ готов', now_served: 'Заказ выдан', now_paid: 'Оплачено, спасибо', now_cancelled: 'Заказ отменён', now_refunded: 'Деньги возвращены',
  next_accepted: 'Дальше: готовим. Страница обновится сама.', next_cooking: 'Дальше: готово. Страница обновится сама.', next_ready: 'Заберите на кассе.', next_cancelled: 'Если есть вопросы, обратитесь к кассиру.', orderMore: 'Заказать ещё', orderNotFound: 'Такого заказа нет. Проверьте ссылку или вернитесь в меню.', orderSteps: 'Этапы заказа',
  st_pending: 'Ждёт подтверждения', now_pending: 'Заказ у кассира', next_pending: 'Кассир позвонит и подтвердит, после этого начнём готовить.',
  toConfirm: 'Нужно подтвердить', confirmOrder: 'Подтвердить', reject: 'Отклонить', confirmHint: 'Позвоните гостю и уточните. После подтверждения заказ уйдёт на кухню.',
  closedOrders: 'Сейчас закрыто, заказы принимаем с {from} до {to}', noShift: 'Касса сейчас не работает, поэтому заказ оформить нельзя. Обратитесь к кассиру.', noShiftDemo: 'Касса не открыта. Демо: войдите кассиром через «Для сотрудников» и откройте смену.',
  scanTable: 'Отсканируйте камерой телефона QR-код на столе, меню откроется для этого стола. После этого можно заказать.', takeawayHint: 'Кассир позвонит для подтверждения, укажите верный номер.',
  payQrTitle: 'Оплата по QR', payQrMsg: 'Отсканируйте в приложении банка и переведите {sum}. Затем нажмите «Я оплатил(а)».', iPaid: 'Я оплатил(а)', payClaimed: 'Мы сообщили на кассу. Кассир проверяет оплату.', prepaid: 'Оплачено',
  claimed: 'Гость сообщил об оплате, проверьте', prepay: 'Предоплата', saveQr: 'Сохранить QR-код',
  adminPin: 'PIN админа', adminPinHint: 'Блюдо готово или выдано. Отмену подтверждает админ или владелец своим PIN.', setPin: 'PIN', newPin: 'Новый PIN (4–8 цифр)', pinHint: 'При отмене выданного заказа кассир попросит этот PIN у админа. Оставьте пустым, чтобы удалить PIN.',
  nameRu: 'Название на русском', descriptionRu: 'Состав на русском', weightRu: 'Вес на русском', ruMissing: 'нет перевода',
  hoursOn: 'Заказы с сайта принимаются только с {from} до {to}.', hoursOff: 'Время не распознано, заказы принимаются круглосуточно. Пример: 09:00 – 23:00',
};

const errors = {
  ky: {
    invalid_credentials: 'Логин же сырсөз туура эмес', user_blocked: 'Аккаунт бөгөттөлгөн', unauthorized: 'Кайра кириңиз',
    token_expired: 'Сессия бүттү, кайра кириңиз', forbidden: 'Бул аракетке укук жок', validation: 'Маалыматты текшериңиз',
    not_accepting_orders: 'Азыр заказ кабыл алынбайт', item_unavailable: 'Позиция азыр жок', item_not_found: 'Позиция табылган жок',
    table_not_found: 'Стол табылган жок', shift_not_open: 'Смена ачык эмес', shift_already_open: 'Смена ачык',
    order_not_payable: 'Бул заказды төлөөгө болбойт', insufficient_cash: 'Алынган сумма аз',
    only_unpaid_can_be_cancelled: 'Төлөнгөн заказды жокко чыгарууга болбойт (кайтаруу керек)',
    order_not_refundable: 'Бул заказды кайтарууга болбойт', invalid_status_transition: 'Статусту өзгөртүүгө болбойт',
    too_many_requests: 'Өтө көп аракет, бир аздан кийин кайталаңыз', category_not_empty: 'Категорияда позициялар бар',
    login_taken: 'Бул логин бош эмес', cannot_block_self: 'Өзүңүздү бөгөттөй албайсыз', storage_full: 'Браузердин эстутуму толду',
    order_not_found: 'Заказ табылган жок', cafe_closed: 'Кафе азыр жабык, заказ алынбайт', no_open_shift: 'Касса азыр ачык эмес, кассирге кайрылыңыз',
    admin_pin_required: 'Админдин PIN’и керек', invalid_pin: 'PIN туура эмес', pin_role: 'PIN админге же ээсине гана коюлат',
  },
  ru: {
    invalid_credentials: 'Неверный логин или пароль', user_blocked: 'Аккаунт заблокирован', unauthorized: 'Войдите снова',
    token_expired: 'Сессия истекла, войдите снова', forbidden: 'Нет прав на это действие', validation: 'Проверьте данные',
    not_accepting_orders: 'Сейчас заказы не принимаются', item_unavailable: 'Позиции сейчас нет', item_not_found: 'Позиция не найдена',
    table_not_found: 'Стол не найден', shift_not_open: 'Смена не открыта', shift_already_open: 'Смена уже открыта',
    order_not_payable: 'Этот заказ нельзя оплатить', insufficient_cash: 'Получено меньше суммы',
    only_unpaid_can_be_cancelled: 'Оплаченный заказ нельзя отменить (нужен возврат)',
    order_not_refundable: 'Этот заказ нельзя вернуть', invalid_status_transition: 'Нельзя изменить статус',
    too_many_requests: 'Слишком много попыток, повторите позже', category_not_empty: 'В категории есть позиции',
    login_taken: 'Логин занят', cannot_block_self: 'Нельзя заблокировать себя', storage_full: 'Память браузера заполнена',
    order_not_found: 'Заказ не найден', cafe_closed: 'Кафе сейчас закрыто, заказы не принимаются', no_open_shift: 'Касса сейчас не работает, обратитесь к кассиру',
    admin_pin_required: 'Нужен PIN админа', invalid_pin: 'Неверный PIN', pin_role: 'PIN задаётся только админу или владельцу',
  },
};

const dict = { ky, ru };

export function t(key, vars) {
  const s = dict[locale.value]?.[key] ?? ky[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : s;
}

/** Тамактын талаасы (name, description, weight, item_name) тандалган тилде; котормосу жок болсо кыргызча. */
export const loc = (item, key = 'name') => (locale.value === 'ru' && item?.[key + '_ru']) || item?.[key] || '';

export function errText(e) {
  const code = e?.code || e?.message;
  const msg = errors[locale.value]?.[code] || code || 'error';
  if (code === 'item_unavailable' && e?.details?.name) return `${msg}: ${e.details.name}`;
  return msg;
}

export const catName = (c) => (c ? c.name?.[locale.value] || c.name?.ky || '' : '');
