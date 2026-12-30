import { TaskWithSubTasks } from '../task.model';
import { getTaskDueTimestampMs } from './task-progress-bar.util';
import { normalizeTaskStatus, TaskLtStatus } from './normalize-task-status';

export type LeaderTaskSortColumn = 'assignee' | 'status' | 'title' | 'due' | 'comment';
export type LeaderTaskSortDir = 'asc' | 'desc';
export type LeaderTaskCompletionFilter =
  | 'all'
  | 'incomplete'
  | 'inProgress'
  | 'completed';
export type LeaderTaskDateFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'none';

export interface LeaderTaskTableFilters {
  completion: LeaderTaskCompletionFilter;
  date: LeaderTaskDateFilter;
  projectId: string | null;
  tagId: string | null;
  titleQuery: string;
}

export const DEFAULT_LEADER_TASK_FILTERS: LeaderTaskTableFilters = {
  completion: 'all',
  date: 'all',
  projectId: null,
  tagId: null,
  titleQuery: '',
};

type TableTask = TaskWithSubTasks & { subTasks?: readonly TableTask[] };

const asTableTasks = (tasks: readonly unknown[] | undefined): TableTask[] =>
  (tasks || []) as TableTask[];

const titleOf = (task: TaskWithSubTasks): string =>
  (task.title || '').toLocaleLowerCase();

const dueMsOf = (task: TaskWithSubTasks): number | null => getTaskDueTimestampMs(task);

/** Чи задача сама проходить фільтри таблиці (без урахування дітей). */
export const taskMatchesLeaderTaskFilters = (
  task: TaskWithSubTasks,
  filters: LeaderTaskTableFilters,
  todayStr: string,
  nowMs: number,
  currentTaskId: string | null,
): boolean => {
  const status = normalizeTaskStatus(task);
  if (
    filters.completion === 'incomplete' &&
    (status === 'done' || status === 'canceled')
  ) {
    return false;
  }
  if (filters.completion === 'completed' && status !== 'done' && status !== 'canceled') {
    return false;
  }
  if (filters.completion === 'inProgress' && status !== 'in_progress') {
    return false;
  }
  if (filters.projectId && task.projectId !== filters.projectId) {
    return false;
  }
  if (filters.tagId && !(task.tagIds || []).includes(filters.tagId)) {
    return false;
  }
  const query = filters.titleQuery.trim().toLocaleLowerCase();
  if (query && !titleOf(task).includes(query)) {
    return false;
  }

  const dueMs = dueMsOf(task);
  if (filters.date === 'none') {
    return dueMs === null;
  }
  if (filters.date === 'all') {
    return true;
  }
  if (dueMs === null) {
    return false;
  }
  if (filters.date === 'overdue') {
    return (
      status !== 'done' && status !== 'canceled' && status !== 'note' && dueMs < nowMs
    );
  }
  if (filters.date === 'today') {
    if (task.dueDay) {
      return task.dueDay === todayStr;
    }
    const dueDay = new Date(dueMs);
    const y = dueDay.getFullYear();
    const m = String(dueDay.getMonth() + 1).padStart(2, '0');
    const d = String(dueDay.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}` === todayStr;
  }
  // upcoming: строк пізніше за сьогодні і ще не минув
  return dueMs >= nowMs && filters.date === 'upcoming' && task.dueDay !== todayStr;
};

const compareTasks = (
  a: TaskWithSubTasks,
  b: TaskWithSubTasks,
  column: LeaderTaskSortColumn,
  dir: LeaderTaskSortDir,
  currentTaskId: string | null,
): number => {
  let cmp = 0;
  if (column === 'title') {
    cmp = titleOf(a).localeCompare(titleOf(b), 'uk');
  } else if (column === 'status') {
    const rank = (t: TaskWithSubTasks): number => {
      const order: Record<TaskLtStatus, number> = {
        in_progress: 0,
        not_started: 1,
        postponed: 2,
        note: 3,
        done: 4,
        canceled: 5,
      };
      return order[normalizeTaskStatus(t)];
    };
    cmp = rank(a) - rank(b);
  } else if (column === 'due') {
    const aDue = dueMsOf(a);
    const bDue = dueMsOf(b);
    if (aDue === null && bDue === null) {
      cmp = 0;
    } else if (aDue === null) {
      cmp = 1;
    } else if (bDue === null) {
      cmp = -1;
    } else {
      cmp = aDue - bDue;
    }
  } else if (column === 'comment') {
    cmp = Number(!!b.notes?.trim()) - Number(!!a.notes?.trim());
  }
  return dir === 'desc' ? -cmp : cmp;
};

/**
 * Фільтрує дерево: лишає задачу, якщо вона сама підходить або має відповідного нащадка.
 * Так батьківський рядок не зникає, коли збіг є лише в підзадачі.
 */
export const filterLeaderTaskTree = (
  tasks: readonly TaskWithSubTasks[],
  filters: LeaderTaskTableFilters,
  todayStr: string,
  nowMs: number,
  currentTaskId: string | null,
): TaskWithSubTasks[] => {
  const walk = (nodes: readonly TableTask[]): TaskWithSubTasks[] => {
    const out: TaskWithSubTasks[] = [];
    for (const task of nodes) {
      const children = walk(asTableTasks(task.subTasks));
      const selfMatch = taskMatchesLeaderTaskFilters(
        task,
        filters,
        todayStr,
        nowMs,
        currentTaskId,
      );
      if (selfMatch || children.length) {
        out.push({ ...task, subTasks: children });
      }
    }
    return out;
  };
  return walk(asTableTasks(tasks));
};

/** Сортує сусідів на кожному рівні, зберігаючи дерево батько → діти. */
export const sortLeaderTaskTree = (
  tasks: readonly TaskWithSubTasks[],
  column: LeaderTaskSortColumn | null,
  dir: LeaderTaskSortDir,
  currentTaskId: string | null,
): TaskWithSubTasks[] => {
  const walk = (nodes: readonly TableTask[]): TaskWithSubTasks[] => {
    const copy = nodes.map((task) => ({
      ...task,
      subTasks: walk(asTableTasks(task.subTasks)),
    }));
    if (!column || column === 'assignee') {
      return copy;
    }
    return copy.sort((a, b) => compareTasks(a, b, column, dir, currentTaskId));
  };
  return walk(asTableTasks(tasks));
};

export const applyLeaderTaskTableView = (
  tasks: readonly TaskWithSubTasks[],
  filters: LeaderTaskTableFilters,
  column: LeaderTaskSortColumn | null,
  dir: LeaderTaskSortDir,
  todayStr: string,
  nowMs: number,
  currentTaskId: string | null,
): TaskWithSubTasks[] =>
  sortLeaderTaskTree(
    filterLeaderTaskTree(tasks, filters, todayStr, nowMs, currentTaskId),
    column,
    dir,
    currentTaskId,
  );

/** Парність рядка для зебри: обхід видимого дерева згори вниз. */
export const buildLeaderTaskStripeMap = (
  tasks: readonly TaskWithSubTasks[],
  isExpanded: (task: TaskWithSubTasks) => boolean = () => true,
): Map<string, boolean> => {
  const map = new Map<string, boolean>();
  let index = 0;
  const walk = (nodes: readonly TableTask[]): void => {
    for (const task of nodes) {
      map.set(task.id, index % 2 === 1);
      index++;
      if (isExpanded(task) && task.subTasks?.length) {
        walk(asTableTasks(task.subTasks));
      }
    }
  };
  walk(asTableTasks(tasks));
  return map;
};
