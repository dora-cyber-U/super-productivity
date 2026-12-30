import { projectIdFromPoint, tagIdFromPoint } from './sidebar-project-hit-test';

describe('sidebar project hit-test', () => {
  let row: HTMLElement;
  let preview: HTMLElement;

  beforeEach(() => {
    row = document.createElement('div');
    row.className = 'project-task-drop';
    row.dataset['projectId'] = 'p-tree';
    row.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:40px;';
    const label = document.createElement('span');
    label.className = 'nav-label';
    label.textContent = 'Project name';
    row.appendChild(label);
    document.body.appendChild(row);

    preview = document.createElement('div');
    preview.className = 'cdk-drag-preview';
    preview.style.cssText =
      'position:fixed;left:0;top:0;width:200px;height:40px;pointer-events:none;';
    document.body.appendChild(preview);
  });

  afterEach(() => {
    row.remove();
    preview.remove();
  });

  it('resolves the project from the name text under a drag preview', () => {
    expect(projectIdFromPoint(40, 16)).toBe('p-tree');
  });

  it('returns null when the point is outside every project row', () => {
    expect(projectIdFromPoint(400, 400)).toBeNull();
  });

  it('reads a tag id from the row under the pointer', () => {
    row.removeAttribute('data-project-id');
    row.dataset['tagId'] = 'TODAY';
    expect(tagIdFromPoint(40, 16)).toBe('TODAY');
  });
});
