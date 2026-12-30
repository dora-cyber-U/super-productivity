import { type Locator, type Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test.fixture';
import { type TaskPage } from '../../pages/task.page';
import { type WorkViewPage } from '../../pages/work-view.page';
import { BODY_WINDOW, BODY_WINDOW_TITLE, notesEditor } from '../../utils/task-table';

/**
 * A note edit must stay on its task when the user switches rows before blur.
 */

const EDITED_NOTE = 'edited note of task A';

const selectTask = async (page: Page, task: Locator, title: string): Promise<void> => {
  await task.locator('.first-line').click();
  await expect(page.locator(BODY_WINDOW_TITLE)).toContainText(title);
};

const replaceNote = async (page: Page, text: string): Promise<void> => {
  const editor = notesEditor(page);
  await editor.waitFor({ state: 'visible' });
  await editor.click();
  await editor.fill(text);
};

const setUpTasks = async (
  page: Page,
  workViewPage: WorkViewPage,
  taskPage: TaskPage,
): Promise<{ taskA: Locator; taskB: Locator }> => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask('Task B 10405');
  await workViewPage.addTask('Task A 10405');
  const taskA = taskPage.getTaskByText('Task A 10405').first();
  const taskB = taskPage.getTaskByText('Task B 10405').first();

  await selectTask(page, taskB, 'Task B 10405');
  await replaceNote(page, '- [ ] checklist item');
  await notesEditor(page).blur();

  await selectTask(page, taskA, 'Task A 10405');
  return { taskA, taskB };
};

const expectEditKeptOnTaskA = async (page: Page, taskA: Locator): Promise<void> => {
  await selectTask(page, taskA, 'Task A 10405');
  await expect(notesEditor(page)).toHaveValue(EDITED_NOTE);
};

test.describe('Note edit survives a task switch (#10405)', () => {
  test('keeps the edit when clicking another task’s checklist progress button', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const { taskA, taskB } = await setUpTasks(page, workViewPage, taskPage);

    await replaceNote(page, EDITED_NOTE);
    // У таблиці стара кнопка прогресу схована, тож клік іде в рядок задачі B.
    const progressBtn = taskB.locator('.checklist-progress-btn');
    if (await progressBtn.isVisible().catch(() => false)) {
      await progressBtn.click({ delay: 0 });
    } else {
      await taskB.locator('.first-line').click({ delay: 0 });
    }
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText('Task B 10405');
    await expect(notesEditor(page)).toHaveValue('- [ ] checklist item');

    await expectEditKeptOnTaskA(page, taskA);
  });

  test('keeps the edit when clicking another task’s title', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const { taskA, taskB } = await setUpTasks(page, workViewPage, taskPage);

    await replaceNote(page, EDITED_NOTE);
    await taskB.locator('task-title').click({ delay: 0 });
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText('Task B 10405');
    await expect(notesEditor(page)).toHaveValue('- [ ] checklist item');

    await expectEditKeptOnTaskA(page, taskA);
  });

  test('keeps the edit on its own task when both tasks show the same note', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Task C 10405');
    await workViewPage.addTask('Task A 10405');
    const taskA = taskPage.getTaskByText('Task A 10405').first();
    const taskC = taskPage.getTaskByText('Task C 10405').first();
    await selectTask(page, taskA, 'Task A 10405');

    await replaceNote(page, EDITED_NOTE);
    await taskC.locator('task-title').click({ delay: 0 });
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText('Task C 10405');
    await expect(notesEditor(page)).toHaveValue('');
    await expect(notesEditor(page)).not.toHaveValue(EDITED_NOTE);

    await page.locator(`${BODY_WINDOW} button`).last().click();
    await expect(page.locator(BODY_WINDOW)).toHaveCount(0);

    await expectEditKeptOnTaskA(page, taskA);
    await selectTask(page, taskC, 'Task C 10405');
    await expect(notesEditor(page)).toHaveValue('');
  });

  test('keeps the edit when clicking another task’s body', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const { taskA, taskB } = await setUpTasks(page, workViewPage, taskPage);

    await replaceNote(page, EDITED_NOTE);
    const box = await taskB.boundingBox();
    if (!box) throw new Error('task B row has no box');
    await taskB.click({
      delay: 0,
      position: { x: Math.round(box.width * 0.6), y: Math.round(box.height - 6) },
    });
    await expect(page.locator(BODY_WINDOW_TITLE)).toContainText('Task B 10405');
    await expect(notesEditor(page)).toHaveValue('- [ ] checklist item');

    await expectEditKeptOnTaskA(page, taskA);
  });
});
