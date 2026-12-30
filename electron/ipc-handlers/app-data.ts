import { app, ipcMain } from 'electron';
import { IPC } from '../shared-with-frontend/ipc-events.const';
import { getBackupDirForDisplay } from '../backup';
import { appendDndDebugLine, dndDebugLogPath } from '../dnd-debug-log';

export const initAppDataIpc = (): void => {
  ipcMain.handle(IPC.GET_PATH, (ev, name: string) => {
    return app.getPath(name as Parameters<typeof app.getPath>[0]);
  });

  ipcMain.handle(IPC.GET_BACKUP_PATH, () => getBackupDirForDisplay());

  ipcMain.handle(IPC.DND_DEBUG_START, () => dndDebugLogPath());
  ipcMain.on(IPC.DND_DEBUG_WRITE, (_ev, line: unknown) => {
    if (typeof line !== 'string' || line.length > 4000) {
      return;
    }
    appendDndDebugLine(line);
  });
};
