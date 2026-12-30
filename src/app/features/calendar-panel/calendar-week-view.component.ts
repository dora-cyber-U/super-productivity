import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DateTimeFormatService } from '../../core/date-time-format/date-time-format.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { T } from '../../t.const';
import { CalendarDayItem, CalendarDayView } from './calendar-panel.model';
import { markOverlappingIds } from './calendar-day-drag.util';
import { CalendarPeriodDrag, bindCalendarItemFocusRestore } from './calendar-period-drag';
import { CalendarScheduleService } from './calendar-schedule.service';
import { TaskService } from '../tasks/task.service';
import { Store } from '@ngrx/store';
import { selectTaskEntities } from '../tasks/store/task.selectors';
import { DateService } from '../../core/date/date.service';
import { INBOX_PROJECT } from '../project/project.const';
import { DropStayService } from '../tasks/drop-stay.service';

@Component({
  selector: 'calendar-week-view',
  templateUrl: './calendar-week-view.component.html',
  styleUrl: './calendar-week-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe],
})
export class CalendarWeekViewComponent {
  private readonly _dt = inject(DateTimeFormatService);
  private readonly _translate = inject(TranslateService);
  private readonly _schedule = inject(CalendarScheduleService);
  private readonly _tasks = inject(TaskService);
  private readonly _store = inject(Store);
  private readonly _date = inject(DateService);
  readonly dropStay = inject(DropStayService);
  private readonly _entities = this._store.selectSignal(selectTaskEntities);
  readonly selectedTaskId = this._tasks.selectedTaskId;
  readonly selectedDueDay = computed(() => {
    const id = this.selectedTaskId();
    const task = id ? this._entities()[id] : undefined;
    if (!task) {
      return '';
    }
    if (typeof task.dueWithTime === 'number' && task.dueWithTime > 0) {
      return this._date.todayStr(task.dueWithTime);
    }
    return task.dueDay ?? '';
  });
  private readonly _host = inject(ElementRef<HTMLElement>);
  private readonly _drag = new CalendarPeriodDrag(this._host, (item, from, to) =>
    this._schedule.moveItemToDay(
      item.id,
      from,
      to,
      this.startOfNextDayDiffMs(),
      item.startMs == null,
    ),
  );

  readonly T = T;
  readonly days = input.required<readonly CalendarDayView[]>();
  readonly today = input('');
  readonly startOfNextDayDiffMs = input(0);
  readonly openDay = output<string>();

  readonly drag = this._drag.state;
  readonly composerDay = signal<string | null>(null);
  readonly composerTitle = signal('');
  readonly overlapByDay = computed(() => {
    const map = new Map<string, ReadonlySet<string>>();
    for (const day of this.days()) {
      map.set(day.day, markOverlappingIds(day.timed));
    }
    return map;
  });

  constructor() {
    bindCalendarItemFocusRestore(this._host, this._drag.pendingFocusId, () =>
      this.days(),
    );
    inject(DestroyRef).onDestroy(() => this._drag.destroy());
  }

  weekdayLabel(day: string): string {
    return new Intl.DateTimeFormat(this._dt.textLocale(), { weekday: 'short' }).format(
      new Date(`${day}T12:00:00`),
    );
  }

  dateLabel(day: string): string {
    return new Intl.DateTimeFormat(this._dt.textLocale(), {
      day: 'numeric',
      month: 'short',
    }).format(new Date(`${day}T12:00:00`));
  }

  timeLabel(item: CalendarDayItem): string {
    if (item.startMs == null) {
      return '';
    }
    return this._dt.formatTime(item.startMs);
  }

  itemAriaLabel(item: CalendarDayItem, overlaps: boolean): string {
    const time = this.timeLabel(item);
    const title = item.title;
    const overlap = overlaps
      ? ` ${this._translate.instant(T.F.CALENDAR_PANEL.OVERLAP)}`
      : '';
    return time ? `${title}, ${time}${overlap}` : `${title}${overlap}`;
  }

  isSource(id: string): boolean {
    return this.drag()?.item.id === id && !!this.drag()?.active;
  }

  isDragReady(id: string): boolean {
    const d = this.drag();
    return d?.item.id === id && !!d.touchReady && !d.active;
  }

  isDropTarget(day: string): boolean {
    const d = this.drag();
    return !!d?.active && d.dropDay === day && d.fromDay !== day;
  }

  onItemPointerDown(ev: PointerEvent, item: CalendarDayItem, day: string): void {
    this._tasks.setSelectedId(item.id, undefined, true);
    this._drag.onPointerDown(ev, item, day);
  }

  onOpenDay(day: string): void {
    if (this.drag()?.active) {
      return;
    }
    this.openDay.emit(day);
  }

  onEmptyDayClick(ev: MouseEvent, day: string): void {
    if (this.drag()?.active) {
      return;
    }
    const target = ev.target as Element | null;
    if (target?.closest('.week-task, .week-day-head, input, button, a')) {
      return;
    }
    this.composerDay.set(day);
    this.composerTitle.set('');
  }

  commitComposer(): void {
    const day = this.composerDay();
    const title = this.composerTitle().trim();
    if (!day || !title) {
      this.composerDay.set(null);
      return;
    }
    this._tasks.add(title, false, { dueDay: day, projectId: INBOX_PROJECT.id });
    this.composerDay.set(null);
    this.composerTitle.set('');
  }

  cancelComposer(): void {
    this.composerDay.set(null);
    this.composerTitle.set('');
  }

  onItemBlur(): void {
    this._drag.cancelKeyboardPreview();
  }

  onItemKeydown(ev: KeyboardEvent, item: CalendarDayItem, day: string): void {
    if (!ev.altKey || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) {
      return;
    }
    ev.preventDefault();
    this._drag.nudgeByKeyboard(item, day, ev.key === 'ArrowRight' ? 1 : -1);
  }
}
