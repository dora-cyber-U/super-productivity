import { expect, test } from '../../fixtures/test.fixture';
import type { Locator, Page } from '@playwright/test';
import { cssSelectors } from '../../constants/selectors';
import type { WorkViewPage } from '../../pages/work-view.page';
import type { TaskPage } from '../../pages/task.page';

const { DETAIL_PANEL } = cssSelectors;

/**
 * With the body window open, pressing the add-subtask shortcut ('a') on the
 * focused parent row must open the inline subtask draft and focus it.
 */
test.describe('Add subtask with detail panel open', () => {
  const draftInput = (page: Page): Locator => page.locator('.e2e-add-subtask-input');

  const disableAnimations = async (page: Page): Promise<void> => {
    await expect
      .poll(() =>
        page.evaluate(() => {
          const store = (
            window as unknown as {
              __e2eTestHelpers?: { store?: { dispatch: (a: unknown) => void } };
            }
          ).__e2eTestHelpers?.store;
          if (!store) return false;
          store.dispatch({
            type: '[Global Config] Update Global Config Section',
            sectionKey: 'misc',
            sectionCfg: { isDisableAnimations: true },
            isSkipSnack: true,
          });
          return true;
        }),
      )
      .toBe(true);
    await expect(page.locator('body.isDisableAnimations')).toBeVisible();
  };

  const addParentAndOpenPanel = async (
    page: Page,
    workViewPage: WorkViewPage,
    taskPage: TaskPage,
  ): Promise<Locator> => {
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Parent Task');
    const parent = taskPage.getTask(1);
    await expect(parent).toBeVisible();
    await taskPage.openTaskDetail(parent);
    await expect(page.locator(DETAIL_PANEL)).toBeVisible();
    return parent;
  };

  const focusParentAndAddSubtask = async (
    page: Page,
    parent: Locator,
  ): Promise<Locator> => {
    await expect(async () => {
      await parent.focus();
      expect(
        await parent.evaluate(
          (el) => el === document.activeElement || el.contains(document.activeElement),
        ),
      ).toBe(true);
    }).toPass();
    await page.keyboard.press('a');
    const input = draftInput(page);
    await expect(input).toBeFocused();
    return input;
  };

  test('opens the inline subtask draft when focus is inside the panel', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const parent = await addParentAndOpenPanel(page, workViewPage, taskPage);
    const notes = page.locator('task-body-window textarea.notes-editor');
    await notes.click();
    await expect(notes).toBeFocused();

    // Notes own printable keys, so return focus to the row before 'a'.
    const input = await focusParentAndAddSubtask(page, parent);
    await input.fill('SubTask via shortcut');
    await page.keyboard.press('Enter');

    await expect(parent.locator('.sub-tasks task task-title').first()).toContainText(
      'SubTask via shortcut',
    );
  });

  test('opens the inline subtask draft when focus is on the main-list task', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const parent = await addParentAndOpenPanel(page, workViewPage, taskPage);
    const input = await focusParentAndAddSubtask(page, parent);
    await input.fill('SubTask from main list');
    await page.keyboard.press('Enter');

    await expect(parent.locator('.sub-tasks task task-title').first()).toContainText(
      'SubTask from main list',
    );
  });

  test('adds multiple subtasks via repeated Enter while the draft stays open', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    const parent = await addParentAndOpenPanel(page, workViewPage, taskPage);
    const input = await focusParentAndAddSubtask(page, parent);

    await input.fill('First');
    await page.keyboard.press('Enter');
    await expect(input).toHaveValue('');

    await input.fill('Second');
    await page.keyboard.press('Enter');

    await expect(parent.locator('.sub-tasks task')).toHaveCount(2);
  });

  test('opens and focuses the inline draft when animations are disabled', async ({
    page,
    workViewPage,
    taskPage,
  }) => {
    await disableAnimations(page);
    const parent = await addParentAndOpenPanel(page, workViewPage, taskPage);
    const input = await focusParentAndAddSubtask(page, parent);
    await expect(input).toBeVisible();
    await input.fill('SubTask no anim');
    await page.keyboard.press('Enter');

    await expect(parent.locator('.sub-tasks task task-title').first()).toContainText(
      'SubTask no anim',
    );
  });
});
