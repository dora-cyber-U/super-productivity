import { expect, test } from '../../fixtures/test.fixture';
import { BODY_WINDOW_TITLE, fillNotes, notesEditor } from '../../utils/task-table';

test.describe('Task detail', () => {
  test.use({ locale: 'en-US', timezoneId: 'UTC' });

  test('opens the body window for the selected task', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('detail task');
    await taskPage.openTaskDetail(taskPage.getTaskByText('detail task'));

    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText('detail task');
    await expect(page.locator('task-body-window.is-open')).toBeVisible();
  });

  test('saves notes typed in the body window', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('notes task');
    const task = taskPage.getTaskByText('notes task');
    await taskPage.openTaskDetail(task);

    await fillNotes(page, 'saved from the body window');
    await expect(notesEditor(page)).toHaveValue('saved from the body window');

    await taskPage.openTaskDetail(task);
    await expect(notesEditor(page)).toHaveValue('saved from the body window');
  });

  test('marks the open task done from the body window status square', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('done from body');
    const task = taskPage.getTaskByText('done from body');
    await taskPage.openTaskDetail(task);

    await page.locator('task-body-window task-status-square .status-square').click();
    await page
      .locator('.lt-status-menu button')
      .filter({ hasText: /^(Done|Завершено)$/ })
      .click();

    await expect(
      page.locator('task.isDone').filter({ hasText: 'done from body' }),
    ).toHaveCount(1);
  });
});
