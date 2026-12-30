import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { DateService } from '../../../core/date/date.service';
import { LanguageService } from '../../../core/language/language.service';
import { Router } from '@angular/router';
import { LeaderTaskDayViewService } from '../../../features/tasks/leader-task-day-view.service';
import { selectScheduledDayKeys } from '../../../features/tasks/store/scheduled-day.selectors';
import { DropStayService } from '../../../features/tasks/drop-stay.service';

interface CalendarCell {
  day: string;
  label: number;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  hasTasks: boolean;
  weekday: number;
}

@Component({
  selector: 'side-nav-month-calendar',
  templateUrl: './side-nav-month-calendar.component.html',
  styleUrl: './side-nav-month-calendar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SideNavMonthCalendarComponent {
  private readonly _store = inject(Store);
  private readonly _dates = inject(DateService);
  private readonly _language = inject(LanguageService);
  readonly dayView = inject(LeaderTaskDayViewService);
  readonly dropStay = inject(DropStayService);
  private readonly _router = inject(Router);

  private readonly _scheduledDays = toSignal(this._store.select(selectScheduledDayKeys), {
    initialValue: [] as readonly string[],
  });
  private readonly _today = this._dates.todayStr();
  readonly visibleMonth = signal(this._monthStart(this._today));

  readonly monthLabel = computed(() => {
    const month = this.visibleMonth();
    const lang = this._language.currentLanguage();
    const monthName = new Intl.DateTimeFormat(lang, { month: 'long' }).format(month);
    return `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${month.getFullYear()}`;
  });

  readonly weekdayLabels = computed(() => {
    const formatter = new Intl.DateTimeFormat(this._language.currentLanguage(), {
      weekday: 'narrow',
    });
    // 2026-12-28 is a Monday, so the row starts on Monday.
    const lang = this._language.currentLanguage();
    if (lang === 'uk') {
      return ['П', 'В', 'С', 'Ч', 'П', 'С', 'Н'];
    }
    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(new Date(2026, 11, 28 + index)).toLocaleUpperCase(lang),
    );
  });

  readonly cells = computed((): CalendarCell[] => {
    const month = this.visibleMonth();
    const scheduled = new Set(this._scheduledDays());
    const selected = this.dayView.selectedDay();
    const today = this._dates.todayStr();
    const firstWeekday = (month.getDay() + 6) % 7;
    const gridStart = new Date(month);
    gridStart.setDate(1 - firstWeekday);

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const day = this._dates.todayStr(date);
      return {
        day,
        label: date.getDate(),
        inMonth: date.getMonth() === month.getMonth(),
        isToday: day === today,
        isSelected: day === selected,
        hasTasks: scheduled.has(day),
        weekday: (date.getDay() + 6) % 7,
      };
    });
  });

  shiftMonth(delta: number): void {
    const current = this.visibleMonth();
    this.visibleMonth.set(new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  selectDay(day: string): void {
    if (this.dayView.selectedDay() === day) {
      this.dayView.clear();
    } else {
      this.dayView.selectDay(day);
    }
    if (!this._router.url.includes('/tasks')) {
      void this._router.navigateByUrl('/active/tasks');
    }
  }

  private _monthStart(day: string): Date {
    const [year, month] = day.split('-').map(Number);
    return new Date(year, month - 1, 1);
  }
}
