import { expect, test } from '../../fixtures/test.fixture';
import { flushPendingWrites } from '../../utils/waits';

test.use({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  launchOptions: { args: ['--force-device-scale-factor=1.25'] },
});

const stableRect = async (
  locator: import('@playwright/test').Locator,
): Promise<{ x: number; y: number }> => {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Missing box');
  }
  return { x: box.x, y: box.y };
};

test('drop from Вхідні onto a project keeps the list and logs no console error', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await workViewPage.waitForTaskList();
  await projectPage.createProject('Inbox Stay');
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('inbox-stay-a');
  await workViewPage.addTask('inbox-stay-b');
  await workViewPage.addTask('inbox-stay-c');
  await flushPendingWrites(page);

  const title = page
    .locator('task')
    .filter({ hasText: 'inbox-stay-b' })
    .locator('task-title')
    .first();
  const project = page
    .locator('.project-task-drop[data-project-id]')
    .filter({ hasText: 'Inbox Stay' })
    .first();
  const source = await stableRect(title);
  const target = await stableRect(project);
  await page.mouse.move(source.x + 8, source.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 12, target.y + 12, { steps: 16 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  await flushPendingWrites(page);

  await expect(page.locator('task').filter({ hasText: 'inbox-stay-a' })).toBeVisible();
  await expect(page.locator('task').filter({ hasText: 'inbox-stay-b' })).toBeVisible();
  await expect(page.locator('task').filter({ hasText: 'inbox-stay-c' })).toBeVisible();
  await expect(
    page.locator('task').filter({ hasText: 'inbox-stay-b' }).locator('.lt-project-chip'),
  ).toContainText('Inbox Stay');
  expect(errors.filter((text) => text.includes('NG05106'))).toEqual([]);
});
