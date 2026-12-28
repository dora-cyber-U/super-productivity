import { TestBed } from '@angular/core/testing';
import { Store } from '@ngrx/store';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { of } from 'rxjs';
import { WorkContextService } from '../work-context/work-context.service';
import { moveSubTask } from './store/task.actions';
import { TaskNestService } from './task-nest.service';
import { TaskService } from './task.service';
import { Task } from './task.model';

const task = (id: string, extra: Partial<Task> = {}): Task =>
  ({
    id,
    title: id,
    projectId: 'p1',
    subTaskIds: [],
    tagIds: [],
    ...extra,
  }) as Task;

describe('TaskNestService', () => {
  let service: TaskNestService;
  let dispatch: jasmine.Spy;
  let convertToMainTask: jasmine.Spy;
  let entities: Record<string, Task>;

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    convertToMainTask = jasmine.createSpy('convertToMainTask').and.resolveTo();
    entities = {
      a: task('a', { projectId: 'p1', subTaskIds: ['b'] }),
      b: task('b', { parentId: 'a', projectId: 'p2', subTaskIds: ['c'] }),
      c: task('c', { parentId: 'b', projectId: 'p3' }),
      d: task('d', { projectId: 'p4' }),
    };
    TestBed.configureTestingModule({
      providers: [
        TaskNestService,
        {
          provide: Store,
          useValue: {
            dispatch,
            select: () => of(entities),
            selectSignal: () => () => entities,
          },
        },
        { provide: TaskService, useValue: { convertToMainTask } },
        {
          provide: WorkContextService,
          useValue: {
            mainListTaskIds$: of(['a', 'd']),
            backlogTaskIds$: of([]),
          },
        },
      ],
    });
    service = TestBed.inject(TaskNestService);
  });

  it('nests a task under another without requiring the same project', () => {
    service.nestUnder(['d'], 'b');
    expect(dispatch).toHaveBeenCalledWith(
      TaskSharedActions.convertToSubTask({
        taskId: 'd',
        targetParentId: 'b',
        afterTaskId: 'c',
      }),
    );
  });

  it('refuses to nest a task under its own descendant', () => {
    expect(service.canNest('a', 'c')).toBe(false);
    service.nestUnder(['a'], 'c');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('indents under the previous sibling and keeps the move on nestUnder', async () => {
    await service.indent('d');
    expect(dispatch).toHaveBeenCalledWith(
      TaskSharedActions.convertToSubTask({
        taskId: 'd',
        targetParentId: 'a',
        afterTaskId: 'b',
      }),
    );
  });

  it('outdents one level to become a sibling of the parent', async () => {
    await service.outdent('c');
    expect(dispatch).toHaveBeenCalledWith(
      moveSubTask({
        taskId: 'c',
        srcTaskId: 'b',
        targetTaskId: 'a',
        afterTaskId: 'b',
      }),
    );
  });

  it('outdents a first-level subtask to a main task', async () => {
    await service.outdent('b');
    expect(convertToMainTask).toHaveBeenCalled();
  });
});
