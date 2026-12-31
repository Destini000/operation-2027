/**
 * ============================================================
 *  «Всё Хорошо: Операция 2027» — ЕДИНЫЙ файл с контентом
 * ============================================================
 *  Здесь лежат ВСЕ тексты, ачивки, воспоминания, пути к ассетам
 *  и данные подарка.
 *
 *  Пути к картинкам указываются относительно папки public/
 *  (БЕЗ ведущего слэша), например: 'assets/steam/avatar.jpg'.
 */

// ------------------------------------------------------------
//  Типы
// ------------------------------------------------------------
export type AchievementId =
  | 'complaints'
  | 'onTime'
  | 'chocolate'
  | 'mug'
  | 'figurine'
  | 'cola'
  | 'chips'
  | 'kfc'
  | 'secondWind'
  | 'dumb'
  | 'shooterWin'
  | 'perfectRhythm'
  | 'nightRhythm'
  | 'memoryRoom'
  | 'giftOpened';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: string;
  hidden: boolean;
}

export interface GameProgress {
  current: number;
  total: number;
  label: string;
  date?: string;
}

export interface FavoriteGame {
  title: string;
  hours: string;
  note: string;
  image: string;
  gradient: [string, string];
  badge?: string;
  progress?: GameProgress;
}

export interface Memory {
  emoji: string;
  title: string;
  date: string;
  front: string;
  back: string;
}

export interface PhotoItem {
  src: string;
  caption: string;
}

// ------------------------------------------------------------
//  Оригинальные ассеты Steam (public/assets/steam/)
// ------------------------------------------------------------
export const steamAssets = {
  bg: 'assets/steam/bg.jpg',
  bgFallback:
    'https://shared.fastly.steamstatic.com/community_assets/images/items/233860/df4e4398aa7d387ccb28567c0c4be279be112a8a.jpg',
  avatar: 'assets/steam/avatar.jpg',
  avatarFrame: 'assets/steam/avatar-frame.png',
  badgeSpirit: 'assets/steam/badge-spirit.png',
  miniprofileMp4: 'assets/steam/miniprofile.mp4',
  miniprofileWebm: 'assets/steam/miniprofile.webm',
  dota2: 'assets/steam/dota2.jpg',
  splitFiction: 'assets/steam/split-fiction.jpg',
  weWereHere: 'assets/steam/we-were-here.jpg',
  trashDay: 'assets/steam/trash-day.jpg',
  awards: [
    'assets/steam/award-1.png',
    'assets/steam/award-2.png',
    'assets/steam/award-3.png',
    'assets/steam/award-4.png',
  ],
  awardsCount: 23,
  badges: [
    'assets/steam/badge-1.png',
    'assets/steam/badge-2.png',
    'assets/steam/badge-3.png',
    'assets/steam/badge-4.png',
  ],
  badgesCount: 44,
  friendAvatar: 'assets/steam/friend-me.jpg',
};

// ------------------------------------------------------------
//  Сайт и профиль Steam
// ------------------------------------------------------------
export const site = {
  title: 'Всё Хорошо: Операция 2027',
  logo: 'ОПЕРАЦИЯ 2027',
  footerText: 'Сделано с теплом, снегом и конфиденциальным сине-фиолетовым оттенком. С наступающим 2027!',
  resetLabel: 'Сбросить прогресс',
  resetConfirm: 'Точно сбросить весь прогресс, ачивки и апгрейд уровня?',
};

export const profile = {
  nickname: 'Pek',
  status: 'Всё Хорошо • В сети • Играет в Операцию 2027',
  inGameStatus: 'В игре: Операция 2027',
  level: 32,
  upgradedLevel: 2027,
  streamerBadge: 'Самому лучшему стримеру',
  steamUrl: 'https://steamcommunity.com/profiles/76561198804893215/',
  steamLinkLabel: 'Профиль Steam ↗',
  badge: {
    name: 'Spirit',
    xp: '100 XP',
    subtitle: 'Spirit • 100 XP',
  },
  avatar: steamAssets.avatar,
  about:
    'Собирательница платин, ночной ритм-мастер и человек, рядом с которым любой бардак постепенно превращается во «всё хорошо». ' +
    'Пусть в 2027-м будет меньше выматывающих смен и больше уютных вечеров.',
  friend: {
    heading: 'Главный напарник • В друзьях 7 лет',
    name: 'Destini000',
    level: 25,
    status: 'В сети',
    url: 'https://steamcommunity.com/id/Destini000',
    avatar: steamAssets.friendAvatar,
  },
  sidebarAwardsTitle: 'Награды профиля',
  sidebarBadgesTitle: 'Значки',
  sidebarAchTitle: 'Достижения операции',
};

