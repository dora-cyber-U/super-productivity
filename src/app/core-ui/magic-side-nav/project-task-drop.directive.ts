import { AfterViewInit, Directive, OnDestroy, inject, input } from '@angular/core';
import { CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { DropListService } from '../drop-list/drop-list.service';
import { TaskMultiDragService } from '../../features/tasks/task-multi-drag.service';
import { TaskService } from '../../features/tasks/task.service';
import { TaskWithSubTasks } from '../../features/tasks/task.model';

export interface ProjectTaskDropData {
  kind: 'PROJECT_NAV';
  projectId: string;
}

@Directive({
  selector: '[projectTaskDrop]',
  standalone: true,
})
export class ProjectTaskDropDirective implements AfterViewInit, OnDestroy {
  readonly projectTaskDrop = input.required<string>();
  private readonly _dropList = inject(CdkDropList);
  private readonly _dropLists = inject(DropListService);
  private readonly _taskService = inject(TaskService);
  private readonly _multiDrag = inject(TaskMultiDragService);

  ngAfterViewInit(): void {
    this._dropList.enterPredicate = (drag) => {
      const data = drag.data as TaskWithSubTasks | undefined;
      return !!data && typeof data.id === 'string' && !data.parentId;
    };
    this._dropList.sortingDisabled = true;
    this._dropList.dropped.subscribe((event) =>
      this._onDrop(event as CdkDragDrop<ProjectTaskDropData, unknown, TaskWithSubTasks>),
    );
    this._dropLists.registerDropList(this._dropList);
  }

  ngOnDestroy(): void {
    this._dropLists.unregisterDropList(this._dropList);
  }

  private _onDrop(
    event: CdkDragDrop<ProjectTaskDropData, unknown, TaskWithSubTasks>,
  ): void {
    const projectId = this.projectTaskDrop();
    const dragged = event.item.data;
    if (!projectId || !dragged?.id) {
      return;
    }
    const groupIds = this._multiDrag.ids();
    if (groupIds.length > 1) {
      void this._multiDrag.moveToProject(projectId, groupIds);
      return;
    }
    if (dragged.parentId || dragged.projectId === projectId) {
      return;
    }
    this._taskService.moveToProject(dragged, projectId);
  }
}
