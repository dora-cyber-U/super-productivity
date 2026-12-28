import { DOCUMENT } from '@angular/common';
import { Directive, inject, input } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TaskMultiSelectService } from '../tasks/task-multi-select.service';
import { TaskService } from '../tasks/task.service';
import { QuickAddDraftService } from './quick-add-draft.service';
import { isEmptySurfaceClick } from './is-empty-surface-click';
import { isTypeAnywhereKey } from './is-type-anywhere-key';

/**
 * Робить контейнер «поверхнею» швидкого додавання в списку `quickAddSurface`:
 * - одинарний клік по порожньому місцю «озброює» рядок: поле вже у фокусі,
 *   але з'являється лише з першим надрукованим символом;
 * - подвійний клік одразу відкриває рядок з курсором;
 * - на сенсорному екрані одразу відкриває один тап (без видимого поля
 *   не з'явиться клавіатура);
 * - друк без кліку (LeaderTask): початок набору будь-якого друкованого символу
 *   відкриває рядок із цим символом на тому самому рівні вкладеності, що й виділена задача.
 *
 * Директива лише розпізнає жест; стан і створення задач — у QuickAddDraftService.
 */
@Directive({
  selector: '[quickAddSurface]',
  /* eslint-disable @typescript-eslint/naming-convention */
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(click)': 'onClick($event)',
    '(dblclick)': 'onDblClick($event)',
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
  /* eslint-enable @typescript-eslint/naming-convention */
})
export class QuickAddSurfaceDirective {
  private readonly _draft = inject(QuickAddDraftService);
  private readonly _multiSelect = inject(TaskMultiSelectService);
  private readonly _taskService = inject(TaskService, { optional: true });
  private readonly _matDialog = inject(MatDialog);
  private readonly _document = inject(DOCUMENT);

  /** Ключ списку, у якому відкривається рядок. */
  readonly quickAddSurface = input<string>('UNDONE');

  private _downX = 0;
  private _downY = 0;
  private _pointerType = '';

  onPointerDown(ev: PointerEvent): void {
    this._downX = ev.clientX;
    this._downY = ev.clientY;
    this._pointerType = ev.pointerType;
  }

  onClick(ev: MouseEvent): void {
    if (!this._isEmptyClick(ev, true)) {
      return;
    }
    if (this._pointerType === 'touch') {
      this._open();
    } else if (this._draft.hasRow(this.quickAddSurface())) {
      this._draft.arm(this.quickAddSurface());
    }
  }

  onDblClick(ev: MouseEvent): void {
    if (this._pointerType === 'touch' || !this._isEmptyClick(ev, false)) {
      return;
    }
    // Подвійний клік міг виділити слово поруч — прибираємо, щоб не заважало
    this._document.getSelection()?.removeAllRanges();
    this._open();
  }

  onDocumentKeydown(ev: KeyboardEvent): void {
    const listKey = this.quickAddSurface();
    const state = this._draft.state();
    if (!this._draft.hasRow(listKey)) {
      return;
    }
    // Якщо рядок щойно відкрився через друк без кліку, але <input> ще не встиг
    // змонтуватись і взяти фокус — підхоплюємо наступні символи в чернетку
    if (state === 'editing') {
      const active = this._document.activeElement;
      const isInputFocused =
        active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
      if (
        !isInputFocused &&
        !ev.ctrlKey &&
        !ev.metaKey &&
        !ev.altKey &&
        !ev.isComposing &&
        ev.key.length === 1
      ) {
        ev.preventDefault();
        ev.stopPropagation();
        this._draft.appendPendingChar(ev.key);
      }
      return;
    }
    if (state !== 'idle') {
      return;
    }
    const allowed = isTypeAnywhereKey(ev, {
      hasOpenDialog: this._matDialog.openDialogs.length > 0,
      isMultiSelectActive: this._multiSelect.isActive(),
      isDragging: !!this._document.querySelector('.cdk-drag-preview'),
      hasOpenMenu: !!this._document.querySelector('.mat-mdc-menu-panel'),
    });
    if (!allowed) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    const selectedTaskId = this._resolveSelectedTaskId();
    this._draft.openTypeAnywhere(listKey, ev.key, selectedTaskId);
  }

  private _resolveSelectedTaskId(): string | null {
    const fromStore = this._taskService?.selectedTaskId() ?? null;
    if (fromStore) {
      return fromStore;
    }
    const activeEl = this._document.activeElement;
    if (activeEl instanceof Element) {
      const taskHost = activeEl.closest('[data-task-id]');
      const id = taskHost?.getAttribute('data-task-id');
      if (id) {
        return id;
      }
    }
    return null;
  }

  private _open(): void {
    const listKey = this.quickAddSurface();
    // Рядка може не бути (напр. у режимі секцій/груп) — тоді нічого не робимо
    if (this._draft.hasRow(listKey)) {
      this._draft.open(listKey);
    }
  }

  private _isEmptyClick(ev: MouseEvent, isCheckSelection: boolean): boolean {
    return isEmptySurfaceClick(ev, {
      movedPx: Math.hypot(ev.clientX - this._downX, ev.clientY - this._downY),
      isMultiSelectActive: this._multiSelect.isActive(),
      hasOpenDialog: this._matDialog.openDialogs.length > 0,
      isDragging: !!this._document.querySelector('.cdk-drag-preview'),
      isCheckSelection,
    });
  }
}
