import { TestBed } from '@angular/core/testing';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { SidebarProjectDropService } from './sidebar-project-drop.service';
import { TaskMultiDragService } from '../../features/tasks/task-multi-drag.service';
import { ScheduleExternalDragService } from '../../features/schedule/schedule-week/schedule-external-drag.service';
import { TaskService } from '../../features/tasks/task.service';
import { TaskRepeatCfgService } from '../../features/task-repeat-cfg/task-repeat-cfg.service';
import { SnackService } from '../../core/snack/snack.service';
import { DropStayService } from '../../features/tasks/drop-stay.service';
import { ProjectService } from '../../features/project/project.service';
import { DEFAULT_TASK, TaskWithSubTasks } from '../../features/tasks/task.model';

describe('SidebarProjectDropService', () => {
  let service: SidebarProjectDropService;
  let tasks: jasmine.SpyObj<TaskService>;
  const task = {
    ...DEFAULT_TASK,
    id: 't1',
    title: 'Drop me',
    projectId: 'INBOX_PROJECT',
    subTasks: [],
  } as TaskWithSubTasks;

  beforeEach(() => {
    tasks = jasmine.createSpyObj('TaskService', ['moveToProject']);
    TestBed.configureTestingModule({
      providers: [
        SidebarProjectDropService,
        {
          provide: Store,
          useValue: { select: () => of({ t1: task }) },
        },
        { provide: TaskService, useValue: tasks },
        {
          provide: TaskRepeatCfgService,
          useValue: { updateTaskRepeatCfg: jasmine.createSpy('updateTaskRepeatCfg') },
        },
        { provide: SnackService, useValue: { open: jasmine.createSpy('open') } },
        {
          provide: DropStayService,
          useValue: { remember: jasmine.createSpy('remember') },
        },
        {
          provide: ProjectService,
          useValue: { getByIdOnce$: () => of({ id: 'p2', title: 'Office' }) },
        },
        {
          provide: TaskMultiDragService,
          useValue: {
            ids: () => [],
            isCancelled: () => false,
            moveToProject: jasmine.createSpy('moveToProject'),
          },
        },
        {
          provide: ScheduleExternalDragService,
          useValue: {
            activeTask: () => task,
            setCancelNextDrop: jasmine.createSpy('setCancelNextDrop'),
          },
        },
      ],
    });
    service = TestBed.inject(SidebarProjectDropService);
    service.beginDrag();
  });

  const flushDrop = (): Promise<void> =>
    new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  it('dispatches once when CDK dropped and pointer-up both fire', async () => {
    expect(
      service.handleProjectDrop({ source: 'cdk', projectId: 'p2', task }),
    ).toBeTrue();
    expect(
      service.handleProjectDrop({ source: 'pointerup', projectId: 'p2', task }),
    ).toBeFalse();
    await flushDrop();
    expect(tasks.moveToProject).toHaveBeenCalledTimes(1);
  });

  it('dispatches once when only pointer-up fires', async () => {
    expect(
      service.handleProjectDrop({ source: 'pointerup', projectId: 'p2', task }),
    ).toBeTrue();
    await flushDrop();
    expect(tasks.moveToProject).toHaveBeenCalledTimes(1);
  });

  it('dispatches once when only CDK dropped fires', async () => {
    expect(
      service.handleProjectDrop({ source: 'cdk', projectId: 'p2', task }),
    ).toBeTrue();
    await flushDrop();
    expect(tasks.moveToProject).toHaveBeenCalledTimes(1);
  });

  it('writes nothing when the task is already in the target project', () => {
    const same = { ...task, projectId: 'p2' };
    TestBed.resetTestingModule();
    tasks = jasmine.createSpyObj('TaskService', ['moveToProject']);
    TestBed.configureTestingModule({
      providers: [
        SidebarProjectDropService,
        { provide: Store, useValue: { select: () => of({ t1: same }) } },
        { provide: TaskService, useValue: tasks },
        {
          provide: TaskRepeatCfgService,
          useValue: { updateTaskRepeatCfg: jasmine.createSpy('updateTaskRepeatCfg') },
        },
        { provide: SnackService, useValue: { open: jasmine.createSpy('open') } },
        {
          provide: DropStayService,
          useValue: { remember: jasmine.createSpy('remember') },
        },
        {
          provide: ProjectService,
          useValue: { getByIdOnce$: () => of({ id: 'p2', title: 'Office' }) },
        },
        {
          provide: TaskMultiDragService,
          useValue: { ids: () => [], isCancelled: () => false },
        },
        {
          provide: ScheduleExternalDragService,
          useValue: {
            activeTask: () => same,
            setCancelNextDrop: jasmine.createSpy('setCancelNextDrop'),
          },
        },
      ],
    });
    const noop = TestBed.inject(SidebarProjectDropService);
    noop.beginDrag();
    expect(
      noop.handleProjectDrop({ source: 'cdk', projectId: 'p2', task: same }),
    ).toBeFalse();
    expect(tasks.moveToProject).not.toHaveBeenCalled();
  });
});
