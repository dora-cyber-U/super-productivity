import type { Store } from '@ngrx/store';
import type { Page } from '@playwright/test';
import type { RootState } from '../../../src/app/root-store/root-state';
import { expect, test } from '../../fixtures/test.fixture';
import { flushPendingWrites } from '../../utils/waits';
import { getLocalOpLogSummary } from '../../utils/supersync-helpers';

const opCount = async (page: Page): Promise<number> =>
  (await getLocalOpLogSummary(page)).length;

test('single click selects without editing; dblclick, F2 and Enter edit', async ({
  page,
  workViewPage,
}) => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('title-gesture-task');
  await flushPendingWrites(page);

  const row = page.locator('task').filter({ hasText: 'title-gesture-task' }).first();
  const title = row.locator('task-title');
  const beforeOps = await opCount(page);

  await title.click();
  await expect(row.locator('textarea')).toHaveCount(0);
  await expect(page.locator('task-body-window')).toBeVisible();
  expect(await opCount(page)).toBe(beforeOps);

  await title.dblclick();
  await expect(row.locator('task-title textarea')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(row.locator('task-title textarea')).toHaveCount(0);
  expect(await opCount(page)).toBe(beforeOps);

  await row.focus();
  await page.keyboard.press('F2');
  await expect(row.locator('task-title textarea')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await opCount(page)).toBe(beforeOps);

  await row.focus();
  await page.keyboard.press('Enter');
  await expect(row.locator('task-title textarea')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await opCount(page)).toBe(beforeOps);
});

test('drag from the title text moves the task', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Title Drag');
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('title-drag-task');
  await flushPendingWrites(page);

  const title = page
    .locator('task-title .display-value')
    .filter({ hasText: /title-drag-task$/ })
    .first();
  const project = page
    .locator('.project-task-drop')
    .filter({ hasText: 'Title Drag' })
    .locator('.nav-label')
    .first();
  await expect(title).toBeVisible();
  await expect(project).toBeVisible();
  const read = async (locator: typeof title): Promise<{ x: number; y: number }> => {
    let previous = '';
    let point = { x: 0, y: 0 };
    await expect
      .poll(async () => {
        const next = await locator.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return { x: box.x, y: box.y, width: box.width, height: box.height };
        });
        const key = `${next.x},${next.y},${next.width},${next.height}`;
        const stable = key === previous && next.width > 0;
        previous = key;
        point = { x: next.x, y: next.y };
        return stable;
      })
      .toBe(true);
    return point;
  };
  const source = await read(title);
  const target = await read(project);
  await page.mouse.move(source.x + 8, source.y + 6);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.move(target.x + 8, target.y + 6, { steps: 20 });
  await page.waitForTimeout(200);
  await page.mouse.up();
  await flushPendingWrites(page);

  const projectId = await page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: 'Title Drag' })
    .first()
    .getAttribute('data-project-id');
  await expect
    .poll(async () => {
      const storeState = await page.evaluate(() => {
        const store = (
          window as Window & { __e2eTestHelpers: { store: Store<RootState> } }
        ).__e2eTestHelpers.store;
        let result: RootState | undefined;
        store.subscribe((s) => (result = s)).unsubscribe();
        return result!;
      });
      return Object.values(storeState.tasks.entities).find((task) =>
        task?.title.endsWith('title-drag-task'),
      )?.projectId;
    })
    .toBe(projectId);
});
