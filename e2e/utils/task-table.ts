import { expect, type Locator, type Page } from '@playwright/test';

/** Done control: legacy checkbox, or the LeaderTask status square. */
export const TASK_DONE_CONTROL = 'done-toggle, task-status-square .status-square';

/** Drag source: legacy done-toggle handle, or the table row itself. */
export const TASK_DRAG_HANDLE = 'done-toggle, .first-line';

export const BODY_WINDOW = 'task-body-window.is-open';
export const NOTES_EDITOR = 'task-body-window.is-open textarea.notes-editor';
export const BODY_WINDOW_TITLE = 'task-body-window.is-open .task-title';

export const taskDragHandle = (task: Locator): Locator =>
  task.locator(TASK_DRAG_HANDLE).first();

export const notesEditor = (page: Page): Locator => page.locator(NOTES_EDITOR).first();

/**
 * Marks a task done. Table rows open a status menu from the square; the
 * keyboard `d` shortcut is the reliable path once the row is focused.
 */
export const markTaskDone = async (task: Locator): Promise<void> => {
  await task.waitFor({ state: 'visible' });
  const page = task.page();
  const taskId = await task.getAttribute('data-task-id');
  const pinned = taskId ? page.locator(`task[data-task-id="${taskId}"]`) : task;
  const legacyToggle = pinned.locator('done-toggle');
  if ((await legacyToggle.count()) > 0) {
    await pinned.hover();
    await legacyToggle.first().click();
  } else {
    await pinned
      .locator('.first-line')
      .first()
      .locator('task-status-square .status-square')
      .click();
    await page
      .locator('.lt-status-menu button')
      .filter({ hasText: /^(Done|Завершено)$/ })
      .click();
  }
  await expect(pinned.and(page.locator('task.isDone')).first()).toBeVisible({
    timeout: 10000,
  });
};

export const markTaskUndone = async (task: Locator): Promise<void> => {
  await task.waitFor({ state: 'visible' });
  const legacyToggle = task.locator('done-toggle');
  if ((await legacyToggle.count()) > 0) {
    await task.hover();
    await legacyToggle.first().click();
  } else {
    await task.focus();
    await task.press('d');
  }
  await expect(task).not.toHaveClass(/isDone/, { timeout: 10000 });
};

/** Opens the legacy global add-task bar. Shift+A is captured by type-anywhere. */
export const openLegacyAddTaskBar = async (page: Page): Promise<Locator> => {
  const input = page.locator('add-task-bar.global .main-input').first();
  if (!(await input.isVisible().catch(() => false))) {
    await page.evaluate(() => {
      (
        window as unknown as { __e2eTestHelpers: { showAddTaskBar: () => void } }
      ).__e2eTestHelpers.showAddTaskBar();
    });
  }
  await input.waitFor({ state: 'visible', timeout: 10000 });
  return input;
};

export const fillNotes = async (page: Page, text: string): Promise<void> => {
  const editor = notesEditor(page);
  await editor.waitFor({ state: 'visible' });
  await editor.click();
  await editor.fill(text);
  await editor.blur();
};
