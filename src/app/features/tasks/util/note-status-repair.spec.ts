import { tasksNeedingNoteStatusRepair } from './note-status-repair';
import { Task } from '../task.model';

const task = (partial: Partial<Task>): Task =>
  ({
    id: partial.id ?? 't1',
    isDone: false,
    ...partial,
  }) as Task;

describe('tasksNeedingNoteStatusRepair', () => {
  it('selects only notes that are marked done', () => {
    const tasks = [
      task({ id: 'note-done', status: 'note', isDone: true, doneOn: 10 }),
      task({ id: 'note-open', status: 'note', isDone: false }),
      task({ id: 'done', status: 'done', isDone: true }),
      task({ id: 'plain', isDone: true }),
    ];
    expect(tasksNeedingNoteStatusRepair(tasks).map((item) => item.id)).toEqual([
      'note-done',
    ]);
  });

  it('is empty after the note is already open', () => {
    expect(
      tasksNeedingNoteStatusRepair([
        task({ id: 'note-open', status: 'note', isDone: false }),
      ]),
    ).toEqual([]);
  });
});
