import { countNestedSubTasks } from './count-nested-sub-tasks';

describe('countNestedSubTasks', () => {
  it('повертає 0 без підзадач', () => {
    expect(countNestedSubTasks(undefined)).toBe(0);
    expect(countNestedSubTasks(null)).toBe(0);
    expect(countNestedSubTasks([])).toBe(0);
  });

  it('рахує прямих дітей', () => {
    expect(
      countNestedSubTasks([
        { id: 'a', subTasks: [] },
        { id: 'b', subTasks: [] },
      ]),
    ).toBe(2);
  });

  it('рахує вкладені рівні 3 і 4, без циклів', () => {
    const tree = [
      {
        id: 'l2',
        subTasks: [
          {
            id: 'l3',
            subTasks: [{ id: 'l4', subTasks: [] }],
          },
        ],
      },
      { id: 'l2b', subTasks: [] },
    ];
    expect(countNestedSubTasks(tree)).toBe(4);

    type CyclicNode = { id: string; subTasks: CyclicNode[] };
    const cyclic: CyclicNode[] = [{ id: 'a', subTasks: [] }];
    cyclic[0].subTasks.push({ id: 'a', subTasks: cyclic });
    expect(countNestedSubTasks(cyclic)).toBe(1);
  });
});
