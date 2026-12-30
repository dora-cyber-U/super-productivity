import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { TaskStatusSquareComponent } from './task-status-square.component';
import { TaskService } from '../task.service';
import { Task } from '../task.model';

describe('TaskStatusSquareComponent', () => {
  let fixture: ComponentFixture<TaskStatusSquareComponent>;
  let update: jasmine.Spy;

  beforeEach(async () => {
    update = jasmine.createSpy('update');
    await TestBed.configureTestingModule({
      imports: [TaskStatusSquareComponent, TranslateModule.forRoot()],
      providers: [{ provide: TaskService, useValue: { update } }],
    }).compileComponents();
    fixture = TestBed.createComponent(TaskStatusSquareComponent);
    fixture.componentRef.setInput('task', {
      id: 't1',
      isDone: false,
      status: 'not_started',
    } as Task);
    fixture.detectChanges();
  });

  it('writes one update when marking a task done', () => {
    fixture.componentInstance.setStatus('done');
    expect(update).toHaveBeenCalledOnceWith('t1', { status: 'done', isDone: true });
  });

  it('marks in progress with a half-filled square and no play triangle', () => {
    fixture.componentRef.setInput('task', {
      id: 't1',
      isDone: false,
      status: 'in_progress',
    } as Task);
    fixture.detectChanges();
    const square = fixture.nativeElement.querySelector('.status-square') as HTMLElement;
    expect(square.classList.contains('is-in_progress')).toBeTrue();
    expect(square.querySelector('polygon')).toBeNull();
  });

  it('writes one update when changing a done task to a note', () => {
    fixture.componentRef.setInput('task', {
      id: 't1',
      isDone: true,
      status: 'done',
    } as Task);
    fixture.detectChanges();
    fixture.componentInstance.setStatus('note');
    expect(update).toHaveBeenCalledOnceWith('t1', { status: 'note', isDone: false });
  });
});
