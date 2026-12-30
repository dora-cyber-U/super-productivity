import { Action, ActionReducer, MetaReducer } from '@ngrx/store';
import { Update } from '@ngrx/entity';
import { RootState } from '../../root-state';
import { TaskSharedActions } from '../task-shared.actions';
import {
  PROJECT_FEATURE_NAME,
  projectAdapter,
} from '../../../features/project/store/project.reducer';
import {
  TASK_FEATURE_NAME,
  taskAdapter,
} from '../../../features/tasks/store/task.reducer';
import { Task } from '../../../features/tasks/task.model';
import {
  removeTasksFromAllProjects,
  removeTasksFromAllTags,
} from './task-shared-helpers';
import { unique } from '../../../util/unique';

type Detachment = { taskId: string; parentId: string; index: number };

const archiveFinishedProject = (
  state: RootState,
  projectId: string,
  tasks: Task[],
  detachments: Detachment[],
  doneOn: number,
): RootState => {
  const taskIds = tasks.map((task) => task.id);
  let next = removeTasksFromAllProjects(state, taskIds);
  next = removeTasksFromAllTags(next, taskIds);
  next = {
    ...next,
    [TASK_FEATURE_NAME]: taskAdapter.removeMany(taskIds, next[TASK_FEATURE_NAME]),
  };

  const parentUpdates: Update<Task>[] = [];
  for (const detachment of detachments) {
    const parent = next[TASK_FEATURE_NAME].entities[detachment.parentId];
    if (!parent) {
      continue;
    }
    parentUpdates.push({
      id: parent.id,
      changes: {
        subTaskIds: (parent.subTaskIds ?? []).filter((id) => id !== detachment.taskId),
      },
    });
  }
  if (parentUpdates.length) {
    next = {
      ...next,
      [TASK_FEATURE_NAME]: taskAdapter.updateMany(parentUpdates, next[TASK_FEATURE_NAME]),
    };
  }

  const project = next[PROJECT_FEATURE_NAME].entities[projectId];
  if (!project) {
    return next;
  }
  return {
    ...next,
    [PROJECT_FEATURE_NAME]: projectAdapter.updateOne(
      {
        id: projectId,
        changes: {
          isDone: true,
          doneOn,
          isArchived: true,
          finishedArchiveTaskIds: taskIds,
          finishedArchiveDetachments: detachments,
        },
      },
      next[PROJECT_FEATURE_NAME],
    ),
  };
};

const restoreFinishedProject = (
  state: RootState,
  projectId: string,
  tasks: Task[],
  detachments: Detachment[],
): RootState => {
  const missing = tasks.filter((task) => !state[TASK_FEATURE_NAME].entities[task.id]);
  let next: RootState = {
    ...state,
    [TASK_FEATURE_NAME]: taskAdapter.addMany(
      missing.map((task) => ({ ...task })),
      state[TASK_FEATURE_NAME],
    ),
  };

  const parentUpdates = new Map<string, string[]>();
  const taskUpdates: Update<Task>[] = [];
  for (const detachment of detachments) {
    const parent = next[TASK_FEATURE_NAME].entities[detachment.parentId];
    const child = next[TASK_FEATURE_NAME].entities[detachment.taskId];
    if (!child) {
      continue;
    }
    if (!parent) {
      // Батька вже немає: задача P повертається коренем свого проєкту.
      taskUpdates.push({
        id: child.id,
        changes: { parentId: undefined, projectId },
      });
      continue;
    }
    const current = parentUpdates.get(parent.id) ?? [...(parent.subTaskIds ?? [])];
    if (!current.includes(child.id)) {
      const index = Math.max(0, Math.min(detachment.index, current.length));
      current.splice(index, 0, child.id);
    }
    parentUpdates.set(parent.id, current);
  }

  const updates: Update<Task>[] = [
    ...taskUpdates,
    ...[...parentUpdates.entries()].map(([id, subTaskIds]) => ({
      id,
      changes: { subTaskIds },
    })),
  ];
  if (updates.length) {
    next = {
      ...next,
      [TASK_FEATURE_NAME]: taskAdapter.updateMany(updates, next[TASK_FEATURE_NAME]),
    };
  }

  const restored = tasks
    .map((task) => next[TASK_FEATURE_NAME].entities[task.id])
    .filter((task): task is Task => !!task);
  const project = next[PROJECT_FEATURE_NAME].entities[projectId];
  if (project) {
    const topLevelIds = restored
      .filter((task) => {
        if (task.projectId !== projectId) {
          return false;
        }
        if (!task.parentId) {
          return true;
        }
        const parent = next[TASK_FEATURE_NAME].entities[task.parentId];
        return !parent || parent.projectId !== projectId;
      })
      .map((task) => task.id);
    next = {
      ...next,
      [PROJECT_FEATURE_NAME]: projectAdapter.updateOne(
        {
          id: projectId,
          changes: {
            isDone: false,
            doneOn: null,
            isArchived: false,
            taskIds: unique([...project.taskIds, ...topLevelIds]),
            finishedArchiveTaskIds: undefined,
            finishedArchiveDetachments: undefined,
          },
        },
        next[PROJECT_FEATURE_NAME],
      ),
    };
  }

  // Чужі підзадачі лишаються у своїх проєктах; корені інших проєктів теж повертаємо в їхні списки.
  const foreignTopLevel = restored.filter((task) => {
    if (!task.projectId || task.projectId === projectId) {
      return false;
    }
    if (!task.parentId) {
      return true;
    }
    const parent = next[TASK_FEATURE_NAME].entities[task.parentId];
    return !parent || parent.projectId !== task.projectId;
  });
  for (const task of foreignTopLevel) {
    const owner = next[PROJECT_FEATURE_NAME].entities[task.projectId as string];
    if (!owner || owner.taskIds.includes(task.id)) {
      continue;
    }
    next = {
      ...next,
      [PROJECT_FEATURE_NAME]: projectAdapter.updateOne(
        {
          id: owner.id,
          changes: { taskIds: [...owner.taskIds, task.id] },
        },
        next[PROJECT_FEATURE_NAME],
      ),
    };
  }

  return next;
};

export const projectFinishArchiveMetaReducer: MetaReducer = (
  reducer: ActionReducer<unknown, Action>,
) => {
  return (state: unknown, action: Action) => {
    if (!state) {
      return reducer(state, action);
    }
    const root = state as RootState;
    if (action.type === TaskSharedActions.archiveFinishedProject.type) {
      const props = action as ReturnType<typeof TaskSharedActions.archiveFinishedProject>;
      return reducer(
        archiveFinishedProject(
          root,
          props.projectId,
          props.tasks,
          props.detachments,
          props.doneOn,
        ),
        action,
      );
    }
    if (action.type === TaskSharedActions.restoreFinishedProject.type) {
      const props = action as ReturnType<typeof TaskSharedActions.restoreFinishedProject>;
      return reducer(
        restoreFinishedProject(root, props.projectId, props.tasks, props.detachments),
        action,
      );
    }
    return reducer(state, action);
  };
};
