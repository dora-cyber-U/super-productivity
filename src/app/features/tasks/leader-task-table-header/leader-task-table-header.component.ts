import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { T } from '../../../t.const';
import { ProjectService } from '../../project/project.service';
import { TagService } from '../../tag/tag.service';
import { WorkContextService } from '../../work-context/work-context.service';
import { QuickAddDraftService } from '../../quick-add/quick-add-draft.service';
import { LeaderTaskTableService } from '../leader-task-table.service';
import { LayoutService } from '../../../core-ui/layout/layout.service';
import { GlobalConfigService } from '../../config/global-config.service';
import { LeaderTaskDayViewService } from '../leader-task-day-view.service';
import { TaskMultiSelectService } from '../task-multi-select.service';
import { WorkContextMenuComponent } from '../../../core-ui/work-context-menu/work-context-menu.component';
import { PlayButtonComponent } from '../../../core-ui/main-header/play-button/play-button.component';
import { TaskService } from '../task.service';
import { map } from 'rxjs/operators';
import { WorkContextType } from '../../work-context/work-context.model';
import { INBOX_PROJECT } from '../../project/project.const';
import {
  LeaderTaskCompletionFilter,
  LeaderTaskDateFilter,
} from '../util/leader-task-table.util';

/**
 * Три компактні шапки таблиці LeaderTask:
 * назва виду + Додати, панель фільтрів, заголовки колонок із пошуком і сортуванням.
 */
@Component({
  selector: 'leader-task-table-header',
  templateUrl: './leader-task-table-header.component.html',
  styleUrl: './leader-task-table-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIcon,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatTooltip,
    TranslatePipe,
    WorkContextMenuComponent,
    PlayButtonComponent,
  ],
})
export class LeaderTaskTableHeaderComponent {
  readonly table = inject(LeaderTaskTableService);
  private readonly _workContext = inject(WorkContextService);
  private readonly _projects = inject(ProjectService);
  private readonly _tags = inject(TagService);
  private readonly _quickAdd = inject(QuickAddDraftService);
  readonly layout = inject(LayoutService);
  private readonly _config = inject(GlobalConfigService);
  private readonly _dayView = inject(LeaderTaskDayViewService);
  private readonly _multiSelect = inject(TaskMultiSelectService);
  private readonly _tasks = inject(TaskService);

  readonly currentTaskId = this._tasks.currentTaskId;
  readonly isTimeTrackingEnabled = computed(
    () => this._config.appFeatures().isTimeTrackingEnabled,
  );
  readonly hasTrackableTasks = toSignal(
    this._workContext.undoneTasks$.pipe(map((tasks) => tasks.length > 0)),
    { initialValue: true },
  );

  readonly allVisibleSelected = computed(() => {
    // Спочатку читаємо selectedIds, щоб computed завжди залежав від виділення.
    const selected = this._multiSelect.selectedIds();
    const ids = this._visibleTaskIds();
    return ids.length > 0 && ids.every((id) => selected.has(id));
  });

  readonly T = T;
  readonly isProjectNotesEnabled = (): boolean =>
    this._config.appFeatures().isProjectNotesEnabled;
  readonly isSchedulePanelEnabled = (): boolean =>
    this._config.appFeatures().isSchedulerEnabled;
  private readonly _contextTitle = toSignal(this._workContext.activeWorkContextTitle$, {
    initialValue: '',
  });
  readonly WorkContextType = WorkContextType;
  private readonly _activeContext = toSignal(
    this._workContext.activeWorkContextTypeAndId$,
    { initialValue: { activeId: '', activeType: WorkContextType.PROJECT } },
  );
  readonly projectMenuId = computed(() => {
    const ctx = this._activeContext();
    return ctx.activeType === WorkContextType.PROJECT ? ctx.activeId : '';
  });
  readonly showProjectMenu = computed(() => {
    const id = this.projectMenuId();
    return !!id && id !== INBOX_PROJECT.id;
  });
  readonly viewTitle = computed(() => {
    const day = this._dayView.selectedDay();
    if (!day) {
      return this._contextTitle();
    }
    const [year, month, date] = day.split('-');
    return `${date}.${month}.${year}`;
  });
  readonly projects = this._projects.list;
  readonly tags = this._tags.tags;
  private readonly _titleSearchEl =
    viewChild<ElementRef<HTMLInputElement>>('titleSearchEl');

  constructor() {
    afterRenderEffect(() => {
      if (this.table.isTitleSearchOpen()) {
        this._titleSearchEl()?.nativeElement.focus();
      }
    });
  }

  openQuickAdd(): void {
    if (this._quickAdd.hasRow('UNDONE')) {
      this._quickAdd.open('UNDONE');
    }
  }

  setCompletion(value: LeaderTaskCompletionFilter): void {
    this.table.setCompletion(value);
  }

  setDate(value: LeaderTaskDateFilter): void {
    this.table.setDate(value);
  }

  toggleSelectAll(): void {
    const ids = this._visibleTaskIds();
    if (this.allVisibleSelected()) {
      this._multiSelect.clear();
      return;
    }
    this._multiSelect.selectVisible(ids);
  }

  /** Видимі рядки поточної таблиці, включно з розгорнутими підзадачами. */
  private _visibleTaskIds(): string[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(
        'work-view task[data-task-id], .task-list-inner task[data-task-id]',
      ),
    )
      .map((el) => el.getAttribute('data-task-id'))
      .filter((id): id is string => !!id);
  }

  onTitleSearchInput(ev: Event): void {
    const target = ev.target;
    if (target instanceof HTMLInputElement) {
      this.table.setTitleQuery(target.value);
    }
  }
}
