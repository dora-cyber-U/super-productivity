import { Injectable, signal } from '@angular/core';

export const TASK_NEST_HOLD_MS = 550;
const NEST_ZONE_RATIO = 0.28;

@Injectable({ providedIn: 'root' })
export class TaskNestDropService {
  readonly targetId = signal<string | null>(null);
  readonly isNesting = signal(false);

  private _holdTimer: ReturnType<typeof setTimeout> | null = null;
  private _hoverId: string | null = null;
  private _draggedIds: readonly string[] = [];

  start(draggedIds: readonly string[]): void {
    this.clear();
    this._draggedIds = draggedIds;
  }

  trackPointer(clientX: number, clientY: number): void {
    const hit = this._hitTask(clientX, clientY);
    if (!hit || this._draggedIds.includes(hit.id)) {
      this._clearHold();
      this._hoverId = null;
      this.targetId.set(null);
      this.isNesting.set(false);
      return;
    }
    if (hit.inNestZone) {
      this._clearHold();
      this._hoverId = hit.id;
      this.targetId.set(hit.id);
      this.isNesting.set(true);
      return;
    }
    if (this._hoverId !== hit.id) {
      this._clearHold();
      this._hoverId = hit.id;
      this.targetId.set(null);
      this.isNesting.set(false);
      this._holdTimer = setTimeout(() => {
        if (this._hoverId === hit.id) {
          this.targetId.set(hit.id);
          this.isNesting.set(true);
        }
      }, TASK_NEST_HOLD_MS);
    }
  }

  consumeTarget(): string | null {
    const id = this.isNesting() ? this.targetId() : null;
    this.clear();
    return id;
  }

  clear(): void {
    this._clearHold();
    this._hoverId = null;
    this._draggedIds = [];
    this.targetId.set(null);
    this.isNesting.set(false);
  }

  private _clearHold(): void {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
  }

  private _hitTask(x: number, y: number): { id: string; inNestZone: boolean } | null {
    const el = document.elementFromPoint(x, y);
    const taskEl = el?.closest<HTMLElement>('task[data-task-id]');
    const id = taskEl?.dataset['taskId'];
    if (!taskEl || !id) {
      return null;
    }
    const rect = taskEl.getBoundingClientRect();
    const relativeY = (y - rect.top) / Math.max(rect.height, 1);
    const inNestZone = relativeY >= NEST_ZONE_RATIO && relativeY <= 1 - NEST_ZONE_RATIO;
    return { id, inNestZone };
  }
}
