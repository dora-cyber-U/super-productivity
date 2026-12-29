import { expect, type Locator, type Page } from '@playwright/test';
import { safeIsVisible } from '../utils/element-helpers';

export abstract class BasePage {
  protected page: Page;
  readonly routerWrapper: Locator;
  protected backdrop: Locator;
  protected testPrefix: string;

  constructor(page: Page, testPrefix: string = '') {
    this.page = page;
    this.routerWrapper = page.locator('.route-wrapper');
    this.backdrop = page.locator('.backdrop');
    this.testPrefix = testPrefix;
  }

  /** Hide the reminder countdown banner so it cannot close the quick-add row. */
  protected async hideReminderCountdownBanner(): Promise<void> {
    const hideBtn = this.page
      .locator('banner')
      .getByRole('button', { name: /^(Hide|Приховати)$/i });
    if (await hideBtn.isVisible().catch(() => false)) {
      await hideBtn.click();
      await hideBtn.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
    }
  }

  /**
   * Apply the test prefix to a value for test isolation.
   * Returns the original value if already prefixed or no prefix is set.
   * @param value - The value to prefix (task name, project name, etc.)
   * @returns The prefixed value
   */
  protected applyPrefix(value: string): string {
    if (!this.testPrefix || value.startsWith(this.testPrefix)) {
      return value;
    }
    return `${this.testPrefix}-${value}`;
  }

  /**
   * Ensures all overlay backdrops and dialogs are removed from the DOM before proceeding.
   * This is critical before interacting with elements that might be blocked by overlays.
   * Uses Escape key to dismiss overlays if they don't close naturally.
   */
  async ensureOverlaysClosed(): Promise<void> {
    const backdrop = this.page.locator('.cdk-overlay-backdrop');
    const dialogContainer = this.page.locator('mat-dialog-container');
    const menuPanel = this.page.locator('.mat-mdc-menu-panel');

    // Check if any overlays, dialogs, or menus are present
    const backdropCount = await backdrop.count();
    const dialogCount = await dialogContainer.count();
    const menuCount = await menuPanel.count();

    if (backdropCount === 0 && dialogCount === 0 && menuCount === 0) {
      return; // No overlays, dialogs, or menus - nothing to do
    }

    // Orphaned backdrops (no dialog, no menu) - Escape won't help, just wait for Material cleanup
    if (backdropCount > 0 && dialogCount === 0 && menuCount === 0) {
      console.log(
        `[ensureOverlaysClosed] Found ${backdropCount} orphaned backdrop(s), waiting for cleanup`,
      );
      await backdrop
        .first()
        .waitFor({ state: 'detached', timeout: 3000 })
        .catch(() => {});
      return;
    }

    // Overlays/dialogs/menus present - try dismissing with Escape
    console.log(
      `[ensureOverlaysClosed] Found ${backdropCount} backdrop(s), ${dialogCount} dialog(s), ` +
        `and ${menuCount} menu(s), attempting to dismiss with Escape`,
    );

    // Wait for any running animations to complete before dismissing
    await this.page
      .waitForFunction(
        () =>
          document.getAnimations().filter((a) => a.playState === 'running').length === 0,
        { timeout: 2000 },
      )
      .catch(() => {
        // Ignore timeout - proceed anyway if animations can't be detected
      });

    await this.page.keyboard.press('Escape');

    try {
      // Wait for backdrop, dialog, and menu to be removed
      const waitPromises: Promise<void>[] = [];

      if (backdropCount > 0) {
        waitPromises.push(backdrop.first().waitFor({ state: 'detached', timeout: 3000 }));
      }
      if (dialogCount > 0) {
        waitPromises.push(
          dialogContainer.first().waitFor({ state: 'detached', timeout: 3000 }),
        );
      }
      if (menuCount > 0) {
        waitPromises.push(
          menuPanel.first().waitFor({ state: 'detached', timeout: 3000 }),
        );
      }

      await Promise.all(waitPromises);
    } catch (e) {
      // Fallback: try Escape again for stacked overlays
      const remainingBackdrops = await backdrop.count();
      const remainingDialogs = await dialogContainer.count();
      const remainingMenus = await menuPanel.count();

      if (remainingBackdrops > 0 || remainingDialogs > 0 || remainingMenus > 0) {
        console.warn(
          `[ensureOverlaysClosed] ${remainingBackdrops} backdrop(s), ${remainingDialogs} dialog(s), ` +
            `and ${remainingMenus} menu(s) still present after first Escape, trying again`,
        );
        await this.page.keyboard.press('Escape');

        // Give Angular animations time to complete
        await this.page.waitForTimeout(300);

        await Promise.all([
          backdrop
            .first()
            .waitFor({ state: 'detached', timeout: 2000 })
            .catch(() => {}),
          dialogContainer
            .first()
            .waitFor({ state: 'detached', timeout: 2000 })
            .catch(() => {}),
          menuPanel
            .first()
            .waitFor({ state: 'detached', timeout: 2000 })
            .catch(() => {}),
        ]).catch(() => {
          console.error(
            '[ensureOverlaysClosed] Failed to close overlays after multiple attempts',
          );
        });
      }
    }
  }

