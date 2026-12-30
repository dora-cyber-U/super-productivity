import { expect, test } from '../../fixtures/test.fixture';
import { fillNotes, notesEditor } from '../../utils/task-table';
import { cssSelectors } from '../../constants/selectors';

const { DETAIL_PANEL } = cssSelectors;

/**
 * Issue #9850: on a phone the note must be reachable without a second expand step.
 */

const PHONE = { width: 480, height: 800 };
const NOTE_TEXT = 'Note reachable in one tap 9850';

test.describe('Notes icon opens the notes section (#9850)', () => {
  test('should expand the notes section when tapping the notes icon on a phone', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Task with a note');

    const task = taskPage.getTaskByText('Task with a note').first();
    await taskPage.openTaskDetail(task);
    await fillNotes(page, NOTE_TEXT);
    await expect(notesEditor(page)).toHaveValue(NOTE_TEXT);

    await page.locator('task-body-window.is-open button').last().click();
    await expect(page.locator('task-body-window.is-open')).toHaveCount(0);
    await page.setViewportSize(PHONE);

    await task.locator('.first-line').click();
    await expect(page.locator(DETAIL_PANEL)).toBeVisible();
    await page.locator('task-detail-panel').getByRole('button', { name: 'Note' }).click();
    const notesItem = page.locator(
      'task-detail-panel inline-markdown, task-detail-panel textarea',
    );
    await expect(notesItem.first()).toBeVisible();
    await expect(page.locator(DETAIL_PANEL)).toContainText(NOTE_TEXT);
  });
});
