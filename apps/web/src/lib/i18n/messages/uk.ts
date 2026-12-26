import type { PluralForms } from '../types.ts';
import { feedProfileUk } from './feedProfileUk.ts';
import { trackerSourcesUk } from './trackerSourcesUk.ts';

export const ukMessages = {
  ...feedProfileUk,
  ...trackerSourcesUk,
  common: {
    done: 'Готово',
    cancel: 'Скасувати',
    close: 'Закрити',
    details: 'Деталі',
    original: 'Оригінал',
    resetAll: 'Скинути все',
    resetFilters: 'Скинути фільтри',
    updating: 'Оновлюємо…',
    plurals: {
      jobsNom: { one: 'вакансія', few: 'вакансії', many: 'вакансій' } satisfies PluralForms,
      jobsAcc: { one: 'вакансію', few: 'вакансії', many: 'вакансій' } satisfies PluralForms,
      jobsGen: { one: 'вакансії', few: 'вакансіях', many: 'вакансіях' } satisfies PluralForms,
      newAdj: { one: 'нова', few: 'нові', many: 'нових' } satisfies PluralForms,
      tasks: { one: 'завдання', few: 'завдання', many: 'завдань' } satisfies PluralForms
    }
  },
  header: {
    navAria: 'Основна навігація',
    navFeed: 'Стрічка',
    navDashboard: 'Дашборд',
    navSources: 'Джерела',
    navTrackerBadgeTitle: 'Активних відгуків у роботі: {count}',
    myProfile: 'Мій профіль',
    myWorkspace: 'Мій простір',
    profileTooltipSynced:
      'Профіль і дані синхронізовані у хмарі · натисни, щоб переглянути ключ синхронізації або щити',
    profileTooltipGuest: 'Налаштуй профіль, щити або підключи існуючий ключ простору',
    themeToLight: 'Увімкнути світлу тему',
    themeToDark: 'Увімкнути темну тему',
    langSwitchAria: 'Перемикач мови інтерфейсу',
    langSwitchToEn: 'Мова: Українська · Перемкнути на English',
    langSwitchToUk: 'Мова: English · Перемкнути на Українську',
    searchPlaceholder: 'Пошук вакансій, компаній, стеку…',
    searchAria: 'Глобальний пошук вакансій',
    searchClear: 'Очистити пошук',
    searchClearTitle: 'Очистити пошук (Esc)',
    searchFindPrefix: 'Шукати «{query}» у стрічці',
    searchRecentTitle: 'Останні запити',
    searchClearHistory: 'Очистити',
    searchRemoveRecentAria: 'Видалити «{query}» з історії',
    searchQuickStacks: 'Швидкий стек',
    searchRemoteOnly: 'Тільки Remote',
    syncLabel: 'Оновити',
    syncingLabel: 'Оновлення…',
    syncStartingTitle: 'Оновлюю стрічку…',
    syncStartingDetail: 'Перевіряю активні джерела вакансій',
    syncErrorTitle: 'Не вдалося запустити оновлення',
    syncErrorFallback: 'Сервер повернув помилку',
    syncBgTitle: 'Оновлюю вакансії у фоні…',
    syncBgProgress: 'Оброблено {done} з {total} {unit}…',
    syncBgQueued: 'У черзі {total} {unit} · запускаю перевірку…',
    syncDoneTitle: 'Стрічку оновлено',
    syncPartialTitle: 'Основні джерела оновлено',
    syncDoneDetail: 'Перевірено {found} {unit} · додано нових: {created}',
    syncPartialDetail:
      'Перевірено {found} (+{created} нових) · решта джерел оновиться у фоні',
    syncQueuedTitle: 'Оновлення триває у фоні',
    syncQueuedDetail: 'У черзі {total} {unit} — нові вакансії зʼявляться автоматично.',
    syncFeedUpdated: 'Стрічку оновлено',
    syncSuccessFallback: 'Стрічку успішно оновлено',
    syncNetErrorTitle: 'Помилка зʼєднання',
    syncNetErrorDetail: 'Не вдалося звʼязатися із сервером оновлення',
    syncPopoverAria: 'Статус оновлення вакансій',
    syncToggleTitle: 'Показати або згорнути статус оновлення',
    syncRowQueued: 'у черзі',
    syncRowPacing: 'заплановано',
    syncRowCooldown: 'пауза до {time}',
    syncRowErrorDetails: 'Показати деталі помилки',
    syncShowNewBtn: 'Показати +{count} нових',
    syncCheckedSummary: 'Перевірено {found} {unit}',
    syncNoNewSuffix: '· нових немає',
    syncOpenLog: 'Історія',
    syncRetryBtn: 'Повторити',
    syncCollapseAria: 'Згорнути панель оновлення'
  },
  feed: {
    title: 'Стрічка вакансій',
    updatingLabel: 'Оновлюємо стрічку…',
    quickPagerAria: 'Швидке перемикання сторінок',
    prevPage: 'Попередня сторінка',
    nextPage: 'Наступна сторінка',
    shortcutsTitle: 'Клавіатурні шорткати (?)',
    sortLabel: 'Сортування:',
    sortNewest: 'Спочатку нові',
    sortRelevance: 'За профілем (%)',
    sortSalary: 'За зарплатою',
    dividerSeen: 'Раніше переглянуті',
    dividerProcessed: 'Вже опрацьовані',
    emptyFilteredTitle: 'За обраними фільтрами вакансій не знайдено',
    emptyDefaultTitle: 'Стрічка вакансій поки порожня',
    emptyFilteredDesc: 'Спробуй послабити фільтри за зарплатою, тегами чи джерелами.',
    emptyDefaultDesc:
      'Натисни «Оновити» у верхній панелі або перевір налаштування активних джерел.'
  },
  freshBanner: {
    sincePrefix: '· з',
    sourcesAria: 'Нові вакансії за джерелами',
    filterSourceTitle: 'Фільтрувати по {label} ({count} {unit})',
    markedReadPrefix: 'Позначено прочитаними',
    allNewSeen: 'Усі нові вакансії переглянуто',
    showAll: 'Показати всі',
    onlyNew: 'Тільки нові',
    markAllSeen: 'Прочитано'
  },
  shortlist: {
    chipLabel: 'Шортлист',
    chipTitle: 'Показати збережений шортлист (пріоритет: Топ → Застарілі)',
    barTitle: 'Шортлист відгуків',
    sortPrefix: 'Сортування:',
    sortOrder: 'Топ → Застарілі → Свіжі',
    topBadge: 'Топ: {count}',
    cleanExpired: 'Очистити застарілі ≥7д ({count})',
    kanbanLink: 'Канбан',
    save: 'Зберегти',
    inShortlist: 'У шортлисті',
    saveTitleAdd: 'Зберегти у шортлист (S)',
    saveTitleRemove: 'Прибрати зі шортлиста (S)',
    applyAndOpen: 'Відгук + Оригінал',
    applyAndOpenTitle: 'Відкрити вакансію та одразу позначити як «Відгукнувся»',
    apply: 'Відгук',
    applied: 'Відгукнувся',
    skip: 'Скіп',
    restore: 'Повернути',
    skipTitle: 'Скіпнути нерелевантну вакансію (X / H)',
    restoreTitle: 'Повернути у стрічку',
    toastPrefix: 'У шортлисті',
    toastOpenBtn: 'Шортлист ({count})',
    toastOpenTitle: 'Перейти до збереженого шортлиста',
    toastUndoTitle: 'Прибрати зі шортлиста (⌘Z)',
    toastCloseTitle: 'Закрити підказку (вакансія лишиться збереженою)',
    toastCloseAria: 'Закрити підказку',
    intentLabel: 'Намір:',
    intents: {
      top: 'Топ-пріоритет',
      tailor_cv: 'Підлаштувати CV',
      research: 'Перевірити компанію',
      later: 'На вечір'
    }
  },
  skipToast: {
    defaultVerb: 'Скіпнуто',
    confirmTitle: 'Підтвердити скіп зараз',
    undoTitle: 'Скасувати скіп і повернути вакансію (⌘Z / Esc)',
    closeTitle: 'Скасувати скіп (Esc)',
    closeAria: 'Скасувати скіп',
    reasonPre: 'Причина:',
    reasonPost: 'Що пішло не так:',
    shieldEnabledBanner: '✓ Щит активовано — подібні вакансії ховатимуться автоматично',
    companyMutedPrefix: '✓ Компанію',
    companyMutedSuffix: 'додано в ігнор-лист стрічки',
    promptMuteOrShieldPrefix: 'Заблокувати',
    promptMuteOrShieldSuffix: 'або увімкнути авто-щит?',
    promptShieldOnly: 'Ховати такі вакансії автоматично у стрічці?',
    muteCompanyBtn: 'Не показувати «{company}»',
    shieldGamblingLabel: 'Авто-ховати гемблінг/скам',
    shieldLeadLabel: 'Авто-ховати Lead / Head',
    shieldLangLabel: 'Авто-ховати невідповідну мову',
    reasons: {
      stack: 'Не мій стек',
      salary: 'Мала ЗП',
      format: 'Не той формат',
      level: 'Рівень / Лід',
      language: 'Мова (EN/DE…)',
      gambling_scam: 'Гемблінг / Скам',
      company: 'Компанія / дубль',
      ghosting: 'Ігнор / тиша',
      toxic: 'Токсична компанія',
      bad_terms: 'Погані умови',
      rejected_hr: 'Відмова',
      closed: 'Закрили позицію'
    }
  }
} as const;

type DeepWiden<T> = T extends PluralForms
  ? PluralForms
  : T extends string
    ? string
    : T extends Record<string, unknown>
      ? { [K in keyof T]: DeepWiden<T[K]> }
      : T;

export type MessageDict = DeepWiden<typeof ukMessages>;
