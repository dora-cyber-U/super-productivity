import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { LayoutService } from '../../../core-ui/layout/layout.service';
import { T } from '../../../t.const';
import { openScheduleTaskDialog } from '../../planner/open-schedule-task-dialog';
import { ProjectService } from '../../project/project.service';
import { INBOX_PROJECT } from '../../project/project.const';
import { projectDisplayTitle } from '../../project/project-display-title';
import { Project } from '../../project/project.model';
import { TranslateService } from '@ngx-translate/core';
import { DateService } from '../../../core/date/date.service';
import { normalizeTaskStatus } from '../util/normalize-task-status';
import { DateTimeFormatService } from '../../../core/date-time-format/date-time-format.service';
import { TaskSharedActions } from '../../../root-store/meta/task-shared.actions';
import { selectTaskEntities } from '../store/task.selectors';
import { TaskAttachmentService } from '../task-attachment/task-attachment.service';
import { TaskAttachmentListComponent } from '../task-attachment/task-attachment-list/task-attachment-list.component';
import { DialogEditTaskAttachmentComponent } from '../task-attachment/dialog-edit-attachment/dialog-edit-task-attachment.component';
import { TaskService } from '../task.service';
import { TaskBodyWindowStateService } from './task-body-window-state.service';
import { DueDatePopoverComponent } from '../due-date-popover/due-date-popover.component';
import { TaskStatusSquareComponent } from '../task-status-square/task-status-square.component';
import { DialogConfirmComponent } from '../../../ui/dialog-confirm/dialog-confirm.component';
import {
  countTaskDescendants,
  getTaskDeleteConfirmData,
} from '../util/get-task-delete-confirm';
import {
  TASK_BODY_WINDOW_COLLAPSED_HEIGHT_PX,
  clampTaskBodyWindowHeight,
} from './task-body-window.const';
import {
  AddSubtaskInputComponent,
  AddSubtaskInputCloseReason,
} from '../add-subtask-input/add-subtask-input.component';
import { AddSubtaskInputService } from '../add-subtask-input/add-subtask-input.service';

const DRAG_THROTTLE_MS = 16;

@Component({
  selector: 'task-body-window',
  templateUrl: './task-body-window.component.html',
  styleUrl: './task-body-window.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    MatIcon,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatTooltip,
    TranslatePipe,
    TaskAttachmentListComponent,
    DueDatePopoverComponent,
    TaskStatusSquareComponent,
    AddSubtaskInputComponent,
  ],
  host: {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '[class.is-open]': 'isOpen()',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '[class.is-collapsed]': 'isCollapsed()',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '[class.is-resizing]': 'isResizing()',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '[style.height.px]': 'hostHeight()',
  },
})
export class TaskBodyWindowComponent {
  readonly T = T;
  private readonly _taskService = inject(TaskService);
  private readonly _projectService = inject(ProjectService);
  private readonly _attachmentService = inject(TaskAttachmentService);
  private readonly _layout = inject(LayoutService);
  private readonly _state = inject(TaskBodyWindowStateService);
  private readonly _dialog = inject(MatDialog);
  private readonly _store = inject(Store);
  private readonly _dt = inject(DateTimeFormatService);
  private readonly _translate = inject(TranslateService);
  private readonly _date = inject(DateService);
  private readonly _entities = this._store.selectSignal(selectTaskEntities);
  private readonly _addSubtaskInput = inject(AddSubtaskInputService);
  readonly addSubtaskInput = viewChild(AddSubtaskInputComponent);
  readonly isAddSubtaskInputVisible = signal(false);

  readonly selectedTask = toSignal(this._taskService.selectedTask$, {
    initialValue: null,
  });
  readonly isResizing = signal(false);
  readonly notesDraft = signal('');
  private _notesTaskId: string | null = null;
  private _resizeStartY = 0;
  private _resizeStartHeight = 0;
  private _lastResizeAt = 0;
  private readonly _onPointerMove = this._handlePointerMove.bind(this);
  private readonly _onPointerUp = this._handlePointerUp.bind(this);

