import { TaskWithSubTasks } from '../task.model';

type NestedNode = Pick<TaskWithSubTasks, 'id'> & {
  readonly subTasks?: readonly NestedNode[];
};

/**
 * Рахує всі вкладені підзадачі в гілці (діти, онуки, правнуки…).
 * Для бейджа згорнутого батька: скільки рядків зараз сховано.
 */
export const countNestedSubTasks = (subTasks?: readonly NestedNode[] | null): number => {
  if (!subTasks?.length) {
    return 0;
  }
  let total = 0;
  const walk = (nodes: readonly NestedNode[], visited: Set<string>): void => {
    for (const node of nodes) {
      if (!node) {
        continue;
      }
      if (node.id) {
        if (visited.has(node.id)) {
          continue;
        }
        visited.add(node.id);
      }
      total++;
      if (node.subTasks?.length) {
        walk(node.subTasks, visited);
      }
    }
  };
  walk(subTasks, new Set<string>());
  return total;
};
