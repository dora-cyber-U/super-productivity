import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnChanges,
  OnInit,
  inject,
  Input,
  viewChild,
} from '@angular/core';
import { WorkContextType } from '../../features/work-context/work-context.model';
import { T } from 'src/app/t.const';
import { TODAY_TAG } from '../../features/tag/tag.const';
import { DialogConfirmComponent } from '../../ui/dialog-confirm/dialog-confirm.component';
import { MatDialog } from '@angular/material/dialog';
import { TagService } from '../../features/tag/tag.service';
import { first, map } from 'rxjs/operators';
import { WorkContextService } from '../../features/work-context/work-context.service';
import { Router, RouterLink, RouterModule } from '@angular/router';

import {
  ProjectCompletionInfo,
  ProjectService,
} from '../../features/project/project.service';
import { SectionService } from '../../features/section/section.service';
import { DialogPromptComponent } from '../../ui/dialog-prompt/dialog-prompt.component';
import { MatMenu, MatMenuContent, MatMenuItem } from '@angular/material/menu';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { INBOX_PROJECT } from '../../features/project/project.const';
import { SnackService } from '../../core/snack/snack.service';
import { WorkContextMarkdownService } from '../../features/work-context/work-context-markdown.service';
import { ShareService, ShareSupport } from '../../core/share/share.service';
import { Store } from '@ngrx/store';
import { TaskSharedActions } from '../../root-store/meta/task-shared.actions';
import { TaskWithSubTasks } from '../../features/tasks/task.model';
import { firstValueFrom, Observable, of } from 'rxjs';
import { AsyncPipe } from '@angular/common';
import { openWorkContextSettingsDialog } from '../../features/work-context/dialog-work-context-settings/open-work-context-settings-dialog';
import { Log } from '../../core/log';
import { PlainspaceShareService } from '../../features/issue/providers/plainspace/plainspace-share.service';
import { selectIsProjectSharedOnPlainspace } from '../../features/issue/store/issue-provider.selectors';
import { DIALOG_AUTO_FOCUS_TYPING } from '../../util/dialog-auto-focus';

@Component({
  selector: 'work-context-menu',
  templateUrl: './work-context-menu.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterModule,
    MatMenu,
    MatMenuContent,
    MatMenuItem,
    TranslatePipe,
    MatIcon,
    AsyncPipe,
  ],
  // Renders only a <mat-menu>, which draws into the overlay: the host must not
  // take part in layout (e.g. take a flex gap).
  styles: [':host { display: contents; }'],
  standalone: true,
})
export class WorkContextMenuComponent implements OnInit, OnChanges {
  private _matDialog = inject(MatDialog);
  private _tagService = inject(TagService);
  private _projectService = inject(ProjectService);
  private _sectionService = inject(SectionService);
  private _workContextService = inject(WorkContextService);
  private _router = inject(Router);
  private _snackService = inject(SnackService);
  private _markdownService = inject(WorkContextMarkdownService);
  private _shareService = inject(ShareService);
  private _cd = inject(ChangeDetectorRef);
  private _store = inject(Store);
  private _plainspaceShareService = inject(PlainspaceShareService);
  private _translate = inject(TranslateService);

  /** For a trigger: `[matMenuTriggerFor]="workContextMenu.menu()"`. */
  readonly menu = viewChild.required(MatMenu);

  // TODO: Skipped for migration because:
  //  This input is used in a control flow expression (e.g. `@if` or `*ngIf`)
  //  and migrating would break narrowing currently.
  @Input() contextId!: string;
  T: typeof T = T;
  TODAY_TAG_ID: string = TODAY_TAG.id as string;
  isForProject: boolean = true;
  isArchived$: Observable<boolean> = of(false);
  isDone$: Observable<boolean> = of(false);
  isSharedOnPlainspace$: Observable<boolean> = of(false);
  inviteUrl$: Observable<string | null> = of(null);
  base: string = 'project';
  shareSupport: ShareSupport = 'none';

  // TODO: Skipped for migration because:
  //  Accessor inputs cannot be migrated as they are too complex.
  @Input('contextType') set contextTypeSet(v: WorkContextType) {
    this.isForProject = v === WorkContextType.PROJECT;
    this.base = this.isForProject ? 'project' : 'tag';
  }

