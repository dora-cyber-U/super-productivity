import { AfterViewInit, Directive, OnDestroy, inject, input } from '@angular/core';
import { CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { DropListService } from '../drop-list/drop-list.service';
import { TaskWithSubTasks } from '../../features/tasks/task.model';
import { SidebarProjectDropTargetService } from './sidebar-project-drop-target.service';
import { SidebarProjectDropService } from './sidebar-project-drop.service';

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
  private readonly _dropTarget = inject(SidebarProjectDropTargetService);
  private readonly _projectDrop = inject(SidebarProjectDropService);

  ngAfterViewInit(): void {
    this._dropList.enterPredicate = (drag) => {
      const data = drag.data as TaskWithSubTasks | undefined;
      return !!data && typeof data.id === 'string';
    };
    this._dropList.sortingDisabled = true;
    this._dropList.entered.subscribe(() =>
      this._dropTarget.enter(this.projectTaskDrop()),
    );
    this._dropList.exited.subscribe(() => this._dropTarget.leave(this.projectTaskDrop()));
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
    this._projectDrop.handleProjectDrop({
      source: 'cdk',
      projectId: this.projectTaskDrop() || null,
      task: event.item.data ?? null,
    });
  }
}
