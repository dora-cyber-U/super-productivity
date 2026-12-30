import type { Store } from '@ngrx/store';
import type { Locator, Page } from '@playwright/test';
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

const taskByTitle = async (
  page: Page,
  title: string,
): Promise<RootState['tasks']['entities'][string]> => {
  const snapshot = await state(page);
  return Object.values(snapshot.tasks.entities).find((task) =>
    task?.title.endsWith(title),
  );
};

const stableRect = async (
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> => {
  await locator.waitFor({ state: 'visible', timeout: 10000 });
  let previous = '';
  let rect = { x: 0, y: 0, width: 0, height: 0 };
  await expect
    .poll(
      async () => {
        const next = await locator.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return { x: box.x, y: box.y, width: box.width, height: box.height };
        });
        const key = `${next.x},${next.y},${next.width},${next.height}`;
        const stable = key === previous && next.width > 0 && next.height > 0;
        previous = key;
        rect = next;
        return stable;
      },
      { timeout: 10000 },
    )
    .toBe(true);
  return rect;
};

const slowDropOnIcon = async (
  page: Page,
  taskTitle: string,
  projectName: string,
): Promise<void> => {
  const title = page
    .locator('task-title')
    .filter({ hasText: new RegExp(`${taskTitle}$`) })
    .first();
  const icon = page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: projectName })
    .locator('.nav-icon')
    .first();
  const source = await stableRect(title);
  const target = await stableRect(icon);
  const halfSource = source.height / 2;
  const halfTargetW = target.width / 2;
  const halfTargetH = target.height / 2;
  const sx = source.x + 6;
  const sy = source.y + halfSource;
  const tx = target.x + halfTargetW;
  const ty = target.y + halfTargetH;
  const dx = tx - sx;
  const dy = ty - sy;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.waitForTimeout(300);
  const steps = 28;
  for (let i = 1; i <= steps; i++) {
    const frac = i / steps;
    let stepX = dx * frac;
    let stepY = dy * frac;
    stepX += sx;
    stepY += sy;
    await page.mouse.move(stepX, stepY);
    if (i % 4 === 0) await page.waitForTimeout(280);
  }
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
};

test('slow drop on the sidebar project icon moves a top-level task with one op', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Icon Drop');
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('icon-drop-task');
  await flushPendingWrites(page);

  const beforeOps = (await getLocalOpLogSummary(page)).length;
  await slowDropOnIcon(page, 'icon-drop-task', 'Icon Drop');
  await flushPendingWrites(page);

  const moved = await taskByTitle(page, 'icon-drop-task');
  const project = page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: 'Icon Drop' })
    .first();
  expect(moved!.projectId).toBe(await project.getAttribute('data-project-id'));
  expect((await getLocalOpLogSummary(page)).length - beforeOps).toBe(1);

  const stayed = page.locator('task').filter({ hasText: 'icon-drop-task' });
  await expect(stayed).toBeVisible();
  await expect(stayed.locator('.lt-project-chip')).toContainText('Icon Drop');

  await page.goto(`/#/project/${moved!.projectId}/tasks`);
  await expect(page.locator('task').filter({ hasText: 'icon-drop-task' })).toBeVisible();
});

test('slow drop of a subtask on a project keeps the parent and writes one op', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Sub Drop');
  await page.goto('/#/tag/TODAY/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('icon-drop-parent');
  await workViewPage.addSubTask(
    page.locator('task').filter({ hasText: 'icon-drop-parent' }).first(),
    'icon-drop-child',
  );
  await flushPendingWrites(page);

  const beforeOps = (await getLocalOpLogSummary(page)).length;
  const parentBefore = await taskByTitle(page, 'icon-drop-parent');
  await slowDropOnIcon(page, 'icon-drop-child', 'Sub Drop');
  await flushPendingWrites(page);

  const child = await taskByTitle(page, 'icon-drop-child');
  const parent = await taskByTitle(page, 'icon-drop-parent');
  const projectId = await page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: 'Sub Drop' })
    .first()
    .getAttribute('data-project-id');
  expect(child!.projectId).toBe(projectId);
  expect(child!.parentId).toBe(parent!.id);
  expect(parent!.projectId).toBe(parentBefore!.projectId);
  expect(parent!.subTaskIds).toContain(child!.id);
  expect((await getLocalOpLogSummary(page)).length - beforeOps).toBe(1);

  await page.goto(`/#/project/${projectId}/tasks`);
  const row = page
    .locator('task')
    .filter({ has: page.locator('task-title').filter({ hasText: /icon-drop-child$/ }) })
    .first();
  await expect(row).toBeVisible();
  await expect(row.locator('.parent-title')).toContainText('icon-drop-parent');
});

