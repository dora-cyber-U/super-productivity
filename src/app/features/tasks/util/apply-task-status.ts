import { Task } from '../task.model';
import { getWontDoChanges } from './is-wont-do-task';
import { TaskLtStatus } from './normalize-task-status';

/** Один запис статусу: той самий набір полів, що й меню квадратика. */
export const taskStatusChanges = (
  task: Pick<Task, 'isDone'>,
  status: TaskLtStatus,
): Partial<Task> => {
  if (status === 'done') {
    return { status: 'done', isDone: true };
  }
  if (status === 'canceled') {
    return { status: 'canceled', ...getWontDoChanges(Date.now()) };
  }
  if (task.isDone || status === 'note') {
    return { status, isDone: false };
  }
  return { status };
};