export const complaint = {
  button: 'Пожаловаться на конфиденциальный сине-фиолетовый цвет',
  achTitle: 'Министерство жалоб',
  achDesc:
    'Обращение принято. Рассмотрим в течение 30 рабочих лет. Жалобы без указания настоящего любимого цвета улетают в шредер',
};

export const favoriteGamesTitle = 'Витрина игр';

export const favoriteGames: FavoriteGame[] = [
  {
    title: 'Dota 2',
    hours: '5 187 ч.',
    note: 'Её личная арена. 5 187 часов — снимаю шляпу за стальные нервы',
    image: steamAssets.dota2,
    gradient: ['#2a1b2e', '#4c1d3d'],
  },
  {
    title: 'Split Fiction',
    hours: '100% Платина',
    note: 'Пройдено вдвоём до последнего достижения. 20 из 20 — идеальная команда, даже когда оба тупим',
    image: steamAssets.splitFiction,
    gradient: ['#164e63', '#7c3aed'],
    badge: '100% Платина',
    progress: {
      current: 20,
      total: 20,
      label: '20/20 • 100% Платина',
    },
  },
  {
    title: 'We Were Here Tomorrow',
    hours: 'В планах на 2027',
    note: 'Рации, головоломки и «ты это тоже видишь?!» — ещё впереди, ждёт нашей очереди в 2027-м',
    image: steamAssets.weWereHere,
    gradient: ['#1e293b', '#0284c7'],
  },
  {
    title: 'Trash Day',
    hours: 'В планах на 2027',
    note: 'Ещё даже не начинали, но еноты и хаос без плана уже зовут нас на пару самых ламповых вечеров',
    image: steamAssets.trashDay,
    gradient: ['#312e81', '#6d28d9'],
  },
];

// ------------------------------------------------------------
//  Миссии
// ------------------------------------------------------------
export const missionsText = {
  sectionTitle: 'Новогодние миссии',
  progressLabel: 'Прогресс операции (2/2 → Level Up 32 → 2027)',
  play: 'Играть',
  replay: 'Пройти ещё раз',
  done: 'Выполнено ✓',
  shooter: {
    title: 'Курс на 2027',
    subtitle: 'Космошутер',
    description: 'Пролети сквозь сессию, дедлайны и серые будни. Лови шоколадки, кружку, фигурку, Кока-Колю и чипсики.',
  },
  rhythm: {
    title: 'Вайб 2027',
    subtitle: 'Ритм-игра osu!',
    description: 'Taylor Swift — Last Christmas: 4 сложности, настоящие слайдеры и ночной osu-вайб.',
  },
  memoryRoom: {
    title: 'Комната воспоминаний',
    unlockedText: 'Можно зайти в любой момент — а за обе миссии ждёт Level Up до 2027',
    enter: 'Войти в Комнату воспоминаний',
  },
};

// ------------------------------------------------------------
//  Достижения
// ------------------------------------------------------------
export const achievementsText = {
  sectionTitle: 'Достижения операции',
  showAll: 'Показать все',
  hideAll: 'Свернуть',
  hiddenTitle: 'Скрытое достижение',
  hiddenDesc: 'Как его открыть — секрет',
  unlockedToast: 'Достижение получено!',
};

