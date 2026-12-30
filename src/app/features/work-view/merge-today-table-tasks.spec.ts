import { TaskWithSubTasks } from '../tasks/task.model';
import { anchorSkippingOverdue, mergeTodayTableTasks } from './merge-today-table-tasks';

const task = (id: string): TaskWithSubTasks => ({ id }) as TaskWithSubTasks;

describe('mergeTodayTableTasks', () => {
  it('keeps Today, overdue, and later-today rows in one list', () => {
    const merged = mergeTodayTableTasks(
      [task('today-1'), task('today-2')],
      [task('overdue-1')],
      [task('later-1')],
    );

    expect(merged.map((item) => item.id)).toEqual([
      'today-1',
      'today-2',
      'overdue-1',
      'later-1',
    ]);
  });

  it('drops a later-today or overdue id that is already in the Today list', () => {
    const merged = mergeTodayTableTasks(
      [task('shared')],
      [task('shared'), task('overdue-1')],
      [task('shared'), task('later-1')],
    );

    expect(merged.map((item) => item.id)).toEqual(['shared', 'overdue-1', 'later-1']);
  });
});

describe('anchorSkippingOverdue', () => {
  const overdue = new Set(['overdue-1', 'overdue-2']);
  const isOverdueId = (id: string): boolean => overdue.has(id);

  it('uses the previous Today row when overdue rows sit between them', () => {
    expect(
      anchorSkippingOverdue('today-2', ['today-1', 'overdue-1', 'today-2'], isOverdueId),
    ).toBe('today-1');
  });

  it('returns null when every preceding row is overdue', () => {
    expect(
      anchorSkippingOverdue(
        'today-1',
        ['overdue-1', 'overdue-2', 'today-1'],
        isOverdueId,
      ),
    ).toBeNull();
  });
});
