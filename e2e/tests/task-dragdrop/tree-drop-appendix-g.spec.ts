import type { Store } from '@ngrx/store';
import type { Page } from '@playwright/test';
import type { RootState } from '../../../src/app/root-store/root-state';
import { expect, test } from '../../fixtures/test.fixture';
import { flushPendingWrites } from '../../utils/waits';
import { getLocalOpLogSummary } from '../../utils/supersync-helpers';

test.use({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  launchOptions: { args: ['--force-device-scale-factor=1.25'] },
});

const state = (page: Page): Promise<RootState> =>
  page.evaluate(() => {
    const store = (window as Window & { __e2eTestHelpers: { store: Store<RootState> } })
      .__e2eTestHelpers.store;
    let result: RootState | undefined;
    store.subscribe((s) => (result = s)).unsubscribe();
    return result!;
  });

const taskBySuffix = async (
  page: Page,
  suffix: string,
): Promise<RootState['tasks']['entities'][string]> => {
  const snapshot = await state(page);
  return Object.values(snapshot.tasks.entities).find((task) =>
    task?.title.endsWith(suffix),
  );
};

const titleOf = (page: Page, suffix: string): ReturnType<Page['locator']> =>
  page
    .locator('task-title')
    .filter({ hasText: new RegExp(`${suffix}$`) })
    .first();

const dragTitleTo = async (
  page: Page,
  suffix: string,
  target: { x: number; y: number },
): Promise<void> => {
  const source = await titleOf(page, suffix).boundingBox();
  if (!source) throw new Error(`Missing ${suffix}`);
  await page.mouse.move(source.x + 8, source.y + 8);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.move(target.x, target.y, { steps: 18 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await flushPendingWrites(page);
};

const rowBox = async (
  page: Page,
  suffix: string,
): Promise<{ x: number; y: number; height: number }> => {
  const row = titleOf(page, suffix)
    .locator('xpath=ancestor::task[1]')
    .locator('.first-line')
    .first();
  const box = await row.boundingBox();
  if (!box) throw new Error(`Missing row ${suffix}`);
  return box;
};

test('subtask dropped between two top-level rows lands at the indicated gap', async ({
  page,
  workViewPage,
}) => {
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('gap-a');
  await workViewPage.addTask('gap-b');
  await workViewPage.addSubTask(
    page.locator('task').filter({ hasText: 'gap-a' }).first(),
    'gap-child',
  );
  await flushPendingWrites(page);
  const before = (await getLocalOpLogSummary(page)).length;
  const b = await rowBox(page, 'gap-b');
  await dragTitleTo(page, 'gap-child', { x: b.x + 24, y: b.y + 2 });
  const child = await taskBySuffix(page, 'gap-child');
  const a = await taskBySuffix(page, 'gap-a');
  const bTask = await taskBySuffix(page, 'gap-b');
  expect(child!.parentId).toBeFalsy();
  expect((await getLocalOpLogSummary(page)).length - before).toBe(1);
  const snapshot = await state(page);
  const project = snapshot.projects.entities[child!.projectId!];
  const order = project?.taskIds ?? [];
  expect(order.indexOf(a!.id)).toBeLessThan(order.indexOf(child!.id));
  expect(order.indexOf(child!.id)).toBeLessThan(order.indexOf(bTask!.id));
});

test('drop on the middle of a row nests as its last child', async ({
  page,
  workViewPage,
}) => {
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('nest-parent');
  await workViewPage.addTask('nest-mover');
  await flushPendingWrites(page);
  const before = (await getLocalOpLogSummary(page)).length;
  const parent = await rowBox(page, 'nest-parent');
  await dragTitleTo(page, 'nest-mover', {
    x: parent.x + 40,
    y: (() => {
      const half = parent.height / 2;
      return parent.y + half;
    })(),
  });
  const mover = await taskBySuffix(page, 'nest-mover');
  const parentTask = await taskBySuffix(page, 'nest-parent');
  expect(mover!.parentId).toBe(parentTask!.id);
  expect(parentTask!.subTaskIds).toContain(mover!.id);
  expect((await getLocalOpLogSummary(page)).length - before).toBe(1);
});

test('level-2 task dropped between rows does not bounce back', async ({
  page,
  workViewPage,
}) => {
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('deep-root');
  await workViewPage.addSubTask(
    page.locator('task').filter({ hasText: 'deep-root' }).first(),
    'deep-child',
  );
  await workViewPage.addSubTask(
    page.locator('task').filter({ hasText: 'deep-child' }).last(),
    'deep-grand',
  );
  await workViewPage.addTask('deep-other');
  await flushPendingWrites(page);
  const before = (await getLocalOpLogSummary(page)).length;
  const other = await rowBox(page, 'deep-other');
  await dragTitleTo(page, 'deep-grand', { x: other.x + 20, y: other.y + 2 });
  const grand = await taskBySuffix(page, 'deep-grand');
  expect(grand!.parentId).toBeFalsy();
  expect((await getLocalOpLogSummary(page)).length - before).toBe(1);
});

test('drop between a parent and its first child becomes that first child', async ({
  page,
  workViewPage,
}) => {
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('slot-parent');
  await workViewPage.addSubTask(
    page.locator('task').filter({ hasText: 'slot-parent' }).first(),
    'slot-first',
  );
  await workViewPage.addTask('slot-mover');
  await flushPendingWrites(page);
  const before = (await getLocalOpLogSummary(page)).length;
  const first = await rowBox(page, 'slot-first');
  await dragTitleTo(page, 'slot-mover', { x: first.x + 48, y: first.y + 2 });
  const mover = await taskBySuffix(page, 'slot-mover');
  const parent = await taskBySuffix(page, 'slot-parent');
  const firstTask = await taskBySuffix(page, 'slot-first');
  expect(mover!.parentId).toBe(parent!.id);
  expect(parent!.subTaskIds[0]).toBe(mover!.id);
  expect(parent!.subTaskIds[1]).toBe(firstTask!.id);
  expect((await getLocalOpLogSummary(page)).length - before).toBe(1);
});
