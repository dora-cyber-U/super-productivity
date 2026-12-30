export interface TreeTaskRef {
  id: string;
  parentId?: string | null;
  subTaskIds?: readonly string[];
}

export type TreeConsistencyIssue =
  | { kind: 'missing-child'; parentId: string; childId: string }
  | {
      kind: 'parent-mismatch';
      parentId: string;
      childId: string;
      childParentId: string | null;
    }
  | { kind: 'duplicate-child'; parentId: string; childId: string }
  | { kind: 'listed-under-two-parents'; childId: string; parentIds: string[] }
  | { kind: 'orphan'; childId: string; parentId: string }
  | { kind: 'cycle'; taskId: string }
  | { kind: 'unlisted-child'; parentId: string; childId: string };

/**
 * Read-only tree check. Compares `parent.subTaskIds` with `child.parentId`
 * and reports missing ids, duplicates, cycles, orphans, and a child listed
 * under two parents. It never mutates the input.
 */
export const checkTaskTree = (
  entities: Record<string, TreeTaskRef | undefined>,
): TreeConsistencyIssue[] => {
  const issues: TreeConsistencyIssue[] = [];
  const listedUnder = new Map<string, string[]>();

  for (const task of Object.values(entities)) {
    if (!task) {
      continue;
    }
    const seen = new Set<string>();
    for (const childId of task.subTaskIds ?? []) {
      if (seen.has(childId)) {
        issues.push({ kind: 'duplicate-child', parentId: task.id, childId });
      }
      seen.add(childId);
      const parents = listedUnder.get(childId) ?? [];
      parents.push(task.id);
      listedUnder.set(childId, parents);
      const child = entities[childId];
      if (!child) {
        issues.push({ kind: 'missing-child', parentId: task.id, childId });
        continue;
      }
      if ((child.parentId ?? null) !== task.id) {
        issues.push({
          kind: 'parent-mismatch',
          parentId: task.id,
          childId,
          childParentId: child.parentId ?? null,
        });
      }
    }
  }

  for (const [childId, parentIds] of listedUnder) {
    if (parentIds.length > 1) {
      issues.push({ kind: 'listed-under-two-parents', childId, parentIds });
    }
  }

  for (const task of Object.values(entities)) {
    if (!task?.parentId) {
      continue;
    }
    const parent = entities[task.parentId];
    if (!parent) {
      issues.push({ kind: 'orphan', childId: task.id, parentId: task.parentId });
      continue;
    }
    if (!(parent.subTaskIds ?? []).includes(task.id)) {
      issues.push({
        kind: 'unlisted-child',
        parentId: parent.id,
        childId: task.id,
      });
    }
    const seen = new Set<string>();
    let current: string | undefined = task.id;
    while (current) {
      if (seen.has(current)) {
        issues.push({ kind: 'cycle', taskId: task.id });
        break;
      }
      seen.add(current);
      current = entities[current]?.parentId ?? undefined;
    }
  }

  return issues;
};
