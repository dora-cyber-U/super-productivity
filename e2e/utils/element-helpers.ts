import type { Locator, Page } from '@playwright/test';

/**
 * Safely checks if an element is visible, returning false on any error.
 * Use this instead of `.isVisible().catch(() => false)` pattern.
 *
 * @param locator - Playwright locator to check
 * @param timeout - Optional timeout in ms (default uses Playwright's default)
 * @returns Promise<boolean> - true if visible, false otherwise
 */
export const safeIsVisible = async (
  locator: Locator,
  timeout?: number,
): Promise<boolean> => {
  try {
    return await locator.isVisible({ timeout });
  } catch {
    return false;
  }
};

/**
 * Ensures the global add task bar is open and returns the input locator.
 * The work-view header no longer shows the old add button, so the bar is
 * opened with the add-task shortcut when it is closed.
 *
 * @param page - Playwright page object
 * @returns Promise<Locator> - The add task input locator, ready for interaction
 */
export const ensureGlobalAddTaskBarOpen = async (page: Page): Promise<Locator> => {
  const ADD_TASK_INPUT = 'add-task-bar.global .main-input';
  const addTaskInput = page.locator(ADD_TASK_INPUT).first();
  const isVisible = await addTaskInput.isVisible().catch(() => false);

  if (!isVisible) {
    // Shift+A is captured by type-anywhere in the table UI.
    await page.evaluate(() => {
      (
        window as unknown as { __e2eTestHelpers: { showAddTaskBar: () => void } }
      ).__e2eTestHelpers.showAddTaskBar();
    });
  }

  await addTaskInput.waitFor({ state: 'visible', timeout: 10000 });
  return addTaskInput;
};

/**
 * The calendar header's "next month" arrow inside a scope (usually a dialog).
 *
 * Do not reach for this by role: the datetime picker's quick-access row has its
 * own "Next month" shortcut, so `getByRole('button', { name: /next month/i })`
 * matches two elements and fails on strict mode.
 *
 * @param scope - Locator to search within, e.g. the schedule dialog
 * @returns Locator - The calendar's next-month navigation button
 */
export const calendarNextMonthBtn = (scope: Locator): Locator =>
  scope.locator('.mat-calendar-next-button');
