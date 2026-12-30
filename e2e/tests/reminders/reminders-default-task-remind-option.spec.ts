import { Locator, Page } from '@playwright/test';

import { expect, test } from '../../fixtures/test.fixture';
import { waitForAngularStability } from '../../utils/waits';

test.describe('Default task reminder option', () => {
  test.use({ locale: 'en-US', timezoneId: 'UTC' });

  // Should match the option set inside the default global configuration
  const defaultOptionText = 'when it starts';
  // Any other option different to the default to test the settings change.
  // Use exact-cased label so we can target the mat-option / mat-select trigger
  // text precisely and not collide with substrings like the "...never run code..."
  // tooltip on the theme upload button in the General tab.
  const changedOptionText = 'Never';
  const expandConfigSection = async (section: Locator): Promise<void> => {
    const collapsible = section.locator('collapsible').first();
    await collapsible.waitFor({ state: 'visible', timeout: 10000 });

    const isExpanded = await collapsible.evaluate((el) =>
      el.classList.contains('isExpanded'),
    );
    if (!isExpanded) {
      await collapsible.locator('.collapsible-header').click();
    }

    await collapsible
      .locator('.collapsible-panel')
      .waitFor({ state: 'visible', timeout: 5000 });
  };

  const changeDefaultTaskReminderOption = async (page: Page): Promise<void> => {
    await page.goto('/#/config');
    await page.locator('.page-settings').waitFor({ state: 'visible', timeout: 10000 });

    await page.getByRole('tab', { name: /Time & Tracking/i }).click();

    const remindersSection = page.locator('section.section-reminder').first();
    await remindersSection.waitFor({ state: 'visible', timeout: 10000 });
    await expandConfigSection(remindersSection);

    // Should match the option set inside the default global configuration
    const reminderSelect = remindersSection.locator('mat-select').first();
    await expect(reminderSelect).toContainText(defaultOptionText);

    // Change it to another option to check whether the setting takes effect
    // across other application areas where a reminder option can be chosen.
    // Target the mat-option by role to avoid matching unrelated text on the page.
    await reminderSelect.click();
    await page.getByRole('option', { name: changedOptionText, exact: true }).click();
    await expect(reminderSelect).toContainText(changedOptionText);
    await waitForAngularStability(page).catch(() => {});
  };

  test('should apply when scheduling a task using the due action', async ({
    page,
    waitForNav,
    workViewPage,
  }) => {
    await workViewPage.waitForTaskList();
    await changeDefaultTaskReminderOption(page);

    await page.getByRole('menuitem', { name: 'Inbox' }).click();
    await waitForNav();

    // First, add a task so the schedule button will be available
    await workViewPage.addTask('test task');

    // Wait for the task to be visible
    const task = page.locator('task').filter({ hasText: 'test task' }).first();
    await task.waitFor({ state: 'visible', timeout: 10000 });

    // Scroll into view and hover over the task to reveal action buttons
    await task.scrollIntoViewIfNeeded();
    await task.hover({ force: true });

    await task.click({ button: 'right' });
    await page
      .locator('.quick-access button')
      .filter({ hasText: /Date|Дата/ })
      .click();

    // Wait for the schedule dialog to appear
    const scheduleDialog = page.locator('dialog-schedule-task');
    await scheduleDialog.waitFor({ state: 'visible', timeout: 10000 });

    // Click on the time input in the schedule dialog to reveal the reminder input
    const timeInput = scheduleDialog.locator('input[type="time"]');
    await timeInput.waitFor({ state: 'visible', timeout: 10000 });
    await timeInput.click();

    // Wait for the reminder dropdown to appear and check the default option.
    // Scope to the dialog so we hit the mat-select trigger text, not unrelated
    // matches elsewhere on the page (e.g. tooltip strings).
    await expect(
      scheduleDialog.getByText(changedOptionText, { exact: true }),
    ).toBeVisible({ timeout: 5000 });
  });

  test('should apply when scheduling a task using short syntax', async ({
    page,
    waitForNav,
    workViewPage,
  }) => {
    await workViewPage.waitForTaskList();
    await changeDefaultTaskReminderOption(page);

    await page.getByRole('menuitem', { name: 'Inbox' }).click();
    await waitForNav();

    const addTaskInput = page.locator('textarea.e2e-quick-add-input').first();
    if (!(await addTaskInput.isVisible().catch(() => false))) {
      const addBtn = page.locator('.lt-add-btn').first();
      await addBtn.waitFor({ state: 'visible', timeout: 10000 });
      await addBtn.click();
    }

    await addTaskInput.waitFor({ state: 'visible', timeout: 15000 });
    await addTaskInput.fill('due task @at 1pm');
    await addTaskInput.press('Shift+Enter');

    await page.keyboard.press('Escape');

    // Wait for task to be created and reschedule button to appear
    const scheduledTask = page.locator('task').filter({ hasText: 'due task' }).first();
    await scheduledTask.click({ button: 'right' });
    await page
      .locator('.quick-access button')
      .filter({ hasText: /Date|Дата/ })
      .click();

    const scheduleDialog = page.locator('dialog-schedule-task');
    await scheduleDialog.waitFor({ state: 'visible', timeout: 10000 });
    await expect(
      scheduleDialog.getByText(changedOptionText, { exact: true }),
    ).toBeVisible();
  });

  test('should apply when scheduling a task via the week schedule view', async ({
    page,
    waitForNav,
  }) => {
    await waitForNav();
    await changeDefaultTaskReminderOption(page);

    await page.getByRole('menuitem', { name: 'Schedule' }).click();
    await page.locator('schedule-week').waitFor({ state: 'visible', timeout: 10000 });
    // Click somewhere during the final day column to create a placeholder task
    await page.locator('schedule-week [data-day]').last().click();
    const taskInput = page.getByPlaceholder('Schedule task...');
    await taskInput.waitFor({ state: 'visible', timeout: 10000 });
    await taskInput.fill('task');
    await taskInput.press('Enter');
    // Click the scheduled task to reveal the details panel
    const scheduleEvent = page.locator('schedule-event').first();
    await scheduleEvent.waitFor({ state: 'visible', timeout: 10000 });
    await scheduleEvent.click();

    // Click on the schedule item in the detail panel (using icon-based selector for robustness)
    await scheduleEvent.click({ button: 'right' });
    await page
      .locator('.quick-access button')
      .filter({ hasText: /Date|Дата/ })
      .click();

    const scheduleDialog = page.locator('dialog-schedule-task');
    await scheduleDialog.waitFor({ state: 'visible', timeout: 10000 });
    await expect(
      scheduleDialog.getByText(changedOptionText, { exact: true }),
    ).toBeVisible();
  });
});