test('drop on a calendar day keeps the row in the central list', async ({
  page,
  workViewPage,
}) => {
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('calendar-drop-task');
  await flushPendingWrites(page);
  const beforeOps = (await getLocalOpLogSummary(page)).length;

  const title = page
    .locator('task')
    .filter({ hasText: 'calendar-drop-task' })
    .locator('task-title')
    .first();
  const day = page
    .locator('side-nav-month-calendar .month-cal-day:not(.is-outside)')
    .nth(10);
  const source = await stableRect(title);
  const target = await stableRect(day);
  await day.scrollIntoViewIfNeeded();
  await page.mouse.move(source.x + 6, source.y + 8);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.move(target.x + 8, target.y + 8, { steps: 20 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await flushPendingWrites(page);

  const moved = await taskByTitle(page, 'calendar-drop-task');
  expect(moved!.dueDay || moved!.dueWithTime).toBeTruthy();
  expect((await getLocalOpLogSummary(page)).length).toBe(beforeOps + 1);
  const stayed = page
    .locator('task:not(.cdk-drag-placeholder)')
    .filter({ hasText: 'calendar-drop-task' })
    .first();
  await expect(stayed).toBeVisible();
  await expect(stayed.locator('.lt-due-text')).not.toHaveText('');
  await expect(stayed.locator('.lt-project-chip')).toContainText(/Вхідні|Inbox/);
  await expect(stayed).not.toHaveClass(/is-drop-stayed/);
});

test('drop onto Вхідні clears the project with one op, and inbox again writes none', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Inbox Return');
  await projectPage.navigateToProjectByName('Inbox Return');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('back-to-inbox');
  await flushPendingWrites(page);

  const inbox = page
    .locator('.project-task-drop[data-project-id="INBOX_PROJECT"]')
    .first();
  const beforeOps = (await getLocalOpLogSummary(page)).length;
  const title = page
    .locator('task')
    .filter({
      has: page.locator('task-title').filter({ hasText: /back-to-inbox$/ }),
    })
    .locator('task-title')
    .first();
  const source = await stableRect(title);
  const target = await stableRect(inbox);
  await page.mouse.move(source.x + 6, source.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 12, target.y + 12, { steps: 16 });
  await page.mouse.up();
  await flushPendingWrites(page);

  await expect
    .poll(async () => (await taskByTitle(page, 'back-to-inbox'))?.projectId)
    .toBe('INBOX_PROJECT');
  expect((await getLocalOpLogSummary(page)).length - beforeOps).toBe(1);

  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  const againOps = (await getLocalOpLogSummary(page)).length;
  const inboxTitle = page
    .locator('task')
    .filter({ hasText: 'back-to-inbox' })
    .locator('task-title')
    .first();
  const inboxSource = await stableRect(inboxTitle);
  const inboxTarget = await stableRect(inbox);
  await page.mouse.move(inboxSource.x + 6, inboxSource.y + 8);
  await page.mouse.down();
  await page.mouse.move(inboxTarget.x + 12, inboxTarget.y + 12, { steps: 16 });
  await page.mouse.up();
  await flushPendingWrites(page);
  expect((await taskByTitle(page, 'back-to-inbox'))!.projectId).toBe('INBOX_PROJECT');
  expect((await getLocalOpLogSummary(page)).length).toBe(againOps);
});

test('drop on the project name text highlights only that row and shows the project toast', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Name Drop');
  await projectPage.createProject('Other Drop');
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('name-drop-task');
  await flushPendingWrites(page);

  const title = page
    .locator('task')
    .filter({ hasText: 'name-drop-task' })
    .locator('task-title')
    .first();
  const name = page
    .locator('.project-task-drop')
    .filter({ hasText: 'Name Drop' })
    .locator('.nav-label')
    .first();
  const other = page
    .locator('.project-task-drop')
    .filter({ hasText: 'Other Drop' })
    .first();
  const source = await stableRect(title);
  const target = await stableRect(name);

  await page.mouse.move(source.x + 6, source.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 8, target.y + 6, { steps: 18 });
  await expect(page.locator('.project-task-drop.is-drop-target')).toHaveCount(1);
  await expect(
    page.locator('.project-task-drop.is-drop-target').filter({ hasText: 'Name Drop' }),
  ).toBeVisible();
  await expect(other).not.toHaveClass(/is-drop-target/);
  await expect(
    page.locator('.project-task-drop.is-drop-target .project-drop-target-icon'),
  ).toBeVisible();
  await page.mouse.up();
  await flushPendingWrites(page);

  const nameProjectId = await page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: 'Name Drop' })
    .first()
    .getAttribute('data-project-id');
  await expect
    .poll(async () => (await taskByTitle(page, 'name-drop-task'))?.projectId)
    .toBe(nameProjectId);
  await expect(page.locator('snack-custom')).toContainText(/Проєкт|Project/);
  await expect(
    page.getByRole('button', { name: /Повернути|Undo|Restore/ }),
  ).toBeVisible();
});

