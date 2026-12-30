import { Task } from '../tasks/task.model';
import { isTypeAnywhereKey, resolveTypeAnywhereParentId } from './is-type-anywhere-key';

const defaultOpts = {
  hasOpenDialog: false,
  isMultiSelectActive: false,
  isDragging: false,
  hasOpenMenu: false,
};

const makeKeyEvent = (
  key: string,
  init: KeyboardEventInit = {},
  target?: EventTarget,
): KeyboardEvent => {
  const ev = new KeyboardEvent('keydown', { key, ...init });
  if (target) {
    Object.defineProperty(ev, 'target', { value: target });
  }
  return ev;
};

describe('is-type-anywhere-key', () => {
  it('дозволяє звичайні друковані символи (латиниця, кирилиця, цифри)', () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(isTypeAnywhereKey(makeKeyEvent('a', {}, div), defaultOpts)).toBe(true);
    expect(isTypeAnywhereKey(makeKeyEvent('Ф', {}, div), defaultOpts)).toBe(true);
    expect(isTypeAnywhereKey(makeKeyEvent('7', {}, div), defaultOpts)).toBe(true);
    div.remove();
  });

  it('ігнорує Ctrl/Alt/Meta комбінації та службові клавіші', () => {
    const div = document.createElement('div');
    expect(
      isTypeAnywhereKey(makeKeyEvent('a', { ctrlKey: true }, div), defaultOpts),
    ).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('a', { altKey: true }, div), defaultOpts)).toBe(
      false,
    );
    expect(
      isTypeAnywhereKey(makeKeyEvent('a', { metaKey: true }, div), defaultOpts),
    ).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('Enter', {}, div), defaultOpts)).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('Escape', {}, div), defaultOpts)).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent(' ', {}, div), defaultOpts)).toBe(false);
  });

  it('ігнорує набір усередині input, textarea, contenteditable, діалогу або меню', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    const menuBtn = document.createElement('button');
    menu.appendChild(menuBtn);

    expect(isTypeAnywhereKey(makeKeyEvent('k', {}, input), defaultOpts)).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('k', {}, textarea), defaultOpts)).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('k', {}, editable), defaultOpts)).toBe(false);
    expect(isTypeAnywhereKey(makeKeyEvent('k', {}, menuBtn), defaultOpts)).toBe(false);
    expect(
      isTypeAnywhereKey(makeKeyEvent('k'), { ...defaultOpts, hasOpenDialog: true }),
    ).toBe(false);
    expect(
      isTypeAnywhereKey(makeKeyEvent('k'), { ...defaultOpts, hasOpenMenu: true }),
    ).toBe(false);
  });

  it('resolveTypeAnywhereParentId наслідує рівень вкладеності виділеної задачі', () => {
    const entities: Record<string, Pick<Task, 'id' | 'parentId'>> = {
      root: { id: 'root' },
      sub2: { id: 'sub2', parentId: 'root' },
      sub3: { id: 'sub3', parentId: 'sub2' },
      sub4: { id: 'sub4', parentId: 'sub3' },
    };

    expect(resolveTypeAnywhereParentId(null, entities)).toBeNull();
    expect(resolveTypeAnywhereParentId('root', entities)).toBeNull();
    expect(resolveTypeAnywhereParentId('sub2', entities)).toBe('root');
    expect(resolveTypeAnywhereParentId('sub3', entities)).toBe('sub2');
    expect(resolveTypeAnywhereParentId('sub4', entities)).toBe('sub3');
  });
});
