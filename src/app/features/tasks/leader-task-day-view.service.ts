import { Injectable, signal } from '@angular/core';

/**
 * Local day filter for the sidebar mini calendar.
 * Not persisted and not written to the operation log.
 */
@Injectable({ providedIn: 'root' })
export class LeaderTaskDayViewService {
  readonly selectedDay = signal<string | null>(null);

  selectDay(day: string): void {
    this.selectedDay.set(day);
  }

  clear(): void {
    if (this.selectedDay() !== null) {
      this.selectedDay.set(null);
    }
  }
}
