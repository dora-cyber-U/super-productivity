import { Task } from '../task.model';
import {
  collectAncestorIds,
  collectDescendantIds,
  isDescendantOf,
  wouldCreateTaskCycle,
} from './task-tree.util';

const task = (id: string, extra: Partial<Task> = {}): Task =>
  ({
    id,
    title: id,
    subTaskIds: [],
    tagIds: [],
    ...extra,
  }) as Task;

describe('task-tree.util', () => {
  const entities: Record<string, Task> = {
    a: task('a', { subTaskIds: ['b'] }),
    b: task('b', { parentId: 'a', subTaskIds: ['c'] }),
    c: task('c', { parentId: 'b', subTaskIds: ['d'] }),
    d: task('d', { parentId: 'c' }),
    e: task('e'),
  };

  it('detects self-nesting and descendant cycles', () => {
    expect(wouldCreateTaskCycle(entities, 'a', 'a')).toBe(true);
    expect(wouldCreateTaskCycle(entities, 'a', 'd')).toBe(true);
    expect(wouldCreateTaskCycle(entities, 'b', 'c')).toBe(true);
    expect(wouldCreateTaskCycle(entities, 'd', 'e')).toBe(false);
    expect(wouldCreateTaskCycle(entities, 'e', 'd')).toBe(false);
  });

  it('collects descendants through three or more levels', () => {
    expect(collectDescendantIds(entities, 'a')).toEqual(['b', 'c', 'd']);
    expect(collectDescendantIds(entities, 'b')).toEqual(['c', 'd']);
    expect(collectDescendantIds(entities, 'd')).toEqual([]);
  });

  it('collects ancestors and descendant checks at any depth', () => {
    expect(collectAncestorIds(entities, 'd')).toEqual(['c', 'b', 'a']);
    expect(isDescendantOf(entities, 'd', 'a')).toBe(true);
    expect(isDescendantOf(entities, 'e', 'a')).toBe(false);
  });
});
