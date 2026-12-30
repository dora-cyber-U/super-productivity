const SKIP_SELECTOR =
  '.cdk-drag-preview, .cdk-drag-placeholder, .mat-mdc-tooltip-panel, .task-drag-icon-preview';

/**
 * Shared sidebar hit-test: the whole project row (icon, name, padding, count)
 * is the drop target. Drag previews and tooltips are ignored so a slow
 * touchpad drop on the name text still resolves the project.
 */
export const projectIdFromPoint = (x: number, y: number): string | null => {
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (el.closest(SKIP_SELECTOR)) {
      continue;
    }
    const host =
      el.closest<HTMLElement>('[data-project-id]') ??
      el.closest('.project-task-drop')?.querySelector<HTMLElement>('[data-project-id]');
    const projectId = host?.getAttribute('data-project-id');
    if (projectId) {
      return projectId;
    }
  }
  return null;
};

export const tagIdFromPoint = (x: number, y: number): string | null => {
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (el.closest(SKIP_SELECTOR)) {
      continue;
    }
    const tagId = el.closest('[data-tag-id]')?.getAttribute('data-tag-id');
    if (tagId) {
      return tagId;
    }
  }
  return null;
};
