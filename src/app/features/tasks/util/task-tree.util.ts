type TreeTask = {
  parentId?: string;
  subTaskIds?: readonly string[];
};

type TaskLookup =
  | { entities: Record<string, TreeTask | undefined> }
  | Record<string, TreeTask | undefined>;

const isStateLookup = (
  lookup: TaskLookup,
): lookup is { entities: Record<string, TreeTask | undefined> } =>
  !!lookup &&
  typeof lookup === 'object' &&
  'entities' in lookup &&
  !!lookup.entities &&
  typeof lookup.entities === 'object' &&
  !('parentId' in lookup.entities) &&
  !('subTaskIds' in lookup.entities);

const entitiesOf = (lookup: TaskLookup): Record<string, TreeTask | undefined> =>
  isStateLookup(lookup)
    ? lookup.entities
    : (lookup as Record<string, TreeTask | undefined>);

const childrenByParentId = (
  entities: Record<string, TreeTask | undefined>,
): Map<string, string[]> => {
  const map = new Map<string, string[]>();
  for (const id of Object.keys(entities)) {
    const parentId = entities[id]?.parentId;
    if (!parentId) {
      continue;
    }
    const list = map.get(parentId);
    if (list) {
      list.push(id);
    } else {
      map.set(parentId, [id]);
    }
  }
  return map;
};

/**
 * Walks `parentId` from `startId` and returns true when `taskId` is reached.
 * Used everywhere a nest can happen so a task can never sit under itself or
 * one of its descendants.
 */
export const wouldCreateTaskCycle = (
  lookup: TaskLookup,
  taskId: string,
  newParentId: string,
): boolean => {
  if (!taskId || !newParentId || taskId === newParentId) {
    return true;
  }
  const entities = entitiesOf(lookup);
  let current: string | undefined = newParentId;
  const visited = new Set<string>();
  while (current) {
    if (current === taskId) {
      return true;
    }
    if (visited.has(current)) {
      return false;
    }
    visited.add(current);
    current = entities[current]?.parentId;
  }
  return false;
};

export const collectDescendantIds = (
  lookup: TaskLookup,
  taskId: string,
  payloadSubTaskIds: readonly string[] = [],
): string[] => {
  const entities = entitiesOf(lookup);
  const reverseChildren = childrenByParentId(entities);
  const ids: string[] = [];
  const seen = new Set<string>([taskId]);
  const queue = [
    ...payloadSubTaskIds,
    ...(entities[taskId]?.subTaskIds ?? []),
    ...(reverseChildren.get(taskId) ?? []),
  ];

  while (queue.length) {
    const id = queue.shift() as string;
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
    const child = entities[id];
    queue.push(...(child?.subTaskIds ?? []), ...(reverseChildren.get(id) ?? []));
  }
  return ids;
};

export const collectAncestorIds = (lookup: TaskLookup, taskId: string): string[] => {
  const entities = entitiesOf(lookup);
  const ids: string[] = [];
  const visited = new Set<string>([taskId]);
  let current = entities[taskId]?.parentId;
  while (current && !visited.has(current)) {
    visited.add(current);
    ids.push(current);
    current = entities[current]?.parentId;
  }
  return ids;
};

export const isDescendantOf = (
  lookup: TaskLookup,
  maybeDescendantId: string,
  ancestorId: string,
): boolean => collectAncestorIds(lookup, maybeDescendantId).includes(ancestorId);
