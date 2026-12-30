import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test.fixture';
import { flushPendingWrites, waitForAngularStability } from '../../utils/waits';
import { getLocalOpLogSummary } from '../../utils/supersync-helpers';

const opCount = async (page: Page): Promise<number> =>
  (await getLocalOpLogSummary(page)).length;

const boardsSwitch = (page: Page): ReturnType<Page['getByRole']> =>
  page.getByRole('switch', { name: /Views|Дошки|Boards/ });

const setBoards = async (page: Page, enabled: boolean): Promise<void> => {
  await page.goto('/#/config');
  await waitForAngularStability(page);
  const toggle = boardsSwitch(page);
  await expect(toggle).toBeVisible();
  if ((await toggle.isChecked()) !== enabled) {
    await toggle.click();
  }
  if (enabled) {
    await expect(toggle).toBeChecked();
  } else {
    await expect(toggle).not.toBeChecked();
  }
};

const openKanbanFromHeader = async (page: Page): Promise<void> => {
  await page.goto('/#/tag/TODAY/tasks');
  await waitForAngularStability(page);
  await flushPendingWrites(page);
  const before = await opCount(page);
  await page.getByTestId('open-kanban').click();
  await expect(page).toHaveURL(/boards\/KANBAN_DEFAULT/);
  await expect(page.locator('leader-kanban')).toBeVisible();
  await expect(page.locator('leader-kanban .lt-view-title')).toContainText(
    /Канбан|Kanban/,
  );
  await flushPendingWrites(page);
  expect(await opCount(page)).toBe(before);
};

test('fresh profile opens Kanban from the table header without a new op', async ({
  page,
  workViewPage,
}) => {
  await workViewPage.waitForTaskList();
  await openKanbanFromHeader(page);
});

test('profile with Boards off opens Kanban from the table header without a new op', async ({
  page,
  workViewPage,
}) => {
  await workViewPage.waitForTaskList();
  // Спочатку вмикаємо, потім явно вимикаємо: профіль уже не «свіжий».
  await setBoards(page, true);
  await setBoards(page, false);
  await openKanbanFromHeader(page);
  await page.goto('/#/config');
  await waitForAngularStability(page);
  await expect(boardsSwitch(page)).not.toBeChecked();
});
