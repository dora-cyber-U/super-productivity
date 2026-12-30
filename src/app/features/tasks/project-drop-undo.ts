import { Injector } from '@angular/core';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { SnackService } from '../../core/snack/snack.service';
import { T } from '../../t.const';
import { ProjectService } from '../project/project.service';
import { TaskRepeatCfgService } from '../task-repeat-cfg/task-repeat-cfg.service';
import { selectTaskRepeatCfgByIdAllowUndefined } from '../task-repeat-cfg/store/task-repeat-cfg.selectors';
import { TaskRepeatCfg } from '../task-repeat-cfg/task-repeat-cfg.model';
import { selectTaskEntities } from './store/task.selectors';
import { TaskService } from './task.service';
import { TaskWithSubTasks } from './task.model';
import { DropStayService } from './drop-stay.service';

export const liveTaskProjectId = (
  injector: Injector,
  taskId: string,
): string | undefined => {
  let projectId: string | undefined;
  injector
    .get(Store)
    .select(selectTaskEntities)
    .subscribe((entities) => {
      projectId = entities[taskId]?.projectId;
    })
    .unsubscribe();
  return projectId;
};

const liveRepeatCfg = (
  injector: Injector,
  repeatCfgId: string,
): TaskRepeatCfg | undefined => {
  let cfg: TaskRepeatCfg | undefined;
  injector
    .get(Store)
    .select(selectTaskRepeatCfgByIdAllowUndefined, { id: repeatCfgId })
    .subscribe((value) => {
      cfg = value;
    })
    .unsubscribe();
  return cfg;
};

const projectTitle = async (injector: Injector, projectId: string): Promise<string> => {
  const project = await firstValueFrom(
    injector.get(ProjectService).getByIdOnce$(projectId),
  );
  return project?.title ?? '';
};

/**
 * Drop a task on a sidebar project.
 *
 * A normal task writes one `moveToOtherProject` op. A recurring instance also
 * updates `TaskRepeatCfg.projectId` so later copies land in the same project
 * (two ops). There is no "only this / this and following" dialog during drag.
 * Undo restores both the instance and the repeat config.
 */
export const applyTaskProjectDrop = (
  injector: Injector,
  task: TaskWithSubTasks,
  toProjectId: string,
): boolean => {
  const fromProjectId = liveTaskProjectId(injector, task.id) ?? task.projectId;
  if (!fromProjectId || !toProjectId || fromProjectId === toProjectId) {
    return false;
  }

  const tasks = injector.get(TaskService);
  // Спочатку лишаємо рядок у поточному списку, потім міняємо проєкт.
  // Інакше «Вхідні» прибирає рядок, а CDK ще тримає його вузол.
  injector.get(DropStayService).remember([task.id], `project:${toProjectId}`);
  tasks.moveToProject(task, toProjectId);

  let repeatUndo: { cfgId: string; fromProjectId: string | null } | null = null;
  if (task.repeatCfgId) {
    const cfg = liveRepeatCfg(injector, task.repeatCfgId);
    if (cfg && cfg.projectId !== toProjectId) {
      injector
        .get(TaskRepeatCfgService)
        .updateTaskRepeatCfg(cfg.id, { projectId: toProjectId });
      repeatUndo = { cfgId: cfg.id, fromProjectId: cfg.projectId };
    }
  }

  offerProjectMoveUndo(injector, task, fromProjectId, toProjectId, repeatUndo);
  return true;
};

/** Toast after a project drop. «Повернути» restores the previous project. */
export const offerProjectMoveUndo = (
  injector: Injector,
  task: TaskWithSubTasks,
  fromProjectId: string,
  toProjectId: string,
  repeatUndo: { cfgId: string; fromProjectId: string | null } | null = null,
): void => {
  if (!fromProjectId || fromProjectId === toProjectId) {
    return;
  }
  const tasks = injector.get(TaskService);
  const snack = injector.get(SnackService);
  const isRepeat = !!repeatUndo || !!task.repeatCfgId;
  void projectTitle(injector, toProjectId).then((title) => {
    snack.open({
      msg: isRepeat
        ? T.F.TASK.S.PROJECT_ADDED_TO_REPEAT
        : T.F.TASK.S.PROJECT_ADDED_TO_TASK,
      translateParams: {
        taskTitle: task.title,
        projectTitle: title,
      },
      actionStr: T.F.TASK.S.RESTORE_MOVE,
      actionFn: () => {
        tasks.moveToProject({ ...task, projectId: toProjectId }, fromProjectId);
        if (repeatUndo) {
          injector.get(TaskRepeatCfgService).updateTaskRepeatCfg(repeatUndo.cfgId, {
            projectId: repeatUndo.fromProjectId,
          });
        }
      },
    });
  });
};
