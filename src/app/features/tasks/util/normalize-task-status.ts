import { Task } from '../task.model';
import { isWontDoTask } from './is-wont-do-task';

export type TaskLtStatus =
  | 'not_started'
  | 'in_progress'
  | 'postponed'
  | 'canceled'
  | 'done'
  | 'note';

export const TASK_LT_STATUSES: readonly TaskLtStatus[] = [
  'not_started',
  'in_progress',
  'postponed',
  'canceled',
  'done',
  'note',
];

const KNOWN = new Set<string>(TASK_LT_STATUSES);

export const normalizeTaskStatus = (
  task: Pick<Task, 'isDone' | 'doneOn' | 'wontDoOn' | 'status'>,
): TaskLtStatus => {
  const raw = task.status && KNOWN.has(task.status) ? task.status : undefined;
  if (task.isDone) {
    if (raw === 'note') {
      return 'note';
    }
    if (raw === 'canceled' || isWontDoTask(task)) {
      return 'canceled';
    }
    return 'done';
  }
  if (raw === 'done' || raw === 'canceled' || !raw) {
    return 'not_started';
  }
  return raw;
};
