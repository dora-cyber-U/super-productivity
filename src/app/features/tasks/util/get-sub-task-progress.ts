import { Task } from '../task.model';
import { ChecklistProgress } from '../../markdown-checklist/get-checklist-progress';

export type SubTaskProgressNode = Pick<Task, 'isDone'> & {
  readonly id?: string;
  readonly subTasks?: readonly SubTaskProgressNode[];
};

/**
 * Counts done vs. total sub tasks for the collapsed-sub-tasks badge (#7057).
 * Returns null without sub tasks, so callers can hide the badge on a falsy value.
 * Runs on the task hot path, so it counts in a single pass over direct children.
 */
export const getSubTaskProgress = (
  subTasks?: readonly Pick<Task, 'isDone'>[] | null,
): ChecklistProgress | null => {
  if (!subTasks?.length) {
    return null;
  }
  let done = 0;
  for (const subTask of subTasks) {
    if (subTask.isDone) {
      done++;
    }
  }
  return { done, total: subTasks.length };
};

/**
 * Рекурсивно підраховує виконані та всі підзадачі в гілці для смужки прогресу.
 * Повертає null, якщо підзадач немає.
 */
export const countBranchSubTaskProgress = (
  subTasks?: readonly SubTaskProgressNode[] | null,
): ChecklistProgress | null => {
  if (!subTasks?.length) {
    return null;
  }
  let done = 0;
  let total = 0;
  const walk = (nodes: readonly SubTaskProgressNode[], visited: Set<string>): void => {
    for (const node of nodes) {
      if (!node) {
        continue;
      }
      if (node.id) {
        if (visited.has(node.id)) {
          continue;
        }
        visited.add(node.id);
      }
      total++;
      if (node.isDone) {
        done++;
      }
      if (node.subTasks?.length) {
        walk(node.subTasks, visited);
      }
    }
  };
  walk(subTasks, new Set<string>());
  return total ? { done, total } : null;
};
