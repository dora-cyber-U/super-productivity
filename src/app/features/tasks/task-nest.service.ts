import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { WorkContextService } from '../work-context/work-context.service';
import { moveSubTask } from './store/task.actions';
import { selectTaskEntities } from './store/task.selectors';
import { Task } from './task.model';
import { TaskService } from './task.service';
import { canConvertTaskToSubTask } from './util/can-convert-task-to-sub-task';
import { wouldCreateTaskCycle } from './util/task-tree.util';

@Injectable({ providedIn: 'root' })
export class TaskNestService {
  private readonly _store = inject(Store);
  private readonly _tasks = inject(TaskService);
  private readonly _workContext = inject(WorkContextService);
  private readonly _entities = toSignal(this._store.select(selectTaskEntities), {
    initialValue: {},
  });

  canNest(taskId: string, targetParentId: string): boolean {
    const entities = this._entities();
    const task = entities[taskId];
    const parent = entities[targetParentId];
    if (!task || !parent) {
      return false;
    }
    if (wouldCreateTaskCycle(entities, taskId, targetParentId)) {
      return false;
    }
    if (task.repeatCfgId || task.issueId || task.issueProviderId || task.issueType) {
      return false;
    }
    return true;
  }

  nestUnder(taskIds: readonly string[], targetParentId: string): void {
    let afterTaskId: string | null =
      this._entities()[targetParentId]?.subTaskIds?.at(-1) ?? null;
    for (const taskId of taskIds) {
      if (!this.canNest(taskId, targetParentId)) {
        continue;
      }
      this._nestOne(taskId, targetParentId, afterTaskId);
      afterTaskId = taskId;
    }
  }

  async indent(taskId: string): Promise<void> {
    const task = this._entities()[taskId];
    if (!task) {
      return;
    }
    const siblings = await this._siblingIds(task);
    const index = siblings.indexOf(taskId);
    if (index <= 0) {
      return;
    }
    const previousSiblingId = siblings[index - 1];
    this.nestUnder([taskId], previousSiblingId);
  }

  async outdent(taskId: string): Promise<void> {
    const entities = this._entities();
    const task = entities[taskId];
    if (!task?.parentId) {
      return;
    }
    const parent = entities[task.parentId];
    if (!parent) {
      return;
    }
    if (parent.parentId) {
      this._store.dispatch(
        moveSubTask({
          taskId,
          srcTaskId: parent.id,
          targetTaskId: parent.parentId,
          afterTaskId: parent.id,
        }),
      );
      return;
    }
    await this._tasks.convertToMainTask(task);
  }

  private _nestOne(
    taskId: string,
    targetParentId: string,
    afterTaskId: string | null,
  ): void {
    const task = this._entities()[taskId];
    if (!task) {
      return;
    }
    if (task.parentId) {
      if (task.parentId === targetParentId) {
        return;
      }
      this._store.dispatch(
        moveSubTask({
          taskId,
          srcTaskId: task.parentId,
          targetTaskId: targetParentId,
          afterTaskId,
        }),
      );
      return;
    }
    if (task.dueWithTime || task.remindAt) {
      this._store.dispatch(
        TaskSharedActions.unscheduleTask({
          id: taskId,
          isSkipToast: !task.remindAt,
        }),
      );
    }
    if (
      !canConvertTaskToSubTask({ ...task, dueWithTime: undefined, remindAt: undefined })
    ) {
      return;
    }
    this._store.dispatch(
      TaskSharedActions.convertToSubTask({
        taskId,
        targetParentId,
        afterTaskId,
      }),
    );
  }

  private async _siblingIds(task: Task): Promise<string[]> {
    if (task.parentId) {
      return [...(this._entities()[task.parentId]?.subTaskIds ?? [])];
    }
    const main = await firstValueFrom(this._workContext.mainListTaskIds$);
    if (main.includes(task.id)) {
      return [...main];
    }
    return [...(await firstValueFrom(this._workContext.backlogTaskIds$))];
  }
}
