import { TestBed } from '@angular/core/testing';
import { LeaderTaskTableService } from './leader-task-table.service';

describe('LeaderTaskTableService', () => {
  let service: LeaderTaskTableService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LeaderTaskTableService);
    service.resetFilters();
    service.isFilterBarVisible.set(true);
  });

  it('ховає і показує панель фільтрів', () => {
    expect(service.isFilterBarVisible()).toBe(true);
    service.toggleFilterBar();
    expect(service.isFilterBarVisible()).toBe(false);
  });

  it('цикл сортування: asc → desc → вимкнено', () => {
    service.cycleSort('title');
    expect(service.sortColumn()).toBe('title');
    expect(service.sortDir()).toBe('asc');
    service.cycleSort('title');
    expect(service.sortDir()).toBe('desc');
    service.cycleSort('title');
    expect(service.sortColumn()).toBeNull();
  });

  it('пошук за назвою вмикає активні фільтри і скидається разом із ними', () => {
    service.setTitleQuery('корпус');
    expect(service.hasActiveFilters()).toBe(true);
    service.resetFilters();
    expect(service.filters().titleQuery).toBe('');
    expect(service.hasActiveFilters()).toBe(false);
  });
});
