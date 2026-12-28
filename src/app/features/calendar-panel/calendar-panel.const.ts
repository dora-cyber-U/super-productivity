// Константи правої панелі-календаря.

import { CalendarTimeStep } from './calendar-panel.model';

/** Ширина розгорнутої панелі разом зі смугою-міткою, px. */
export const CALENDAR_PANEL_WIDTH_PX = 460;
/** Найвужча розгорнута колонка календаря, px. */
export const CALENDAR_PANEL_MIN_WIDTH_PX = 240;
/** Найширша колонка календаря, px. */
export const CALENDAR_PANEL_MAX_WIDTH_PX = 720;
/** Ширина згорнутої смуги-мітки, px. */
export const CALENDAR_PANEL_RAIL_WIDTH_PX = 36;
/** Вужчим за це центр (список задач) не стає: інакше календар лише поверх списку. */
export const CALENDAR_PANEL_MIN_CENTRE_PX = 480;

/** Обмежує ширину календаря так, щоб колонка не зникала і не з'їдала список. */
export const clampCalendarPanelWidth = (
  width: number,
  maxWidth: number = CALENDAR_PANEL_MAX_WIDTH_PX,
): number => {
  const max = Math.max(CALENDAR_PANEL_MIN_WIDTH_PX, Math.round(maxWidth));
  if (!Number.isFinite(width)) {
    return CALENDAR_PANEL_WIDTH_PX;
  }
  return Math.min(max, Math.max(CALENDAR_PANEL_MIN_WIDTH_PX, Math.round(width)));
};
/** Без вибору користувача панель розгорнута лише на широкому вікні. */
export const CALENDAR_PANEL_DEFAULT_EXPANDED_MEDIA = '(min-width: 1280px)';

/** Доступні кроки шкали дня. */
export const CALENDAR_TIME_STEPS: readonly CalendarTimeStep[] = [5, 10, 15, 30, 60];
/** Типовий крок, якщо користувач ще не обирав. */
export const CALENDAR_DEFAULT_TIME_STEP: CalendarTimeStep = 30;
/** Висота однієї години на шкалі, px. */
export const CALENDAR_DAY_PX_PER_HOUR = 52;
/** Ліва смуга під підписи годин, щоб блоки їх не перекривали. */
export const CALENDAR_DAY_LABEL_GUTTER_PX = 44;
/** Мінімальна видима тривалість блоку без timeEstimate (30 хв). */
export const CALENDAR_DAY_DEFAULT_BLOCK_MS = 30 * 60 * 1000;
export const CALENDAR_DAY_MS = 24 * 60 * 60 * 1000;
export const CALENDAR_DAY_HEIGHT_PX = 24 * CALENDAR_DAY_PX_PER_HOUR;
/** Рух менше цього не вважається перетягуванням (клік лишається кліком). */
export const CALENDAR_DAY_DRAG_THRESHOLD_PX = 5;
/** Висота зони resize на нижньому краї блока. */
export const CALENDAR_DAY_RESIZE_HANDLE_PX = 8;
/** На touch drag стартує лише після утримання; до того палець прокручує шкалу. */
export const CALENDAR_DAY_TOUCH_LONG_PRESS_MS = 350;
/** Рух під час очікування long-press вважається скролом, не початком drag. */
export const CALENDAR_DAY_TOUCH_SLOP_PX = 12;
