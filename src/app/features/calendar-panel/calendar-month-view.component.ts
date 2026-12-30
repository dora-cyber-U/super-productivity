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
import { isSameMonth } from './calendar-period.util';
import { CalendarPeriodDrag, bindCalendarItemFocusRestore } from './calendar-period-drag';
import { CalendarScheduleService } from './calendar-schedule.service';
import { TaskService } from '../tasks/task.service';
import { Store } from '@ngrx/store';
import { selectTaskEntities } from '../tasks/store/task.selectors';
import { DateService } from '../../core/date/date.service';
import { DropStayService } from '../tasks/drop-stay.service';
import { INBOX_PROJECT } from '../project/project.const';
import { shiftDayStr } from './calendar-day.util';

const MONTH_VISIBLE_ITEMS = 2;

export interface MonthCellView {
  day: string;
  dayNum: string;
  isToday: boolean;
  isOutside: boolean;
  hasTasks: boolean;
  isSelectedDue: boolean;
  visible: CalendarDayItem[];
  overflow: number;
  overlapIds: ReadonlySet<string>;
}

@Component({
  selector: 'calendar-month-view',
  templateUrl: './calendar-month-view.component.html',
  styleUrl: './calendar-month-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe],
})
export class CalendarMonthViewComponent {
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
  /** Якір місяця (будь-який день видимого місяця). */
  readonly monthDay = input.required<string>();
  readonly startOfNextDayDiffMs = input(0);
  readonly openDay = output<string>();

  readonly drag = this._drag.state;
  readonly composerDay = signal<string | null>(null);
  readonly composerTitle = signal('');

  readonly weekdayLabels = computed(() => {
    const first = this.days()[0]?.day;
    if (!first) {
      return [];
    }
    const labels: string[] = [];
    for (let i = 0; i < 7; i++) {
      const day = shiftDayStr(first, i);
      labels.push(
        new Intl.DateTimeFormat(this._dt.textLocale(), { weekday: 'short' }).format(
          new Date(`${day}T12:00:00`),
        ),
      );
    }
    return labels;
  });

  readonly weeks = computed<MonthCellView[][]>(() => {
    const today = this.today();
    const monthDay = this.monthDay();
    const rows: MonthCellView[][] = [];
    const list = this.days();
    for (let i = 0; i < list.length; i += 7) {
      const slice = list.slice(i, i + 7);
      const row: MonthCellView[] = [];
      for (const view of slice) {
        const items = [...view.allDay, ...view.timed];
        const overflow =
          items.length > MONTH_VISIBLE_ITEMS ? items.length - MONTH_VISIBLE_ITEMS : 0;
        row.push({
          day: view.day,
          dayNum: String(Number(view.day.slice(8))),
          isToday: view.day === today,
          isOutside: !isSameMonth(view.day, monthDay),
          hasTasks: items.length > 0,
          isSelectedDue: view.day === this.selectedDueDay(),
          visible: items.slice(0, MONTH_VISIBLE_ITEMS),
          overflow,
          overlapIds: markOverlappingIds(view.timed),
        });
      }
      rows.push(row);
    }
    return rows;
  });

  constructor() {
    bindCalendarItemFocusRestore(this._host, this._drag.pendingFocusId, () =>
      this.weeks(),
    );
    inject(DestroyRef).onDestroy(() => this._drag.destroy());
  }

  timeLabel(item: CalendarDayItem): string {
    if (item.startMs == null) {
      return '';
    }
    return this._dt.formatTime(item.startMs);
  }

  itemAriaLabel(item: CalendarDayItem, overlaps: boolean): string {
    const time = this.timeLabel(item);
    const overlap = overlaps
      ? ` ${this._translate.instant(T.F.CALENDAR_PANEL.OVERLAP)}`
      : '';
    return time ? `${item.title}, ${time}${overlap}` : `${item.title}${overlap}`;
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
    ev.stopPropagation();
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
    if (target?.closest('.month-task, .month-day-num, input, button, a')) {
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