  // The menu's items are created each time it opens, but this component lives
  // as long as its trigger (e.g. the title bar across context switches), so its
  // state has to follow the inputs. The streams are cold: nothing subscribes
  // until the menu opens.
  ngOnChanges(): void {
    if (this.isForProject) {
      this.isArchived$ = this._projectService
        .getByIdLive$(this.contextId)
        .pipe(map((project) => !!project?.isArchived));
      this.isDone$ = this._projectService
        .getByIdLive$(this.contextId)
        .pipe(map((project) => !!project?.isDone));
      this.isSharedOnPlainspace$ = this._store.select(
        selectIsProjectSharedOnPlainspace(this.contextId),
      );
      this.inviteUrl$ = this._plainspaceShareService.inviteUrl$(this.contextId);
    } else {
      this.isArchived$ = of(false);
      this.isDone$ = of(false);
      this.isSharedOnPlainspace$ = of(false);
      this.inviteUrl$ = of(null);
    }
  }

  async ngOnInit(): Promise<void> {
    const support = await this._shareService.getShareSupport();
    this._setShareSupport(support);
  }

  async deleteTag(): Promise<void> {
    const tag = await this._tagService
      .getTagById$(this.contextId)
      .pipe(first())
      .toPromise();
    const isConfirmed = await this._matDialog
      .open(DialogConfirmComponent, {
        restoreFocus: true,
        data: {
          message: T.F.TAG.D_DELETE.CONFIRM_MSG,
          translateParams: { tagName: tag.title },
        },
      })
      .afterClosed()
      .toPromise();

    if (isConfirmed) {
      const activeId = this._workContextService.activeWorkContextId;
      if (activeId === this.contextId) {
        await this._router.navigateByUrl('/');
      }
      this._tagService.removeTag(this.contextId);
    }
  }

  async deleteProject(): Promise<void> {
    const project = await this._projectService.getByIdOnce$(this.contextId).toPromise();
    if (!project) {
      return;
    }
    const isConfirmed = await this._matDialog
      .open(DialogConfirmComponent, {
        restoreFocus: true,
        data: {
          message: T.F.PROJECT.D_DELETE.MSG,
          translateParams: { title: project.title },
        },
      })
      .afterClosed()
      .toPromise();

    if (isConfirmed) {
      const activeId = this._workContextService.activeWorkContextId;
      if (activeId === this.contextId) {
        await this._router.navigateByUrl('/');
      }
      this._projectService.remove(project);
    }
  }

  async rename(): Promise<void> {
    if (this.isForProject) {
      const project = await firstValueFrom(
        this._projectService.getByIdOnce$(this.contextId),
      );
      if (!project) {
        return;
      }
      const result = await firstValueFrom(
        this._matDialog
          .open(DialogPromptComponent, {
            autoFocus: DIALOG_AUTO_FOCUS_TYPING,
            restoreFocus: true,
            data: {
              txtValue: project.title,
              placeholder: T.F.PROJECT.D_RENAME.PLACEHOLDER,
            },
          })
          .afterClosed(),
      );

      const trimmed = (result as string | undefined)?.trim();
      if (!trimmed || trimmed === project.title) {
        return;
      }
      this._projectService.update(this.contextId, { title: trimmed });
      return;
    }

    const tag = await firstValueFrom(this._tagService.getTagById$(this.contextId));
    if (!tag) {
      return;
    }
    const result = await firstValueFrom(
      this._matDialog
        .open(DialogPromptComponent, {
          autoFocus: DIALOG_AUTO_FOCUS_TYPING,
          restoreFocus: true,
          data: {
            txtValue: tag.title,
            placeholder: T.F.TAG.D_RENAME.PLACEHOLDER,
          },
        })
        .afterClosed(),
    );

    const trimmed = (result as string | undefined)?.trim();
    if (!trimmed || trimmed === tag.title) {
      return;
    }
    this._tagService.updateTag(this.contextId, { title: trimmed });
  }

