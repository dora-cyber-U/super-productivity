import { expect, test } from '../../fixtures/test.fixture';
import { ProjectPage } from '../../pages/project.page';
import { WorkViewPage } from '../../pages/work-view.page';
import { expectNoGlobalError } from '../../utils/assertions';
import { markTaskDone } from '../../utils/task-table';

test.describe('Project completion', () => {
  let projectPage: ProjectPage;
  let workViewPage: WorkViewPage;

  test.beforeEach(async ({ page, testPrefix }) => {
    projectPage = new ProjectPage(page, testPrefix);
    workViewPage = new WorkViewPage(page, testPrefix);
    await workViewPage.waitForTaskList();
  });

  test('complete a project and reopen it from archived projects', async ({ page }) => {
    // Arrange: a project with one done and one unfinished task
    await projectPage.createProject('Test Project');
    await projectPage.navigateToProjectByName('Test Project');
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Completion task 1', true);
    await workViewPage.addTask('Completion task 2');

    const firstTask = page.locator('task').first();
    await markTaskDone(firstTask);

    // Act: complete the project from the sidebar context menu
    await projectPage.openProjectContextMenu('Test Project');
    await page
      .locator('.mat-mdc-menu-content button')
      .filter({ hasText: /complete project|Завершити проєкт|Finish/i })
      .click();

    const confirmDialog = page.locator('dialog-confirm');
    await expect(confirmDialog).toBeVisible();
    await confirmDialog
      .getByRole('button', {
        name: /complete project|Завершити проєкт|Finish and archive|Finish/i,
      })
      .click();

    const celebration = page.locator('dialog-project-complete');
    if (await celebration.isVisible().catch(() => false)) {
      await celebration.locator('.actions button').click();
      await expect(celebration).toBeHidden();
    }

    // Finished projects land in the sidebar Archive section.
    await expect(projectPage.archivedProjectsLink).toBeVisible();
    await projectPage.archivedProjectsLink.click();
    await expect(
      page
        .locator('magic-side-nav .archived-projects-link nav-item')
        .filter({ hasText: 'Test Project' }),
    ).toBeVisible();
    await page.goto('/#/archived-projects');
    await expect(page).toHaveURL(/\/#\/archived-projects$/);
    await expect(projectPage.archivedProjectRow('Test Project')).toBeVisible();

    await projectPage.reopenArchivedProject('Test Project');
    await page.goto('/#/tag/TODAY/tasks');
    await workViewPage.waitForTaskList();
    // Nothing is archived any more, so the Archive section goes away.
    await expect(projectPage.archivedProjectsLink).toBeHidden();
    await projectPage.navigateToProjectByName('Test Project');
    await expect(page).toHaveURL(/\/#\/project\/.+\/tasks/);

    await expectNoGlobalError(page);
  });
});
