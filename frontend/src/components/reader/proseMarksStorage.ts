import type { ProseMark } from './readerTypes';

export const PROSE_MARKS_KEY_PREFIX = 'mn:prose-marks-';
export const MAX_PROSE_MARKS = 5;
export const PROSE_MARK_EXCERPT_MAX = 280;

export type AddProseMarkReason = 'limit' | 'duplicate';

export interface AddProseMarkResult {
  marks: ProseMark[];
  reason: AddProseMarkReason | null;
}

/** Registros antigos sem dono não são lidos nem atribuídos à conta atual. */
export function proseMarksStorageKey(chapterId: string, accountId?: string | null): string {
  return `${PROSE_MARKS_KEY_PREFIX}v2:${encodeURIComponent(accountId ?? '')}:${encodeURIComponent(chapterId)}`;
}

/** Normaliza espaços e limita o trecho salvo, evitando armazenar o capítulo inteiro. */
export function excerptFromProseText(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= PROSE_MARK_EXCERPT_MAX) {
    return normalized;
  }
  return `${normalized.slice(0, PROSE_MARK_EXCERPT_MAX - 1).trimEnd()}…`;
}

function isProseMark(value: unknown): value is ProseMark {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const mark = value as Record<string, unknown>;
  return (
    typeof mark.id === 'string' &&
    typeof mark.blockIndex === 'number' &&
    Number.isInteger(mark.blockIndex) &&
    mark.blockIndex >= 0 &&
    typeof mark.excerpt === 'string' &&
    typeof mark.createdAt === 'string'
  );
}

function createMarkId(blockIndex: number): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `mark-${Date.now()}-${blockIndex}`;
}

/** Leitura defensiva: JSON inválido, tipo errado ou item corrompido nunca quebram o leitor. */
export function loadProseMarks(chapterId: string, accountId?: string | null): ProseMark[] {
  if (!chapterId || !accountId || accountId === 'guest' || typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(proseMarksStorageKey(chapterId, accountId));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isProseMark).slice(0, MAX_PROSE_MARKS);
  } catch {
    return [];
  }
}

/** Persiste no máximo 5; falha de quota/modo privado não interrompe a leitura. */
export function saveProseMarks(chapterId: string, marks: ProseMark[], accountId?: string | null): ProseMark[] {
  const limited = marks.slice(0, MAX_PROSE_MARKS);
  if (!chapterId || !accountId || accountId === 'guest' || typeof window === 'undefined') {
    return limited;
  }
  try {
    window.localStorage.setItem(proseMarksStorageKey(chapterId, accountId), JSON.stringify(limited));
  } catch {
    // localStorage indisponível (modo privado/cota): mantém apenas em memória.
  }
  return limited;
}

export function addProseMark(
  marks: ProseMark[],
  blockIndex: number,
  text: string
): AddProseMarkResult {
  if (marks.some((mark) => mark.blockIndex === blockIndex)) {
    return { marks, reason: 'duplicate' };
  }
  if (marks.length >= MAX_PROSE_MARKS) {
    return { marks, reason: 'limit' };
  }
  const excerpt = excerptFromProseText(text);
  return {
    marks: [
      ...marks,
      {
        id: createMarkId(blockIndex),
        blockIndex,
        excerpt,
        createdAt: new Date().toISOString(),
      },
    ],
    reason: null,
  };
}

export function removeProseMark(marks: ProseMark[], id: string): ProseMark[] {
  return marks.filter((mark) => mark.id !== id);
}
