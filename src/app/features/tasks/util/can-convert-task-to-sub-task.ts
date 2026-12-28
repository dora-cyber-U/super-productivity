import { Task } from '../task.model';

type ConvertibleTaskFields = Pick<
  Task,
  | 'parentId'
  | 'subTaskIds'
  | 'repeatCfgId'
  | 'issueId'
  | 'issueProviderId'
  | 'issueType'
  | 'dueWithTime'
  | 'reminderId'
  | 'remindAt'
>;

export const canConvertTaskToSubTask = (task: ConvertibleTaskFields): boolean =>
  !task.parentId &&
  !task.repeatCfgId &&
  !task.issueId &&
  !task.issueProviderId &&
  !task.issueType &&
  !task.dueWithTime &&
  !task.reminderId &&
  !task.remindAt;

/**
 * Whether a top-level task may be dropped into a subtask list. Looser than
 * `canConvertTaskToSubTask`: a time schedule or reminder does not block the
 * drop, because the drop dispatches `unscheduleTask` before `convertToSubTask`
 * (#11027). The reducer guard stays strict on purpose — released clients
 * (v18.9.0+) run the same guard on replay and would silently drop a
 * `convertToSubTask` for a still-scheduled task, diverging the task tree.
 */
export const canDropTaskIntoSubTaskList = (task: ConvertibleTaskFields): boolean =>
  canConvertTaskToSubTask({ ...task, dueWithTime: undefined, remindAt: undefined });

/**
 * Whether a `convertToSubTask` op may be applied to the given (already
 * looked-up) task and target parent. Used by BOTH the section and crud
 * meta-reducers so their guards stay in lock-step — if they diverge, one
 * reducer can strip the task from its section while the other leaves it
 * top-level. Rejects a missing target, self-nesting, and cycles. Nesting
 * depth is unlimited; the target may itself be a subtask.
 */
export const canApplyConvertToSubTask = (
  task: (ConvertibleTaskFields & Pick<Task, 'id'>) | undefined,
  targetParent: Pick<Task, 'id' | 'parentId'> | undefined,
  entities?: Record<string, Pick<Task, 'parentId'> | undefined>,
): boolean => {
  if (
    !task ||
    !targetParent ||
    task.id === targetParent.id ||
    !canConvertTaskToSubTask(task)
  ) {
    return false;
  }
  if (!entities) {
    return true;
  }
  let current: string | undefined = targetParent.id;
  const visited = new Set<string>();
  while (current) {
    if (current === task.id) {
      return false;
    }
    if (visited.has(current)) {
      return false;
    }
    visited.add(current);
    current = entities[current]?.parentId;
  }
  return true;
};
