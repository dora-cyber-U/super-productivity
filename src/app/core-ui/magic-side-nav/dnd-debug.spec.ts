import { Log } from '../../core/log';
import {
  dndDebugListenerCount,
  isDndDebugEnabled,
  logDndReject,
  startDndDebug,
} from './dnd-debug';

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

  it('does not attach listeners while debug is off', () => {
    localStorage.removeItem('tmDndDebug');
    const add = spyOn(window, 'addEventListener').and.callThrough();
    expect(startDndDebug()).toBeFalse();
    expect(add).not.toHaveBeenCalled();
    expect(dndDebugListenerCount()).toBe(0);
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
