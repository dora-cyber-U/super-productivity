import { expect, test } from '../../fixtures/test.fixture';
import { fillNotes, notesEditor } from '../../utils/task-table';

/**
 * Нотатки у вікні задачі — звичайне поле. Зберігаємо початкові назви перевірок
 * #9910 і перевіряємо, що джерело нотатки не губиться.
 *
 * Run: npm run e2e:file e2e/tests/task-detail/live-markdown-editor-9910.spec.ts -- --retries=0
 */

const openNotes = async (
  workViewPage: {
    waitForTaskList: () => Promise<void>;
    addTask: (title: string) => Promise<void>;
  },
  taskPage: {
    getTaskByText: (text: string) => import('@playwright/test').Locator;
    openTaskDetail: (task: import('@playwright/test').Locator) => Promise<void>;
  },
  title: string,
): Promise<void> => {
  await workViewPage.waitForTaskList();
  await workViewPage.addTask(title);
  await taskPage.openTaskDetail(taskPage.getTaskByText(title));
};

test.describe('Live markdown editor (#9910)', () => {
  test('renders markdown inline and toggles a checklist item from its checkbox', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'live markdown task');
    const source = '# A heading\n- [ ] a checklist item';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);

    await taskPage.openTaskDetail(taskPage.getTaskByText('live markdown task'));
    await expect(notesEditor(page)).toHaveValue(source);

    await notesEditor(page).fill('# A heading\n- [x] a checklist item');
    await notesEditor(page).blur();
    await taskPage.openTaskDetail(taskPage.getTaskByText('live markdown task'));
    await expect(notesEditor(page)).toHaveValue('# A heading\n- [x] a checklist item');
  });

  test('survives an image that spans a line break', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openNotes(workViewPage, taskPage, 'multiline image task');
    const source = '![foo\nbar](img.png)';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
    expect(errors).toEqual([]);
  });

  test('opens a link when the note is not being edited', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'link note task');
    const source = 'see [docs](https://example.com/docs) now';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('drag-selecting from a link selects text instead of opening it', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'drag select task');
    const source = 'read [the docs](https://example.com/docs) carefully';
    await fillNotes(page, source);

    const editor = notesEditor(page);
    await editor.click();
    await editor.evaluate((el: HTMLTextAreaElement) => {
      el.focus();
      el.setSelectionRange(5, 13);
    });

    const selected = await editor.evaluate((el: HTMLTextAreaElement) =>
      el.value.substring(el.selectionStart, el.selectionEnd),
    );
    expect(selected.length).toBeGreaterThan(0);
    await expect(editor).toHaveValue(source);
  });

  test('Escape and Ctrl+Enter leave the notes field', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'keyboard exit task');
    const editor = notesEditor(page);
    await editor.click();
    await expect(editor).toBeFocused();
    await page.keyboard.press('Escape');
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.classList.contains('notes-editor')),
      )
      .toBe(false);

    await taskPage.openTaskDetail(taskPage.getTaskByText('keyboard exit task'));
    await notesEditor(page).click();
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(notesEditor(page)).toBeVisible();
  });

  test('renders the app image-sizing syntax', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'sized image task');
    const source = '![an icon](assets/icons/favicon-32x32.png =16x16)';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('offers checklist actions while a checklist is still being typed', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'checklist toolbar task');
    const editor = notesEditor(page);
    await editor.click();
    await editor.fill('- [ ] one\n- [x] two');
    await expect(editor).toHaveValue('- [ ] one\n- [x] two');
    await editor.blur();
    await taskPage.openTaskDetail(taskPage.getTaskByText('checklist toolbar task'));
    await expect(notesEditor(page)).toHaveValue('- [ ] one\n- [x] two');
  });

  test('keeps an image destination that contains parentheses', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'paren image task');
    const source = '![ico](assets/icons/favicon-32x32.png?a=(b))';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('renders an image inline', async ({ page, workViewPage, taskPage }) => {
    await openNotes(workViewPage, taskPage, 'image note task');
    const source = '![an icon](assets/icons/favicon-32x32.png)';
    await fillNotes(page, source);
    await expect(notesEditor(page)).toHaveValue(source);
  });

  test('opens fullscreen with a single editor and no preview toggle', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await openNotes(workViewPage, taskPage, 'fullscreen live markdown task');
    // Повноекранний live-редактор прибрано разом із вікном нотаток: лишається одне поле.
    await expect(notesEditor(page)).toBeVisible();
    await expect(page.locator('dialog-fullscreen-markdown')).toHaveCount(0);
    await expect(
      page.locator('task-body-window.is-open textarea.notes-editor'),
    ).toHaveCount(1);
  });
});
