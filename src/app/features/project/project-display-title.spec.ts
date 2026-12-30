import { INBOX_PROJECT } from './project.const';
import { projectDisplayTitle } from './project-display-title';

describe('projectDisplayTitle', () => {
  it('shows the no-project label for the default inbox title', () => {
    expect(projectDisplayTitle(INBOX_PROJECT, 'Вхідні')).toBe('Вхідні');
  });

  it('keeps a real project name', () => {
    expect(projectDisplayTitle({ id: 'p1', title: 'Демо проєкт' }, 'Вхідні')).toBe(
      'Демо проєкт',
    );
  });

  it('treats a missing project as no project', () => {
    expect(projectDisplayTitle(null, 'Вхідні')).toBe('Вхідні');
  });
});
