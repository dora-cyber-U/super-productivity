import { createSelector } from '@ngrx/store';
import { selectStartOfNextDayDiffMs } from '../../../root-store/app-state/app-state.selectors';
import { TaskWithSubTasks } from '../task.model';
import { collectScheduledDayKeys, tasksScheduledOnDay } from '../util/scheduled-day.util';
import {
  mapSubTasksToTask,
  selectAllTasksSchedulingSnapshot,
  selectTaskFeatureState,
} from './task.selectors';

/** Days that have at least one scheduled task. Memoized on the scheduling snapshot. */
export const selectScheduledDayKeys = createSelector(
  selectAllTasksSchedulingSnapshot,
  selectStartOfNextDayDiffMs,
  (snapshot, startOfNextDayDiffMs): readonly string[] =>
    collectScheduledDayKeys(snapshot, startOfNextDayDiffMs),
);

/**
 * Tasks scheduled on each day, built once per task-state change.
 * The day view reads one entry instead of scanning every task on click.
 */
export const selectScheduledTasksByDay = createSelector(
  selectTaskFeatureState,
  selectAllTasksSchedulingSnapshot,
  selectStartOfNextDayDiffMs,
  (taskState, snapshot, startOfNextDayDiffMs): Record<string, TaskWithSubTasks[]> => {
    const roots: TaskWithSubTasks[] = [];
    for (const snap of snapshot) {
      if (snap.parentId) {
        continue;
      }
      const task = taskState.entities[snap.id];
      if (!task) {
        continue;
      }
      const withSubs = mapSubTasksToTask(task, taskState);
      if (withSubs) {
        roots.push(withSubs);
      }
    }
    // Subtasks whose parent is missing still need a place in the day map.
    for (const snap of snapshot) {
      if (!snap.parentId || taskState.entities[snap.parentId]) {
        continue;
      }
      const task = taskState.entities[snap.id];
      const withSubs = task ? mapSubTasksToTask(task, taskState) : null;
      if (withSubs) {
        roots.push(withSubs);
      }
    }

    const byDay: Record<string, TaskWithSubTasks[]> = {};
    for (const day of collectScheduledDayKeys(snapshot, startOfNextDayDiffMs)) {
      byDay[day] = tasksScheduledOnDay(roots, day, startOfNextDayDiffMs);
    }
    return byDay;
  },
);
