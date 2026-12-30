import { Log } from '../../core/log';
import { isDndDebugEnabled, logDndReject } from './dnd-debug';

describe('dnd debug toggle', () => {
  afterEach(() => {
    localStorage.removeItem('tmDndDebug');
  });

  it('is off by default', () => {
    localStorage.removeItem('tmDndDebug');
    expect(isDndDebugEnabled()).toBeFalse();
  });

  it('turns on from localStorage tmDndDebug=1', () => {
    localStorage.setItem('tmDndDebug', '1');
    expect(isDndDebugEnabled()).toBeTrue();
  });

  it('logs a reject code only when enabled', () => {
    const info = spyOn(Log, 'log');
    localStorage.removeItem('tmDndDebug');
    logDndReject('NO_PROJECT_HIT', { dragId: 1 });
    expect(info).not.toHaveBeenCalled();
    localStorage.setItem('tmDndDebug', '1');
    logDndReject('NO_PROJECT_HIT', { dragId: 1 });
    expect(info).toHaveBeenCalled();
  });
});
