import { TestBed } from '@angular/core/testing';
import { Store } from '@ngrx/store';
import { PlannerActions } from '../planner/store/planner.actions';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { TaskMultiDragService } from '../tasks/task-multi-drag.service';
import { ScheduleExternalDragService } from '../schedule/schedule-week/schedule-external-drag.service';
import { CalendarPanelStateService } from './calendar-panel-state.service';
import { CalendarExternalDropService } from './calendar-external-drop.service';
import { DropStayService } from '../tasks/drop-stay.service';
import { SnackService } from '../../core/snack/snack.service';
import { DEFAULT_TASK, Task } from '../tasks/task.model';
import { of } from 'rxjs';
import { selectTaskEntities } from '../tasks/store/task.selectors';
import { selectStartOfNextDayDiffMs } from '../../root-store/app-state/app-state.selectors';

describe('CalendarExternalDropService', () => {
  let service: CalendarExternalDropService;
  let dispatch: jasmine.Spy;
  let dayCell: HTMLElement;
  let scale: HTMLElement;
  const task: Task = { ...DEFAULT_TASK, id: 't1', title: 't1', projectId: 'p' };

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    TestBed.configureTestingModule({
      providers: [
        CalendarExternalDropService,
        {
          provide: Store,
          useValue: {
            dispatch,
            select: (selector: unknown) =>
              selector === selectStartOfNextDayDiffMs
                ? of(0)
                : selector === selectTaskEntities
                  ? of({ t1: task })
                  : of({ t1: task }),
          },
        },
        {
          provide: TaskMultiDragService,
          useValue: { ids: () => [], isCancelled: () => false },
        },
        {
          provide: ScheduleExternalDragService,
          useValue: {
            activeTask: () => task,
            setCancelNextDrop: jasmine.createSpy('setCancelNextDrop'),
          },
        },
        {
          provide: CalendarPanelStateService,
          useValue: { visibleDay: () => '2026-12-28', timeStep: () => 30 },
        },
        {
          provide: DropStayService,
          useValue: { remember: jasmine.createSpy('remember') },
        },
        {
          provide: SnackService,
          useValue: { open: jasmine.createSpy('open') },
        },
      ],
    });
    service = TestBed.inject(CalendarExternalDropService);
    dayCell = document.createElement('div');
    dayCell.dataset['calDay'] = '2026-12-29';
    document.body.appendChild(dayCell);
    scale = document.createElement('div');
    scale.dataset['calScale'] = 'true';
    scale.dataset['calDay'] = '2026-12-28';
    scale.style.height = '480px';
    document.body.appendChild(scale);
  });

  afterEach(() => {
    dayCell.remove();
    scale.remove();
  });

  it('plans a task for the day cell it is dropped on', () => {
    spyOn(document, 'elementsFromPoint').and.returnValue([dayCell]);
    expect(service.dropAt(10, 10)).toBe(true);
    expect(dispatch).toHaveBeenCalledWith(
      PlannerActions.planTaskForDay({
        task,
        day: '2026-12-29',
        isShowSnack: false,
      }),
    );
  });

  it('schedules a task at the hour slot under the pointer', () => {
    spyOn(document, 'elementsFromPoint').and.returnValue([scale]);
    spyOn(scale, 'getBoundingClientRect').and.returnValue({
      top: 0,
      left: 0,
      width: 200,
      height: 480,
      bottom: 480,
      right: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    Object.defineProperty(scale, 'scrollHeight', { value: 1248 });
    expect(service.dropAt(10, 200)).toBe(true);
    const action = dispatch.calls.mostRecent().args[0];
    expect(action.type).toBe(TaskSharedActions.scheduleTaskWithTime.type);
    expect(action.task.id).toBe('t1');
  });

  it('writes nothing when Escape cancelled the drag', () => {
    const multiDrag = TestBed.inject(TaskMultiDragService) as unknown as {
      isCancelled: () => boolean;
    };
    multiDrag.isCancelled = () => true;
    spyOn(document, 'elementsFromPoint').and.returnValue([dayCell]);
    expect(service.dropAt(10, 10)).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
