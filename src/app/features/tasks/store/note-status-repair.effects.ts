import { inject, Injectable } from '@angular/core';
import { createEffect } from '@ngrx/effects';
import { ofType } from '@ngrx/effects';
import { filter, first, map, switchMap, take, tap } from 'rxjs/operators';
import { merge } from 'rxjs';
import { LOCAL_ACTIONS } from '../../../util/local-actions.token';
import { loadAllData } from '../../../root-store/meta/load-all-data.action';
import { TaskService } from '../task.service';
import { tasksNeedingNoteStatusRepair } from '../util/note-status-repair';
import { HydrationStateService } from '../../../op-log/apply/hydration-state.service';
import { waitForSyncWindow } from '../../../util/wait-for-sync-window.operator';
import { SyncTriggerService } from '../../../imex/sync/sync-trigger.service';

/**
 * Після завантаження, синку чи імпорту знімає isDone із заміток.
 * Пише лише задачі з розбіжністю, тож повторний прохід нічого не змінює.
 */
@Injectable()
export class NoteStatusRepairEffects {
  private readonly _actions$ = inject(LOCAL_ACTIONS);
  private readonly _tasks = inject(TaskService);
  private readonly _hydration = inject(HydrationStateService);
  private readonly _syncTrigger = inject(SyncTriggerService);

  repairNoteDone$ = createEffect(
    () =>
      merge(
        this._actions$.pipe(ofType(loadAllData)),
        this._syncTrigger.afterInitialSyncDoneAndDataLoadedInitially$.pipe(
          filter((ready) => ready),
          take(1),
        ),
      ).pipe(
        waitForSyncWindow(this._hydration, 'NoteStatusRepairEffects:repairNoteDone$'),
        switchMap(() => this._tasks.allTasks$.pipe(first())),
        map((tasks) => tasksNeedingNoteStatusRepair(tasks)),
        tap((tasks) => {
          for (const task of tasks) {
            this._tasks.update(task.id, { isDone: false, doneOn: undefined });
          }
        }),
      ),
    { dispatch: false },
  );
}
