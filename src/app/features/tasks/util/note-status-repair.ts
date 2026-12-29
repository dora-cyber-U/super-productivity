import { Task } from '../task.model';

/**
 * §5: замітка не завершується. Якщо старий клієнт поставив isDone,
 * повертаємо задачу у відкритий стан і лишаємо status = note.
 */
export const tasksNeedingNoteStatusRepair = (tasks: readonly Task[]): Task[] =>
  tasks.filter((task) => task.status === 'note' && task.isDone);
