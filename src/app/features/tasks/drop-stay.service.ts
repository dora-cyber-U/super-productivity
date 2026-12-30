import { inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { TaskWithSubTasks } from './task.model';

/**
 * Після drop рядок лишається в поточному списку до зміни виду.
 * Дані задачі вже оновлені; тут лише видимість і короткий підсвіт.
 */
@Injectable({ providedIn: 'root' })
export class DropStayService {
  private readonly _router = inject(Router);
  private readonly _ids = signal<readonly string[]>([]);
  private _order: readonly string[] = [];
  private readonly _flashId = signal<string | null>(null);
  private readonly _flashTarget = signal<string | null>(null);
  private _flashTimer: ReturnType<typeof setTimeout> | null = null;
  readonly ids = this._ids.asReadonly();
  readonly flashId = this._flashId.asReadonly();
  readonly flashTarget = this._flashTarget.asReadonly();

  constructor() {
    this._router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.clear());
  }

  remember(taskIds: readonly string[], target: string | null = null): void {
    if (!taskIds.length) {
      return;
    }
    const next = [...this._ids()];
    for (const id of taskIds) {
      if (!next.includes(id)) {
        next.push(id);
      }
    }
    this._ids.set(next);
    // Порядок рядків на момент drop, щоб повернути задачу на те саме місце.
    if (typeof document !== 'undefined') {
      this._order = [...document.querySelectorAll('task[data-task-id]')].map(
        (el) => (el as HTMLElement).dataset['taskId'] ?? '',
      );
    }
    this.flash(taskIds[0], target);
  }

  flash(taskId: string, target: string | null = null): void {
    this._flashId.set(taskId);
    this._flashTarget.set(target);
    if (this._flashTimer) {
      clearTimeout(this._flashTimer);
    }
    this._flashTimer = setTimeout(() => {
      if (this._flashId() === taskId) {
        this._flashId.set(null);
        this._flashTarget.set(null);
      }
    }, 800);
  }

  clear(): void {
    this._ids.set([]);
    this._order = [];
    this._flashId.set(null);
    this._flashTarget.set(null);
  }

  merge(
    list: readonly TaskWithSubTasks[],
    resolve: (id: string) => TaskWithSubTasks | undefined,
  ): TaskWithSubTasks[] {
    const missing = this._ids()
      .filter((id) => !list.some((task) => task.id === id))
      .map((id) => resolve(id))
      .filter((task): task is TaskWithSubTasks => !!task);
    if (!missing.length) {
      return [...list];
    }
    const next = [...list];
    for (const task of missing) {
      const at = this._order.indexOf(task.id);
      const before =
        at < 0
          ? -1
          : this._order.slice(at + 1).find((id) => next.some((row) => row.id === id));
      const index =
        typeof before === 'string'
          ? next.findIndex((row) => row.id === before)
          : next.length;
      next.splice(index < 0 ? next.length : index, 0, task);
    }
    return next;
  }
}
