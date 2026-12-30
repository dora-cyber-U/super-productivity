import { Injector } from '@angular/core';
import { Store } from '@ngrx/store';
import { SnackService } from '../../core/snack/snack.service';
import { T } from '../../t.const';
import { PlannerActions } from '../planner/store/planner.actions';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { Task } from './task.model';

const formatDropDate = (day: string, dueWithTime?: number | null): string => {
  if (dueWithTime) {
    return new Date(dueWithTime).toLocaleString();
  }
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) {
    return day;
  }
  return new Date(year, month - 1, date).toLocaleDateString();
};

/** Toast after a date / all-day drop. «Повернути» restores the previous due. */
export const offerCalendarDropUndo = (
  injector: Injector,
  task: Task,
  day: string,
  dueWithTime: number | null,
): void => {
  const previousDay = task.dueDay ?? null;
  const previousTime = task.dueWithTime ?? null;
  const snack = injector.get(SnackService);
  const store = injector.get(Store);
  snack.open({
    msg: T.F.TASK.S.DUE_SET_FOR_TASK,
    translateParams: {
      taskTitle: task.title,
      date: formatDropDate(day, dueWithTime),
    },
    actionStr: T.F.TASK.S.RESTORE_MOVE,
    actionFn: () => {
      if (previousTime) {
        store.dispatch(
          TaskSharedActions.scheduleTaskWithTime({
            task,
            dueWithTime: previousTime,
            isMoveToBacklog: false,
          }),
        );
        return;
      }
      if (previousDay) {
        store.dispatch(
          PlannerActions.planTaskForDay({
            task,
            day: previousDay,
            isShowSnack: false,
          }),
        );
        return;
      }
      store.dispatch(TaskSharedActions.unscheduleTask({ id: task.id }));
    },
  });
};
