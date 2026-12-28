import {
  getTaskProgressBarState,
  isTaskInProgress,
  TASK_AT_RISK_WINDOW_MS,
} from './task-progress-bar.util';

type ProgressFixture = {
  isDone: boolean;
  timeSpent: number;
  timeEstimate: number;
  dueWithTime?: number;
  dueDay?: string;
  subTasks: ProgressNode[];
};

type ProgressNode = {
  id?: string;
  isDone: boolean;
  subTasks?: ProgressNode[];
};

const baseTask = (partial: Partial<ProgressFixture> = {}): ProgressFixture => ({
  isDone: false,
  timeSpent: 0,
  timeEstimate: 0,
  dueWithTime: undefined,
  dueDay: undefined,
  subTasks: [],
  ...partial,
});

describe('task-progress-bar.util', () => {
  const NOW = new Date(2026, 11, 28, 12, 0, 0, 0).getTime();
  const TWO_HOURS_MS = 7_200_000;

  it('повертає зелену смужку за часткою виконаних підзадач (рекурсивно)', () => {
    const t = baseTask({
      subTasks: [
        {
          id: 's1',
          isDone: true,
          subTasks: [
            { id: 's1a', isDone: true },
            { id: 's1b', isDone: false },
          ],
        },
        { id: 's2', isDone: false },
      ],
    });
    // 2 виконані з 4 = 50%
    expect(getTaskProgressBarState(t, false, NOW)).toEqual({
      percent: 50,
      tone: 'green',
      visible: true,
    });
  });

  it('повертає зелену смужку за timeSpent / timeEstimate', () => {
    const t = baseTask({
      timeSpent: 30 * 60_000,
      timeEstimate: 60 * 60_000,
    });
    expect(getTaskProgressBarState(t, false, NOW)).toEqual({
      percent: 50,
      tone: 'green',
      visible: true,
    });
  });

  it('повертає жовту смужку, якщо до строку < 24 год і задача НЕ запущена', () => {
    const t = baseTask({
      dueWithTime: NOW + TASK_AT_RISK_WINDOW_MS - 1_000,
    });
    expect(getTaskProgressBarState(t, false, NOW)).toEqual({
      percent: 100,
      tone: 'yellow',
      visible: true,
    });
  });

  it('НЕ робить смужку жовтою на точній межі 24 год або більше', () => {
    const atBoundary = baseTask({
      dueWithTime: NOW + TASK_AT_RISK_WINDOW_MS,
    });
    const result = getTaskProgressBarState(atBoundary, false, NOW);
    expect(result.tone).toBe('green');
    expect(result.visible).toBe(false);
  });

  it('НЕ робить смужку жовтою (< 24 год), якщо задача вже запущена (isCurrent або timeSpent > 0)', () => {
    const withSpent = baseTask({
      dueWithTime: NOW + TWO_HOURS_MS,
      timeSpent: 10 * 60_000,
      timeEstimate: 40 * 60_000,
    });
    expect(getTaskProgressBarState(withSpent, false, NOW)).toEqual({
      percent: 25,
      tone: 'green',
      visible: true,
    });

    const activeNow = baseTask({
      dueWithTime: NOW + TWO_HOURS_MS,
    });
    expect(getTaskProgressBarState(activeNow, true, NOW).tone).toBe('green');
  });

  it('повертає червону смужку, якщо строк минув і задача не виконана', () => {
    const overdueTime = baseTask({
      dueWithTime: NOW - 1_000,
    });
    expect(getTaskProgressBarState(overdueTime, false, NOW)).toEqual({
      percent: 100,
      tone: 'red',
      visible: true,
    });

    const overdueDay = baseTask({
      dueDay: '2026-12-27',
    });
    expect(getTaskProgressBarState(overdueDay, false, NOW)).toEqual({
      percent: 100,
      tone: 'red',
      visible: true,
    });
  });

  it('повертає зелену 100% для виконаної задачі навіть із минулим строком', () => {
    const doneOverdue = baseTask({
      isDone: true,
      dueWithTime: NOW - 10_000,
    });
    expect(getTaskProgressBarState(doneOverdue, false, NOW)).toEqual({
      percent: 100,
      tone: 'green',
      visible: true,
    });
  });

  it('коректно визначає статус «В роботі» (isTaskInProgress)', () => {
    expect(isTaskInProgress({ isDone: false, timeSpent: 0 }, false)).toBe(false);
    expect(isTaskInProgress({ isDone: false, timeSpent: 0 }, true)).toBe(true);
    expect(isTaskInProgress({ isDone: false, timeSpent: 5000 }, false)).toBe(true);
    expect(isTaskInProgress({ isDone: true, timeSpent: 5000 }, true)).toBe(false);
  });
});
