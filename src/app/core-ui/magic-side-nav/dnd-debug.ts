import { Log } from '../../core/log';

export type DndRejectCode =
  | 'NO_ACTIVE_DRAG'
  | 'ALREADY_HANDLED'
  | 'ESCAPE'
  | 'NO_PROJECT_HIT'
  | 'NO_ACTIVE_TASK'
  | 'NOOP_SAME_PROJECT'
  | 'NO_POINTER'
  | 'NO_TAG_HIT'
  | 'TREE_NO_TARGET'
  | 'TREE_FORBIDDEN'
  | 'TREE_NOOP';

export const isDndDebugEnabled = (): boolean => {
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('tmDndDebug') === '1'
    ) {
      return true;
    }
  } catch {
    // Private mode can throw on localStorage access.
  }
  const env = (globalThis as { TM_DND_DEBUG?: string }).TM_DND_DEBUG;
  return env === '1';
};

/** Reason codes for a refused sidebar drop. Silent unless TM_DND_DEBUG is on. */
export const logDndReject = (
  code: DndRejectCode,
  detail: {
    dragId?: number | null;
    taskId?: string;
    projectId?: string | null;
  } = {},
): void => {
  if (!isDndDebugEnabled()) {
    return;
  }
  const dragId = detail.dragId ?? null;
  const taskId = detail.taskId ?? null;
  const projectId = detail.projectId ?? null;
  switch (code) {
    case 'NO_ACTIVE_DRAG':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NO_ACTIVE_DRAG',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'ALREADY_HANDLED':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'ALREADY_HANDLED',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'ESCAPE':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'ESCAPE',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'NO_PROJECT_HIT':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NO_PROJECT_HIT',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'NO_ACTIVE_TASK':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NO_ACTIVE_TASK',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'NOOP_SAME_PROJECT':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NOOP_SAME_PROJECT',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'NO_POINTER':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NO_POINTER',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'NO_TAG_HIT':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'NO_TAG_HIT',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'TREE_NO_TARGET':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'TREE_NO_TARGET',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'TREE_FORBIDDEN':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'TREE_FORBIDDEN',
        dragId,
        taskId,
        projectId,
      });
      return;
    case 'TREE_NOOP':
      Log.log({
        dnd: 'TM_DND_DEBUG',
        code: 'TREE_NOOP',
        dragId,
        taskId,
        projectId,
      });
      return;
  }
};
