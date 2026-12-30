import { T } from '../../../t.const';
import { PLAINSPACE_TYPE } from '../../issue/issue.const';
import { Task } from '../task.model';

type DeleteConfirmTask = Pick<Task, 'title' | 'issueType'>;

/**
 * Deleting a Plainspace task deletes it for everyone in its Space, so it
 * always confirms, even with `isConfirmBeforeDelete` off (the same as a bulk
 * delete). A task Plainspace no longer lists for me (`isNoLongerListed`, from
 * the last successful poll) is not mine to delete there: the server refuses,
 * so it is deleted locally like any other task.
 */
export const isTaskDeleteConfirmRequired = (
  task: DeleteConfirmTask,
  isConfirmBeforeDelete: boolean,
  isNoLongerListed = false,
): boolean =>
  isConfirmBeforeDelete || (task.issueType === PLAINSPACE_TYPE && !isNoLongerListed);

export const countTaskDescendants = (task: {
  id: string;
  subTaskIds?: readonly string[];
  subTasks?: readonly {
    id: string;
    subTaskIds?: readonly string[];
    subTasks?: readonly unknown[];
  }[];
}): number => {
  const seen = new Set<string>([task.id]);
  const walk = (
    nodes:
      | readonly {
          id: string;
          subTaskIds?: readonly string[];
          subTasks?: readonly unknown[];
        }[]
      | undefined,
    depth: number,
  ): number => {
    if (!nodes?.length || depth > 32) {
      return 0;
    }
    let count = 0;
    for (const node of nodes) {
      if (!node?.id || seen.has(node.id)) {
        continue;
      }
      seen.add(node.id);
      const nested = node.subTasks as typeof nodes | undefined;
      count +=
        1 + (nested?.length ? walk(nested, depth + 1) : (node.subTaskIds?.length ?? 0));
    }
    return count;
  };
  return walk(task.subTasks, 0) || (task.subTaskIds?.length ?? 0);
};

const subtaskMessageKey = (count: number): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return T.F.TASK.D_CONFIRM_DELETE.MSG_WITH_SUBS_ONE;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return T.F.TASK.D_CONFIRM_DELETE.MSG_WITH_SUBS_FEW;
  }
  return T.F.TASK.D_CONFIRM_DELETE.MSG_WITH_SUBS_MANY;
};

/** Confirm-dialog data for deleting a single task. */
export const getTaskDeleteConfirmData = (
  task: DeleteConfirmTask,
  title: string = task.title,
  isNoLongerListed = false,
  subtaskCount = 0,
): {
  title: string;
  okTxt: string;
  cancelTxt: string;
  message: string;
  isFocusConfirm: boolean;
  isFocusCancel: boolean;
  isDanger: boolean;
  translateParams: { title: string; count: number };
} => {
  const isPlainspace = task.issueType === PLAINSPACE_TYPE && !isNoLongerListed;
  const message = isPlainspace
    ? T.F.TASK.D_CONFIRM_DELETE.MSG_PLAINSPACE
    : subtaskCount > 0
      ? subtaskMessageKey(subtaskCount)
      : T.F.TASK.D_CONFIRM_DELETE.MSG;
  return {
    title: T.F.TASK.D_CONFIRM_DELETE.TITLE,
    okTxt: T.F.TASK.D_CONFIRM_DELETE.OK,
    cancelTxt: T.G.CANCEL,
    message,
    isFocusConfirm: false,
    isFocusCancel: true,
    isDanger: true,
    translateParams: { title, count: subtaskCount },
  };
};
