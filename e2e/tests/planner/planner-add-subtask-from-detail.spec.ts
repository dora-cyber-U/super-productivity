import { test, expect } from '../../fixtures/test.fixture';
import { PlannerPage } from '../../pages/planner.page';
import { cssSelectors } from '../../constants/selectors';

const { DETAIL_PANEL } = cssSelectors;

/**
 * Repro for #8617: "Add subtask is not working in the task detail panel" when
 * the panel is opened from the Planner.
 *
 * The Planner renders tasks as <planner-task>, not <task>. The detail panel's
 * "Add subtask" used to delegate (via a shared signal) to the <task> row that
 * renders the parent, which does not exist in the Planner — so nothing happened.
 */
test.describe('Planner: add subtask from detail panel', () => {
  test('adds a subtask via the detail panel opened from a planner task', async ({
    page,
    workViewPage,
  }) => {
    const plannerPage = new PlannerPage(page);
    await workViewPage.waitForTaskList();
    await workViewPage.addTask('Planner Parent Task');

    await plannerPage.navigateToPlanner();
    await plannerPage.waitForPlannerView();

    const plannerTask = page
      .locator('planner-task')
      .filter({ hasText: 'Planner Parent Task' });
    await expect(plannerTask).toBeVisible({ timeout: 15000 });

    // Clicking the planner task selects it and opens the body window.
    await plannerTask.click();
    const panel = page.locator(DETAIL_PANEL);
    await expect(panel).toBeVisible({ timeout: 5000 });

    await plannerTask.focus();
    await page.keyboard.press('a');
    const input = page.locator('.e2e-add-subtask-input');
    await expect(input).toBeVisible({ timeout: 5000 });
    await input.fill('Sub from planner');
    await page.keyboard.press('Enter');

    // Planner cards do not render subtask rows; the body window lists the child.
    await expect(
      page.locator('task-body-window.is-open').getByRole('button', {
        name: 'Sub from planner',
      }),
    ).toBeVisible();
  });
});
