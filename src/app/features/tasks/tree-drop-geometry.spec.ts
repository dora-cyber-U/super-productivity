import {
  levelForGap,
  levelFromCursorX,
  resolveTreeDrop,
  zoneFromOffset,
  type TreeDropRow,
} from './tree-drop-geometry';

const rows: TreeDropRow[] = [
  { id: 'a', level: 0, top: 0, bottom: 40, parentId: null },
  { id: 'a1', level: 1, top: 40, bottom: 80, parentId: 'a' },
  { id: 'a2', level: 1, top: 80, bottom: 120, parentId: 'a' },
  { id: 'b', level: 0, top: 120, bottom: 160, parentId: null },
];

const childrenOf = (id: string): readonly string[] => (id === 'a' ? ['a1', 'a2'] : []);
const parentOf = (id: string): string | null =>
  rows.find((row) => row.id === id)?.parentId ?? null;

describe('tree drop geometry', () => {
  it('uses the outer 25% as between and the middle 50% as inside', () => {
    expect(zoneFromOffset(4, 40)).toBe('before');
    expect(zoneFromOffset(20, 40)).toBe('inside');
    expect(zoneFromOffset(36, 40)).toBe('after');
  });

  it('chooses the between level from cursor X with a 20px step', () => {
    expect(levelFromCursorX(100, 100, 0, 1)).toBe(0);
    expect(levelFromCursorX(120, 100, 0, 1)).toBe(1);
    expect(levelFromCursorX(180, 100, 0, 1)).toBe(1);
  });

  it('allows only the child level in the gap between a parent and its first child', () => {
    expect(levelForGap(0, 1, 100, 100)).toBe(1);
    const target = resolveTreeDrop({
      rows,
      cursorX: 100,
      cursorY: 42,
      listContentLeft: 100,
      draggedIds: ['b'],
      childrenOf,
      parentOf,
    });
    expect(target?.kind).toBe('between');
    expect(target?.level).toBe(1);
    expect(target?.parentId).toBe('a');
    expect(target?.afterTaskId).toBeNull();
  });

  it('nests as the last child when the pointer is in the middle of a row', () => {
    const target = resolveTreeDrop({
      rows,
      cursorX: 140,
      cursorY: 20,
      listContentLeft: 100,
      draggedIds: ['b'],
      childrenOf,
      parentOf,
    });
    expect(target?.kind).toBe('inside');
    expect(target?.parentId).toBe('a');
    expect(target?.afterTaskId).toBe('a2');
  });

  it('forbids dropping onto the dragged row or its descendant', () => {
    const target = resolveTreeDrop({
      rows,
      cursorX: 140,
      cursorY: 60,
      listContentLeft: 100,
      draggedIds: ['a'],
      childrenOf,
      parentOf,
    });
    expect(target?.kind).toBe('forbidden');
  });

  it('inserts at the indicated gap after the last child when the cursor is left', () => {
    const target = resolveTreeDrop({
      rows,
      cursorX: 104,
      cursorY: 118,
      listContentLeft: 100,
      draggedIds: ['a1'],
      childrenOf,
      parentOf,
    });
    expect(target?.kind).toBe('between');
    expect(target?.level).toBe(0);
    expect(target?.parentId).toBeNull();
    expect(target?.afterTaskId).toBe('a');
  });
});
