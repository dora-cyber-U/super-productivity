import { TaskNestDropService } from './task-nest-drop.service';

describe('TaskNestDropService', () => {
  let service: TaskNestDropService;
  let taskEl: HTMLElement;

  beforeEach(() => {
    service = new TaskNestDropService();
    taskEl = document.createElement('task');
    taskEl.dataset['taskId'] = 'target';
    taskEl.style.position = 'fixed';
    taskEl.style.left = '0';
    taskEl.style.top = '0';
    taskEl.style.width = '200px';
    taskEl.style.height = '40px';
    document.body.appendChild(taskEl);
    spyOn(document, 'elementFromPoint').and.returnValue(taskEl);
    spyOn(taskEl, 'getBoundingClientRect').and.returnValue({
      top: 0,
      left: 0,
      width: 200,
      height: 40,
      bottom: 40,
      right: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    taskEl.remove();
    service.clear();
  });

  it('highlights the nest zone in the middle of a row', () => {
    service.start(['dragged']);
    service.trackPointer(20, 20);
    expect(service.targetId()).toBe('target');
    expect(service.consumeTarget()).toBe('target');
  });

  it('does not nest when the pointer is on the reorder edge', () => {
    service.start(['dragged']);
    service.trackPointer(20, 2);
    expect(service.targetId()).toBeNull();
    expect(service.consumeTarget()).toBeNull();
  });

  it('restarts the hold timer after the pointer leaves and returns', (done) => {
    service.start(['dragged']);
    service.trackPointer(20, 2);
    (document.elementFromPoint as jasmine.Spy).and.returnValue(null);
    service.trackPointer(20, 80);
    (document.elementFromPoint as jasmine.Spy).and.returnValue(taskEl);
    service.trackPointer(20, 2);
    setTimeout(() => {
      expect(service.targetId()).toBe('target');
      done();
    }, 600);
  });
});
