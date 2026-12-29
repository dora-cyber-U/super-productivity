import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { first, switchMap } from 'rxjs/operators';
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- grandfathered layer-boundary debt
import { selectAllTasks } from '../../features/tasks/store/task.selectors';
import { LS } from '../persistence/storage-keys.const';
import { SyncTriggerService } from '../../imex/sync/sync-trigger.service';

@Injectable({ providedIn: 'root' })
export class ExampleTasksService {
  private _store = inject(Store);
  private _syncTriggerService = inject(SyncTriggerService);

  constructor() {
    if (localStorage.getItem(LS.EXAMPLE_TASKS_CREATED)) {
      return;
    }

    // Свіжа установка більше не сіє демо-задачі. Прапорець лише позначає,
    // що перший запуск уже був, і не створює операцій у журналі.
    this._syncTriggerService.afterInitialSyncDoneStrict$
      .pipe(
        first(),
        switchMap(() => this._store.select(selectAllTasks).pipe(first())),
      )
      .subscribe(() => {
        localStorage.setItem(LS.EXAMPLE_TASKS_CREATED, 'true');
      });
  }
}
