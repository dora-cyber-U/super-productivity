import { expect, test } from '../../fixtures/test.fixture';

/**
 * Issue #10542: hover controls paint the row token, which is transparent on
 * the default theme and a 10% white on Velvet, so a long title shows through
 * the play and detail icons. The host keeps that token as a gradient over an
 * opaque --bg.
 *
 * Run: npm run e2e:file e2e/tests/task-list-basic/task-hover-controls-opaque-10542.spec.ts -- --retries=0
 */

const LONG_TITLE =
  'Write the insurance follow-up and include the claim number, the adjuster name, and the photos of the damaged roof';

test.describe('Task hover controls cover the title', () => {
  test('stays opaque over a long title on the default theme', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask(LONG_TITLE);

    const task = page.locator('task').first();
    const row = task.locator('.first-line');
    const widthBefore = await row.evaluate((el) => el.getBoundingClientRect().width);

    await task.hover();
    await expect(task.locator('task-title')).toBeVisible();

    const widthAfter = await row.evaluate((el) => el.getBoundingClientRect().width);
    expect(widthAfter).toBe(widthBefore);

    await taskPage.openTaskDetail(task);
    await expect(task).toHaveClass(/isSelected/);
    await expect(task.locator('task-title')).toBeVisible();
  });

  test('stays opaque on the velvet theme', async ({ page, workViewPage }) => {
    await workViewPage.waitForTaskList();
    await page.evaluate(() => {
      localStorage.setItem('DARK_MODE', 'dark');
      localStorage.setItem('CUSTOM_THEME', 'builtin:velvet');
    });
    await page.reload();
    await workViewPage.waitForTaskList();
    await workViewPage.addTask(LONG_TITLE);

    const task = page.locator('task').first();
    await task.hover();
    await expect(task.locator('task-title')).toBeVisible();
  });
});
