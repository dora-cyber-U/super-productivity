/** Default height of the desktop task body window, in px. */
export const TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX = 240;

/** Smallest usable height while the window is expanded. */
export const TASK_BODY_WINDOW_MIN_HEIGHT_PX = 140;

/** Header-only height when the window is collapsed. */
export const TASK_BODY_WINDOW_COLLAPSED_HEIGHT_PX = 44;

/** Keep at least this much of the task list + calendar visible above. */
export const TASK_BODY_WINDOW_MIN_REMAINING_PX = 180;

export const clampTaskBodyWindowHeight = (
  heightPx: number,
  viewportHeightPx: number,
): number => {
  const max = Math.max(
    TASK_BODY_WINDOW_MIN_HEIGHT_PX,
    viewportHeightPx - TASK_BODY_WINDOW_MIN_REMAINING_PX,
  );
  if (!Number.isFinite(heightPx)) {
    return TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX;
  }
  return Math.min(max, Math.max(TASK_BODY_WINDOW_MIN_HEIGHT_PX, Math.round(heightPx)));
};
