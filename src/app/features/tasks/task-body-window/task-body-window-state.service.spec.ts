import { TestBed } from '@angular/core/testing';
import { LS } from '../../../core/persistence/storage-keys.const';
import {
  TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX,
  TASK_BODY_WINDOW_MIN_HEIGHT_PX,
  clampTaskBodyWindowHeight,
} from './task-body-window.const';
import { TaskBodyWindowStateService } from './task-body-window-state.service';

describe('clampTaskBodyWindowHeight', () => {
  it('returns the default for a non-finite value', () => {
    expect(clampTaskBodyWindowHeight(Number.NaN, 900)).toBe(
      TASK_BODY_WINDOW_DEFAULT_HEIGHT_PX,
    );
  });

  it('clamps to the minimum height', () => {
    expect(clampTaskBodyWindowHeight(20, 900)).toBe(TASK_BODY_WINDOW_MIN_HEIGHT_PX);
  });

  it('keeps room for the list and calendar above', () => {
    expect(clampTaskBodyWindowHeight(2000, 600)).toBe(420);
  });
});

describe('TaskBodyWindowStateService', () => {
  beforeEach(() => {
    localStorage.removeItem(LS.TASK_BODY_WINDOW_HEIGHT);
    localStorage.removeItem(LS.TASK_BODY_WINDOW_COLLAPSED);
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem(LS.TASK_BODY_WINDOW_HEIGHT);
    localStorage.removeItem(LS.TASK_BODY_WINDOW_COLLAPSED);
  });

  it('persists a clamped height', () => {
    const service = TestBed.inject(TaskBodyWindowStateService);
    service.setHeight(310);
    expect(service.heightPx()).toBe(310);
    expect(localStorage.getItem(LS.TASK_BODY_WINDOW_HEIGHT)).toBe('310');
  });

  it('persists the collapsed flag', () => {
    const service = TestBed.inject(TaskBodyWindowStateService);
    service.setCollapsed(true);
    expect(service.isCollapsed()).toBe(true);
    expect(localStorage.getItem(LS.TASK_BODY_WINDOW_COLLAPSED)).toBe('true');
  });
});
