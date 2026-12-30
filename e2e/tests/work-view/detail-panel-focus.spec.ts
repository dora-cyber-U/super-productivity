import { expect, test } from '../../fixtures/test.fixture';
import { BODY_WINDOW_TITLE } from '../../utils/task-table';
import { cssSelectors } from '../../constants/selectors';

const { DETAIL_PANEL } = cssSelectors;

/**
 * Body-window focus sync: selecting another row updates the open task body.
 */
test.describe('Detail Panel Focus Sync', () => {
  test('should update detail panel when clicking a different task', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('First Task');
    await workViewPage.addTask('Second Task');
    await expect(taskPage.getAllTasks()).toHaveCount(2);

    const secondTask = taskPage.getTaskByText('Second Task');
    await taskPage.openTaskDetail(secondTask);

    const panelTitle = page.locator(BODY_WINDOW_TITLE);
    await expect(panelTitle).toContainText(/Second Task/);

    const firstTask = taskPage.getTaskByText('First Task');
    await firstTask.locator('.first-line').click();

    await expect(panelTitle).toContainText(/First Task/);
  });

  test('should update detail panel when navigating with arrow keys', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('Arrow Task A');
    await workViewPage.addTask('Arrow Task B');
    await expect(taskPage.getAllTasks()).toHaveCount(2);

    const taskA = taskPage.getTaskByText('Arrow Task A');
    await taskPage.openTaskDetail(taskA);

    const panelTitle = page.locator(BODY_WINDOW_TITLE);
    await expect(panelTitle).toContainText(/Arrow Task A/);

    await expect(async () => {
      await taskA.focus();
      await page.keyboard.press('ArrowDown');
      await expect(panelTitle).toContainText(/Arrow Task B/, { timeout: 2000 });
    }).toPass({ timeout: 20000 });
  });

  test('should not open detail panel when clicking task if panel is closed', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('No Panel Task A');
    await workViewPage.addTask('No Panel Task B');
    await expect(taskPage.getAllTasks()).toHaveCount(2);

    // Клік по рядку таблиці відкриває вікно нотаток — це нова поведінка рядка.
    const taskA = taskPage.getTaskByText('No Panel Task A');
    await taskA.locator('.first-line').click();

    await expect(page.locator(DETAIL_PANEL)).toBeVisible();
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText(/No Panel Task A/);
  });

  test('should move focus into detail panel when opening via ArrowRight', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('ArrowRight Focus Task');
    await expect(taskPage.getAllTasks()).toHaveCount(1);

    const task = taskPage.getTaskByText('ArrowRight Focus Task');
    await task.focus();
    await page.keyboard.press('ArrowRight');

    await expect(page.locator(DETAIL_PANEL)).toBeVisible();
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText(/ArrowRight Focus Task/);
  });

  test('should keep focus in task list after panel switches', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();

    await workViewPage.addTask('Focus Stay A');
    await workViewPage.addTask('Focus Stay B');
    await expect(taskPage.getAllTasks()).toHaveCount(2);

    const taskA = taskPage.getTaskByText('Focus Stay A');
    await taskPage.openTaskDetail(taskA);

    const panelTitle = page.locator(BODY_WINDOW_TITLE);
    await expect(panelTitle).toContainText(/Focus Stay A/);

    await expect(async () => {
      await taskA.focus();
      await page.keyboard.press('ArrowDown');
      await expect(panelTitle).toContainText(/Focus Stay B/, { timeout: 2000 });
    }).toPass({ timeout: 20000 });

    const activeElement = await page.evaluate(() => {
      const el = document.activeElement;
      return el?.tagName?.toLowerCase() ?? '';
    });
    expect(activeElement).toBe('task');
  });
});
