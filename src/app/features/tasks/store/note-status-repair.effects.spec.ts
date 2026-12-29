import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { LOCAL_ACTIONS } from '../../../util/local-actions.token';
import { Action } from '@ngrx/store';
import { BehaviorSubject, Subject } from 'rxjs';
import { NoteStatusRepairEffects } from './note-status-repair.effects';
import { TaskService } from '../task.service';
import { HydrationStateService } from '../../../op-log/apply/hydration-state.service';
import { SyncTriggerService } from '../../../imex/sync/sync-trigger.service';
import { loadAllData } from '../../../root-store/meta/load-all-data.action';
import { Task } from '../task.model';

describe('NoteStatusRepairEffects', () => {
  let actions$: Subject<Action>;
  let effects: NoteStatusRepairEffects;
  let update: jasmine.Spy;
  const tasks$ = new BehaviorSubject<Task[]>([]);
  const ready$ = new BehaviorSubject(false);

  const task = (partial: Partial<Task>): Task =>
    ({
      id: 't1',
      isDone: false,
      ...partial,
    }) as Task;

  beforeEach(() => {
    actions$ = new Subject<Action>();
    update = jasmine.createSpy('update');
    tasks$.next([]);
    ready$.next(false);
    TestBed.configureTestingModule({
      providers: [
        NoteStatusRepairEffects,
        provideMockActions(() => actions$),
        { provide: LOCAL_ACTIONS, useValue: actions$ },
        {
          provide: TaskService,
          useValue: { allTasks$: tasks$.asObservable(), update },
        },
        {
          provide: HydrationStateService,
          useValue: {
            isInSyncWindow: () => false,
            isHydrationInProgress: () => false,
          },
        },
        {
          provide: SyncTriggerService,
          useValue: { afterInitialSyncDoneAndDataLoadedInitially$: ready$ },
        },
      ],
    });
    effects = TestBed.inject(NoteStatusRepairEffects);
  });

  it('reopens a done note once after loadAllData', fakeAsync(() => {
    tasks$.next([
      task({ id: 'note', status: 'note', isDone: true, doneOn: 4 }),
      task({ id: 'done', status: 'done', isDone: true }),
    ]);
    const sub = effects.repairNoteDone$.subscribe();
    actions$.next(loadAllData({ appDataComplete: {} as never }));
    tick(20);
    expect(update).toHaveBeenCalledOnceWith('note', { isDone: false });
    sub.unsubscribe();
  }));

  it('does nothing when the note is already open', fakeAsync(() => {
    tasks$.next([task({ id: 'note', status: 'note', isDone: false })]);
    const sub = effects.repairNoteDone$.subscribe();
    actions$.next(loadAllData({ appDataComplete: {} as never }));
    tick(20);
    expect(update).not.toHaveBeenCalled();
    sub.unsubscribe();
  }));

  it('writes nothing on a second pass after the repair is already applied', fakeAsync(() => {
    tasks$.next([task({ id: 'note', status: 'note', isDone: true, doneOn: 4 })]);
    const sub = effects.repairNoteDone$.subscribe();
    actions$.next(loadAllData({ appDataComplete: {} as never }));
    tick(20);
    expect(update).toHaveBeenCalledTimes(1);

    tasks$.next([task({ id: 'note', status: 'note', isDone: false })]);
    actions$.next(loadAllData({ appDataComplete: {} as never }));
    tick(20);
    expect(update).toHaveBeenCalledTimes(1);
    sub.unsubscribe();
  }));

  it('repairs after the initial sync gate opens', fakeAsync(() => {
    tasks$.next([task({ id: 'note', status: 'note', isDone: true })]);
    const sub = effects.repairNoteDone$.subscribe();
    ready$.next(true);
    tick(20);
    expect(update).toHaveBeenCalledOnceWith('note', { isDone: false });
    sub.unsubscribe();
  }));
});
