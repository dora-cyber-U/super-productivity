/** Appendix G: between zones are the outer 25% of a row; the middle 50% nests. */
export const TREE_DROP_EDGE_RATIO = 0.25;
/** LeaderTask level step. Matches `--tree-indent`. */
export const TREE_DROP_INDENT_PX = 20;

export type TreeDropZone = 'before' | 'inside' | 'after';

export interface TreeDropRow {
  id: string;
  level: number;
  top: number;
  bottom: number;
  parentId: string | null;
}

export interface TreeDropTarget {
  kind: 'between' | 'inside' | 'forbidden';
  rowId: string;
  parentId: string | null;
  afterTaskId: string | null;
  level: number;
  lineY: number;
  lineX: number;
}

export const zoneFromOffset = (offsetY: number, height: number): TreeDropZone => {
  const ratio = offsetY / Math.max(height, 1);
  if (ratio < TREE_DROP_EDGE_RATIO) {
    return 'before';
  }
  if (ratio > 1 - TREE_DROP_EDGE_RATIO) {
    return 'after';
  }
  return 'inside';
};

/**
 * Level from cursor X in 20px steps, clamped to the allowed range.
 * `minLevel` and `maxLevel` are inclusive and may be passed in either order.
 */
export const levelFromCursorX = (
  cursorX: number,
  listContentLeft: number,
  minLevel: number,
  maxLevel: number,
): number => {
  const raw = Math.round((cursorX - listContentLeft) / TREE_DROP_INDENT_PX);
  const low = Math.min(minLevel, maxLevel);
  const high = Math.max(minLevel, maxLevel);
  return Math.min(high, Math.max(low, raw));
};

/**
 * LEVEL RULE: U is the row above the gap, L the row below (0 if none).
 * If L > U the gap sits between a parent and its first child, so the only
 * valid level is L. Otherwise valid levels are [L .. U], chosen by cursor X.
 */
export const levelForGap = (
  upperLevel: number,
  lowerLevel: number,
  cursorX: number,
  listContentLeft: number,
): number => {
  if (lowerLevel > upperLevel) {
    return lowerLevel;
  }
  return levelFromCursorX(cursorX, listContentLeft, lowerLevel, upperLevel);
};

export const subtreeIds = (
  rootId: string,
  childrenOf: (id: string) => readonly string[],
): Set<string> => {
  const ids = new Set<string>([rootId]);
  const walk = (id: string): void => {
    for (const child of childrenOf(id)) {
      if (!ids.has(child)) {
        ids.add(child);
        walk(child);
      }
    }
  };
  walk(rootId);
  return ids;
};

const ancestorIds = (id: string, parentOf: (id: string) => string | null): string[] => {
  const ids: string[] = [];
  let current = parentOf(id);
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    ids.push(current);
    current = parentOf(current);
  }
  return ids;
};

const blockedIds = (
  draggedIds: readonly string[],
  childrenOf: (id: string) => readonly string[],
  parentOf: (id: string) => string | null,
): Set<string> => {
  const blocked = new Set<string>();
  for (const id of draggedIds) {
    for (const member of subtreeIds(id, childrenOf)) {
      blocked.add(member);
    }
    for (const ancestor of ancestorIds(id, parentOf)) {
      blocked.add(ancestor);
    }
  }
  return blocked;
};

/** Nearest row at or above `fromIndex` whose level is `level`. */
const rowAtLevelAbove = (
  rows: readonly TreeDropRow[],
  fromIndex: number,
  level: number,
): TreeDropRow | null => {
  for (let i = fromIndex; i >= 0; i--) {
    if (rows[i].level === level) {
      return rows[i];
    }
    if (rows[i].level < level) {
      return null;
    }
  }
  return null;
};

/**
 * Resolve the drop under the pointer from the visible row boxes.
 * Parent and sibling index come from the gap and the chosen level, never
 * from a flat CDK list index.
 */
