import { Chapter } from '../types';

/**
 * Verifica se o capítulo está em Early Access (acesso antecipado).
 */
export function isChapterEarlyAccess(chapter: Chapter, nowTs: number = Date.now()): boolean {
  if (!chapter.publicReleaseAt) return false;
  const releaseTime = new Date(chapter.publicReleaseAt).getTime();
  return releaseTime > nowTs;
}

/**
 * Formata tempo restante para liberação pública do capítulo.
 */
export function formatTimeUntilPublic(publicReleaseAt: string): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isUnlocked: boolean;
  formattedText: string;
} {
  const diffMs = new Date(publicReleaseAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isUnlocked: true,
      formattedText: 'Liberado para o público',
    };
  }

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

  let text = '';
  if (days > 0) text = `Liberado em ${days}d ${hours}h`;
  else if (hours > 0) text = `Liberado em ${hours}h ${minutes}m`;
  else text = `Liberado em ${minutes}m ${seconds}s`;

  return { days, hours, minutes, seconds, isUnlocked: false, formattedText: text };
}
