import { inject, Injectable, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { SnackService } from '../../core/snack/snack.service';
import { T } from '../../t.const';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { DateService } from '../../core/date/date.service';
import { moveSubTask } from './store/task.actions';
import { selectTaskEntities } from './store/task.selectors';
import { HideSubTasksMode, Task } from './task.model';
import { TaskService } from './task.service';
import { TaskMultiDragService } from './task-multi-drag.service';
import { DropStayService } from './drop-stay.service';
import { canDropTaskIntoSubTaskList } from './util/can-convert-task-to-sub-task';
import { wouldCreateTaskCycle } from './util/task-tree.util';
import {
  resolveTreeDrop,
  type TreeDropRow,
  type TreeDropTarget,
} from './tree-drop-geometry';
import { toSignal } from '@angular/core/rxjs-interop';
import { logDndAccept, logDndReject } from '../../core-ui/magic-side-nav/dnd-debug';
import { WorkContextService } from '../work-context/work-context.service';
import { moveTaskInTodayList } from '../work-context/store/work-context-meta.actions';
import { WorkContextType } from '../work-context/work-context.model';
import { selectProjectFeatureState } from '../project/store/project.selectors';
import { INBOX_PROJECT } from '../project/project.const';

const EXPAND_HOVER_MS = 600;

/**
 * Central-table tree drop. CDK dropped and pointer-up both call `commit`;
 * the drag token lets the first signal win.
 *
 * Nesting depth is unlimited in the current model: `parentId` chains are
 * arbitrary and `canApplyConvertToSubTask` accepts a parent that is itself
 * a subtask. Base Super Productivity used to be one level; this branch is not.
 */
@Injectable({ providedIn: 'root' })
export class TreeDropService {
  private readonly _store = inject(Store);
  private readonly _tasks = inject(TaskService);
  private readonly _multiDrag = inject(TaskMultiDragService);
  private readonly _date = inject(DateService);
  private readonly _snack = inject(SnackService);
  private readonly _dropStay = inject(DropStayService);
  private readonly _workContext = inject(WorkContextService);
  private readonly _entities = toSignal(this._store.select(selectTaskEntities), {
    initialValue: {} as Record<string, Task | undefined>,
  });
  private readonly _projects = toSignal(this._store.select(selectProjectFeatureState), {
    initialValue: { ids: [], entities: {} },
  });

  readonly target = signal<TreeDropTarget | null>(null);
  private _dragId = 0;
  private _handledId = 0;
  private _draggedIds: readonly string[] = [];
  private _expandTimer: ReturnType<typeof setTimeout> | null = null;
  private _expandId: string | null = null;
  private _line: HTMLElement | null = null;
  private _parentSeg: HTMLElement | null = null;

  constructor() {
    document.addEventListener(
      'pointerup',
      () => {
        if (this._draggedIds.length) {
          // Apply after CDK finishes cleanup. Moving the row during pointerup
          // removes the dragged element while CDK still holds it.
          window.setTimeout(() => this.commit('pointerup'), 0);
        }
      },
      true,
    );
  }

  beginDrag(taskIds: readonly string[]): void {
    this._dragId += 1;
    this._handledId = 0;
    this._draggedIds = taskIds;
    this.target.set(null);
  }

  trackPointer(clientX: number, clientY: number): void {
    if (!this._draggedIds.length) {
      return;
    }
    const next = this._resolve(clientX, clientY);
    this.target.set(next);
    this._paint(next);
    this._scheduleExpand(next);
    document.body.classList.toggle('is-tree-drop-forbidden', next?.kind === 'forbidden');
  }

  wasHandled(): boolean {
    return this._handledId === this._dragId && this._dragId !== 0;
  }

  commit(source: 'cdk' | 'pointerup'): boolean {
    if (!this._draggedIds.length || this._handledId === this._dragId) {
      if (this._handledId === this._dragId) {
        logDndReject('ALREADY_HANDLED', { dragId: this._dragId });
      }
      return false;
    }
    if (this._multiDrag.isCancelled()) {
      this._handledId = this._dragId;
      logDndReject('ESCAPE', { dragId: this._dragId });
      this.clear();
      return false;
    }
    const target = this.target();
    if (!target) {
      logDndReject('TREE_NO_TARGET', { dragId: this._dragId });
      return false;
    }
    if (target.kind === 'forbidden') {
      this._handledId = this._dragId;
      logDndReject('TREE_FORBIDDEN', {
        dragId: this._dragId,
        taskId: this._draggedIds[0],
      });
      this.clear();
      return true;
    }
    this._handledId = this._dragId;
    const moved = this._apply(target);
    if (!moved) {
      logDndReject('TREE_NOOP', {
        dragId: this._dragId,
        taskId: this._draggedIds[0],
      });
    } else {
      logDndAccept('TREE_DROP', {
        dragId: this._dragId,
        taskId: this._draggedIds[0] ?? null,
        source,
      });
    }
    this.clear();
    return true;
  }

  clear(): void {
    this.target.set(null);
    this._draggedIds = [];
    this._clearExpand();
    this._line?.remove();
    this._line = null;
    this._parentSeg?.remove();
    this._parentSeg = null;
    document.body.classList.remove('is-tree-drop-forbidden');
  }

  private _resolve(clientX: number, clientY: number): TreeDropTarget | null {
    const listEl = document.querySelector<HTMLElement>('.is-tree-drop-list');
    const listRect = listEl?.getBoundingClientRect();
    // Sidebar, calendar, and other panes share the row's Y. Only a pointer
    // inside the central tree list is a tree drop.
    if (
      !listRect ||
      clientX < listRect.left ||
      clientX > listRect.right ||
      clientY < listRect.top ||
      clientY > listRect.bottom
    ) {
      return null;
    }
    const rows = this._visibleRows();
    const list = document.querySelector<HTMLElement>(
      '.is-tree-drop-list task .title-and-left-btns-wrapper',
    );
    const listContentLeft = Math.round(list?.getBoundingClientRect().left ?? 0);
    return resolveTreeDrop({
      rows,
      cursorX: clientX,
      cursorY: clientY,
      listContentLeft,
      draggedIds: this._draggedIds,
      childrenOf: (id) => this._entities()[id]?.subTaskIds ?? [],
      parentOf: (id) => this._entities()[id]?.parentId ?? null,
    });
  }

  private _visibleRows(): TreeDropRow[] {
    const entities = this._entities();
    return [
      ...document.querySelectorAll<HTMLElement>('.is-tree-drop-list task[data-task-id]'),
    ]
      .filter((el) => !el.closest('.cdk-drag-preview'))
      .map((el) => {
        const id = el.dataset['taskId'];
        const task = id ? entities[id] : undefined;
        if (!id || !task) {
          return null;
        }
        const line = el.querySelector<HTMLElement>('.first-line') ?? el;
        const rect = line.getBoundingClientRect();
        return {
          id,
          level: this._levelOf(task),
          top: rect.top,
          bottom: rect.bottom,
          parentId: task.parentId ?? null,
        };
      })
      .filter((row): row is TreeDropRow => !!row);
  }

  private _topLevelIds(task: Task): readonly string[] {
    const projectId = task.projectId || INBOX_PROJECT.id;
    return this._projects().entities[projectId]?.taskIds ?? [];
  }

  private _levelOf(task: Task): number {
    let level = 0;
    let parentId = task.parentId;
    const seen = new Set<string>();
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId);
      level += 1;
      parentId = this._entities()[parentId]?.parentId;
    }
    return level;
  }

  private _apply(target: TreeDropTarget): boolean {
    const entities = this._entities();
    const roots = this._draggedIds.filter((id) => {
      const parentId = entities[id]?.parentId;
      return !parentId || !this._draggedIds.includes(parentId);
    });
    let afterTaskId = target.afterTaskId;
    let moved = false;
    const undos: (() => void)[] = [];
    for (const id of roots) {
      const task = entities[id];
      if (!task) {
        continue;
      }
      if (target.parentId && wouldCreateTaskCycle(entities, id, target.parentId)) {
        continue;
      }
      const undo = this._moveOne(task, target.parentId, afterTaskId);
      if (undo) {
        moved = true;
        undos.push(undo);
        afterTaskId = id;
        this._dropStay.remember([id]);
      }
    }
    if (moved) {
      this._snack.open({
        msg: T.F.TASK.S.TREE_MOVED,
        actionStr: T.F.TASK.S.RESTORE_MOVE,
        actionFn: () => {
          for (const undo of undos.reverse()) {
            undo();
          }
        },
      });
    }
    return moved;
  }

  private _moveOne(
    task: Task,
    parentId: string | null,
    afterTaskId: string | null,
  ): (() => void) | null {
    const currentParent = task.parentId ?? null;
    const siblings = currentParent
      ? [...(this._entities()[currentParent]?.subTaskIds ?? [])]
      : [...this._topLevelIds(task)];
    const currentIndex = siblings.indexOf(task.id);
    const currentAfter = currentIndex > 0 ? siblings[currentIndex - 1] : null;
    if (currentParent === parentId && currentAfter === afterTaskId) {
      return null;
    }
    const previousParent = currentParent;
    const previousAfter = currentAfter;
    if (!parentId) {
      if (!task.parentId) {
        const workContextId = this._workContext.activeWorkContextId;
        const workContextType = this._workContext.activeWorkContextType;
        if (!workContextId || !workContextType) {
          return null;
        }
        this._store.dispatch(
          moveTaskInTodayList({
            taskId: task.id,
            afterTaskId,
            src: 'UNDONE',
            target: 'UNDONE',
            workContextId,
            workContextType: workContextType as WorkContextType,
          }),
        );
      } else {
        this._store.dispatch(
          TaskSharedActions.convertToMainTask({
            task,
            isPlanForToday: false,
            afterTaskId,
            today: this._date.todayStr(),
            modified: Date.now(),
          }),
        );
      }
    } else if (task.parentId) {
      this._store.dispatch(
        moveSubTask({
          taskId: task.id,
          srcTaskId: task.parentId,
          targetTaskId: parentId,
          afterTaskId,
        }),
      );
    } else {
      if (!canDropTaskIntoSubTaskList(task)) {
        return null;
      }
      this._store.dispatch(
        TaskSharedActions.convertToSubTask({
          taskId: task.id,
          targetParentId: parentId,
          afterTaskId,
        }),
      );
    }
    return () => this._restore(task.id, previousParent, previousAfter);
  }

  private _restore(
    taskId: string,
    parentId: string | null,
    afterTaskId: string | null,
  ): void {
    const task = this._entities()[taskId];
    if (!task) {
      return;
    }
    if (!parentId) {
      if (task.parentId) {
        this._store.dispatch(
          TaskSharedActions.convertToMainTask({
            task,
            isPlanForToday: false,
            afterTaskId,
            today: this._date.todayStr(),
            modified: Date.now(),
          }),
        );
        return;
      }
      const workContextId = this._workContext.activeWorkContextId;
      const workContextType = this._workContext.activeWorkContextType;
      if (!workContextId || !workContextType) {
        return;
      }
      this._store.dispatch(
        moveTaskInTodayList({
          taskId,
          afterTaskId,
          src: 'UNDONE',
          target: 'UNDONE',
          workContextId,
          workContextType: workContextType as WorkContextType,
        }),
      );
      return;
    }
    if (task.parentId) {
      this._store.dispatch(
        moveSubTask({
          taskId,
          srcTaskId: task.parentId,
          targetTaskId: parentId,
          afterTaskId,
        }),
      );
      return;
    }
    this._store.dispatch(
      TaskSharedActions.convertToSubTask({
        taskId,
        targetParentId: parentId,
        afterTaskId,
      }),
    );
  }

  private _scheduleExpand(target: TreeDropTarget | null): void {
    const id = target?.kind === 'inside' ? target.rowId : null;
    if (id === this._expandId) {
      return;
    }
    this._clearExpand();
    this._expandId = id;
    if (!id) {
      return;
    }
    this._expandTimer = setTimeout(() => {
      const current = this._entities()[id];
      if (current?._hideSubTasksMode === HideSubTasksMode.HideAll) {
        this._tasks.toggleSubTaskMode(id, false, true);
      }
    }, EXPAND_HOVER_MS);
  }

  private _clearExpand(): void {
    if (this._expandTimer) {
      clearTimeout(this._expandTimer);
      this._expandTimer = null;
    }
    this._expandId = null;
  }

  private _paint(target: TreeDropTarget | null): void {
    if (!target || target.kind !== 'between') {
      this._line?.remove();
      this._line = null;
      this._parentSeg?.remove();
      this._parentSeg = null;
      return;
    }
    if (!this._line) {
      this._line = document.createElement('div');
      this._line.className = 'lt-tree-drop-line';
      document.body.appendChild(this._line);
    }
    const list = document.querySelector<HTMLElement>('.is-tree-drop-list');
    const right = list?.getBoundingClientRect().right ?? target.lineX + 180;
    this._line.style.top = `${target.lineY}px`;
    this._line.style.left = `${target.lineX}px`;
    this._line.style.width = `${Math.max(0, right - target.lineX)}px`;
    this._paintParentSegment(target);
  }

  private _paintParentSegment(target: TreeDropTarget): void {
    const parentId = target.parentId;
    const parent = parentId
      ? document.querySelector<HTMLElement>(
          `.is-tree-drop-list task[data-task-id="${parentId}"]`,
        )
      : null;
    const square = parent?.querySelector<HTMLElement>('task-status-square');
    if (!square) {
      this._parentSeg?.remove();
      this._parentSeg = null;
      return;
    }
    if (!this._parentSeg) {
      this._parentSeg = document.createElement('div');
      this._parentSeg.className = 'lt-tree-drop-parent';
      document.body.appendChild(this._parentSeg);
    }
    const box = square.getBoundingClientRect();
    this._parentSeg.style.top = `${target.lineY}px`;
    this._parentSeg.style.left = `${box.right}px`;
    this._parentSeg.style.width = `${Math.max(0, target.lineX - box.right)}px`;
  }
}
