import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngrx/store';
import { firstValueFrom, of } from 'rxjs';
import { SnackService } from '../../core/snack/snack.service';
import { T } from '../../t.const';
import { ProjectService } from '../project/project.service';
import { TaskRepeatCfgService } from '../task-repeat-cfg/task-repeat-cfg.service';
import { DEFAULT_TASK, TaskWithSubTasks } from './task.model';
import { TaskService } from './task.service';
import { DropStayService } from './drop-stay.service';
import { applyTaskProjectDrop } from './project-drop-undo';

describe('applyTaskProjectDrop', () => {
  let tasks: jasmine.SpyObj<TaskService>;
  let repeat: jasmine.SpyObj<TaskRepeatCfgService>;
  let snack: jasmine.SpyObj<SnackService>;

  const task = (overrides: Partial<TaskWithSubTasks> = {}): TaskWithSubTasks =>
    ({
      ...DEFAULT_TASK,
      id: 't1',
      title: 'Call Anna',
      projectId: 'INBOX_PROJECT',
      subTasks: [],
      ...overrides,
    }) as TaskWithSubTasks;

  const setup = (selectResults: unknown[]): void => {
    tasks = jasmine.createSpyObj('TaskService', ['moveToProject']);
    repeat = jasmine.createSpyObj('TaskRepeatCfgService', ['updateTaskRepeatCfg']);
    snack = jasmine.createSpyObj('SnackService', ['open']);
    let selectCount = 0;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            select: () => of(selectResults[selectCount++] ?? selectResults[0]),
          },
        },
        { provide: TaskService, useValue: tasks },
        { provide: TaskRepeatCfgService, useValue: repeat },
        { provide: SnackService, useValue: snack },
        {
          provide: DropStayService,
          useValue: { remember: jasmine.createSpy('remember') },
        },
        {
          provide: ProjectService,
          useValue: { getByIdOnce$: () => of({ id: 'p2', title: 'Office' }) },
        },
      ],
    });
  };

  it('moves a normal task and shows the project toast', async () => {
    const current = task();
    setup([{ t1: current }]);
    expect(applyTaskProjectDrop(TestBed.inject(Injector), current, 'p2')).toBeTrue();
    expect(tasks.moveToProject).toHaveBeenCalledWith(current, 'p2');
    expect(repeat.updateTaskRepeatCfg).not.toHaveBeenCalled();
    await firstValueFrom(of(null));
    await Promise.resolve();
    expect(snack.open).toHaveBeenCalled();
    const params = snack.open.calls.mostRecent().args[0] as {
      msg: string;
      actionStr: string;
    };
    expect(params.msg).toBe(T.F.TASK.S.PROJECT_ADDED_TO_TASK);
    expect(params.actionStr).toBe(T.F.TASK.S.RESTORE_MOVE);
  });

  it('moves a recurring instance and updates the repeat config without a dialog', async () => {
    const current = task({ repeatCfgId: 'cfg' });
    setup([{ t1: current }, { id: 'cfg', projectId: 'INBOX_PROJECT' }]);
    expect(applyTaskProjectDrop(TestBed.inject(Injector), current, 'p2')).toBeTrue();
    expect(tasks.moveToProject).toHaveBeenCalledWith(current, 'p2');
    expect(repeat.updateTaskRepeatCfg).toHaveBeenCalledWith('cfg', { projectId: 'p2' });
    await firstValueFrom(of(null));
    await Promise.resolve();
    expect(snack.open).toHaveBeenCalled();
    const params = snack.open.calls.mostRecent().args[0] as {
      msg: string;
      actionFn: () => void;
    };
    expect(params.msg).toBe(T.F.TASK.S.PROJECT_ADDED_TO_REPEAT);
    params.actionFn();
    expect(repeat.updateTaskRepeatCfg).toHaveBeenCalledWith('cfg', {
      projectId: 'INBOX_PROJECT',
    });
  });

  it('writes nothing when the task is already in the target project', () => {
    const current = task({ projectId: 'p2' });
    setup([{ t1: current }]);
    expect(applyTaskProjectDrop(TestBed.inject(Injector), current, 'p2')).toBeFalse();
    expect(tasks.moveToProject).not.toHaveBeenCalled();
  });
});