export const resolveTreeDrop = (opts: {
  rows: readonly TreeDropRow[];
  cursorX: number;
  cursorY: number;
  listContentLeft: number;
  draggedIds: readonly string[];
  childrenOf: (id: string) => readonly string[];
  parentOf: (id: string) => string | null;
}): TreeDropTarget | null => {
  const index = opts.rows.findIndex(
    (candidate) => opts.cursorY >= candidate.top && opts.cursorY <= candidate.bottom,
  );
  if (index < 0) {
    return null;
  }
  const row = opts.rows[index];
  const blocked = blockedIds(opts.draggedIds, opts.childrenOf, opts.parentOf);
  const zone = zoneFromOffset(opts.cursorY - row.top, row.bottom - row.top);

  if (zone === 'inside') {
    if (blocked.has(row.id)) {
      return forbidden(row, opts.listContentLeft);
    }
    const children = opts
      .childrenOf(row.id)
      .filter((id) => !opts.draggedIds.includes(id));
    const childLevel = row.level + 1;
    const childIndent = childLevel * TREE_DROP_INDENT_PX;
    const midY = (row.top + row.bottom) / 2;
    return {
      kind: 'inside',
      rowId: row.id,
      parentId: row.id,
      afterTaskId: children.at(-1) ?? null,
      level: childLevel,
      lineY: Math.round(midY),
      lineX: Math.round(opts.listContentLeft + childIndent),
    };
  }

  const upper = zone === 'before' ? (opts.rows[index - 1] ?? null) : row;
  const lower = zone === 'before' ? row : (opts.rows[index + 1] ?? null);
  const upperLevel = upper?.level ?? 0;
  const lowerLevel = lower?.level ?? 0;
  const level = levelForGap(upperLevel, lowerLevel, opts.cursorX, opts.listContentLeft);
  const upperIndex = upper
    ? opts.rows.findIndex((candidate) => candidate.id === upper.id)
    : -1;

  let parentId: string | null = null;
  if (level > 0) {
    const parentRow =
      upper && upper.level === level - 1
        ? upper
        : rowAtLevelAbove(opts.rows, upperIndex, level - 1);
    parentId = parentRow?.id ?? null;
  }

  if (
    (parentId && blocked.has(parentId)) ||
    (lower && blocked.has(lower.id) && zone === 'before' && lower.level === level)
  ) {
    // Dropping a selection beside itself is allowed; dropping into its own
    // subtree or beside a row whose ancestor is selected is not.
    if (parentId && blocked.has(parentId) && opts.draggedIds.includes(parentId)) {
      return forbidden(row, opts.listContentLeft, level);
    }
  }
  if (
    parentId &&
    opts.draggedIds.some((id) => subtreeIds(id, opts.childrenOf).has(parentId))
  ) {
    return forbidden(row, opts.listContentLeft, level);
  }

  const afterTaskId = previousSiblingAtLevel(
    opts.rows,
    upperIndex,
    level,
    parentId,
    opts.draggedIds,
  );
  const betweenIndent = level * TREE_DROP_INDENT_PX;
  return {
    kind: 'between',
    rowId: row.id,
    parentId,
    afterTaskId,
    level,
    lineY: Math.round(zone === 'before' ? row.top : row.bottom),
    lineX: Math.round(opts.listContentLeft + betweenIndent),
  };
};

const forbidden = (
  row: TreeDropRow,
  listContentLeft: number,
  level = row.level,
): TreeDropTarget => ({
  kind: 'forbidden',
  rowId: row.id,
  parentId: row.id,
  afterTaskId: null,
  level,
  lineY: Math.round(row.top),
  lineX: Math.round(listContentLeft),
});

const previousSiblingAtLevel = (
  rows: readonly TreeDropRow[],
  upperIndex: number,
  level: number,
  parentId: string | null,
  draggedIds: readonly string[],
): string | null => {
  for (let i = upperIndex; i >= 0; i--) {
    const candidate = rows[i];
    if (candidate.level < level) {
      return null;
    }
    if (
      candidate.level === level &&
      (candidate.parentId ?? null) === parentId &&
      !draggedIds.includes(candidate.id)
    ) {
      return candidate.id;
    }
  }
  return null;
};
