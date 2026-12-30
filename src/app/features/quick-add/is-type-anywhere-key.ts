import { Task } from '../tasks/task.model';

export interface TypeAnywhereGuardOptions {
  hasOpenDialog: boolean;
  isMultiSelectActive: boolean;
  isDragging: boolean;
  hasOpenMenu: boolean;
}

const EDITABLE_SELECTOR = [
  'input',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[contenteditable="plaintext-only"]',
  '.cdk-overlay-pane',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(',');

/**
 * Перевіряє, чи натискання клавіші має запустити «друк без кліку» у списку задач.
 * Ігнорує комбінації з Ctrl/Meta/Alt, службові клавіші, пробіл, а також події,
 * коли фокус усередині поля вводу, модального діалогу або відкритого меню.
 */
export const isTypeAnywhereKey = (
  ev: KeyboardEvent,
  opts: TypeAnywhereGuardOptions,
): boolean => {
  if (ev.defaultPrevented || ev.isComposing) {
    return false;
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) {
    return false;
  }
  if (
    opts.hasOpenDialog ||
    opts.isMultiSelectActive ||
    opts.isDragging ||
    opts.hasOpenMenu
  ) {
    return false;
  }
  // Лише один друкований непробільний символ (літера, цифра тощо)
  if (!ev.key || ev.key.length !== 1 || !/\S/.test(ev.key)) {
    return false;
  }

  const target = ev.target instanceof Element ? ev.target : null;
  if (target?.closest(EDITABLE_SELECTOR)) {
    return false;
  }
  const activeEl = target?.ownerDocument?.activeElement;
  if (activeEl instanceof Element && activeEl.closest(EDITABLE_SELECTOR)) {
    return false;
  }
  return true;
};

/**
 * Визначає `parentId` для нової задачі при друці без кліку:
 * нова задача створюється на ТОМУ САМОМУ рівні вкладеності, що й виділена задача.
 * - Нічого не виділено або виділена верхня задача → `null` (верхній рівень).
 * - Виділена підзадача рівня N → `parentId` цієї підзадачі (сусід того самого рівня N).
 */
export const resolveTypeAnywhereParentId = (
  selectedTaskId: string | null | undefined,
  entities: Record<string, Pick<Task, 'id' | 'parentId'> | undefined>,
): string | null => {
  if (!selectedTaskId) {
    return null;
  }
  const selected = entities[selectedTaskId];
  if (!selected) {
    return null;
  }
  return selected.parentId ?? null;
};