export const achievements: AchievementDef[] = [
  {
    id: 'complaints',
    title: 'Министерство жалоб',
    description:
      'Обращение принято. Рассмотрим в течение 30 рабочих лет. Жалобы без указания настоящего любимого цвета улетают в шредер',
    icon: '🏆',
    hidden: false,
  },
  {
    id: 'onTime',
    title: 'На этот раз вовремя!',
    description: 'В отличие от открытки "С прошедшим!"',
    icon: '🌸',
    hidden: true,
  },
  {
    id: 'chocolate',
    title: 'Просто шоколад',
    description: 'Вроде мелочь, а я до сих пор помню',
    icon: '🍫',
    hidden: false,
  },
  {
    id: 'mug',
    title: 'До сих пор пользуюсь',
    description: 'Поймать кружку и зарядить защитный щит',
    icon: '☕',
    hidden: false,
  },
  {
    id: 'figurine',
    title: 'Та самая фигурка',
    description: 'Спасибо, что угадала с подарком — поймать фигурку и включить лазер x2',
    icon: '🗿',
    hidden: false,
  },
  {
    id: 'cola',
    title: 'Запас Кока-Коли',
    description: 'Поймать Кока-Колю и включить турбо-стрельбу',
    icon: '🥤',
    hidden: false,
  },
  {
    id: 'chips',
    title: 'Хруст вайба',
    description: 'Поймать чипсики с хрустом и очками x2',
    icon: '🥔',
    hidden: false,
  },
  {
    id: 'kfc',
    title: 'Баскет удачи',
    description: 'Может, не та самая, но зато от души',
    icon: '🍗',
    hidden: false,
  },
  {
    id: 'secondWind',
    title: 'Второе дыхание',
    description: 'Не умирать, нельзя умирать, не время умирать!',
    icon: '✨',
    hidden: true,
  },
  {
    id: 'dumb',
    title: 'Не проигрыш, а разминка',
    description: 'Настоящие стримеры с первой попытки не проходят — интрига должна держаться',
    icon: '🏆',
    hidden: true,
  },
  {
    id: 'shooterWin',
    title: 'Курс проложен',
    description: 'Долететь до 2027 года',
    icon: '🚀',
    hidden: false,
  },
  {
    id: 'perfectRhythm',
    title: 'Идеальный ритм',
    description: 'Пройти трек «Вайб 2027»',
    icon: '🎵',
    hidden: false,
  },
  {
    id: 'nightRhythm',
    title: 'Ночной ритм-мастер',
    description: 'Дойти до экрана результатов в «Вайб 2027»',
    icon: '🏆',
    hidden: false,
  },
  {
    id: 'memoryRoom',
    title: 'Комната воспоминаний',
    description: 'Заглянуть в комнату воспоминаний',
    icon: '🖼️',
    hidden: false,
  },
  {
    id: 'giftOpened',
    title: 'Секретный дроп 2027',
    description: 'Распаковать секретный дроп',
    icon: '🎁',
    hidden: true,
  },
];

// ------------------------------------------------------------
//  Космошутер
// ------------------------------------------------------------
export const shooterText = {
  enemyLabels: ['Сессия', 'Дедлайны', 'Серые будни', 'Декабрь', 'Смена 1 января', 'Будильник', 'Усталость'],
  startTitle: 'Курс на 2027',
  startText: 'Выбери сложность и набери целевой счёт, пробиваясь сквозь сессию, дедлайны и серые будни. Управление: мышь, палец или WASD.',
  startButton: 'Поехали',
  chooseAgain: 'Другая сложность',
  difficulties: [
    { id: 'chill' as const, emoji: '❄️', title: 'Чилл', target: 5000, desc: 'Спокойные волны, враги 1–2 HP, комфортный темп' },
    { id: 'normal' as const, emoji: '🚀', title: 'Норм', target: 8000, desc: 'Динамичный темп, враги 2–3 HP, зигзаги и выстрелы' },
    { id: 'hard' as const, emoji: '🔥', title: 'Пот', target: 12000, desc: 'Плотные волны, враги до 3–4 HP, регулярные выстрелы' },
  ],
  reviveText: 'Не умирать, нельзя умирать, не время умирать!',
  winTitle: 'Курс на 2027 проложен!',
  winText: 'Сессия, дедлайны и серые будни позади. Впереди — только «всё хорошо».',
  loseBadge: 'Достижение получено',
  loseTitle: 'Не проигрыш, а разминка',
  loseText: 'Настоящие стримеры с первой попытки не проходят — интрига должна держаться',
  retry: 'Ещё раз',
  toProfile: 'В профиль',
  bonuses: {
    chocolate: { label: 'Шоколадка', effect: '+1 HP' },
    mug: { label: 'Кружка', effect: 'Щит!' },
    figurine: { label: 'Фигурка', effect: 'Лазер x2!' },
    cola: { label: 'Кока-Коля', effect: 'Турбо-стрельба!' },
    chips: { label: 'Чипсики', effect: 'Очки x2!' },
    kfc: { label: 'Плюшка из KFC', effect: 'Редкий дроп +500!' },
  },
};

