import { MatDialog } from '@angular/material/dialog';
import { Task } from '../tasks/task.model';
import { DialogScheduleTaskComponent } from './dialog-schedule-task/dialog-schedule-task.component';

/** Opens the planner schedule dialog without leaking the component across features. */
export const openScheduleTaskDialog = (dialog: MatDialog, task: Task): void => {
  dialog.open(DialogScheduleTaskComponent, {
    autoFocus: false,
    restoreFocus: true,
    data: { task },
  });
};
