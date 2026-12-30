import { Log } from '../../core/log';

export type DndRejectCode =
  | 'NO_ACTIVE_DRAG'
  | 'ALREADY_HANDLED'
  | 'ESCAPE'
  | 'NO_PROJECT_HIT'
  | 'NO_ACTIVE_TASK'
  | 'NOOP_SAME_PROJECT'
  | 'NO_POINTER'
  | 'NO_TAG_HIT'
  | 'TREE_NO_TARGET'
  | 'TREE_FORBIDDEN'
  | 'TREE_NOOP';

export type DndAcceptCode = 'PROJECT_DROP' | 'TREE_DROP' | 'CALENDAR_DROP' | 'LIST_DROP';

type DndDetail = {
  dragId?: number | null;
  taskId?: string | null;
  projectId?: string | null;
  source?: string | null;
};

const POINTER_EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'mousedown',
  'mousemove',
  'mouseup',
  'touchstart',
  'touchmove',
  'touchend',
] as const;

let listenersAttached = false;

export const isDndDebugEnabled = (): boolean => {
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('tmDndDebug') === '1'
    ) {
      return true;
    }
  } catch {
    // Приватний режим може кинути виняток на localStorage.
  }
  const env = (globalThis as { TM_DND_DEBUG?: string }).TM_DND_DEBUG;
  if (env === '1') {
    return true;
  }
  try {
    return typeof process !== 'undefined' && process.env?.['TM_DND_DEBUG'] === '1';
  } catch {
    return false;
  }
};

const elementLabel = (el: Element): string => {
  const html = el as HTMLElement;
  const taskId = html.dataset?.['taskId'] ?? '';
  const projectId = html.dataset?.['projectId'] ?? '';
  const tag = el.tagName.toLowerCase();
  return `${tag}${taskId ? `#${taskId}` : ''}${projectId ? `@${projectId}` : ''}`;
};

const writeLine = (fields: {
  kind?: string;
  code?: string;
  x?: number | null;
  y?: number | null;
  dpr?: number;
  top?: string | null;
  dragId?: number | null;
  taskId?: string | null;
  projectId?: string | null;
  source?: string | null;
}): void => {
  const kind = fields.kind ?? null;
  const code = fields.code ?? null;
  const x = fields.x ?? null;
  const y = fields.y ?? null;
  const dpr = fields.dpr ?? null;
  const top = fields.top ?? null;
  const dragId = fields.dragId ?? null;
  const taskId = fields.taskId ?? null;
  const projectId = fields.projectId ?? null;
  const source = fields.source ?? null;
  // Діагностика DnD: лише координати, коди й id. Назв задач тут немає.
  /* eslint-disable local-rules/no-user-content-in-logs -- поля журналу закриті: id, координати, коди */
  Log.log({
    dnd: 'TM_DND_DEBUG',
    kind,
    code,
    x,
    y,
    dpr,
    top,
    dragId,
    taskId,
    projectId,
    source,
  });
  /* eslint-enable local-rules/no-user-content-in-logs */
  const ea = (
    globalThis as {
      ea?: { dndDebugWrite?: (entry: string) => void };
    }
  ).ea;
  ea?.dndDebugWrite?.(
    JSON.stringify({
      dnd: 'TM_DND_DEBUG',
      kind,
      code,
      x,
      y,
      dpr,
      top,
      dragId,
      taskId,
      projectId,
      source,
    }),
  );
};

const topElements = (x: number, y: number): string =>
  document
    .elementsFromPoint(x, y)
    .slice(0, 5)
    .map((el) => elementLabel(el))
    .join('|');

const onPointerLike = (event: Event): void => {
  const point = event as PointerEvent & TouchEvent & MouseEvent;
  const touch = point.changedTouches?.[0] ?? point.touches?.[0];
  const x = touch?.clientX ?? point.clientX ?? null;
  const y = touch?.clientY ?? point.clientY ?? null;
  writeLine({
    kind: event.type,
    x,
    y,
    dpr: window.devicePixelRatio,
    top: x != null && y != null ? topElements(x, y) : null,
  });
};

/** Слухачі вішаються лише коли діагностику ввімкнено. */
export const startDndDebug = (): boolean => {
  if (!isDndDebugEnabled() || listenersAttached) {
    return false;
  }
  listenersAttached = true;
  for (const type of POINTER_EVENTS) {
    window.addEventListener(type, onPointerLike, { capture: true, passive: true });
  }
  const ea = (
    globalThis as {
      ea?: { dndDebugStart?: () => Promise<string> };
    }
  ).ea;
  if (ea?.dndDebugStart) {
    void ea.dndDebugStart().then((path) => {
      /* eslint-disable local-rules/no-user-content-in-logs -- шлях файлу діагностики, без даних користувача */
      Log.log({ dnd: 'TM_DND_DEBUG', dndLogPath: path });
      /* eslint-enable local-rules/no-user-content-in-logs */
    });
  }
  return true;
};

export const dndDebugListenerCount = (): number =>
  listenersAttached ? POINTER_EVENTS.length : 0;

export const logDndCdk = (
  name: 'cdkDragStarted' | 'cdkDragEnded' | 'cdkDropListDropped',
  detail: DndDetail = {},
): void => {
  if (!isDndDebugEnabled()) {
    return;
  }
  writeLine({
    kind: name,
    dragId: detail.dragId ?? null,
    taskId: detail.taskId ?? null,
    projectId: detail.projectId ?? null,
    source: detail.source ?? null,
  });
};

export const logDndAccept = (code: DndAcceptCode, detail: DndDetail = {}): void => {
  if (!isDndDebugEnabled()) {
    return;
  }
  writeLine({
    code,
    dragId: detail.dragId ?? null,
    taskId: detail.taskId ?? null,
    projectId: detail.projectId ?? null,
    source: detail.source ?? null,
  });
};

/** Код відмови. Мовчить, доки TM_DND_DEBUG вимкнено. */
export const logDndReject = (code: DndRejectCode, detail: DndDetail = {}): void => {
  if (!isDndDebugEnabled()) {
    return;
  }
  writeLine({
    code,
    dragId: detail.dragId ?? null,
    taskId: detail.taskId ?? null,
    projectId: detail.projectId ?? null,
    source: detail.source ?? null,
  });
};
