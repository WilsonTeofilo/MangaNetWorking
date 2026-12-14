import type { ChapterVisibility } from '../../types';

export function chapterSchedule(date: string, visibility: ChapterVisibility, original?: string | null) {
  const requested = visibility !== 'PRIVATE' && Boolean(date);
  const scheduled = requested && new Date(date).getTime() > Date.now();
  const unchanged = original && date === original.slice(0, 16) && new Date(original).getTime() <= Date.now();
  const error = requested && !scheduled && !unchanged
    ? 'Escolha uma data futura ou limpe a data para publicar agora.'
    : null;
  return { scheduled, error };
}