  readonly isOpen = computed(() => !!this.selectedTask() && !this._layout.isXs());
  readonly isCollapsed = this._state.isCollapsed;
  readonly projects = this._projectService.listInTreeOrderForUI;

  readonly hostHeight = computed(() => {
    if (!this.isOpen()) {
      return 0;
    }
    if (this.isCollapsed()) {
      return TASK_BODY_WINDOW_COLLAPSED_HEIGHT_PX;
    }
    const viewport = typeof window !== 'undefined' ? window.innerHeight : 900;
    return clampTaskBodyWindowHeight(this._state.heightPx(), viewport);
  });

  projectLabel(project: Project): string {
    return projectDisplayTitle(project, this._translate.instant(T.G.INBOX_PROJECT_TITLE));
  }

  readonly projectTitle = computed(() => {
    const task = this.selectedTask();
    if (!task?.projectId) {
      return '';
    }
    if (task.projectId === INBOX_PROJECT.id) {
      return this._translate.instant(T.G.INBOX_PROJECT_TITLE);
    }
    return (
      this._projectService.list().find((project) => project.id === task.projectId)
        ?.title ?? ''
    );
  });

  readonly isDueOverdue = computed(() => {
    const task = this.selectedTask();
    if (!task) {
      return false;
    }
    const status = normalizeTaskStatus(task);
    if (status === 'done' || status === 'canceled' || status === 'note') {
      return false;
    }
    const today = this._date.todayStr();
    if (typeof task.dueWithTime === 'number' && task.dueWithTime > 0) {
      return task.dueWithTime < Date.now();
    }
    return !!task.dueDay && task.dueDay < today;
  });

  readonly parentTask = computed(() => {
    const parentId = this.selectedTask()?.parentId;
    return parentId ? (this._entities()[parentId] ?? null) : null;
  });

  readonly nearestSubTask = computed(() => {
    const firstId = this.selectedTask()?.subTaskIds?.[0];
    return firstId ? (this._entities()[firstId] ?? null) : null;
  });

  readonly scheduleLabel = computed(() => {
    const task = this.selectedTask();
    if (!task) {
      return '';
    }
    if (task.dueWithTime) {
      return `${this._dt.formatDate(new Date(task.dueWithTime))} ${this._dt.formatTime(task.dueWithTime)}`;
    }
    if (task.dueDay) {
      return this._dt.formatDate(new Date(`${task.dueDay}T12:00:00`));
    }
    return '';
  });

  constructor() {
    effect(() => {
      const task = this.selectedTask();
      untracked(() => {
        if (!task) {
          this._notesTaskId = null;
          this.notesDraft.set('');
          return;
        }
        if (this._notesTaskId !== task.id) {
          this.saveNotes();
          this._notesTaskId = task.id;
          this.notesDraft.set(task.notes ?? '');
          this.isAddSubtaskInputVisible.set(false);
        }
      });
    });
    effect(() => {
      const requestedParentId = this._addSubtaskInput.openRequest();
      const task = this.selectedTask();
      if (!requestedParentId || !task || requestedParentId !== task.id) {
        return;
      }
      // Table rows host their own draft. The body window only opens one when
      // the parent is not rendered as a <task> (Planner, #8617).
      if (document.getElementById(`t-${task.id}`)) {
        return;
      }
      untracked(() => {
        this._addSubtaskInput.consume();
        this.isAddSubtaskInputVisible.set(true);
        window.setTimeout(() => this.addSubtaskInput()?.focus());
      });
    });
  }

  onNotesInput(value: string): void {
    this.notesDraft.set(value);
  }