  async completeProject(): Promise<void> {
    const project = await firstValueFrom(
      this._projectService.getByIdOnce$(this.contextId),
    );
    if (!project) {
      return;
    }

    const info = await this._getCompletionInfoOrNotify();
    if (!info) {
      return;
    }

    const unfinished = info.unfinishedTasks.length;
    const message =
      unfinished > 0
        ? `${this._translate.instant(T.F.PROJECT.FINISH.MSG, {
            count: info.allTasks.length,
          })}<br><span class="finish-unfinished">${this._translate.instant(
            T.F.PROJECT.FINISH.UNFINISHED,
            { count: unfinished },
          )}</span>`
        : T.F.PROJECT.FINISH.MSG;
    const isConfirm = await firstValueFrom(
      this._matDialog
        .open(DialogConfirmComponent, {
          data: {
            title: this._translate.instant(T.F.PROJECT.FINISH.TITLE, {
              title: project.title,
            }),
            message,
            translateParams: { count: info.allTasks.length },
            okTxt: T.F.PROJECT.FINISH.OK,
            cancelTxt: T.G.CANCEL,
            isFocusConfirm: false,
            isFocusCancel: true,
          },
        })
        .afterClosed(),
    );
    if (!isConfirm) {
      return;
    }

    const activeId = this._workContextService.activeWorkContextId;
    await this._projectService.finishAndArchive(this.contextId);
    if (activeId === this.contextId) {
      await this._router.navigateByUrl('/');
    }
    this._snackService.open({
      msg: T.F.PROJECT.FINISH.SNACK,
      translateParams: { title: project.title },
      actionStr: T.F.PROJECT.FINISH.RESTORE,
      config: { duration: 6000 },
      actionFn: () => {
        void this._projectService.restoreFinishedProject(this.contextId);
      },
    });
  }

  private async _getCompletionInfoOrNotify(): Promise<ProjectCompletionInfo | null> {
    try {
      return await this._projectService.getCompletionInfo(this.contextId);
    } catch (err) {
      Log.err(err);
      this._snackService.open({ type: 'ERROR', msg: T.F.PROJECT.COMPLETE.ERROR });
      return null;
    }
  }

  async restoreProject(): Promise<void> {
    const project = await firstValueFrom(
      this._projectService.getByIdOnce$(this.contextId),
    );
    if (!project) {
      return;
    }
    await this._projectService.restoreFinishedProject(this.contextId);
  }

  async shareProjectOnPlainspace(): Promise<void> {
    const project = await firstValueFrom(
      this._projectService.getByIdOnce$(this.contextId),
    );
    if (!project) {
      return;
    }
    // Self-contained: prompts for sign-in + space, and surfaces its own
    // success/failure snack. Never rejects, so no try/catch needed here.
    await this._plainspaceShareService.shareProjectOnPlainspace(
      project.id,
      project.title,
    );
  }

  copyPlainspaceInviteUrl(url: string): void {
    // Synchronous from the click (the URL was resolved when the menu opened);
    // surfaces its own copied/failed snack.
    void this._plainspaceShareService.copyInviteUrl(url);
  }

  async duplicateProject(): Promise<void> {
    try {
      await this._projectService.duplicateProject(this.contextId);
      this._snackService.open(T.GLOBAL_SNACK.DUPLICATE_PROJECT_SUCCESS);
    } catch (err) {
      this._snackService.open({
        msg: T.GLOBAL_SNACK.DUPLICATE_PROJECT_ERROR,
        type: 'ERROR',
      });
      Log.err(err);
    }
  }

  addSection(): void {
    this._matDialog
      .open(DialogPromptComponent, {
        autoFocus: DIALOG_AUTO_FOCUS_TYPING,
        // Omit `message` to match the Add Tag pattern — the dialog
        // collapses its outer padding when there's no message text
        // (`dialog-prompt.scss: mat-dialog-content.isNoMsg`).
        // Use a descriptive placeholder ("Add Section") rather than a
        // generic "Title" so screen readers and visual users get the
        // dialog's purpose without a separate title element.
        data: {
          placeholder: T.WW.ADD_SECTION_TITLE,
        },
      })
      // NOTE: do NOT pipe takeUntilDestroyed here. The item that opened the
      // dialog is gone once the menu closes, and this component can go too
      // while the dialog is open (e.g. its side-menu row is removed), which
      // would unsubscribe before afterClosed() emits.
      // MatDialog cleans up its own subscription when the dialog closes.
      .afterClosed()
      .subscribe((title: string) => {
        if (title?.trim()) {
          this._sectionService.addSection(
            title,
            this.contextId,
            this.isForProject ? WorkContextType.PROJECT : WorkContextType.TAG,
          );
        }
      });
  }

