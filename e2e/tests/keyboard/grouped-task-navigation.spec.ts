import { expect, test } from '../../fixtures/test.fixture';

test('navigates across project group headers with configured task shortcuts', async ({
  page,
  workViewPage,
  projectPage,
  taskPage,
}) => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('Inbox task');
  await projectPage.createProject('Navigation project');
  await projectPage.navigateToProjectByName('Navigation project');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('Project task');
  const projectTask = taskPage.getTaskByText('Project task');
  await projectTask.focus();
  await page.keyboard.press('Shift+T');

  await page.goto('/#/tag/TODAY/tasks');
  await workViewPage.waitForTaskList();
  await expect(projectTask).toHaveCount(1);
  await expect(projectTask).toBeVisible();
  await expect(taskPage.getTaskByText('Inbox task')).toBeVisible();

  // Today is one flat table, so J/K walk the visible rows in display order.
  const rows = page.locator('task-list.tour-undoneList task');
  await expect(rows).toHaveCount(2);
  const top = rows.nth(0);
  const bottom = rows.nth(1);
  await top.focus();
  await expect(top).toBeFocused();
  await page.keyboard.press('j');
  await expect(bottom).toBeFocused();
  await page.keyboard.press('k');
  await expect(top).toBeFocused();
});
