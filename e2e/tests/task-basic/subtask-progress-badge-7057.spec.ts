import { expect, test } from '../../fixtures/test.fixture';

// У таблиці згорнуті підзадачі показують лічильник на рядку батька.

test.describe('Sub task progress badge', () => {
  test('shows done/total only while sub tasks are collapsed', async ({
    workViewPage,
    taskPage,
    testPrefix,
  }) => {
    await workViewPage.waitForTaskList();
    const parentTitle = `${testPrefix}-Parent`;
    await workViewPage.addTask(parentTitle);
    const parent = taskPage.getTaskByText(parentTitle).first();

    await workViewPage.addSubTask(parent, 'Sub A');
    await workViewPage.addSubTask(parent, 'Sub B');
    await workViewPage.addSubTask(parent, 'Sub C');
    const subTasks = taskPage.getSubTasks(parent);
    await expect(subTasks).toHaveCount(3);

    const toggleBtn = parent.locator('.lt-tree-toggle').first();
    const badge = parent.locator('.collapsed-subtask-count-badge');
    await expect(badge).toHaveCount(0);

    await toggleBtn.click();
    await expect(subTasks).toHaveCount(0);
    await expect(badge).toHaveText('3');

    await toggleBtn.click();
    await expect(badge).toHaveCount(0);
    await expect(subTasks).toHaveCount(3);
  });
});
