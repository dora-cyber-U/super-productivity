import { expect, test } from '../../fixtures/test.fixture';

const PLAY = [
  'play-button',
  '.play-btn',
  '.tour-playBtn',
  '.start-task-btn',
  'button.play-button',
  'mat-icon.play-icon',
].join(', ');

const expectNoPlayButton = async (
  page: import('@playwright/test').Page,
): Promise<void> => {
  await expect(page.locator(PLAY)).toHaveCount(0);
  await expect(page.locator('mat-icon', { hasText: 'play_arrow' })).toHaveCount(0);
};

test('no time-tracking play button on the main views', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('play button absent');
  await expectNoPlayButton(page);

  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await expectNoPlayButton(page);

  await projectPage.createProject('Play Check');
  await projectPage.navigateToProjectByName('Play Check');
  await workViewPage.waitForTaskList();
  await expectNoPlayButton(page);

  await page.goto('/#/planner');
  await expect(page.locator('planner')).toBeVisible();
  await expectNoPlayButton(page);

  await page.goto('/#/schedule');
  await expect(page.locator('schedule-week, schedule')).toBeVisible();
  await expectNoPlayButton(page);

  for (const view of ['day', 'week', 'month'] as const) {
    const toggle = page.locator(
      `calendar-panel button, calendar-panel [data-view="${view}"]`,
    );
    if (await toggle.count()) {
      const named = page.getByRole('button', { name: new RegExp(view, 'i') });
      if (await named.count()) {
        await named.first().click();
      }
    }
    await expectNoPlayButton(page);
  }

  await page.goto('/#/tag/TODAY/tasks');
  await workViewPage.waitForTaskList();
  await page
    .locator('task')
    .filter({ hasText: 'play button absent' })
    .locator('.first-line')
    .click();
  await expect(page.locator('task-body-window.is-open')).toBeVisible();
  await expectNoPlayButton(page);

  await page.goto('/#/boards');
  await expect(page.locator('boards').first()).toBeVisible();
  await expectNoPlayButton(page);
});
