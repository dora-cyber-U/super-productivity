import { expect, test } from '../../fixtures/test.fixture';
import { fillNotes, notesEditor } from '../../utils/task-table';

/**
 * Task notes in the LeaderTask body window are a plain textarea. These cases
 * keep the persistence guarantees from the old live-markdown suite: the typed
 * source is stored as-is, survives close/reopen, and stays with the task.
 *
 * Run: npm run e2e:file e2e/tests/task-detail/live-markdown-editor-9910.spec.ts -- --retries=0
 */

test.describe('Task notes in the body window', () => {
  test('stores markdown source and keeps it after reopen', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('live markdown task');
    const task = taskPage.getTaskByText('live markdown task');
    await taskPage.openTaskDetail(task);

    const source = '# A heading\n- [ ] a checklist item';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);

    await page.locator('task-body-window.is-open button[aria-label]').last().click();
    await expect(page.locator('task-body-window.is-open')).toHaveCount(0);

    await taskPage.openTaskDetail(task);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('survives an image that spans a line break', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await workViewPage.waitForTaskList();
    await workViewPage.addTask('multiline image task');
    await taskPage.openTaskDetail(taskPage.getTaskByText('multiline image task'));

    const source = '![foo\nbar](img.png)';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
    expect(errors).toEqual([]);
  });

  test('keeps a typed link in the note source', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('link note task');
    await taskPage.openTaskDetail(taskPage.getTaskByText('link note task'));

    const source = 'see [docs](https://example.com/docs) now';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('keeps note text when switching to another task and back', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('note task A');
    await workViewPage.addTask('note task B');

    const taskA = taskPage.getTaskByText('note task A');
    const taskB = taskPage.getTaskByText('note task B');
    await taskPage.openTaskDetail(taskA);
    await fillNotes(page, 'note of A');

    await taskPage.openTaskDetail(taskB);
    await expect(notesEditor(page)).not.toHaveValue('note of A');

    await taskPage.openTaskDetail(taskA);
    await expect(notesEditor(page)).toHaveValue('note of A');
  });
});
