import { inject, Injectable, Injector } from '@angular/core';
import { TaskMultiDragService } from '../../features/tasks/task-multi-drag.service';
import { ScheduleExternalDragService } from '../../features/schedule/schedule-week/schedule-external-drag.service';
import { TaskWithSubTasks } from '../../features/tasks/task.model';
import {
  applyTaskProjectDrop,
  liveTaskProjectId,
} from '../../features/tasks/project-drop-undo';
import { logDndAccept, logDndReject } from './dnd-debug';

export type SidebarDropSource = 'cdk' | 'pointerup';

/**
 * The only sidebar project-drop handler. CDK `dropped` and pointer-up both
 * call it; a drag token makes the first signal win and the second a no-op.
 */
@Injectable({ providedIn: 'root' })
export class SidebarProjectDropService {
  private readonly _injector = inject(Injector);
  private readonly _multiDrag = inject(TaskMultiDragService);
  private readonly _externalDrag = inject(ScheduleExternalDragService);
  private _dragSeq = 0;
  private _activeDragId: number | null = null;
  private _handledDragId: number | null = null;

  beginDrag(): void {
    this._dragSeq += 1;
    this._activeDragId = this._dragSeq;
    this._handledDragId = null;
  }

  handleProjectDrop(opts: {
    source: SidebarDropSource;
    projectId: string | null;
    task: TaskWithSubTasks | null;
  }): boolean {
    const dragId = this._activeDragId;
    if (dragId == null) {
      logDndReject('NO_ACTIVE_DRAG', { projectId: opts.projectId });
      return false;
    }
    if (this._handledDragId === dragId) {
      logDndReject('ALREADY_HANDLED', {
        dragId,
        projectId: opts.projectId,
      });
      return false;
    }
    if (this._multiDrag.isCancelled()) {
      this._handledDragId = dragId;
      this._externalDrag.setCancelNextDrop(true);
      logDndReject('ESCAPE', { dragId });
      return false;
    }
    if (!opts.projectId) {
      // A miss must not consume the token: the other signal may still hit.
      logDndReject('NO_PROJECT_HIT', { dragId });
      return false;
    }

    const groupIds = this._multiDrag.ids();
    if (groupIds.length > 1) {
      this._handledDragId = dragId;
      this._externalDrag.setCancelNextDrop(true);
      void this._multiDrag.moveToProject(opts.projectId, groupIds);
      return true;
    }

    const task = opts.task ?? this._externalDrag.activeTask();
    if (!task?.id) {
      logDndReject('NO_ACTIVE_TASK', { dragId });
      return false;
    }

    const liveProjectId = liveTaskProjectId(this._injector, task.id) ?? task.projectId;
    if (liveProjectId === opts.projectId) {
      this._handledDragId = dragId;
      this._externalDrag.setCancelNextDrop(true);
      logDndReject('NOOP_SAME_PROJECT', {
        dragId,
        taskId: task.id,
        projectId: opts.projectId,
      });
      return false;
    }

    // Claim the drag before dispatching so the second signal cannot write again.
    this._handledDragId = dragId;
    this._externalDrag.setCancelNextDrop(true);
    // Apply after CDK finishes cleanup. A project-view drop can remove the
    // dragged row, and CDK then reads a detached element if the move lands
    // in the same turn as pointer-up.
    const dropTask = task;
    const dropProjectId = opts.projectId;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        applyTaskProjectDrop(this._injector, dropTask, dropProjectId);
      });
    });
    logDndAccept('PROJECT_DROP', {
      dragId,
      taskId: dropTask.id,
      projectId: dropProjectId,
      source: opts.source,
    });
    return true;
  }
}
