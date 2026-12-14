import { expect, it } from 'vitest';
import { chapterSchedule } from '../chapterSchedule';

it('diferencia agora, data inválida, agendamento futuro e edição de publicação anterior', () => {
  const past = '2000-01-01T10:00';
  expect(chapterSchedule('', 'PUBLISHED')).toEqual({ scheduled: false, error: null });
  expect(chapterSchedule(past, 'PUBLISHED').error).toBeTruthy();
  expect(chapterSchedule('inválida', 'PUBLISHED').error).toBeTruthy();
  expect(chapterSchedule(past, 'PUBLISHED', past).error).toBeNull();
  expect(chapterSchedule('2099-01-01T10:00', 'PUBLISHED').scheduled).toBe(true);
  expect(chapterSchedule('2099-01-01T10:00', 'PRIVATE').scheduled).toBe(false);
});
