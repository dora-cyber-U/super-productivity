import { Injectable, signal } from '@angular/core';
import { projectIdFromPoint } from './sidebar-project-hit-test';

/**
 * Drop-target highlight follows the shared hit-test / CDK enter, never CSS
 * :hover. A project with no highlight cannot receive the drop.
 */
@Injectable({ providedIn: 'root' })
export class SidebarProjectDropTargetService {
  private readonly _activeProjectId = signal<string | null>(null);
  readonly activeProjectId = this._activeProjectId.asReadonly();
  private _listening = false;

  private readonly _onPointerMove = (event: PointerEvent): void => {
    this._activeProjectId.set(projectIdFromPoint(event.clientX, event.clientY));
  };

  start(): void {
    if (this._listening) {
      return;
    }
    this._listening = true;
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
  }

  stop(): void {
    this._activeProjectId.set(null);
    if (!this._listening) {
      return;
    }
    this._listening = false;
    window.removeEventListener('pointermove', this._onPointerMove);
  }

  enter(projectId: string): void {
    if (projectId) {
      this._activeProjectId.set(projectId);
    }
  }

  leave(projectId: string): void {
    if (this._activeProjectId() === projectId) {
      this._activeProjectId.set(null);
    }
  }

  /** Re-read the pointer so a drop uses the same row the highlight would. */
  syncFromPoint(x: number, y: number): string | null {
    const projectId = projectIdFromPoint(x, y);
    this._activeProjectId.set(projectId);
    return projectId;
  }
}
