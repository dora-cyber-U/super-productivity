import { INBOX_PROJECT } from './project.const';

/** Підпис проєкту в інтерфейсі. Збережена назва «Inbox» лишається в даних. */
export const projectDisplayTitle = (
  project: { id: string; title: string } | null | undefined,
  inboxTitle: string,
): string => {
  if (!project) {
    return inboxTitle;
  }
  if (project.id === INBOX_PROJECT.id && project.title === INBOX_PROJECT.title) {
    return inboxTitle;
  }
  return project.title;
};