  /**
   * `expectedVisibleTitle` is the title after short-syntax parsing. Pass `null`
   * when creation intentionally moves the task out of the current task list.
   */
  async addTask(
    taskName: string,
    skipClose = false,
    expectedVisibleTitle: string | null = taskName,
  ): Promise<void> {
    // Add test prefix to task name for isolation
    const prefixedTaskName = this.applyPrefix(taskName);
    const prefixedExpectedVisibleTitle =
      expectedVisibleTitle === null ? null : this.applyPrefix(expectedVisibleTitle);

    // Wait for any in-flight navigation to complete before interacting.
    // Angular hash-based routing can block Playwright's fill/click operations.
    await this.page.waitForLoadState('domcontentloaded').catch(() => {});

    // Dismiss any blocking dialogs/overlays before interacting
    await this.ensureOverlaysClosed();
    await this.hideReminderCountdownBanner();

    const initialCount = await this.page.locator('task').count();
    const expectedCount = initialCount + 1;

    // The countdown banner can close the quick-add row between fill and submit.
    await expect(async () => {
      await this.hideReminderCountdownBanner();
      const input = this.page.locator('textarea.e2e-quick-add-input').first();
      if (!(await input.isVisible().catch(() => false))) {
        const addBtn = this.page.locator('.lt-add-btn').first();
        await addBtn.waitFor({ state: 'visible', timeout: 5000 });
        await addBtn.click();
      }
      await input.waitFor({ state: 'visible', timeout: 5000 });
      await input.click();
      await input.fill(prefixedTaskName);
      // Shift+Enter creates the task; plain Enter only inserts a newline.
      await input.press('Shift+Enter', { timeout: 3000 });
    }).toPass({ timeout: 15000 });

    // Check if a dialog appeared (e.g., create tag dialog)
    const dialogExists = await safeIsVisible(this.page.locator('mat-dialog-container'));

    if (!dialogExists && prefixedExpectedVisibleTitle !== null) {
      // Wait for task to be created - check for the specific task
      const maxWaitTime = 15000; // Increased from 10s to handle slow renders
      const expectedTask = this.page
        .locator('task')
        .filter({ hasText: prefixedExpectedVisibleTitle });
      // Short syntax (`30m/1h`, `#tag`) changes the visible title, so also
      // accept any new task row instead of waiting out the full timeout.
      const newTaskRow = this.page.locator('task').nth(initialCount);

      try {
        await expectedTask.or(newTaskRow).first().waitFor({
          state: 'visible',
          timeout: maxWaitTime,
        });
      } catch (error) {
        // Fallback: verify task count increased (captures edge cases)
        const finalCount = await this.page.locator('task').count();
        if (finalCount < expectedCount) {
          // Get fresh snapshot for error message after DOM settles
          await this.page.waitForTimeout(500);
          const tasks = await this.page.locator('task').allTextContents();
          const currentCount = await this.page.locator('task').count();
          throw new Error(
            `Task creation failed. Expected ${expectedCount} tasks, but got ${currentCount}.\n` +
              `Task input: "${prefixedTaskName}"\n` +
              `Expected visible title: "${prefixedExpectedVisibleTitle}"\n` +
              `Existing tasks: ${JSON.stringify(tasks, null, 2)}`,
          );
        }
      }
    }

    if (!skipClose) {
      await this.page.keyboard.press('Escape');
      await this.page
        .locator('textarea.e2e-quick-add-input')
        .first()
        .waitFor({ state: 'hidden', timeout: 3000 })
        .catch(() => {
          // Рядок міг уже закритися.
        });
    }
  }
}
