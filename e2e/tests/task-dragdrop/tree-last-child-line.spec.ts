import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test.fixture';
import { flushPendingWrites } from '../../utils/waits';

test.use({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  launchOptions: { args: ['--force-device-scale-factor=1.25'] },
});

const taskBySuffix = (page: Page, suffix: string): ReturnType<Page['locator']> =>
  page
    .locator('task-title')
    .filter({ hasText: new RegExp(`${suffix}$`) })
    .locator('xpath=ancestor::task[1]');

const lineEndsAtRowCenter = async (page: Page, suffix: string): Promise<void> => {
  const row = taskBySuffix(page, suffix);
  const metrics = await row.evaluate((task) => {
    const line = [...task.querySelectorAll('.first-line')].find(
      (el) => el.closest('task') === task,
    );
    const elbow = [...task.querySelectorAll('.lt-tree-elbow.is-last')].find(
      (el) => el.closest('task') === task,
    );
    if (!line || !elbow) {
      return null;
    }
    const rowBox = line.getBoundingClientRect();
    const before = getComputedStyle(elbow, '::before');
    const elbowBox = elbow.getBoundingClientRect();
    const height = Number.parseFloat(before.height);
    const top = elbowBox.top + Number.parseFloat(before.top || '0');
    const halfRow = rowBox.height * 0.5;
    return {
      rowTop: rowBox.top,
      rowCenter: rowBox.top + halfRow,
      rowBottom: rowBox.bottom,
      lineTop: top,
      lineBottom: top + height,
    };
  });
  expect(metrics).not.toBeNull();
  expect(Math.abs(metrics!.lineTop - metrics!.rowTop)).toBeLessThan(2);
  expect(Math.abs(metrics!.lineBottom - metrics!.rowCenter)).toBeLessThan(2);
  expect(metrics!.lineBottom).toBeLessThan(metrics!.rowBottom - 2);
};

test('last child tree line stops at the row center', async ({ page, workViewPage }) => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('line-root');
  await workViewPage.addTask('line-next');
  await workViewPage.addSubTask(taskBySuffix(page, 'line-root'), 'line-child-a');
  await workViewPage.addSubTask(taskBySuffix(page, 'line-root'), 'line-child-b');
  await workViewPage.addSubTask(taskBySuffix(page, 'line-child-a'), 'line-grand');
  await flushPendingWrites(page);

  await lineEndsAtRowCenter(page, 'line-child-b');
  await lineEndsAtRowCenter(page, 'line-grand');
});
