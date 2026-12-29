import { TestBed } from '@angular/core/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Subject } from 'rxjs';
import { ExampleTasksService } from './example-tasks.service';
import { selectAllTasks } from '../../features/tasks/store/task.selectors';
import { LS } from '../persistence/storage-keys.const';
import { Task } from '../../features/tasks/task.model';
import { SyncTriggerService } from '../../imex/sync/sync-trigger.service';

describe('ExampleTasksService', () => {
  let store: MockStore;
  let syncReady$: Subject<boolean>;
  let dispatchSpy: jasmine.Spy;

  beforeEach(() => {
    localStorage.removeItem(LS.EXAMPLE_TASKS_CREATED);
    syncReady$ = new Subject();

    TestBed.configureTestingModule({
      providers: [
        ExampleTasksService,
        provideMockStore(),
        {
          provide: SyncTriggerService,
          useValue: {
            afterInitialSyncDoneStrict$: syncReady$,
          },
        },
      ],
    });

    store = TestBed.inject(MockStore);
    dispatchSpy = spyOn(store, 'dispatch').and.callThrough();
  });

  afterEach(() => {
    localStorage.removeItem(LS.EXAMPLE_TASKS_CREATED);
    store.resetSelectors();
  });

  it('does not seed starter tasks on a fresh empty install', () => {
    store.overrideSelector(selectAllTasks, [] as Task[]);
    TestBed.inject(ExampleTasksService);

    syncReady$.next(true);

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem(LS.EXAMPLE_TASKS_CREATED)).toBe('true');
  });

  it('does not write ops when tasks already exist', () => {
    store.overrideSelector(selectAllTasks, [
      { id: 'existing', title: 'Existing' } as Task,
    ]);
    TestBed.inject(ExampleTasksService);

    syncReady$.next(true);

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem(LS.EXAMPLE_TASKS_CREATED)).toBe('true');
  });

  it('does nothing when the first-run flag is already set', () => {
    localStorage.setItem(LS.EXAMPLE_TASKS_CREATED, 'true');
    store.overrideSelector(selectAllTasks, [] as Task[]);
    TestBed.inject(ExampleTasksService);

    syncReady$.next(true);

    expect(dispatchSpy).not.toHaveBeenCalled();
  });
});
