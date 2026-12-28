import { TaskWithSubTasks } from '../task.model';
import { isDBDateStr } from '../../../util/get-db-date-str';
import { isSafeDueWithTime } from '../../../util/is-today.util';
import { countBranchSubTaskProgress } from './get-sub-task-progress';

/** Поріг попередження «ризик невиконання»: менше 24 годин до строку. */
export const TASK_AT_RISK_WINDOW_MS = 24 * 60 * 60 * 1000;

export type TaskProgressBarTone = 'green' | 'yellow' | 'red';

export interface TaskProgressBarState {
  /** Ширина заповнення смужки (0..100). */
  percent: number;
  /** Колір смужки: зелена (норма), жовта (ризик < 24 год без старту), червона (прострочена). */
  tone: TaskProgressBarTone;
  /** Чи показувати смужку прогресу в рядку задачі. */
  visible: boolean;
}

type ProgressTask = Pick<
  TaskWithSubTasks,
  'isDone' | 'timeSpent' | 'timeEstimate' | 'dueWithTime' | 'dueDay'
> & {
  readonly subTasks?: readonly ProgressTaskNode[];
};

type ProgressTaskNode = Pick<TaskWithSubTasks, 'isDone'> & {
  readonly id?: string;
  readonly subTasks?: readonly ProgressTaskNode[];
};

/**
 * Обчислює момент строку задачі в мілісекундах (локальний час):
 * - якщо є коректний `dueWithTime` — беремо його напряму;
 * - якщо є `dueDay` (YYYY-MM-DD) — беремо кінець відповідного локального дня (23:59:59.999).
 */
export const getTaskDueTimestampMs = (
  task: Pick<TaskWithSubTasks, 'dueWithTime' | 'dueDay'>,
): number | null => {
  if (isSafeDueWithTime(task.dueWithTime)) {
    return task.dueWithTime;
  }
  if (task.dueDay && isDBDateStr(task.dueDay)) {
    const [yearStr, monthStr, dayStr] = task.dueDay.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
    }
  }
  return null;
};

/**
 * Визначає, чи запущена задача в роботу:
 * зараз активна (таймер іде) або вже має витрачений час і ще не виконана.
 */
export const isTaskInProgress = (
  task: Pick<TaskWithSubTasks, 'isDone' | 'timeSpent'>,
  isCurrent: boolean,
): boolean => {
  if (task.isDone) {
    return false;
  }
  return isCurrent || (typeof task.timeSpent === 'number' && task.timeSpent > 0);
};

/**
 * Розраховує стан кольорової смужки прогресу для рядка задачі в таблиці LeaderTask:
 * - **Червона**: строк минув, а задача не виконана.
 * - **Жовта**: до строку лишилося строго менше 24 год і задача ще не запущена в роботу
 *   (не виконана, не активна і `timeSpent === 0`).
 * - **Зелена**: нормальний прогрес виконання (частка виконаних підзадач у гілці
 *   або `timeSpent / timeEstimate`, або 100% для виконаної задачі).
 */
export const getTaskProgressBarState = (
  task: ProgressTask,
  isCurrent: boolean,
  nowMs: number = Date.now(),
): TaskProgressBarState => {
  if (task.isDone) {
    return { percent: 100, tone: 'green', visible: true };
  }

  const branchProgress = countBranchSubTaskProgress(task.subTasks);
  let normalPercent = 0;
  let hasNormalProgress = false;

  if (branchProgress && branchProgress.total > 0) {
    normalPercent = Math.round((branchProgress.done / branchProgress.total) * 100);
    hasNormalProgress = true;
  } else if (task.timeEstimate > 0) {
    normalPercent = Math.min(100, Math.round((task.timeSpent / task.timeEstimate) * 100));
    hasNormalProgress = task.timeSpent > 0 || isCurrent;
  } else if (isCurrent || task.timeSpent > 0) {
    // Задача запущена без оцінки й підзадач — показуємо індикатор активного прогресу
    normalPercent = 15;
    hasNormalProgress = true;
  }

  const dueMs = getTaskDueTimestampMs(task);
  const started = isTaskInProgress(task, isCurrent);

  if (dueMs !== null) {
    const remainingMs = dueMs - nowMs;
    if (remainingMs < 0) {
      return {
        percent: Math.max(normalPercent, 100),
        tone: 'red',
        visible: true,
      };
    }
    if (remainingMs < TASK_AT_RISK_WINDOW_MS && !started) {
      return {
        percent: Math.max(normalPercent, 100),
        tone: 'yellow',
        visible: true,
      };
    }
  }

  return {
    percent: normalPercent,
    tone: 'green',
    visible: hasNormalProgress,
  };
};
