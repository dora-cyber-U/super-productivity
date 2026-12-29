import { Task } from '../../tasks/task.model';

export interface ProjectArchiveDetachment {
  taskId: string;
  parentId: string;
  index: number;
}

export interface ProjectArchiveSet {
  tasks: Task[];
  detachments: ProjectArchiveDetachment[];
}

/**
 * Набір задач, які йдуть в архів разом із проєктом P.
 *
 * Беремо всі живі задачі з projectId = P і все їхнє піддерево, включно з онуками
 * та підзадачами іншого проєкту під задачами P. Задача P під батьком з іншого
 * проєкту або «Вхідних» теж входить у набір: її parentId лишається, а з живого
 * батька її прибираємо і запам'ятовуємо позицію. Чужий батько не архівується.
 */
export const collectProjectArchiveSet = (
  projectId: string,
  liveTasks: readonly Task[],
): ProjectArchiveSet => {
  const byId = new Map(liveTasks.map((task) => [task.id, task]));
  const childrenByParent = new Map<string, Task[]>();
  for (const task of liveTasks) {
    if (!task.parentId) {
      continue;
    }
    const siblings = childrenByParent.get(task.parentId) ?? [];
    siblings.push(task);
    childrenByParent.set(task.parentId, siblings);
  }

  const selected = new Set<string>();
  const visit = (task: Task): void => {
    if (selected.has(task.id)) {
      return;
    }
    selected.add(task.id);
    const childIds = new Set<string>([
      ...(task.subTaskIds ?? []),
      ...(childrenByParent.get(task.id) ?? []).map((child) => child.id),
    ]);
    for (const childId of childIds) {
      const child = byId.get(childId);
      if (child) {
        visit(child);
      }
    }
  };

  for (const task of liveTasks) {
    if (task.projectId === projectId) {
      visit(task);
    }
  }

  const tasks = liveTasks
    .filter((task) => selected.has(task.id))
    .map((task) => ({ ...task }));
  const detachments: ProjectArchiveDetachment[] = [];
  for (const task of tasks) {
    if (!task.parentId || selected.has(task.parentId)) {
      continue;
    }
    const parent = byId.get(task.parentId);
    const index = parent?.subTaskIds?.indexOf(task.id) ?? -1;
    detachments.push({
      taskId: task.id,
      parentId: task.parentId,
      index: index >= 0 ? index : (parent?.subTaskIds?.length ?? 0),
    });
  }

  return { tasks, detachments };
};

/** Невиконана задача для лічильника: нормалізований статус не done/canceled/note. */
export const isUnfinishedArchiveTask = (
  task: Pick<Task, 'isDone' | 'doneOn' | 'wontDoOn' | 'status'>,
  normalize: (task: Pick<Task, 'isDone' | 'doneOn' | 'wontDoOn' | 'status'>) => string,
): boolean => {
  const status = normalize(task);
  return status !== 'done' && status !== 'canceled' && status !== 'note';
};
