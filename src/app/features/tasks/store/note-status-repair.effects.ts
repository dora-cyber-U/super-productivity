import { inject, Injectable } from '@angular/core';
import { createEffect } from '@ngrx/effects';
import { ofType } from '@ngrx/effects';
import { filter, first, map, switchMap, take, tap } from 'rxjs/operators';
import { firstValueFrom, merge, timer } from 'rxjs';
import { LOCAL_ACTIONS } from '../../../util/local-actions.token';
import { loadAllData } from '../../../root-store/meta/load-all-data.action';
import { TaskService } from '../task.service';
import { tasksNeedingNoteStatusRepair } from '../util/note-status-repair';
import { HydrationStateService } from '../../../op-log/apply/hydration-state.service';
import { SyncTriggerService } from '../../../imex/sync/sync-trigger.service';

/**
 * Ремонт заміток лише після того, як знімок і хвостові операції вже в стані.
 * loadAllData приходить ДО відтворення хвоста: якщо чинити тоді, наступний
 * replay повертає isDone=true, і кожен старт знову пише ті самі HU.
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
        switchMap(() => this._afterHydrationSettled()),
        switchMap(() => this._tasks.allTasks$.pipe(first())),
        map((tasks) => tasksNeedingNoteStatusRepair(tasks)),
        tap((tasks) => {
          for (const task of tasks) {
            this._tasks.update(task.id, { isDone: false });
          }
        }),
      ),
    { dispatch: false },
  );

  /** Чекає кінця гідратації і вікна синку, потім читає вже відтворений стан. */
  private async _afterHydrationSettled(): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (!this._hydration.isHydrationInProgress() && !this._hydration.isInSyncWindow()) {
        return;
      }
      await firstValueFrom(timer(20));
    }
  }
}
