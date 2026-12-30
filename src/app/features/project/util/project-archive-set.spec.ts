import { collectProjectArchiveSet } from './project-archive-set';
import { Task } from '../../tasks/task.model';

const task = (partial: Partial<Task> & Pick<Task, 'id'>): Task =>
  ({
    title: partial.id,
    projectId: 'P',
    subTaskIds: [],
    tagIds: [],
    isDone: false,
    ...partial,
  }) as Task;

describe('collectProjectArchiveSet', () => {
  it('includes grandchildren and foreign subtasks, and records a P task under Inbox', () => {
    const tasks = [
      task({ id: 'inbox', projectId: 'INBOX', subTaskIds: ['a4'] }),
      task({ id: 'a1', isDone: true, status: 'done', doneOn: 5 }),
      task({ id: 'a2', subTaskIds: ['a2c'] }),
      task({ id: 'a2c', parentId: 'a2', subTaskIds: ['a2g', 'b1'] }),
      task({ id: 'a2g', parentId: 'a2c', status: 'postponed' }),
      task({ id: 'b1', parentId: 'a2c', projectId: 'OTHER' }),
      task({ id: 'a4', parentId: 'inbox', projectId: 'P' }),
    ];

    const set = collectProjectArchiveSet('P', tasks);
    expect(set.tasks.map((item) => item.id).sort()).toEqual([
      'a1',
      'a2',
      'a2c',
      'a2g',
      'a4',
      'b1',
    ]);
    expect(set.detachments).toEqual([{ taskId: 'a4', parentId: 'inbox', index: 0 }]);
    expect(set.tasks.find((item) => item.id === 'a1')?.isDone).toBeTrue();
    expect(set.tasks.find((item) => item.id === 'a2')?.isDone).toBeFalse();
  });
});
