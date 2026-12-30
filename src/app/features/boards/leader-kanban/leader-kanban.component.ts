import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { T } from '../../../t.const';
import { Task } from '../../tasks/task.model';
import { TaskService } from '../../tasks/task.service';
import { selectAllTasks } from '../../tasks/store/task.selectors';
import {
  normalizeTaskStatus,
  TaskLtStatus,
} from '../../tasks/util/normalize-task-status';
import { taskStatusChanges } from '../../tasks/util/apply-task-status';
import { TaskStatusSquareComponent } from '../../tasks/task-status-square/task-status-square.component';
import { ProjectService } from '../../project/project.service';
import { projectDisplayTitle } from '../../project/project-display-title';
import { LeaderTaskTableService } from '../../tasks/leader-task-table.service';
import { taskMatchesLeaderTaskFilters } from '../../tasks/util/leader-task-table.util';
import { DateService } from '../../../core/date/date.service';
import { TaskWithSubTasks } from '../../tasks/task.model';

const DEFAULT_COLUMNS: readonly TaskLtStatus[] = [
  'not_started',
  'in_progress',
  'postponed',
  'done',
];

@Component({
  selector: 'leader-kanban',
  templateUrl: './leader-kanban.component.html',
  styleUrl: './leader-kanban.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    TranslatePipe,
    RouterLink,
    TaskStatusSquareComponent,
  ],
})
export class LeaderKanbanComponent {
  readonly T = T;
  private readonly _store = inject(Store);
  private readonly _tasks = inject(TaskService);
  private readonly _projects = inject(ProjectService);
  private readonly _translate = inject(TranslateService);
  readonly table = inject(LeaderTaskTableService);
  readonly projects = this._projects.list;
  private readonly _dates = inject(DateService);

  private readonly _allTasks = toSignal(this._store.select(selectAllTasks), {
    initialValue: [] as Task[],
  });

  readonly showHidden = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly editingId = signal<string | null>(null);

  readonly columns = computed(() =>
    this.showHidden()
      ? ([...DEFAULT_COLUMNS, 'canceled', 'note'] as TaskLtStatus[])
      : [...DEFAULT_COLUMNS],
  );

  readonly cardsByStatus = computed(() => {
    const filters = this.table.filters();
    const grouped = new Map<TaskLtStatus, Task[]>();
    for (const status of this.columns()) {
      grouped.set(status, []);
    }
    for (const task of this._allTasks()) {
      if (
        !taskMatchesLeaderTaskFilters(
          task as TaskWithSubTasks,
          filters,
          this._dates.todayStr(),
          Date.now(),
          null,
        )
      ) {
        continue;
      }
      const status = normalizeTaskStatus(task);
      grouped.get(status)?.push(task);
    }
    return grouped;
  });

  labelKey(status: TaskLtStatus): string {
    return T.F.TASK_TABLE.LT_STATUS[status];
  }

  cards(status: TaskLtStatus): Task[] {
    return this.cardsByStatus().get(status) ?? [];
  }

  projectLabelFor(project: { id: string; title: string }): string {
    return projectDisplayTitle(project, this._translate.instant(T.G.INBOX_PROJECT_TITLE));
  }

  projectLabel(task: Task): string {
    const project = this._projects
      .list()
      .find((item) => item.id === (task.projectId || ''));
    return projectDisplayTitle(
      project ?? null,
      this._translate.instant(T.G.INBOX_PROJECT_TITLE),
    );
  }

  dueLabel(task: Task): string {
    if (task.dueDay) {
      const [, month, day] = task.dueDay.split('-');
      return `${day}.${month}`;
    }
    if (task.dueWithTime) {
      const date = new Date(task.dueWithTime);
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return `${day}.${month}`;
    }
    return '';
  }

  isOverdue(task: Task): boolean {
    if (task.isDone) {
      return false;
    }
    if (task.dueDay) {
      return task.dueDay < this._dates.todayStr();
    }
    return !!task.dueWithTime && task.dueWithTime < Date.now();
  }

  progressLabel(task: Task): string {
    const ids = task.subTaskIds ?? [];
    if (!ids.length) {
      return '';
    }
    const done = ids.filter((id) =>
      this._allTasks().some((item) => item.id === id && item.isDone),
    ).length;
    return `${done}/${ids.length}`;
  }

  select(task: Task): void {
    this.selectedId.set(task.id);
    this._tasks.setSelectedId(task.id);
  }

  startEdit(task: Task, event: Event): void {
    event.preventDefault();
    this.editingId.set(task.id);
  }

  saveTitle(task: Task, event: Event): void {
    const input = event.target as HTMLInputElement;
    const title = input.value.trim();
    this.editingId.set(null);
    if (title && title !== task.title) {
      this._tasks.update(task.id, { title });
    }
  }

  addTo(status: TaskLtStatus): void {
    const id = this._tasks.add('', false, taskStatusChanges({ isDone: false }, status));
    this.editingId.set(id);
  }

  drop(event: CdkDragDrop<TaskLtStatus>): void {
    const task = event.item.data as Task;
    const status = event.container.data;
    if (!task || normalizeTaskStatus(task) === status) {
      return;
    }
    // Перехід між колонками — один запис статусу.
    this._tasks.update(task.id, taskStatusChanges(task, status));
  }

  toggleHidden(): void {
    this.showHidden.update((value) => !value);
  }
}
