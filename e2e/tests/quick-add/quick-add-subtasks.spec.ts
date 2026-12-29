import { expect, test } from '../../fixtures/test.fixture';
import type { Page } from '@playwright/test';

/**
 * Alt+Enter у нашому рядочку швидкого додавання: підзадача на 2 рівні,
 * Enter лишається на тому ж рівні, порожній Esc / Shift+Tab піднімає вгору.
 */

const openQuickAdd = async (page: Page): Promise<void> => {
  const surface = page.locator('.today');
  await surface.waitFor({ state: 'visible' });

  // Між «Add more» і «Finish Day» — порожнє місце; низ .today часто
  // потрапляє в кнопку, і клік тоді ігнорується.
  const addMore = page.getByRole('button', { name: /Add more|Додати ще/i });
  const finishDay = page.getByRole('button', { name: /Finish Day|Завершити день/i });
  const list = page.locator('task-list.tour-undoneList');

  let midX: number;
  let clickY: number;
  if ((await addMore.count()) > 0 && (await addMore.isVisible())) {
    const addBox = await addMore.boundingBox();
    const finishBox = (await finishDay.isVisible())
      ? await finishDay.boundingBox()
      : null;
    expect(addBox).not.toBeNull();
    const area = addBox as { x: number; y: number; width: number; height: number };
    const halfWidth = area.width / 2;
    midX = area.x + halfWidth;
    if (finishBox) {
      const addBottom = area.y + area.height;
      const gap = finishBox.y - addBottom;
      const halfGap = gap / 2;
      clickY = addBottom + halfGap;
    } else {
      clickY = area.y + area.height + 48;
    }
  } else {
    const box = await ((await list.isVisible()) ? list : surface).boundingBox();
    expect(box).not.toBeNull();
    const area = box as { x: number; y: number; width: number; height: number };
    const halfWidth = area.width / 2;
    midX = area.x + halfWidth;
    clickY = area.y + area.height - 24;
  }
  await page.mouse.dblclick(midX, clickY);
};

test.describe('Quick-add Alt+Enter subtasks', () => {
  test('creates nested subtasks without a depth limit', async ({
    page,
    workViewPage,
  }, testInfo) => {
    await workViewPage.waitForTaskList();
    await openQuickAdd(page);

    await expect(page.locator('textarea.e2e-quick-add-input')).toBeVisible({
      timeout: 10000,
    });
    await page.locator('textarea.e2e-quick-add-input').fill('Дзвінок клієнту');
    await page.keyboard.press('Alt+Enter');

    const subInput = page.locator('textarea.e2e-quick-add-subtask');
    await expect(subInput).toBeVisible({ timeout: 10000 });

    const parent = page.locator('task').filter({ hasText: 'Дзвінок клієнту' }).first();
    // Поки підзадач ще немає, .sub-tasks не рендериться — рядок у слоті під батьком
    await expect(parent.locator('textarea.e2e-quick-add-subtask')).toBeVisible();

    await subInput.fill('Підготувати порядок денний');
    await page.keyboard.press('Shift+Enter');
    await expect(
      parent.locator('.sub-tasks task-title').filter({
        hasText: 'Підготувати порядок денний',
      }),
    ).toBeVisible();
    await expect(page.locator('textarea.e2e-quick-add-subtask')).toBeVisible();
    await expect(page.locator('textarea.e2e-quick-add-subtask')).toHaveValue('');

    await page.locator('textarea.e2e-quick-add-subtask').fill('Надіслати запрошення');
    await page.keyboard.press('Shift+Enter');
    await expect(
      parent.locator('.sub-tasks task-title').filter({ hasText: 'Надіслати запрошення' }),
    ).toBeVisible();

    // Alt+Enter на порожньому рядку 2-го рівня відкриває онука: глибина не обмежена.
    await page.locator('textarea.e2e-quick-add-subtask').fill('');
    await page.keyboard.press('Alt+Enter');
    await page.locator('textarea.e2e-quick-add-subtask').fill('Зарезервувати залу');
    await page.keyboard.press('Shift+Enter');
    const secondLevel = parent
      .locator('.sub-tasks task')
      .filter({ hasText: 'Надіслати запрошення' })
      .first();
    await expect(
      secondLevel
        .locator('.sub-tasks task-title')
        .filter({ hasText: 'Зарезервувати залу' }),
    ).toBeVisible();
    await expect(page.locator('textarea.e2e-quick-add-subtask')).toBeVisible();

    // Порожній Esc піднімає на один рівень. З онука другий Esc повертає на верх.
    const subtaskInput = page.locator('textarea.e2e-quick-add-subtask');
    await subtaskInput.fill('');
    await subtaskInput.press('Escape');
    await expect(subtaskInput).toBeVisible();
    await subtaskInput.press('Escape');
    await expect(subtaskInput).toHaveCount(0);
    await expect(page.locator('textarea.e2e-quick-add-input')).toBeVisible();

    // Повернути рядок підзадачі для скріна: Alt+Enter на порожньому верхньому рядку
    await page.keyboard.press('Alt+Enter');
    await expect(page.locator('textarea.e2e-quick-add-subtask')).toBeVisible();
    // dev-банер e2e («data will not be persisted») ховаємо зі скріна
    await page.addStyleTag({
      content:
        'snack-bar-container, .mat-mdc-snack-bar-container { display: none !important; }',
    });
    await page.screenshot({
      path: testInfo.outputPath('pr5-subtasks.png'),
      fullPage: false,
    });
  });
});