test('dropping a recurring task on a project updates the instance and later repeats', async ({
  page,
  workViewPage,
  projectPage,
}) => {
  const { openRecurDialog, saveRecurDialog } =
    await import('../../utils/recurring-task-helpers');
  await workViewPage.waitForTaskList();
  await projectPage.createProject('Repeat Drop');
  await page.goto('/#/project/INBOX_PROJECT/tasks');
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('repeat-drop-task');
  await page.locator('task').filter({ hasText: 'repeat-drop-task' }).first().click();
  await openRecurDialog(page);
  await saveRecurDialog(page);
  await flushPendingWrites(page);

  const before = await taskByTitle(page, 'repeat-drop-task');
  expect(before!.repeatCfgId).toBeTruthy();
  const beforeOps = (await getLocalOpLogSummary(page)).length;

  const title = page
    .locator('task')
    .filter({ hasText: 'repeat-drop-task' })
    .locator('task-title')
    .first();
  const project = page
    .locator('.project-task-drop')
    .filter({ hasText: 'Repeat Drop' })
    .first();
  const source = await stableRect(title);
  const target = await stableRect(project);
  await page.mouse.move(source.x + 6, source.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 16, target.y + 10, { steps: 16 });
  await page.mouse.up();
  await flushPendingWrites(page);

  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  const projectId = await page
    .locator('nav-item[data-project-id]')
    .filter({ hasText: 'Repeat Drop' })
    .first()
    .getAttribute('data-project-id');
  await expect
    .poll(async () => (await taskByTitle(page, 'repeat-drop-task'))?.projectId)
    .toBe(projectId);
  const moved = await taskByTitle(page, 'repeat-drop-task');
  const cfgProjectId = await page.evaluate((cfgId) => {
    const store = (
      window as Window & {
        __e2eTestHelpers: {
          store: Store<
            RootState & {
              taskRepeatCfg: { entities: Record<string, { projectId: string | null }> };
            }
          >;
        };
      }
    ).__e2eTestHelpers.store;
    let cfgProject: string | null | undefined;
    store
      .subscribe((s) => {
        cfgProject = s.taskRepeatCfg.entities[cfgId]?.projectId;
      })
      .unsubscribe();
    return cfgProject;
  }, moved!.repeatCfgId!);
  expect(cfgProjectId).toBe(projectId);
  expect((await getLocalOpLogSummary(page)).length).toBe(beforeOps + 2);
  await expect(page.locator('snack-custom')).toContainText(
    /наступних повторів|later repeats/,
  );
});
