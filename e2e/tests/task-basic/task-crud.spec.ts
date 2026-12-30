import { test, expect } from '../../fixtures/test.fixture';

const TASK = 'task';
const TASK_TITLE = 'task task-title';
const TASK_DONE_BTN = 'task-status-square .status-square';

const editTitle = async (
  page: import('@playwright/test').Page,
  taskTitle: string,
  nextTitle: string,
): Promise<void> => {
  const row = page.locator(TASK).filter({ hasText: taskTitle }).first();
  await row.locator('task-title').dblclick();
  const textarea = row.locator('textarea');
  if (!(await textarea.isVisible().catch(() => false))) {
    await row.locator('task-title').dblclick();
  }
  await textarea.waitFor({ state: 'visible' });
  await textarea.fill(nextTitle);
  await page.keyboard.press('Tab');
  await expect(page.locator(TASK_TITLE).filter({ hasText: nextTitle })).toBeVisible();
};

test.describe('Task CRUD Operations', () => {
  test('should create, edit and delete tasks', async ({ page, workViewPage }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('First task');
    await page.waitForSelector(TASK, { state: 'visible' });
    await expect(page.locator(TASK_TITLE).first()).toContainText(/First task/);

    await workViewPage.addTask('Second task');
    await expect(page.locator(TASK).filter({ hasText: 'First task' })).toBeVisible();
    await expect(page.locator(TASK).filter({ hasText: 'Second task' })).toBeVisible();

    await editTitle(page, 'Second task', 'Edited second task');

    const edited = page.locator(TASK).filter({ hasText: 'Edited second task' }).first();
    await edited.hover();
    await edited.locator(TASK_DONE_BTN).click();
    await page
      .locator('.lt-status-menu button')
      .filter({ hasText: /^(Done|Завершено)$/ })
      .click();

    await expect(edited).toHaveClass(/isDone/);
    await expect(page.locator(`${TASK}.isDone`)).toHaveCount(1);
    await expect(page.locator(`${TASK}:not(.isDone)`)).toHaveCount(1);
  });

  test('should handle task title updates', async ({ page, workViewPage }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('Original title');
    await page.waitForSelector(TASK, { state: 'visible' });

    await editTitle(page, 'Original title', 'Updated title 1');
    await editTitle(page, 'Updated title 1', 'Final title');
  });

  test('should restore deleted task when clicking undo', async ({
    page,
    workViewPage,
  }) => {
    await workViewPage.waitForTaskList();

    const taskTitle = 'Task to delete and restore';
    await workViewPage.addTask(taskTitle);
    await page.waitForSelector(TASK, { state: 'visible' });
    await expect(page.locator(TASK_TITLE).first()).toContainText(taskTitle);

    const countBefore = await page.locator(TASK).count();

    await page.locator(TASK).filter({ hasText: taskTitle }).click({ button: 'right' });
    await page
      .locator('.mat-mdc-menu-item')
      .filter({ hasText: /Delete|Видалити/ })
      .click();

    const confirmBtn = page.locator('[e2e="confirmBtn"]');
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click();
    }

    await expect(page.locator(`${TASK}:has-text("${taskTitle}")`)).not.toBeVisible();

    const undoButton = page.locator(
      'snack-custom button.action, .mat-mdc-snack-bar-container button',
    );
    await undoButton.waitFor({ state: 'visible', timeout: 5000 });
    await undoButton.click();

    await page.waitForTimeout(500);

    await expect(page.locator(`${TASK}:has-text("${taskTitle}")`)).toBeVisible();

    const countAfter = await page.locator(TASK).count();
    expect(countAfter).toBe(countBefore);
  });
});
