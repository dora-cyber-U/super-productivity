import { Task, TaskWithSubTasks } from '../task.model';

import { getDbDateStr } from '../../../util/get-db-date-str';
import { isDBDateStr } from '../../../util/get-db-date-str';
import { isSafeDueWithTime } from '../../../util/is-today.util';

const MAX_TREE_DEPTH = 32;

export type ScheduledDayTask = Pick<
  Task,
  'id' | 'dueDay' | 'dueWithTime' | 'parentId'
> & {
  subTaskIds?: readonly string[];
  subTasks?: readonly ScheduledDayTask[];
};

/**
 * Logical day a task is scheduled on. A due time wins over a date-only due day,
 * matching the rest of the Today membership rules. Tasks with neither are omitted.
 */
export const scheduledDayKey = (
  task: Pick<Task, 'dueDay' | 'dueWithTime'>,
  startOfNextDayDiffMs: number,
): string | null => {
  if (isSafeDueWithTime(task.dueWithTime)) {
    return getDbDateStr(new Date(task.dueWithTime - startOfNextDayDiffMs));
  }
  if (task.dueDay && isDBDateStr(task.dueDay)) {
    return task.dueDay;
  }
  return null;
};

/** Sorted unique days that have at least one scheduled task, done or open. */
export const collectScheduledDayKeys = (
  tasks: readonly Pick<Task, 'dueDay' | 'dueWithTime'>[],
  startOfNextDayDiffMs: number,
): string[] => {
  const days = new Set<string>();
  for (const task of tasks) {
    const day = scheduledDayKey(task, startOfNextDayDiffMs);
    if (day) {
      days.add(day);
    }
  }
  return [...days].sort();
};

/**
 * Tasks scheduled on `day`, nested only when the parent is also on that day.
 * A subtask whose parent is on another day is shown as its own top-level row.
 */
export const tasksScheduledOnDay = (
  tasks: readonly TaskWithSubTasks[],
  day: string,
  startOfNextDayDiffMs: number,
): TaskWithSubTasks[] => {
  const onDay = new Map<string, TaskWithSubTasks>();
  const seen = new Set<string>();
  const walk = (nodes: readonly Task[], depth: number): void => {
    if (depth > MAX_TREE_DEPTH) {
      return;
    }
    for (const task of nodes) {
      if (!task?.id || seen.has(task.id)) {
        continue;
      }
      seen.add(task.id);
      if (scheduledDayKey(task, startOfNextDayDiffMs) === day) {
        onDay.set(task.id, task as TaskWithSubTasks);
      }
      const nested = (task as TaskWithSubTasks).subTasks;
      if (nested?.length) {
        walk(nested, depth + 1);
      }
    }
  };
  walk(tasks, 0);

  const childIds = new Set<string>();
  const nested = new Map<string, TaskWithSubTasks>();
  for (const task of onDay.values()) {
    const kids = (task.subTasks ?? [])
      .filter((child) => onDay.has(child.id))
      .map((child) => nested.get(child.id) ?? child);
    nested.set(task.id, { ...task, subTasks: kids });
    for (const child of kids) {
      childIds.add(child.id);
    }
  }

  // Second pass: children were copied before their own nested children existed.
  for (const task of onDay.values()) {
    const current = nested.get(task.id);
    if (!current) {
      continue;
    }
    nested.set(task.id, {
      ...current,
      subTasks: (task.subTasks ?? [])
        .filter((child) => onDay.has(child.id))
        .map((child) => nested.get(child.id) ?? child),
    });
  }

  return [...onDay.values()]
    .filter((task) => !childIds.has(task.id))
    .map((task) => nested.get(task.id) ?? task);
};
