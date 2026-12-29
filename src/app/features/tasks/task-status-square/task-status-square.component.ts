import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { TranslatePipe } from '@ngx-translate/core';
import { T } from '../../../t.const';
import { Task } from '../task.model';
import { TaskService } from '../task.service';
import {
  normalizeTaskStatus,
  TASK_LT_STATUSES,
  TaskLtStatus,
} from '../util/normalize-task-status';
import { getWontDoChanges } from '../util/is-wont-do-task';

@Component({
  selector: 'task-status-square',
  templateUrl: './task-status-square.component.html',
  styleUrl: './task-status-square.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatMenu, MatMenuItem, MatMenuTrigger, TranslatePipe],
})
export class TaskStatusSquareComponent {
  readonly T = T;
  readonly task = input.required<Task>();
  readonly showLabel = input(false);
  readonly statuses = TASK_LT_STATUSES;

  private readonly _tasks = inject(TaskService);

  readonly status = computed(() => normalizeTaskStatus(this.task()));

  labelKey(status: TaskLtStatus): string {
    return T.F.TASK_TABLE.LT_STATUS[status];
  }

  glyph(status: TaskLtStatus): string {
    switch (status) {
      case 'in_progress':
        return '▶';
      case 'postponed':
        return '‖';
      case 'canceled':
        return '✕';
      case 'done':
        return '✓';
      case 'note':
        return '▤';
      default:
        return '';
    }
  }

  setStatus(status: TaskLtStatus): void {
    const task = this.task();
    if (status === 'done') {
      this._tasks.update(task.id, { status: 'done' });
      this._tasks.setDone(task.id);
      return;
    }
    if (status === 'canceled') {
      this._tasks.update(task.id, {
        status: 'canceled',
        ...getWontDoChanges(Date.now()),
      });
      return;
    }
    if (task.isDone) {
      this._tasks.setUnDone(task.id);
    }
    this._tasks.update(task.id, { status });
  }
}
