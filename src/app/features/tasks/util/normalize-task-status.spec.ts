import { normalizeTaskStatus } from './normalize-task-status';

describe('normalizeTaskStatus', () => {
  it('treats a missing status as not started or done from isDone', () => {
    expect(normalizeTaskStatus({ isDone: false })).toBe('not_started');
    expect(normalizeTaskStatus({ isDone: true, doneOn: 1 })).toBe('done');
  });

  it('lets isDone win over a conflicting status', () => {
    expect(normalizeTaskStatus({ isDone: true, doneOn: 1, status: 'in_progress' })).toBe(
      'done',
    );
    expect(normalizeTaskStatus({ isDone: false, status: 'done' })).toBe('not_started');
  });

  it('keeps a note even when isDone is true', () => {
    expect(normalizeTaskStatus({ isDone: true, doneOn: 1, status: 'note' })).toBe('note');
  });

  it('reads a wont-do task as canceled', () => {
    expect(normalizeTaskStatus({ isDone: true, doneOn: 5, wontDoOn: 5 })).toBe(
      'canceled',
    );
  });
});
