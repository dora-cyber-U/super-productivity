import { Injectable, signal } from '@angular/core';
import { LS } from '../../../core/persistence/storage-keys.const';
import { Log } from '../../../core/log';
import { readNumberLSBounded } from '../../../util/ls-util';
import {
  TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX,
  TASK_BODY_WINDOW_MIN_HEIGHT_PX,
  clampTaskBodyWindowHeight,
} from './task-body-window.const';

const readLsHeight = (): number => {
  try {
    const saved = readNumberLSBounded(
      LS.TASK_BODY_WINDOW_HEIGHT,
      TASK_BODY_WINDOW_MIN_HEIGHT_PX,
      typeof window !== 'undefined' ? window.innerHeight : 2000,
    );
    return saved ?? TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX;
  } catch (error) {
    Log.warn('Failed to read task body window height:', error);
    return TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX;
  }
};

const readLsCollapsed = (): boolean => {
  try {
    return localStorage.getItem(LS.TASK_BODY_WINDOW_COLLAPSED) === 'true';
  } catch (error) {
    Log.warn('Failed to read task body window collapsed state:', error);
    return false;
  }
};

/**
 * Device-local layout of the desktop task body window.
 * Height and collapsed state stay out of the op-log and sync.
 */
@Injectable({ providedIn: 'root' })
export class TaskBodyWindowStateService {
  private readonly _heightPx = signal(readLsHeight());
  private readonly _isCollapsed = signal(readLsCollapsed());

  readonly heightPx = this._heightPx.asReadonly();
  readonly isCollapsed = this._isCollapsed.asReadonly();

  setHeight(heightPx: number): void {
    const viewport = typeof window !== 'undefined' ? window.innerHeight : 2000;
    const next = clampTaskBodyWindowHeight(heightPx, viewport);
    this._heightPx.set(next);
    this._write(LS.TASK_BODY_WINDOW_HEIGHT, String(next));
  }

  setCollapsed(isCollapsed: boolean): void {
    this._isCollapsed.set(isCollapsed);
    this._write(LS.TASK_BODY_WINDOW_COLLAPSED, isCollapsed ? 'true' : 'false');
  }

  toggleCollapsed(): void {
    this.setCollapsed(!this._isCollapsed());
  }

  private _write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      Log.warn('Failed to persist task body window layout:', error);
    }
  }
}
