import { taskStatusChanges } from './apply-task-status';

describe('taskStatusChanges', () => {
  it('writes done status and completion together', () => {
    expect(taskStatusChanges({ isDone: false }, 'done')).toEqual({
      status: 'done',
      isDone: true,
    });
  });

  it('writes an in-progress status without touching completion', () => {
    expect(taskStatusChanges({ isDone: false }, 'in_progress')).toEqual({
      status: 'in_progress',
    });
  });
});
