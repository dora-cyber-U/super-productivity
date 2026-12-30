import { deletedWithSubsKey } from './task-ui.effects';
import { T } from '../../../t.const';

describe('deletedWithSubsKey', () => {
  it('uses Ukrainian plural forms', () => {
    expect(deletedWithSubsKey(1)).toBe(T.F.TASK.S.DELETED_WITH_SUBS_ONE);
    expect(deletedWithSubsKey(2)).toBe(T.F.TASK.S.DELETED_WITH_SUBS_FEW);
    expect(deletedWithSubsKey(5)).toBe(T.F.TASK.S.DELETED_WITH_SUBS_MANY);
    expect(deletedWithSubsKey(21)).toBe(T.F.TASK.S.DELETED_WITH_SUBS_ONE);
  });
});
