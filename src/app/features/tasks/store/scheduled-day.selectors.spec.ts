import { collectScheduledDayKeys } from '../util/scheduled-day.util';
import { selectScheduledDayKeys } from './scheduled-day.selectors';

describe('selectScheduledDayKeys', () => {
  it('returns the memoized day list from the scheduling snapshot', () => {
    const snapshot = [
      { dueDay: '2026-12-28', dueWithTime: null },
      { dueDay: null, dueWithTime: new Date(2026, 11, 29, 9, 0).getTime() },
      { dueDay: '2026-12-28', dueWithTime: null },
    ];

    expect(selectScheduledDayKeys.projector(snapshot as never, 0)).toEqual([
      '2026-12-28',
      '2026-12-29',
    ]);
    expect(collectScheduledDayKeys(snapshot, 0)).toEqual(['2026-12-28', '2026-12-29']);
  });

  it('returns the same day list for an unchanged snapshot', () => {
    const snapshot = [{ dueDay: '2026-12-15', dueWithTime: null }];
    const first = selectScheduledDayKeys.projector(snapshot as never, 0);
    const second = selectScheduledDayKeys.projector(snapshot as never, 0);

    expect(second).toEqual(first);
  });
});
