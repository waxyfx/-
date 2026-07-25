/* Стартовое наполнение базы — то же меню/филиалы/отзывы, что были на сайте.
   Заливается один раз, при первом запуске (когда таблицы пустые). */

const MENU = [
  { name: 'Маргарита', category: 'Пицца', description: 'Томатный соус, моцарелла, свежий базилик', price: 2900, tag: 'Хит', img: 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=800&q=80' },
  { name: 'Пепперони', category: 'Пицца', description: 'Острая пепперони, моцарелла, томатный соус', price: 3400, tag: 'Острая', img: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=800&q=80' },
  { name: 'Кватро Формаджи', category: 'Пицца', description: 'Моцарелла, горгонзола, пармезан, фонтина', price: 3900, tag: '', img: 'https://images.unsplash.com/photo-1548365328-9f547fb0953b?auto=format&fit=crop&w=800&q=80' },
  { name: 'Просциутто e Фунги', category: 'Пицца', description: 'Ветчина прошутто, шампиньоны, моцарелла', price: 3700, tag: '', img: 'https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?auto=format&fit=crop&w=800&q=80' },
  { name: 'Капричоза', category: 'Пицца', description: 'Ветчина, грибы, артишоки, оливки', price: 3800, tag: '', img: 'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=800&q=80' },
  { name: 'Дьявола', category: 'Пицца', description: 'Острая салями, чили, моцарелла', price: 3500, tag: 'Острая', img: 'https://images.unsplash.com/photo-1544982503-9f984c14501a?auto=format&fit=crop&w=800&q=80' },
  { name: 'Карбонара', category: 'Паста', description: 'Гуанчале, яйцо, пармезан, чёрный перец', price: 3100, tag: '', img: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&w=800&q=80' },
  { name: 'Болоньезе', category: 'Паста', description: 'Тальятелле, мясной рагу, пармезан', price: 3200, tag: '', img: 'https://images.unsplash.com/photo-1621996346565-e3dbc353d2e5?auto=format&fit=crop&w=800&q=80' },
  { name: 'Фетучини Альфредо', category: 'Паста', description: 'Сливочный соус, пармезан, петрушка', price: 2950, tag: '', img: 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?auto=format&fit=crop&w=800&q=80' },
  { name: 'Пенне Арабьята', category: 'Паста', description: 'Острый томатный соус, чеснок, чили', price: 2700, tag: 'Острая', img: 'https://images.unsplash.com/photo-1608219992759-8d74ed8d76eb?auto=format&fit=crop&w=800&q=80' },
  { name: 'Брускетта', category: 'Закуски', description: 'Хрустящий багет, томаты, базилик, чеснок', price: 1800, tag: '', img: 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=800&q=80' },
  { name: 'Капрезе', category: 'Закуски', description: 'Моцарелла буффало, томаты, базилик, песто', price: 2100, tag: '', img: 'https://images.unsplash.com/photo-1608897013039-887f21d8c804?auto=format&fit=crop&w=800&q=80' },
  { name: 'Аранчини', category: 'Закуски', description: 'Рисовые шарики с моцареллой во фритюре', price: 2300, tag: '', img: 'https://images.unsplash.com/photo-1548340748-6d2b7d7da280?auto=format&fit=crop&w=800&q=80' },
  { name: 'Оливки Мисте', category: 'Закуски', description: 'Ассорти маринованных оливок и чеснока', price: 1500, tag: '', img: 'https://images.unsplash.com/photo-1580087433264-6b990e5fa2e6?auto=format&fit=crop&w=800&q=80' },
  { name: 'Лимонад домашний', category: 'Напитки', description: 'Свежевыжатый лимон, мята, содовая', price: 1200, tag: '', img: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=800&q=80' },
  { name: 'Эспрессо', category: 'Напитки', description: 'Классический итальянский эспрессо', price: 900, tag: '', img: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?auto=format&fit=crop&w=800&q=80' },
  { name: 'Чай итальянский', category: 'Напитки', description: 'Травяной сбор с бергамотом', price: 900, tag: '', img: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80' },
  { name: 'Вода 0.5л', category: 'Напитки', description: 'Негазированная / газированная', price: 600, tag: '', img: 'https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&w=800&q=80' },
  { name: 'Тирамису', category: 'Десерты', description: 'Маскарпоне, кофе, какао, савоярди', price: 1900, tag: 'Хит', img: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=800&q=80' },
  { name: 'Панна Котта', category: 'Десерты', description: 'Ванильные сливки, ягодный соус', price: 1700, tag: '', img: 'https://images.unsplash.com/photo-1488477304112-4944851de03d?auto=format&fit=crop&w=800&q=80' },
  { name: 'Канноли', category: 'Десерты', description: 'Хрустящие трубочки с рикоттой и цукатами', price: 1800, tag: '', img: 'https://images.unsplash.com/photo-1626074353765-517a681e40be?auto=format&fit=crop&w=800&q=80' },
  { name: 'Чизкейк', category: 'Десерты', description: 'Нежный чизкейк с ягодным кулли', price: 1850, tag: '', img: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80' }
];

const BRANCHES = [
  { name: 'Есиль', address: 'пр. Мангилик Ел, 22', hours: '10:00 – 23:00', map_y: 35, map_x: 60, tables_count: 24, img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Алматы (район)', address: 'ул. Кабанбай батыра, 47', hours: '10:00 – 23:00', map_y: 62, map_x: 74, tables_count: 20, img: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Сарыарка', address: 'ул. Богенбай батыра, 12', hours: '09:00 – 22:00', map_y: 22, map_x: 28, tables_count: 16, img: 'https://images.unsplash.com/photo-1590846406792-0adc7f938f1d?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Байконур', address: 'ул. Туран, 55', hours: '10:00 – 23:00', map_y: 70, map_x: 32, tables_count: 18, img: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Нура', address: 'ул. Сыганак, 18', hours: '11:00 – 23:00', map_y: 45, map_x: 82, tables_count: 14, img: 'https://images.unsplash.com/photo-1424847651672-bf20a4b0982b?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Центр', address: 'пр. Республики, 9', hours: '09:00 – 00:00', map_y: 12, map_x: 52, tables_count: 26, img: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1600&q=80' }
];

const REVIEWS = [
  { author: 'Айгерим С.', role: 'Постоянный гость', stars: 5, text: 'Лучшая Маргарита в городе! Тесто невероятное, а обслуживание всегда на высоте.', img: 'https://i.pravatar.cc/100?img=47', status: 'approved' },
  { author: 'Данияр К.', role: 'Гость филиала Есиль', stars: 5, text: 'Заказываем каждую пятницу. Доставка правда занимает около 30 минут, пицца всегда горячая.', img: 'https://i.pravatar.cc/100?img=12', status: 'approved' },
  { author: 'Мария П.', role: 'Отпраздновала день рождения', stars: 5, text: 'Забронировали столик на 8 человек — всё прошло идеально, персонал очень внимательный.', img: 'https://i.pravatar.cc/100?img=32', status: 'approved' },
  { author: 'Ерлан Т.', role: 'Гость филиала Центр', stars: 4, text: 'Атмосфера уютная, пицца из дровяной печи чувствуется по вкусу сразу. Рекомендую Дьяволу!', img: 'https://i.pravatar.cc/100?img=15', status: 'approved' },
  { author: 'София А.', role: 'Постоянный гость', stars: 5, text: 'Тирамису — отдельная песня. Обязательно берём с собой десерт после ужина.', img: 'https://i.pravatar.cc/100?img=45', status: 'approved' }
];

const SETTINGS = {
  cafe_name: 'Наша Пицца',
  phone: '+7 (700) 123-45-67',
  whatsapp: '+7 (700) 123-45-67',
  email: 'hello@nashapizza.kz',
  address: 'г. Астана, пр. Мангилик Ел, 22',
  instagram: '@nasha.pizza',
  hours: '10:00 – 23:00',
  delivery_minutes: '30',
  delivery_price: '0',
  min_order: '3000',
  reservation_times: '12:00,13:00,14:00,18:00,19:00,20:00,21:00',
  categories: 'Пицца,Паста,Закуски,Напитки,Десерты'
};

module.exports = { MENU, BRANCHES, REVIEWS, SETTINGS };
