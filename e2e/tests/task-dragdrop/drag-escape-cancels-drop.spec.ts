import type { Store } from '@ngrx/store';
import type { Page } from '@playwright/test';
import type { RootState } from '../../../src/app/root-store/root-state';
import { expect, test } from '../../fixtures/test.fixture';
import { startTaskDrag } from '../../utils/task-multi-drag';
import { flushPendingWrites } from '../../utils/waits';
import { getLocalOpLogSummary } from '../../utils/supersync-helpers';

const state = (page: Page): Promise<RootState> =>
  page.evaluate(() => {
    const store = (window as Window & { __e2eTestHelpers: { store: Store<RootState> } })
      .__e2eTestHelpers.store;
    let result: RootState | undefined;
    store.subscribe((s) => (result = s)).unsubscribe();
    return result!;
  });

const taskByTitle = async (
  page: Page,
  title: string,
): Promise<RootState['tasks']['entities'][string]> => {
  const snapshot = await state(page);
  return Object.values(snapshot.tasks.entities).find((task) =>
    task?.title.endsWith(title),
  );
};

test.describe('Escape cancels an external task drop', () => {
  test('Escape over a sidebar project writes no operation', async ({
    page,
    workViewPage,
    projectPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await projectPage.createProject('Drop Target');
    await page.goto('/#/tag/TODAY/tasks');
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('escape-project-drag');
    await flushPendingWrites(page);

    const beforeOps = (await getLocalOpLogSummary(page)).length;
    const before = await taskByTitle(page, 'escape-project-drag');
    const projectIdBefore = before!.projectId;

    await startTaskDrag(
      page,
      taskPage.getTaskByText('escape-project-drag').locator('.first-line').first(),
    );
    const project = page
      .locator('nav-item[data-project-id]')
      .filter({ hasText: 'Drop Target' })
      .first();
    await expect(project).toBeVisible();
    const box = await project.boundingBox();
    if (!box) throw new Error('Project nav has no box');
    const halfWidth = box.width / 2;
    const halfHeight = box.height / 2;
    await page.mouse.move(box.x + halfWidth, box.y + halfHeight, { steps: 20 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
    await flushPendingWrites(page);

    const after = await taskByTitle(page, 'escape-project-drag');
    expect(after!.projectId).toBe(projectIdBefore);
    expect((await getLocalOpLogSummary(page)).length).toBe(beforeOps);
  });

  test('Escape over the calendar all-day strip writes no operation', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('escape-allday-drag');
    await flushPendingWrites(page);

    const beforeOps = (await getLocalOpLogSummary(page)).length;
    const before = await taskByTitle(page, 'escape-allday-drag');

    await startTaskDrag(
      page,
      taskPage.getTaskByText('escape-allday-drag').locator('.first-line').first(),
    );
    const allDay = page.locator('calendar-day-view .all-day, .all-day').first();
    await expect(allDay).toBeVisible();
    const box = await allDay.boundingBox();
    if (!box) throw new Error('All-day strip has no box');
    const halfWidth = box.width / 2;
    const halfHeight = box.height / 2;
    await page.mouse.move(box.x + halfWidth, box.y + halfHeight, { steps: 20 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
    await flushPendingWrites(page);

    const after = await taskByTitle(page, 'escape-allday-drag');
    expect(after!.dueDay ?? null).toBe(before!.dueDay ?? null);
    expect(after!.dueWithTime ?? null).toBe(before!.dueWithTime ?? null);
    expect((await getLocalOpLogSummary(page)).length).toBe(beforeOps);
  });
});
