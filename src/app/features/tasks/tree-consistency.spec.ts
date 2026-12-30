import { checkTaskTree, type TreeTaskRef } from './tree-consistency';

const tree = (tasks: TreeTaskRef[]): Record<string, TreeTaskRef | undefined> =>
  Object.fromEntries(tasks.map((task) => [task.id, task]));

describe('checkTaskTree', () => {
  it('accepts a consistent parent and child pair', () => {
    expect(
      checkTaskTree(
        tree([
          { id: 'p', subTaskIds: ['c'] },
          { id: 'c', parentId: 'p', subTaskIds: [] },
        ]),
      ),
    ).toEqual([]);
  });

  it('reports a child whose parentId does not match the listing parent', () => {
    const issues = checkTaskTree(
      tree([
        { id: 'p', subTaskIds: ['c'] },
        { id: 'c', parentId: 'other', subTaskIds: [] },
        { id: 'other', subTaskIds: [] },
      ]),
    );
    expect(issues.some((issue) => issue.kind === 'parent-mismatch')).toBeTrue();
  });

  it('reports a missing child id, a duplicate, and a child listed twice', () => {
    const issues = checkTaskTree(
      tree([
        { id: 'p', subTaskIds: ['missing', 'c', 'c'] },
        { id: 'q', subTaskIds: ['c'] },
        { id: 'c', parentId: 'p', subTaskIds: [] },
      ]),
    );
    expect(issues.map((issue) => issue.kind)).toContain('missing-child');
    expect(issues.map((issue) => issue.kind)).toContain('duplicate-child');
    expect(issues.map((issue) => issue.kind)).toContain('listed-under-two-parents');
  });

  it('reports an orphan and a child the parent does not list', () => {
    const issues = checkTaskTree(
      tree([
        { id: 'p', subTaskIds: [] },
        { id: 'c', parentId: 'p', subTaskIds: [] },
        { id: 'lost', parentId: 'gone', subTaskIds: [] },
      ]),
    );
    expect(issues.map((issue) => issue.kind)).toContain('unlisted-child');
    expect(issues.map((issue) => issue.kind)).toContain('orphan');
  });

  it('reports a cycle', () => {
    const issues = checkTaskTree(
      tree([
        { id: 'a', parentId: 'b', subTaskIds: ['b'] },
        { id: 'b', parentId: 'a', subTaskIds: ['a'] },
      ]),
    );
    expect(issues.some((issue) => issue.kind === 'cycle')).toBeTrue();
  });
});
