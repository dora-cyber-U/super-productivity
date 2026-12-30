import { TaskWithSubTasks } from '../task.model';
import {
  applyLeaderTaskTableView,
  buildLeaderTaskStripeMap,
  DEFAULT_LEADER_TASK_FILTERS,
  filterLeaderTaskTree,
  sortLeaderTaskTree,
} from './leader-task-table.util';

const task = (
  partial: Partial<TaskWithSubTasks> & Pick<TaskWithSubTasks, 'id' | 'title'>,
): TaskWithSubTasks =>
  ({
    isDone: false,
    timeSpent: 0,
    timeEstimate: 0,
    tagIds: [],
    subTasks: [],
    subTaskIds: [],
    projectId: 'INBOX_PROJECT',
    ...partial,
  }) as TaskWithSubTasks;

describe('leader-task-table.util', () => {
  const today = '2026-12-28';
  const now = new Date(2026, 11, 28, 12, 0, 0).getTime();

  const tree = [
    task({
      id: 'p',
      title: 'Корпус',
      subTasks: [
        task({ id: 'c1', title: 'Креслення', parentId: 'p' }),
        task({ id: 'c2', title: 'Покраска', parentId: 'p', isDone: true }),
      ],
    }),
    task({ id: 'late', title: 'Кабель', dueDay: '2026-12-27' }),
    task({ id: 'soon', title: 'Плати', dueWithTime: now + 3_600_000 }),
  ];

  it('пошук за назвою лишає батька, якщо збіг є в підзадачі', () => {
    const filtered = filterLeaderTaskTree(
      tree,
      { ...DEFAULT_LEADER_TASK_FILTERS, titleQuery: 'кресл' },
      today,
      now,
      null,
    );
    expect(filtered.map((t) => t.id)).toEqual(['p']);
    expect(filtered[0].subTasks.map((t) => t.id)).toEqual(['c1']);
  });

  it('фільтр «В роботі» бере status=in_progress, а не лише таймер', () => {
    const filtered = filterLeaderTaskTree(
      [task({ id: 'work', title: 'Монтаж', status: 'in_progress' })],
      { ...DEFAULT_LEADER_TASK_FILTERS, completion: 'inProgress' },
      today,
      now,
      null,
    );
    expect(filtered.map((t) => t.id)).toEqual(['work']);
  });

  it('прострочений фільтр не бере замітку з минулим строком', () => {
    const filtered = filterLeaderTaskTree(
      [
        task({ id: 'late', title: 'Кабель', dueDay: '2026-12-27' }),
        task({ id: 'note', title: 'Нотатка', status: 'note', dueDay: '2026-12-27' }),
      ],
      { ...DEFAULT_LEADER_TASK_FILTERS, date: 'overdue' },
      today,
      now,
      null,
    );
    expect(filtered.map((t) => t.id)).toEqual(['late']);
  });

  it('фільтр прострочених лишає лише задачі з минулим строком', () => {
    const filtered = filterLeaderTaskTree(
      tree,
      { ...DEFAULT_LEADER_TASK_FILTERS, date: 'overdue' },
      today,
      now,
      null,
    );
    expect(filtered.map((t) => t.id)).toEqual(['late']);
  });

  it('сортує сусідів за назвою і не ламає дітей', () => {
    const sorted = sortLeaderTaskTree(tree, 'title', 'asc', null);
    expect(sorted.map((t) => t.id)).toEqual(['late', 'p', 'soon']);
    expect(sorted[1].subTasks.map((t) => t.title)).toEqual(['Креслення', 'Покраска']);
  });

  it('зебра йде по видимих рядках дерева, пропускаючи згорнутих дітей', () => {
    const stripes = buildLeaderTaskStripeMap(tree, (t) => t.id !== 'p');
    expect(stripes.get('p')).toBe(false);
    expect(stripes.get('late')).toBe(true);
    expect(stripes.get('soon')).toBe(false);
    expect(stripes.has('c1')).toBe(false);
  });

  it('applyLeaderTaskTableView поєднує пошук і сортування', () => {
    const view = applyLeaderTaskTableView(
      tree,
      { ...DEFAULT_LEADER_TASK_FILTERS, titleQuery: 'а' },
      'title',
      'desc',
      today,
      now,
      null,
    );
    expect(view.length).toBeGreaterThan(0);
  });
});
