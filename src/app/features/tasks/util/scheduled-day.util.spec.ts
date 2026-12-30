import { TaskWithSubTasks } from '../task.model';
import {
  collectScheduledDayKeys,
  scheduledDayKey,
  tasksScheduledOnDay,
} from './scheduled-day.util';

const task = (id: string, extra: Partial<TaskWithSubTasks> = {}): TaskWithSubTasks =>
  ({
    id,
    subTasks: [],
    subTaskIds: [],
    ...extra,
  }) as TaskWithSubTasks;

describe('scheduledDayKey', () => {
  it('uses the logical day of a due time ahead of dueDay', () => {
    const dueWithTime = new Date(2026, 11, 29, 23, 30).getTime();
    expect(scheduledDayKey({ dueDay: '2026-12-01', dueWithTime }, 0)).toBe('2026-12-29');
  });

  it('uses dueDay when there is no due time', () => {
    expect(scheduledDayKey({ dueDay: '2026-12-28', dueWithTime: null }, 0)).toBe(
      '2026-12-28',
    );
  });
});

describe('collectScheduledDayKeys', () => {
  it('marks a day bold when any scheduled task falls on it, including done tasks', () => {
    const days = collectScheduledDayKeys(
      [
        { dueDay: '2026-12-28', dueWithTime: null },
        { dueDay: '2026-12-29', dueWithTime: null },
        { dueDay: null, dueWithTime: null },
      ],
      0,
    );

    expect(days).toEqual(['2026-12-28', '2026-12-29']);
  });
});

describe('tasksScheduledOnDay', () => {
  it('keeps a child nested when its parent is also on that day', () => {
    const child = task('child', { dueDay: '2026-12-29', parentId: 'parent' });
    const parent = task('parent', {
      dueDay: '2026-12-29',
      subTasks: [child],
      subTaskIds: ['child'],
    });

    const result = tasksScheduledOnDay([parent], '2026-12-29', 0);

    expect(result.map((item) => item.id)).toEqual(['parent']);
    expect(result[0].subTasks.map((item) => item.id)).toEqual(['child']);
  });

  it('shows a subtask as its own row when the parent is on another day', () => {
    const child = task('child', { dueDay: '2026-12-30', parentId: 'parent' });
    const parent = task('parent', {
      dueDay: '2026-12-29',
      subTasks: [child],
      subTaskIds: ['child'],
    });

    expect(tasksScheduledOnDay([parent], '2026-12-30', 0).map((item) => item.id)).toEqual(
      ['child'],
    );
  });

  it('returns no rows for a day without scheduled tasks', () => {
    const parent = task('parent', { dueDay: '2026-12-29' });
    expect(tasksScheduledOnDay([parent], '2026-12-31', 0)).toEqual([]);
  });

  it('ignores an unsafe due time and falls back to dueDay', () => {
    expect(scheduledDayKey({ dueDay: '2026-12-28', dueWithTime: Number.NaN }, 0)).toBe(
      '2026-12-28',
    );
  });

  it('stops walking a cyclic subtask tree', () => {
    const parent = task('parent', { dueDay: '2026-12-29' });
    const child = task('child', {
      dueDay: '2026-12-29',
      parentId: 'parent',
      subTasks: [parent],
    });
    const cyclicParent = { ...parent, subTasks: [child] };

    const result = tasksScheduledOnDay([cyclicParent], '2026-12-29', 0);
    expect(Array.isArray(result)).toBe(true);
  });
});
