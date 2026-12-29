import { expect, test } from '../../fixtures/test.fixture';
import { fillNotes, notesEditor } from '../../utils/task-table';

/**
 * Notes live in the body window. Opening a row shows the notes field so a
 * note can be typed without a second expand step.
 */

const NOTE_TEXT = 'Note reachable in one tap 9850';

test.describe('Notes icon opens the notes section (#9850)', () => {
  test('should show the notes field when opening a task row', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Task with a note');

    const task = taskPage.getTaskByText('Task with a note').first();
    await taskPage.openTaskDetail(task);

    await expect(notesEditor(page)).toBeVisible();
    await fillNotes(page, NOTE_TEXT);
    await expect(notesEditor(page)).toHaveValue(NOTE_TEXT);

    await page.locator('task-body-window.is-open button').last().click();
    await expect(page.locator('task-body-window.is-open')).toHaveCount(0);

    await taskPage.openTaskDetail(task);
    await expect(notesEditor(page)).toHaveValue(NOTE_TEXT);
  });
});