  protected readonly INBOX_PROJECT = INBOX_PROJECT;

  async shareTasksAsMarkdown(): Promise<void> {
    const { status, markdown, contextTitle } =
      await this._markdownService.getMarkdownForContext(
        this.contextId,
        this.isForProject,
      );

    if (status === 'empty' || !markdown) {
      this._snackService.open(T.GLOBAL_SNACK.NO_TASKS_TO_COPY);
      return;
    }

    const shareResult = await this._shareService.shareText({
      title: contextTitle ?? 'Super Productivity',
      text: markdown,
    });

    if (shareResult === 'shared') {
      if (this.shareSupport === 'none') {
        const support = await this._shareService.getShareSupport();
        this._setShareSupport(support);
      }
      return;
    }

    if (shareResult === 'cancelled') {
      return;
    }

    const didCopy = await this._markdownService.copyMarkdownText(markdown);
    if (didCopy) {
      if (shareResult === 'unavailable') {
        this._snackService.open(T.GLOBAL_SNACK.SHARE_UNAVAILABLE_FALLBACK);
        this._setShareSupport('none');
      } else if (shareResult === 'failed') {
        this._snackService.open(T.GLOBAL_SNACK.SHARE_FAILED_FALLBACK);
        this._setShareSupport('none');
      } else {
        this._snackService.open(T.GLOBAL_SNACK.COPY_TO_CLIPPBOARD);
      }
      return;
    }

    this._snackService.open({
      msg: T.GLOBAL_SNACK.SHARE_FAILED,
      type: 'ERROR',
    });
    this._setShareSupport('none');
  }

  async unplanAllTodayTasks(): Promise<void> {
    if (this.contextId !== this.TODAY_TAG_ID) {
      return;
    }

    const todayTasks = ((await this._workContextService.mainListTasks$
      .pipe(first())
      .toPromise()) || []) as TaskWithSubTasks[];
    const undoneTasks = todayTasks.filter((task) => !task.isDone);

    if (!undoneTasks.length) {
      this._snackService.open(T.GLOBAL_SNACK.NO_TASKS_TO_UNPLAN);
      return;
    }

    const scheduledTasks = undoneTasks.filter(
      (task) => !!task.dueDay || !!task.dueWithTime,
    );

    scheduledTasks.forEach((task) => {
      this._store.dispatch(
        TaskSharedActions.unscheduleTask({
          id: task.id,
          isSkipToast: true,
        }),
      );
    });

    const remainingIds = undoneTasks
      .filter((task) => !task.dueDay && !task.dueWithTime)
      .map((task) => task.id);

    if (remainingIds.length) {
      this._store.dispatch(
        TaskSharedActions.removeTasksFromTodayTag({ taskIds: remainingIds }),
      );
    }

    this._snackService.open(T.GLOBAL_SNACK.UNPLANNED_TODAY_TASKS);
  }

  async openSettings(): Promise<void> {
    try {
      const entity = this.isForProject
        ? await firstValueFrom(this._projectService.getByIdOnce$(this.contextId))
        : await firstValueFrom(
            this._tagService.getTagById$(this.contextId).pipe(first()),
          );
      if (!entity) {
        throw new Error(`Unable to find work context ${this.contextId}`);
      }

      await openWorkContextSettingsDialog(this._matDialog, {
        isProject: this.isForProject,
        entity,
      });
    } catch (err) {
      this._snackService.open({
        msg: T.GLOBAL_SNACK.OPEN_SETTINGS_ERROR,
        type: 'ERROR',
      });
      Log.err(err);
    }
  }

  private _setShareSupport(support: ShareSupport): void {
    this.shareSupport = support;
    this._cd.markForCheck();
  }
}
