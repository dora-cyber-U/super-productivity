import { projectFinishArchiveMetaReducer } from './project-finish-archive.reducer';
import { TaskSharedActions } from '../task-shared.actions';
import { RootState } from '../../root-state';
import { PROJECT_FEATURE_NAME } from '../../../features/project/store/project.reducer';
import { TASK_FEATURE_NAME } from '../../../features/tasks/store/task.reducer';
import { TAG_FEATURE_NAME } from '../../../features/tag/store/tag.reducer';
import { collectProjectArchiveSet } from '../../../features/project/util/project-archive-set';
import { createBaseState, createMockProject, createMockTask } from './test-utils';
import { Task } from '../../../features/tasks/task.model';
import { INBOX_PROJECT } from '../../../features/project/project.const';

const identity = (state: unknown): unknown => state;

const putTasks = (state: RootState, tasks: Task[]): RootState => ({
  ...state,
  [TASK_FEATURE_NAME]: {
    ...state[TASK_FEATURE_NAME],
    ids: tasks.map((task) => task.id),
    entities: Object.fromEntries(tasks.map((task) => [task.id, task])),
  },
});

describe('project finish archive round trip', () => {
  it('archive then restore returns identical task entities, including a grandchild', () => {
    const inbox = createMockTask({
      id: 'inbox',
      projectId: INBOX_PROJECT.id,
      subTaskIds: ['a4'],
      tagIds: [],
    });
    const a1 = createMockTask({
      id: 'a1',
      projectId: 'P',
      isDone: true,
      doneOn: 11,
      status: 'done',
      tagIds: [],
    });
    const a2 = createMockTask({
      id: 'a2',
      projectId: 'P',
      isDone: false,
      status: 'not_started',
      subTaskIds: ['a2c'],
      tagIds: [],
    });
    const a2c = createMockTask({
      id: 'a2c',
      projectId: 'P',
      parentId: 'a2',
      isDone: false,
      status: 'in_progress',
      subTaskIds: ['a2g', 'b1'],
      tagIds: [],
    });
    const a2g = createMockTask({
      id: 'a2g',
      projectId: 'P',
      parentId: 'a2c',
      isDone: false,
      status: 'postponed',
      tagIds: [],
    });
    const b1 = createMockTask({
      id: 'b1',
      projectId: 'OTHER',
      parentId: 'a2c',
      isDone: false,
      status: 'canceled',
      wontDoOn: 9,
      doneOn: 9,
      tagIds: [],
    });
    const a4 = createMockTask({
      id: 'a4',
      projectId: 'P',
      parentId: 'inbox',
      isDone: false,
      status: 'note',
      tagIds: [],
    });
    const tasks = [inbox, a1, a2, a2c, a2g, b1, a4];
    const before = Object.fromEntries(tasks.map((task) => [task.id, { ...task }]));

    let state = putTasks(createBaseState(), tasks);
    state = {
      ...state,
      [PROJECT_FEATURE_NAME]: {
        ids: ['P', 'OTHER', INBOX_PROJECT.id],
        entities: {
          P: createMockProject({ id: 'P', taskIds: ['a1', 'a2'] }),
          OTHER: createMockProject({ id: 'OTHER', taskIds: [] }),
          [INBOX_PROJECT.id]: createMockProject({
            id: INBOX_PROJECT.id,
            taskIds: ['inbox'],
          }),
        },
      },
      [TAG_FEATURE_NAME]: state[TAG_FEATURE_NAME],
    };

    const archivedSet = collectProjectArchiveSet('P', tasks);
    const reducer = projectFinishArchiveMetaReducer(identity as never);
    state = reducer(
      state,
      TaskSharedActions.archiveFinishedProject({
        projectId: 'P',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
        doneOn: 100,
      }),
    ) as RootState;

    expect(state[TASK_FEATURE_NAME].entities['a2']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['a2g']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['b1']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['a4']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['inbox']?.subTaskIds).toEqual([]);
    expect(state[PROJECT_FEATURE_NAME].entities['P']?.isArchived).toBeTrue();

    // Повторне відтворення архіву після збою не повертає задачі в живий стан.
    state = reducer(
      state,
      TaskSharedActions.archiveFinishedProject({
        projectId: 'P',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
        doneOn: 100,
      }),
    ) as RootState;
    expect(state[TASK_FEATURE_NAME].entities['a1']).toBeUndefined();

    state = reducer(
      state,
      TaskSharedActions.restoreFinishedProject({
        projectId: 'P',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
      }),
    ) as RootState;

    for (const id of Object.keys(before)) {
      expect(state[TASK_FEATURE_NAME].entities[id]).toEqual(before[id]);
    }
    expect(state[PROJECT_FEATURE_NAME].entities['P']?.isArchived).toBeFalse();
  });

  it('finishing the parent project archives a foreign subtask with the tree', () => {
    const parent = createMockTask({
      id: 'parent',
      projectId: 'P',
      subTaskIds: ['child'],
      tagIds: [],
    });
    const child = createMockTask({
      id: 'child',
      projectId: 'OTHER',
      parentId: 'parent',
      tagIds: [],
    });
    const tasks = [parent, child];
    let state = putTasks(createBaseState(), tasks);
    state = {
      ...state,
      [PROJECT_FEATURE_NAME]: {
        ids: ['P', 'OTHER'],
        entities: {
          P: createMockProject({ id: 'P', taskIds: ['parent'] }),
          OTHER: createMockProject({ id: 'OTHER', taskIds: ['child'] }),
        },
      },
    };
    const archivedSet = collectProjectArchiveSet('P', tasks);
    expect(archivedSet.tasks.map((task) => task.id).sort()).toEqual(['child', 'parent']);
    expect(archivedSet.detachments).toEqual([]);
    const reducer = projectFinishArchiveMetaReducer(identity as never);
    state = reducer(
      state,
      TaskSharedActions.archiveFinishedProject({
        projectId: 'P',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
        doneOn: 100,
      }),
    ) as RootState;
    expect(state[TASK_FEATURE_NAME].entities['child']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['parent']).toBeUndefined();
  });

  it('finishing the subtask project detaches it and restores it in place', () => {
    const parent = createMockTask({
      id: 'parent',
      projectId: 'P',
      subTaskIds: ['child'],
      tagIds: [],
    });
    const child = createMockTask({
      id: 'child',
      projectId: 'OTHER',
      parentId: 'parent',
      tagIds: [],
    });
    const tasks = [parent, child];
    let state = putTasks(createBaseState(), tasks);
    state = {
      ...state,
      [PROJECT_FEATURE_NAME]: {
        ids: ['P', 'OTHER'],
        entities: {
          P: createMockProject({ id: 'P', taskIds: ['parent'] }),
          OTHER: createMockProject({ id: 'OTHER', taskIds: ['child'] }),
        },
      },
    };
    const archivedSet = collectProjectArchiveSet('OTHER', tasks);
    expect(archivedSet.tasks.map((task) => task.id)).toEqual(['child']);
    expect(archivedSet.detachments).toEqual([
      { taskId: 'child', parentId: 'parent', index: 0 },
    ]);
    const reducer = projectFinishArchiveMetaReducer(identity as never);
    state = reducer(
      state,
      TaskSharedActions.archiveFinishedProject({
        projectId: 'OTHER',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
        doneOn: 100,
      }),
    ) as RootState;
    expect(state[TASK_FEATURE_NAME].entities['child']).toBeUndefined();
    expect(state[TASK_FEATURE_NAME].entities['parent']?.subTaskIds).toEqual([]);

    state = reducer(
      state,
      TaskSharedActions.restoreFinishedProject({
        projectId: 'OTHER',
        tasks: archivedSet.tasks,
        detachments: archivedSet.detachments,
      }),
    ) as RootState;
    expect(state[TASK_FEATURE_NAME].entities['child']?.parentId).toBe('parent');
    expect(state[TASK_FEATURE_NAME].entities['child']?.projectId).toBe('OTHER');
    expect(state[TASK_FEATURE_NAME].entities['parent']?.subTaskIds).toEqual(['child']);
    expect(state[PROJECT_FEATURE_NAME].entities['OTHER']?.taskIds).toContain('child');
  });

  it('restore is a single action for the whole recorded set', () => {
    const action = TaskSharedActions.restoreFinishedProject({
      projectId: 'P',
      tasks: [
        createMockTask({ id: 'a1' }),
        createMockTask({ id: 'a2' }),
        createMockTask({ id: 'a3' }),
      ],
      detachments: [],
    });
    expect(action.type).toBe(TaskSharedActions.restoreFinishedProject.type);
    expect(action.meta.isBulk).toBeTrue();
    expect(action.tasks.length).toBe(3);
  });
});
