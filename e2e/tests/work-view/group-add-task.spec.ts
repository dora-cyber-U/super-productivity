import { expect, test } from '../../fixtures/test.fixture';

test('group header "+" adds a task into that group, expanding it first', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Errands');
  await projectPage.navigateToProjectByName('Errands');
  await workViewPage.waitForTaskList();

  await expect(page.locator('work-view [data-testid="view-add-task"]')).toHaveCount(1);
  await page.locator('work-view [data-testid="view-add-task"]').click();
  await page.locator('textarea.e2e-quick-add-input').fill('Added via group');
  await page.locator('.e2e-quick-add-submit').click();

  await expect(page.locator('task .task-title')).toContainText(/Added via group/);
});
