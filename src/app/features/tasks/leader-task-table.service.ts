import { Injectable, computed, signal } from '@angular/core';
import {
  DEFAULT_LEADER_TASK_FILTERS,
  LeaderTaskCompletionFilter,
  LeaderTaskDateFilter,
  LeaderTaskSortColumn,
  LeaderTaskSortDir,
  LeaderTaskTableFilters,
} from './util/leader-task-table.util';

/**
 * Локальний стан таблиці LeaderTask: фільтри, пошук, сортування, видимість панелі.
 * У op-log і синхронізацію не пишеться.
 */
@Injectable({ providedIn: 'root' })
export class LeaderTaskTableService {
  readonly isFilterBarVisible = signal(true);
  readonly isTitleSearchOpen = signal(false);
  readonly filters = signal<LeaderTaskTableFilters>({ ...DEFAULT_LEADER_TASK_FILTERS });
  readonly sortColumn = signal<LeaderTaskSortColumn | null>(null);
  readonly sortDir = signal<LeaderTaskSortDir>('asc');

  readonly hasActiveFilters = computed(() => {
    const f = this.filters();
    return (
      f.completion !== 'all' ||
      f.date !== 'all' ||
      !!f.projectId ||
      !!f.tagId ||
      !!f.titleQuery.trim()
    );
  });

  toggleFilterBar(): void {
    this.isFilterBarVisible.update((v) => !v);
  }

  toggleTitleSearch(): void {
    this.isTitleSearchOpen.update((v) => !v);
    if (!this.isTitleSearchOpen()) {
      this.setTitleQuery('');
    }
  }

  setTitleQuery(titleQuery: string): void {
    this.filters.update((f) => ({ ...f, titleQuery }));
  }

  setCompletion(completion: LeaderTaskCompletionFilter): void {
    this.filters.update((f) => ({ ...f, completion }));
  }

  setDate(date: LeaderTaskDateFilter): void {
    this.filters.update((f) => ({ ...f, date }));
  }

  setProjectId(projectId: string | null): void {
    this.filters.update((f) => ({ ...f, projectId }));
  }

  setTagId(tagId: string | null): void {
    this.filters.update((f) => ({ ...f, tagId }));
  }

  resetFilters(): void {
    this.filters.set({ ...DEFAULT_LEADER_TASK_FILTERS });
    this.sortColumn.set(null);
    this.sortDir.set('asc');
    this.isTitleSearchOpen.set(false);
  }

  /** Клік по заголовку: asc → desc → без сортування. */
  cycleSort(column: LeaderTaskSortColumn): void {
    if (this.sortColumn() !== column) {
      this.sortColumn.set(column);
      this.sortDir.set('asc');
      return;
    }
    if (this.sortDir() === 'asc') {
      this.sortDir.set('desc');
      return;
    }
    this.sortColumn.set(null);
    this.sortDir.set('asc');
  }
}