// ------------------------------------------------------------
//  Ритм-игра
// ------------------------------------------------------------
export const rhythmText = {
  bpm: 112,
  startTitle: 'Вайб 2027',
  startText: 'Тапай по кружку, когда кольцо сожмётся до его границы. Включи звук — это ритм-игра!',
  startButton: 'Начать трек',
  winTitle: 'Трек пройден!',
  retry: 'Ещё раз',
  toProfile: 'В профиль',
  pausedTitle: 'Пауза',
  pausedText: 'Вкладка была скрыта — трек остановлен. Начнём сначала?',
  selectTitle: 'Выбери сложность',
  selectSubtitle: 'Taylor Swift — Last Christmas (карта: Pappy)',
  pcHint: 'В osu! удобнее всего с ПК (мышь + Z/X), но с телефона тоже отлично работает',
  difficulties: [
    { file: 'easy.osu', title: 'Чилл', tag: 'Easy', emoji: '❄️' },
    { file: 'normal.osu', title: 'Вайб', tag: 'Normal', emoji: '🎶' },
    { file: 'hard.osu', title: 'Пот', tag: 'Hard', emoji: '🔥' },
    { file: 'gift.osu', title: 'Подарок', tag: 'Gift', emoji: '🎁' },
  ],
  loading: 'Загрузка карты…',
  fileMissing: 'файл не найден',
  fallbackCard: 'Процедурный трек (запасной)',
  fallbackNote: 'audio.mp3 не загрузился — играем под синтвейв',
  go: 'GO!',
  finishEarly: 'Завершить и забрать прогресс',
  sticker: 'Ну что, осу-ночь? )))',
  hiddenReset: 'Вкладка была свёрнута — всё сброшено. Выбери сложность заново.',
  chooseAgain: 'Другая сложность',
};

// ------------------------------------------------------------
//  Финал: Комната воспоминаний, фото, письмо
// ------------------------------------------------------------
export const memoryRoomText = {
  title: 'Комната воспоминаний',
  subtitle: 'Тапни по небу — запусти салют. Нажми на карточку — переверни.',
  back: '← Назад в профиль',
  memoriesTitle: 'Карточки воспоминаний',
  galleryTitle: 'Галерея',
  letterSection: 'Письмо на Новый год',
  giftHint: 'Нажми, чтобы открыть',
};

export const memories: Memory[] = [
  {
    emoji: '🎓',
    title: 'Годы в колледже',
    date: 'Оттуда всё началось',
    front: 'Нажми, чтобы перевернуть',
    back: 'Я не перестану это говорить: только ты и твоя компания скрашивали каждый день там. И столько времени прошло — а ты до сих пор скрашиваешь мои серые будни.',
  },
  {
    emoji: '🏆',
    title: 'Split Fiction — 20/20',
    date: '100% платина',
    front: 'Пройдено вдвоём',
    back: '20 из 20 достижений вдвоём до самой платины. Доказательство того, что с тобой любая кооп-игра становится идеальной.',
  },
  {
    emoji: '🤝',
    title: 'Ты тупишь — я туплю',
    date: 'Кооп-философия',
    front: 'Самые ламповые моменты',
    back: 'Меня вообще не бесит, если что-то не получается, и я не считаю, что ты плохо играешь. Для меня это просто самые вайбовые и ламповые моменты.',
  },
  {
    emoji: '🍫',
    title: 'Просто шоколад, кружка и фигурка',
    date: 'Помню до сих пор',
    front: 'Вроде мелочи, но…',
    back: 'Может, ты уже и не помнишь, а я помню до сих пор. Кружкой до сих пор пользуюсь, фигурку берегу — вроде мелочи, а неожиданно и безумно приятно.',
  },
  {
    emoji: '🫶',
    title: 'Поддержка без предупреждения',
    date: 'В самые паршивые ночи',
    front: '«Как тебе хреново, на покушай»',
    back: 'Когда мне было реально паршиво — в ночь на ДР или в больнице после операции — ты просто появлялась со своим "как тебе хреново, на покушай". Вроде мелочь, а вытаскивало сильнее любых длинных речей.',
  },
  {
    emoji: '🗝️',
    title: 'Наш первый квест',
    date: 'И планы на 2027',
    front: 'Незабываемый опыт',
    back: 'Он правда был незабываемый. Надеюсь, в 2027 у нас будет ещё больше квестов, общих игр и когда-нибудь мы всё-таки доберёмся до лыжного курорта.',
  },
  {
    emoji: '🎶',
    title: 'Ночная osu! и лучший стример',
    date: 'Глубокой ночью',
    front: 'Ещё одну карту — и спать',
    back: 'Карты глубокой ночью, вечное "ещё одну и спать", котик рядом и самая уютная атмосфера. Модерка на первом стриме, кстати, за тобой.',
  },
  {
    emoji: '✨',
    title: '«Всё Хорошо»',
    date: 'Главный девиз',
    front: 'Не просто имя контакта',
    back: 'Не просто имя контакта. Мне с тобой правда безумно комфортно — рядом с тобой любой бардак постепенно превращается во "всё хорошо".',
  },
];

