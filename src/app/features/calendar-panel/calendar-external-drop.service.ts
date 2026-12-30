import { DestroyRef, inject, Injectable, Injector } from '@angular/core';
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
import { DropStayService } from '../tasks/drop-stay.service';
import { offerCalendarDropUndo } from '../tasks/calendar-drop-undo';
import { logDndAccept } from '../../core-ui/magic-side-nav/dnd-debug';

@Injectable({ providedIn: 'root' })
export class CalendarExternalDropService {
  private readonly _external = inject(ScheduleExternalDragService);
  private readonly _multiDrag = inject(TaskMultiDragService);
  private readonly _store = inject(Store);
  private readonly _panel = inject(CalendarPanelStateService);
  private readonly _dropStay = inject(DropStayService);
  private readonly _injector = inject(Injector);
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
    // Escape скасовує планування: жодна операція не пишеться.
    if (this._multiDrag.isCancelled()) {
      return false;
    }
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
        offerCalendarDropUndo(
          this._injector,
          task,
          hit.day,
          minutesToTimestamp(hit.day, this._startOfNextDayDiffMs() ?? 0, hit.minutes),
        );
      } else {
        this._store.dispatch(
          PlannerActions.planTaskForDay({
            task,
            day: hit.day,
            isShowSnack: false,
          }),
        );
        offerCalendarDropUndo(this._injector, task, hit.day, null);
      }
    }
    this._external.setCancelNextDrop(true);
    this._dropStay.remember(ids, `day:${hit.day}`);
    logDndAccept('CALENDAR_DROP', { taskId: ids[0] ?? null });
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
    const stack = document.elementsFromPoint(x, y);
    const el = stack.find(
      (node) =>
        !node.closest(
          '.cdk-drag-preview, .cdk-drag-placeholder, .mat-mdc-tooltip-panel, .task-drag-icon-preview',
        ),
    );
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
