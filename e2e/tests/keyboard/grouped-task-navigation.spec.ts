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

  const inboxTask = taskPage.getTaskByText('Inbox task');
  await inboxTask.focus();
  await page.keyboard.press('j');
  await expect(projectTask).toBeFocused();
  await page.keyboard.press('k');
  await expect(inboxTask).toBeFocused();
});
