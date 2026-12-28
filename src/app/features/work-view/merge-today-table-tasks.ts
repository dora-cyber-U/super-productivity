import { TaskWithSubTasks } from '../tasks/task.model';

/**
 * Builds the single Today table: current Today rows, then overdue rows, then
 * later-today rows. Duplicate ids keep the first occurrence so a task that
 * already sits in the main list is not rendered again.
 */
export const mergeTodayTableTasks = (
  undone: readonly TaskWithSubTasks[],
  overdue: readonly TaskWithSubTasks[],
  laterToday: readonly TaskWithSubTasks[],
): TaskWithSubTasks[] => {
  const seen = new Set<string>();
  const merged: TaskWithSubTasks[] = [];
  for (const task of [...undone, ...overdue, ...laterToday]) {
    if (seen.has(task.id)) {
      continue;
    }
    seen.add(task.id);
    merged.push(task);
  }
  return merged;
};

/**
 * Drop anchor for a Today reorder. Overdue rows share the table but are not
 * part of TODAY_TAG.taskIds, so the stored order must skip them.
 */
export const anchorSkippingOverdue = (
  taskId: string,
  newOrderedIds: readonly string[],
  isOverdueId: (id: string) => boolean,
): string | null => {
  let index = newOrderedIds.indexOf(taskId) - 1;
  while (index >= 0 && isOverdueId(newOrderedIds[index])) {
    index--;
  }
  return index >= 0 ? newOrderedIds[index] : null;
};
