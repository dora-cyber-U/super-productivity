import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test.fixture';
import { createView } from '../../utils/view-helpers';
import { flushPendingWrites } from '../../utils/waits';
import { getLocalOpLogSummary } from '../../utils/supersync-helpers';

const boxOf = async (
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> => {
  await locator.waitFor({ state: 'visible', timeout: 10000 });
  let box: { x: number; y: number; width: number; height: number } | null = null;
  await expect
    .poll(
      async () => {
        const next = await locator.boundingBox();
        if (next && next.width > 0 && next.height > 0) {
          box = next;
          return true;
        }
        return false;
      },
      { timeout: 10000 },
    )
    .toBe(true);
  if (!box) throw new Error('drag source or target not visible');
  return box;
};

const cdkDragTo = async (page: Page, source: Locator, target: Locator): Promise<void> => {
  const from = await boxOf(source);
  const to = await boxOf(target);
  const [fromHalfW, fromHalfH] = [from.width / 2, from.height / 2];
  const [toHalfW, toHalfH] = [to.width / 2, to.height / 2];
  const fromX = from.x + fromHalfW;
  const fromY = from.y + fromHalfH;
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move(fromX + 10, fromY + 10, { steps: 5 });
  await page.mouse.move(to.x + toHalfW, to.y + toHalfH, { steps: 20 });
  await page.mouse.up();
  await flushPendingWrites(page);
};

const dragOnto = async (
  page: Page,
  source: Locator,
  target: Locator,
  edge: 'center' | 'top' = 'top',
): Promise<void> => {
  const from = await boxOf(source);
  const to = await boxOf(target);
  const [fromHalfW, fromHalfH] = [from.width / 2, from.height / 2];
  const [toHalfW, toHalfH] = [to.width / 2, to.height / 2];
  const fromX = from.x + fromHalfW;
  const fromY = from.y + fromHalfH;
  const toX = to.x + toHalfW;
  const toY = edge === 'center' ? to.y + toHalfH : to.y + Math.min(8, toHalfH);
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move(fromX, fromY + 10, { steps: 4 });
  await page.mouse.move(toX, toY, { steps: 16 });
  await page.mouse.up();
  await flushPendingWrites(page);
};

const titlesOf = async (rows: Locator, prefix: string): Promise<string[]> =>
  (await rows.locator('task-title').allInnerTexts())
    .map((title) => title.trim())
    .filter((title) => title.startsWith(prefix));

const opCount = async (page: Page): Promise<number> =>
  (await getLocalOpLogSummary(page)).length;

test.describe('List reorder keeps CDK live sorting outside the central tree', () => {
  test('Today reorders a task in one op', async ({ page, workViewPage, testPrefix }) => {
    await page.goto('/#/tag/TODAY/tasks');
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('today-a');
    await workViewPage.addTask('today-b');
    await flushPendingWrites(page);

    const rows = page.locator('task-list.tour-undoneList task');
    await expect.poll(() => titlesOf(rows, testPrefix)).toHaveLength(2);
    const [first, second] = await titlesOf(rows, testPrefix);
    const before = await opCount(page);
    await dragOnto(
      page,
      rows.filter({ hasText: second }).locator('.first-line').first(),
      rows.filter({ hasText: first }).locator('.first-line').first(),
    );
    await expect.poll(() => titlesOf(rows, testPrefix)).toEqual([second, first]);
    expect((await opCount(page)) - before).toBe(1);
  });

  test('a flat one-column view reorders a row in one op', async ({
    page,
    workViewPage,
    testPrefix,
  }) => {
    await page.goto('/#/project/INBOX_PROJECT/tasks');
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('flat-a');
    await workViewPage.addTask('flat-b');
    await createView(page, { title: `${testPrefix}-Flat` });

    const rows = page.locator('boards board-panel task:not(.cdk-drag-placeholder)');
    await expect.poll(() => titlesOf(rows, testPrefix)).toHaveLength(2);
    const [top, bottom] = await titlesOf(rows, testPrefix);
    const before = await opCount(page);
    await dragOnto(
      page,
      rows.filter({ hasText: bottom }).locator('.first-line, done-toggle').first(),
      rows.filter({ hasText: top }).locator('task-title').first(),
    );
    await expect.poll(() => titlesOf(rows, testPrefix)).toEqual([bottom, top]);
    expect((await opCount(page)) - before).toBe(1);
  });

  test('a Kanban column reorders a card in one op', async ({
    page,
    workViewPage,
    testPrefix,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('kanban-a');
    await workViewPage.addTask('kanban-b');
    await page.goto('/#/boards/KANBAN_DEFAULT');
    const createTags = page.getByRole('button', { name: 'Create Tag', exact: true });
    if (await createTags.isVisible().catch(() => false)) {
      await createTags.click();
    }
    const column = page.locator('[data-board-selection-scope="TODO"]');
    await expect(column).toBeVisible();
    const cards = column.locator('planner-task');
    await expect
      .poll(async () =>
        (await cards.locator('.title').allInnerTexts())
          .map((title) => title.trim())
          .filter((title) => title.startsWith(testPrefix)),
      )
      .toHaveLength(2);

    const cardTitles = async (): Promise<string[]> =>
      (await cards.locator('.title').allInnerTexts())
        .map((title) => title.trim())
        .filter((title) => title.startsWith(testPrefix));
    const [top, bottom] = await cardTitles();
    await flushPendingWrites(page);
    const before = await opCount(page);
    await dragOnto(
      page,
      cards.filter({ hasText: bottom }).first(),
      cards.filter({ hasText: top }).first(),
    );
    await expect.poll(cardTitles).toEqual([bottom, top]);
    expect((await opCount(page)) - before).toBe(1);
  });

  test('a section reorders a task in one op', async ({
    page,
    workViewPage,
    projectPage,
    testPrefix,
  }) => {
    await workViewPage.waitForTaskList();
    await projectPage.createProject('Reorder Section');
    await projectPage.navigateToProjectByName('Reorder Section');
    await workViewPage.waitForTaskList();

    const headerMenu = page.locator('.lt-view-actions button').filter({
      has: page.locator('mat-icon', { hasText: 'more_horiz' }),
    });
    if (await headerMenu.isVisible().catch(() => false)) {
      await headerMenu.click();
    } else {
      await page.locator('.project-settings-btn').click();
    }
    await page.getByRole('menuitem', { name: 'Add Section' }).click();
    const dialog = page.locator('mat-dialog-container');
    await dialog.locator('input[type="text"]').first().fill('Box');
    await dialog.getByRole('button', { name: 'Save' }).click();

    const section = page.locator('.section-container').filter({
      has: page.locator('.collapsible-title').filter({ hasText: 'Box' }),
    });
    await expect(section).toBeVisible();
    await page.evaluate(() => {
      const store = (
        window as unknown as {
          __e2eTestHelpers?: { store?: { dispatch: (a: unknown) => void } };
        }
      ).__e2eTestHelpers?.store;
      store?.dispatch({
        type: '[Global Config] Update Global Config Section',
        sectionKey: 'misc',
        sectionCfg: { isDisableAnimations: true },
        isSkipSnack: true,
      });
    });

    for (const name of ['sec-a', 'sec-b']) {
      await workViewPage.addTask(name);
      const row = page
        .locator('.no-section task')
        .filter({ hasText: `${testPrefix}-${name}` })
        .first();
      await cdkDragTo(
        page,
        row.locator('done-toggle, .first-line').first(),
        section.locator('task-list').first(),
      );
      await expect(
        section.locator('task').filter({ hasText: `${testPrefix}-${name}` }),
      ).toBeVisible({ timeout: 5000 });
    }

    const rows = section.locator('task:not(.ng-animating):not(.cdk-drag-placeholder)');
    await expect.poll(() => titlesOf(rows, testPrefix)).toHaveLength(2);
    const beforeOrder = await titlesOf(rows, testPrefix);
    await flushPendingWrites(page);
    const before = await opCount(page);
    await cdkDragTo(
      page,
      rows.nth(0).locator('done-toggle, .first-line').first(),
      rows.nth(1),
    );
    await expect
      .poll(async () => (await titlesOf(rows, testPrefix)).join('|'), { timeout: 5000 })
      .not.toEqual(beforeOrder.join('|'));
    expect(await titlesOf(rows, testPrefix)).toHaveLength(2);
    expect((await opCount(page)) - before).toBe(1);
  });
});
