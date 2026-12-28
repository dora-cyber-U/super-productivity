import { TestBed } from '@angular/core/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { deleteDB } from 'idb';
import { LS } from '../../core/persistence/storage-keys.const';
import { appStateFeatureKey } from '../../root-store/app-state/app-state.reducer';
import { selectTodayStr } from '../../root-store/app-state/app-state.selectors';
import { getDbDateStr } from '../../util/get-db-date-str';
import { CalendarPanelStateService } from './calendar-panel-state.service';
import { UiPrefDurableStore } from './ui-pref-durable-store';
import { shiftDayStr } from './calendar-day.util';
import { shiftMonthStr } from './calendar-period.util';

describe('CalendarPanelStateService', () => {
  let isWide: boolean;
  let mqlListener: ((e: MediaQueryListEvent) => void) | null;

  const todayOnInit = (): string => getDbDateStr();

  const create = async (todayStr = todayOnInit()): Promise<CalendarPanelStateService> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideMockStore({
          initialState: {
            [appStateFeatureKey]: { todayStr, startOfNextDayDiffMs: 0 },
          },
        }),
      ],
    });
    const state = TestBed.inject(CalendarPanelStateService);
    await state.restored;
    return state;
  };

  beforeEach(async () => {
    localStorage.removeItem(LS.IS_CALENDAR_PANEL_EXPANDED);
    localStorage.removeItem(LS.CALENDAR_PANEL_TIME_STEP);
    localStorage.removeItem(LS.CALENDAR_PANEL_WIDTH);
    await deleteDB('SUP_UI_PREFS');
    isWide = true;
    mqlListener = null;
    spyOn(window, 'matchMedia').and.callFake(
      () =>
        ({
          matches: isWide,
          addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) =>
            (mqlListener = fn),
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
  });

  afterEach(async () => {
    localStorage.removeItem(LS.IS_CALENDAR_PANEL_EXPANDED);
    localStorage.removeItem(LS.CALENDAR_PANEL_TIME_STEP);
    localStorage.removeItem(LS.CALENDAR_PANEL_WIDTH);
    TestBed.resetTestingModule();
    await deleteDB('SUP_UI_PREFS');
  });

  describe('F1: default depends on the window width until the user chooses', () => {
    it('expanded on a wide window (≥ 1280 px)', async () => {
      expect((await create()).isExpanded()).toBe(true);
    });

    it('collapsed on a narrower window (e.g. 800 px — Electron default)', async () => {
      isWide = false;
      expect((await create()).isExpanded()).toBe(false);
    });

    it('follows the window width while there is no user choice', async () => {
      const state = await create();
      mqlListener?.({ matches: false } as MediaQueryListEvent);
      expect(state.isExpanded()).toBe(false);
    });

    it('a user choice wins over the width', async () => {
      isWide = false;
      const state = await create();
      state.setExpanded(true);
      mqlListener?.({ matches: false } as MediaQueryListEvent);
      expect(state.isExpanded()).toBe(true);
    });
  });

  it('toggle collapses and expands', async () => {
    const state = await create();

    state.toggle();
    expect(state.isExpanded()).toBe(false);

    state.toggle();
    expect(state.isExpanded()).toBe(true);
  });

  it('keeps the choice across sessions (localStorage)', async () => {
    (await create()).toggle();
    expect(localStorage.getItem(LS.IS_CALENDAR_PANEL_EXPANDED)).toBe('false');

    expect((await create()).isExpanded()).toBe(false);
  });

  it('F5: restores the choice from IndexedDB when localStorage lost it (kill)', async () => {
    const state = await create();
    state.toggle();
    // дочекатися durable-запису
    await TestBed.inject(UiPrefDurableStore).get(LS.IS_CALENDAR_PANEL_EXPANDED);
    // після kill localStorage не встиг на диск
    localStorage.removeItem(LS.IS_CALENDAR_PANEL_EXPANDED);

    const restarted = await create();

    expect(restarted.isExpanded()).toBe(false);
    expect(localStorage.getItem(LS.IS_CALENDAR_PANEL_EXPANDED)).toBe('false');
  });

  it('works without localStorage (state lives in memory / IndexedDB)', async () => {
    spyOn(localStorage, 'getItem').and.throwError('SecurityError');
    spyOn(localStorage, 'setItem').and.throwError('QuotaExceededError');
    const state = await create();

    expect(state.isExpanded()).toBe(true);
    expect(() => state.toggle()).not.toThrow();
    expect(state.isExpanded()).toBe(false);
  });

  it('switches the view mode placeholder', async () => {
    const state = await create();
    expect(state.viewMode()).toBe('day');

    state.setViewMode('month');
    expect(state.viewMode()).toBe('month');
  });

  it('navigates by day and returns to today', async () => {
    const state = await create();
    const today = state.visibleDay();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    state.goBy(1);
    expect(state.visibleDay()).not.toBe(today);
    state.goBy(-1);
    expect(state.visibleDay()).toBe(today);

    state.goBy(-2);
    state.goToday();
    expect(state.visibleDay()).toBe(today);
  });

  it('navigates by week and by month', async () => {
    const state = await create();
    const today = state.visibleDay();
    state.goBy(1, 'week');
    expect(state.visibleDay()).toBe(shiftDayStr(today, 7));
    state.goBy(-1, 'week');
    expect(state.visibleDay()).toBe(today);
    state.goBy(1, 'month');
    expect(state.visibleDay()).toBe(shiftMonthStr(today, 1));
  });

  it('at midnight in week view stays put while the new today is still in the week', async () => {
    const state = await create('2026-11-18'); // Wednesday
    expect(state.visibleDay()).toBe('2026-11-18');
    state.setViewMode('week');
    const store = TestBed.inject(MockStore);
    TestBed.flushEffects();
    store.overrideSelector(selectTodayStr, '2026-11-19');
    store.refreshState();
    TestBed.flushEffects();
    expect(state.visibleDay()).toBe('2026-11-18');
  });

  it('at midnight in week view moves when the week boundary is crossed', async () => {
    const state = await create('2026-11-22'); // Sunday, week 16–22
    state.setViewMode('week');
    const store = TestBed.inject(MockStore);
    TestBed.flushEffects();
    store.overrideSelector(selectTodayStr, '2026-11-23');
    store.refreshState();
    TestBed.flushEffects();
    expect(state.visibleDay()).toBe('2026-11-23');
  });

  it('moves to the new day at midnight if the user was viewing today', async () => {
    const state = await create();
    const today = state.visibleDay();
    const next = shiftDayStr(today, 1);
    const store = TestBed.inject(MockStore);
    TestBed.flushEffects();
    store.overrideSelector(selectTodayStr, next);
    store.refreshState();
    TestBed.flushEffects();
    expect(state.visibleDay()).toBe(next);
    expect(state.todayStr()).toBe(next);
  });

  it('does not change the visible day if the user is looking at another date', async () => {
    const state = await create();
    state.goBy(-2);
    const stayed = state.visibleDay();
    const store = TestBed.inject(MockStore);
    TestBed.flushEffects();
    store.overrideSelector(selectTodayStr, shiftDayStr(state.todayStr(), 1));
    store.refreshState();
    TestBed.flushEffects();
    expect(state.visibleDay()).toBe(stayed);
  });

  it('persists the time step in localStorage', async () => {
    const state = await create();
    expect(state.timeStep()).toBe(30);

    state.setTimeStep(15);
    expect(state.timeStep()).toBe(15);
    expect(localStorage.getItem(LS.CALENDAR_PANEL_TIME_STEP)).toBe('15');

    expect((await create()).timeStep()).toBe(15);
  });

  it('restores the time step from IndexedDB after a kill', async () => {
    const state = await create();
    state.setTimeStep(60);
    await TestBed.inject(UiPrefDurableStore).get(LS.CALENDAR_PANEL_TIME_STEP);
    localStorage.removeItem(LS.CALENDAR_PANEL_TIME_STEP);

    const restarted = await create();
    expect(restarted.timeStep()).toBe(60);
    expect(localStorage.getItem(LS.CALENDAR_PANEL_TIME_STEP)).toBe('60');
  });

  it('keeps the chosen column width across sessions', async () => {
    const state = await create();
    expect(state.widthPx()).toBe(460);
    expect(localStorage.getItem(LS.CALENDAR_PANEL_WIDTH)).toBeNull();

    state.setWidthPx(420);
    expect(state.widthPx()).toBe(420);
    expect(localStorage.getItem(LS.CALENDAR_PANEL_WIDTH)).toBe('420');

    expect((await create()).widthPx()).toBe(420);
  });

  it('clamps a stored width that would hide the column', async () => {
    localStorage.setItem(LS.CALENDAR_PANEL_WIDTH, '40');
    expect((await create()).widthPx()).toBe(240);
  });
});
