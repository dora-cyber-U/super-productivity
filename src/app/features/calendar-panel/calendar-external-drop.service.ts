import { DestroyRef, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { PlannerActions } from '../planner/store/planner.actions';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { TaskMultiDragService } from '../tasks/task-multi-drag.service';
import { ScheduleExternalDragService } from '../schedule/schedule-week/schedule-external-drag.service';
import { minutesFromScaleY } from './calendar-day-drag.util';
import { minutesToTimestamp } from './calendar-day.util';
import { CalendarPanelStateService } from './calendar-panel-state.service';
import { selectStartOfNextDayDiffMs } from '../../root-store/app-state/app-state.selectors';
import { Task } from '../tasks/task.model';
import { selectTaskEntities } from '../tasks/store/task.selectors';

@Injectable({ providedIn: 'root' })
export class CalendarExternalDropService {
  private readonly _external = inject(ScheduleExternalDragService);
  private readonly _multiDrag = inject(TaskMultiDragService);
  private readonly _store = inject(Store);
  private readonly _panel = inject(CalendarPanelStateService);
  private readonly _entities = toSignal(this._store.select(selectTaskEntities), {
    initialValue: {},
  });
  private readonly _startOfNextDayDiffMs = toSignal(
    this._store.select(selectStartOfNextDayDiffMs),
    { initialValue: 0 },
  );

  constructor() {
    const onPointerUp = (ev: PointerEvent): void => this._onPointerUp(ev);
    document.addEventListener('pointerup', onPointerUp, true);
    inject(DestroyRef).onDestroy(() =>
      document.removeEventListener('pointerup', onPointerUp, true),
    );
  }

  dropAt(clientX: number, clientY: number): boolean {
    const ids = this._draggedIds();
    if (!ids.length) {
      return false;
    }
    const hit = this._hitCalendar(clientX, clientY);
    if (!hit) {
      return false;
    }
    for (const id of ids) {
      const task = this._entities()[id];
      if (!task) {
        continue;
      }
      if (hit.minutes != null) {
        this._scheduleAt(task, hit.day, hit.minutes);
      } else {
        this._store.dispatch(
          PlannerActions.planTaskForDay({
            task,
            day: hit.day,
            isShowSnack: false,
          }),
        );
      }
    }
    this._external.setCancelNextDrop(true);
    return true;
  }

  private _onPointerUp(ev: PointerEvent): void {
    if (!this._external.activeTask() && this._multiDrag.ids().length === 0) {
      return;
    }
    this.dropAt(ev.clientX, ev.clientY);
  }

  private _draggedIds(): string[] {
    if (this._multiDrag.ids().length > 1) {
      return [...this._multiDrag.ids()];
    }
    const active = this._external.activeTask();
    return active ? [active.id] : [];
  }

  private _hitCalendar(
    x: number,
    y: number,
  ): { day: string; minutes: number | null } | null {
    const el = document.elementFromPoint(x, y);
    if (!el) {
      return null;
    }
    const scale = el.closest<HTMLElement>('[data-cal-scale]');
    if (scale) {
      const day = scale.dataset['calDay'] || this._panel.visibleDay();
      const rect = scale.getBoundingClientRect();
      const scaleHeightPx = Math.max(scale.scrollHeight, rect.height);
      const minutes = minutesFromScaleY(
        y,
        rect.top,
        scale.scrollTop,
        this._panel.timeStep(),
        scaleHeightPx,
      );
      return { day, minutes };
    }
    const dayEl = el.closest<HTMLElement>('[data-cal-day]');
    const day = dayEl?.dataset['calDay'];
    return day ? { day, minutes: null } : null;
  }

  private _scheduleAt(task: Task, day: string, minutes: number): void {
    const dueWithTime = minutesToTimestamp(
      day,
      this._startOfNextDayDiffMs() ?? 0,
      minutes,
    );
    this._store.dispatch(
      TaskSharedActions.scheduleTaskWithTime({
        task,
        dueWithTime,
        isMoveToBacklog: false,
      }),
    );
  }
}
