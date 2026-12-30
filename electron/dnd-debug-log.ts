import { app } from 'electron';
import { appendFileSync, existsSync, renameSync, statSync } from 'fs';
import { join } from 'path';

const MAX_BYTES = 1024 * 1024;

export const dndDebugLogPath = (): string =>
  join(app.getPath('userData'), 'dnd-debug.log');

/** Дописує рядок і обертає файл близько 1 МБ. Шлях фіксований у userData. */
export const appendDndDebugLine = (line: string): void => {
  const path = dndDebugLogPath();
  if (existsSync(path) && statSync(path).size >= MAX_BYTES) {
    const rotated = `${path}.1`;
    renameSync(path, rotated);
  }
  appendFileSync(path, `${line}\n`, 'utf8');
};

export const logDndDebugPathIfEnabled = (): void => {
  if (process.env['TM_DND_DEBUG'] !== '1') {
    return;
  }
  // Шлях у консоль на старті, щоб його можна було знайти без інтерфейсу.
  console.log(`[TM_DND_DEBUG] ${dndDebugLogPath()}`);
};