  /** Escape і Ctrl+Enter зберігають нотатку і повертають фокус до рядка. */
  onNotesKeydown(ev: KeyboardEvent): void {
    if (ev.key !== 'Escape' && !(ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    this.saveNotes();
    (ev.target as HTMLTextAreaElement).blur();
    const taskId = this.selectedTask()?.id;
    if (taskId) {
      document.getElementById(`t-${taskId}`)?.focus();
    }
  }

  saveNotes(): void {
    const taskId = this._notesTaskId;
    if (!taskId) {
      return;
    }
    const current = this._entities()[taskId];
    const next = this.notesDraft();
    if (!current || (current.notes ?? '') === next) {
      return;
    }
    this._taskService.update(taskId, { notes: next });
  }

  toggleDone(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    if (task.isDone) {
      this._taskService.setUnDone(task.id);
    } else {
      this._taskService.setDone(task.id);
    }
  }

  readonly isDuePopoverOpen = signal(false);

  toggleDuePopover(): void {
    this.isDuePopoverOpen.update((open) => !open);
  }

  scheduleTask(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    openScheduleTaskDialog(this._dialog, task);
  }

  clearSchedule(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    this._store.dispatch(TaskSharedActions.unscheduleTask({ id: task.id }));
  }

  addSubTask(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    if (task.parentId) {
      this._taskService.addSubTaskTo(task.parentId);
      return;
    }
    this.isAddSubtaskInputVisible.set(true);
    window.setTimeout(() => this.addSubtaskInput()?.focus());
  }

  onAddSubtaskInputClosed(_reason: AddSubtaskInputCloseReason): void {
    this.isAddSubtaskInputVisible.set(false);
  }

  deleteTask(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    const count = countTaskDescendants(task);
    this._dialog
      .open(DialogConfirmComponent, {
        data: getTaskDeleteConfirmData(task, task.title, false, count),
      })
      .afterClosed()
      .subscribe((isConfirm) => {
        if (isConfirm) {
          this._taskService.remove(task);
          this._taskService.setSelectedId(null);
        }
      });
  }

  addAttachment(): void {
    const task = this.selectedTask();
    if (!task) {
      return;
    }
    this._dialog
      .open(DialogEditTaskAttachmentComponent, {
        data: { taskId: task.id },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this._attachmentService.addAttachment(task.id, { ...result });
        }
      });
  }

  changeProject(projectId: string): void {
    const task = this.selectedTask();
    if (!task || task.projectId === projectId) {
      return;
    }
    this._taskService.moveToProject({ ...task, subTasks: [] }, projectId);
  }

  selectParent(): void {
    const task = this.selectedTask();
    if (!task?.parentId) {
      return;
    }
    void this._taskService.setSelectedIdToParentAndSwitchContextIfNecessary(task);
  }

  selectSubTask(): void {
    const sub = this.nearestSubTask();
    if (!sub) {
      return;
    }
    this._taskService.setSelectedId(sub.id);
  }

  toggleCollapsed(): void {
    this.saveNotes();
    this._state.toggleCollapsed();
  }

  close(): void {
    this.saveNotes();
    this._taskService.setSelectedId(null);
  }

  onResizePointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.isCollapsed()) {
      return;
    }
    this.isResizing.set(true);
    this._resizeStartY = event.clientY;
    this._resizeStartHeight = this.hostHeight();
    document.addEventListener('pointermove', this._onPointerMove, { passive: false });
    document.addEventListener('pointerup', this._onPointerUp, { passive: true });
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    event.preventDefault();
  }

  private _handlePointerMove(event: PointerEvent): void {
    if (!this.isResizing()) {
      return;
    }
    const now = Date.now();
    if (now - this._lastResizeAt < DRAG_THROTTLE_MS) {
      event.preventDefault();
      return;
    }
    this._lastResizeAt = now;
    const delta = this._resizeStartY - event.clientY;
    this._state.setHeight(this._resizeStartHeight + delta);
    event.preventDefault();
  }

  private _handlePointerUp(): void {
    if (!this.isResizing()) {
      return;
    }
    this.isResizing.set(false);
    document.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('pointerup', this._onPointerUp);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
}