// Если фото лежат в public/assets/photos/, они автоматически появятся в галерее.
// Несуществующие файлы скрываются без заглушек; если фото нет совсем — скрыта вся секция.
export const photos: PhotoItem[] = [
  { src: 'assets/photos/photo-1.jpg', caption: '«С прошедшим!» (тот самый монитор и цветочек)' },
  { src: 'assets/photos/photo-2.png', caption: '04.09.2019 (дружба, которая не выветрилась)' },
  { src: 'assets/photos/photo-3.jpg', caption: 'Зарисовки в клетку (ламповый архив)' },
  { src: 'assets/photos/photo-4.jpg', caption: 'Кружка (до сих пор в деле)' },
  { src: 'assets/photos/photo-5.jpg', caption: 'Фигурка (на почётном месте)' },
];

export const letter = {
  title: 'Письмо на Новый год',
  greeting: 'Pek — самому лучшему стримеру и человеку,',
  paragraphs: [
    'С наступающим 2027 годом! Ты, кстати, спрашивала, не задумал ли я чего, когда я выспрашивал про «конфиденциальный» цвет... Ну да, задумал — ты же знаешь меня как облупленного.',
    'Хотел сделать не просто открытку для галочки, а штуку, которая хотя бы немного покажет, насколько ты мне дорога. Столько лет прошло с колледжа, а ты до сих пор умудряешься вытаскивать меня из самых серых дней и самых паршивых ночей просто тем, что пишешь, шутишь и остаёшься рядом — даже сама об этом не подозревая.',
    'Спасибо за все наши катки, за наш первый квест, за шоколадки, кружку, фигурку и за то, что с тобой можно спокойно тупить, смеяться и вообще не притворяться. Мне с тобой безумно комфортно.',
    'Пусть в 2027-м будет меньше выматывающих смен и дедлайнов, больше нормального сна, вкусной Кока-Коли, чипсиков, крутых квестов, новых платин и побольше наших уютных вечеров.',
  ],
  invitationTitle: 'Небольшое приглашение на 2027',
  invitation:
    'Слушай, я сейчас в Ярославле, совсем недалеко от тебя — как ты смотришь на то, чтобы одним из первых людей, которых я встречу в новом году, была ты? Если вдруг в праздники (или даже после курантов, если останутся силы) будет настроение — можем просто погулять и подурачиться :) Никакого давления: если в саму ночь захочется просто выспаться после смен, спокойно отдыхай, и увидимся в любой другой день января.',
  signature: 'Твой главный напарник, Destini000',
};

// ------------------------------------------------------------
//  ПОДАРОК (рендерится ТОЛЬКО после клика по коробке!)
// ------------------------------------------------------------
export const gift = {
  /**
   * false — «Сертификат ожидания» с трек-номером Ozon.
   * true  — режим получения в ПВЗ (QR-код + код Ozon + адрес).
   */
  isDelivered: false,

  secretTitle: 'Секретный дроп 2027',
  revealedSectionTitle: 'Подарок 2027',

  title: 'Gravastar Mercury K1 Lite + мышь M2 (Crystal Aurora)',
  image: 'assets/gift.jpg',
  description: 'Кристальный комплект в самом правильном оттенке — чтобы каждый вечер за ПК был ещё приятнее.',

  // --- если isDelivered: false ---
  certificateTitle: 'Сертификат ожидания',
  deliveryStatus: 'В пути к пункту выдачи Ozon (ориентировочно до 7 января)',
  trackNumber: '0116243720-0035-1',
  copyTrackLabel: 'Скопировать трек',
  copiedLabel: 'Скопировано ✓',
  trackUrl: 'https://tracking.ozon.ru/?track=0116243720-0035-1',
  trackLabel: 'Отследить посылку на Ozon',
  waitingNote: 'Как только посылка приедет — QR-код и код получения сразу прилетят тебе. Подарок уже в дороге!',
  coupon: {
    title: 'Бонус-купон',
    text: 'Действителен на помощь с русскими кейкапами или лазерной гравировкой — если вдруг понадобится',
  },

  // --- если isDelivered: true ---
  ozonCode: '1234 5678 90',
  qrImage: 'assets/ozon-qr.png',
  pickupAddress: 'г. Ярославль, ПВЗ Ozon',
  pickupHours: 'Ежедневно, 09:00–21:00',
  copyLabel: 'Скопировать код',

  openedLabel: 'Открыть ещё раз',
};
