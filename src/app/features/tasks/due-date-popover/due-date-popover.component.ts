import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { T } from '../../../t.const';
import { Task, TaskReminderOptionId } from '../task.model';
import { TaskService } from '../task.service';
import { DateService } from '../../../core/date/date.service';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { PlannerActions } from '../../planner/store/planner.actions';
import { TaskSharedActions } from '../../../root-store/meta/task-shared.actions';
import { getDbDateStr } from '../../../util/get-db-date-str';
import { selectTaskEntities } from '../store/task.selectors';

@Component({
  selector: 'due-date-popover',
  templateUrl: './due-date-popover.component.html',
  styleUrl: './due-date-popover.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe],
  host: {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '(document:keydown.escape)': 'closed.emit()',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '(document:click)': 'onDocumentClick($event)',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '(click)': '$event.stopPropagation()',
  },
})
export class DueDatePopoverComponent {
  readonly T = T;
  readonly task = input.required<Task>();
  readonly closed = output<void>();

  private readonly _store = inject(Store);
  private readonly _entities = this._store.selectSignal(selectTaskEntities);
  private readonly _daysWithTasks = computed(() => {
    const days = new Set<string>();
    for (const task of Object.values(this._entities())) {
      if (!task) {
        continue;
      }
      if (typeof task.dueWithTime === 'number' && task.dueWithTime > 0) {
        days.add(this._date.todayStr(task.dueWithTime));
      } else if (task.dueDay) {
        days.add(task.dueDay);
      }
    }
    return days;
  });
  private readonly _tasks = inject(TaskService);
  private readonly _date = inject(DateService);
  private readonly _dt = inject(DateTimeFormatService);
  private readonly _host = inject(ElementRef<HTMLElement>);

  readonly monthCursor = signal(new Date());
  readonly timeValue = signal('');
  readonly popLeft = signal(0);
  readonly popTop = signal(0);
  private _ready = false;

  readonly weekdayLabels = computed(() => {
    const locale = this._dt.textLocale();
    // Monday-first labels, matching the grid.
    return Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(
        new Date(2026, 5, 1 + i),
      ),
    );
  });

  constructor() {
    queueMicrotask(() => {
      if (this._ready) {
        return;
      }
      this._ready = true;
      this.monthCursor.set(this._initialMonth());
      this.timeValue.set(this._initialTime());
      this._place();
    });
  }

  onDocumentClick(ev: MouseEvent): void {
    const target = ev.target as Node | null;
    if (target && this._host.nativeElement.contains(target)) {
      return;
    }
    // The opening click lands on the due cell, outside this host. Ignore the
    // same turn so that click does not immediately close the popover.
    if (!this._ready) {
      return;
    }
    this.closed.emit();
  }

  private _place(): void {
    const anchor = this._host.nativeElement.parentElement?.getBoundingClientRect();
    if (!anchor) {
      return;
    }
    const width = 240;
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
    const top = Math.min(anchor.bottom + 4, window.innerHeight - 280);
    this.popLeft.set(left);
    this.popTop.set(Math.max(8, top));
  }

  readonly monthLabel = computed(() => {
    const d = this.monthCursor();
    return new Intl.DateTimeFormat(this._dt.textLocale(), {
      month: 'long',
      year: 'numeric',
    }).format(d);
  });

  readonly weeks = computed(() => {
    const cursor = this.monthCursor();
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(1 - startOffset);
    const selected = this._selectedDay();
    const today = this._date.todayStr();
    const weeks: {
      day: string;
      num: number;
      outside: boolean;
      selected: boolean;
      today: boolean;
      hasTasks: boolean;
    }[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: {
        day: string;
        num: number;
        outside: boolean;
        selected: boolean;
        today: boolean;
        hasTasks: boolean;
      }[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        const dayOffset = w * 7;
        d.setDate(start.getDate() + dayOffset + i);
        const day = getDbDateStr(d);
        row.push({
          day,
          num: d.getDate(),
          outside: d.getMonth() !== cursor.getMonth(),
          selected: day === selected,
          today: day === today,
          hasTasks: this._daysWithTasks().has(day),
        });
      }
      weeks.push(row);
    }
    return weeks;
  });

  shiftMonth(delta: number): void {
    const d = new Date(this.monthCursor());
    d.setMonth(d.getMonth() + delta);
    this.monthCursor.set(d);
  }

  pickToday(): void {
    this.pickDay(this._date.todayStr());
  }

  pickTomorrow(): void {
    const d = this._date.getLogicalTodayDate();
    d.setDate(d.getDate() + 1);
    this.pickDay(getDbDateStr(d));
  }

  pickPlusThree(): void {
    const d = this._date.getLogicalTodayDate();
    d.setDate(d.getDate() + 3);
    this.pickDay(getDbDateStr(d));
  }

  pickNextMonday(): void {
    const d = this._date.getLogicalTodayDate();
    const add = (8 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + add);
    this.pickDay(getDbDateStr(d));
  }

  pickDay(day: string): void {
    const time = this.timeValue().trim();
    if (time) {
      this._applyTime(day, time);
    } else {
      this._store.dispatch(
        PlannerActions.planTaskForDay({
          task: this.task(),
          day,
          isShowSnack: false,
        }),
      );
    }
    this.closed.emit();
  }

  applyTime(): void {
    const day = this._selectedDay() || this._date.todayStr();
    const time = this.timeValue().trim();
    if (!time) {
      this.pickDay(day);
      return;
    }
    this._applyTime(day, time);
    this.closed.emit();
  }

  clear(): void {
    this._store.dispatch(TaskSharedActions.unscheduleTask({ id: this.task().id }));
    this.closed.emit();
  }

  private _applyTime(day: string, time: string): void {
    const match = /^(\d{1,2}):(\d{2})$/.exec(time);
    if (!match) {
      return;
    }
    const [y, m, d] = day.split('-').map(Number);
    const due = new Date(y, m - 1, d, Number(match[1]), Number(match[2]), 0, 0).getTime();
    this._tasks.scheduleTask(this.task(), due, TaskReminderOptionId.DoNotRemind);
  }

  private _selectedDay(): string | null {
    const t = this.task();
    if (typeof t.dueWithTime === 'number' && t.dueWithTime > 0) {
      return this._date.todayStr(t.dueWithTime);
    }
    return t.dueDay ?? null;
  }

  private _initialMonth(): Date {
    const day = this._selectedDay();
    if (day) {
      const [y, m] = day.split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    return this._date.getLogicalTodayDate();
  }

  private _initialTime(): string {
    const t = this.task();
    if (typeof t.dueWithTime !== 'number' || t.dueWithTime <= 0) {
      return '';
    }
    const d = new Date(t.dueWithTime);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}
