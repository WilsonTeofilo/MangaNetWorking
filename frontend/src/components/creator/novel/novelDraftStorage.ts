import { VolumeSummaryDto } from '../../../api/workApi';
import type { ChapterVisibility } from '../../../types';
import { ChapterType } from '../../../utils/proseEditorialPolicy';
import { EditorBlock, isValidChapterType } from './novelEditorTypes';

export const RECOVERABLE_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export interface RecoverableNovelDraft {
  title: string;
  chapterType: ChapterType;
  blocks: EditorBlock[];
  authorNoteTop: string;
  authorNoteBottom: string;
  volumeId: string;
  visibility: ChapterVisibility;
  savedAt: string;
}

export interface StoredNovelDraftPayload {
  title: string;
  chapterType: ChapterType;
  blocks: EditorBlock[];
  authorNoteTop: string;
  authorNoteBottom: string;
  volumeId: string;
  visibility: ChapterVisibility;
  releaseDate: string;
  coverUrl: string | null;
  savedAt: string;
}

export function buildNovelDraftKey(
  userId: string,
  workId: string,
  chapterNumber?: number | null
): string {
  return `mn:ln-draft:${userId}:${workId}:${chapterNumber ?? 'novo'}`;
}

/**
 * Seleciona o último volume em andamento como padrão (ou o último volume da lista).
 */
export function pickDefaultVolumeId(volumes: VolumeSummaryDto[]): string {
  if (!volumes || volumes.length === 0) return '';
  const lastInProgress = [...volumes].reverse().find((v) => v.status === 'IN_PROGRESS');
  return lastInProgress?.id ?? volumes[volumes.length - 1]?.id ?? '';
}

/**
 * Normaliza blocos recuperados do localStorage descartando entradas inválidas.
 */
export function sanitizeRestoredBlocks(rawBlocks: unknown[]): EditorBlock[] {
  const result: EditorBlock[] = [];
  for (const item of rawBlocks) {
    if (!item || typeof item !== 'object') continue;
    const b = item as Record<string, unknown>;
    const key = typeof b.key === 'string' && b.key ? b.key : Math.random().toString(36).slice(2, 9);
    if (b.type === 'text') {
      result.push({
        key,
        type: 'text',
        text: typeof b.text === 'string' ? b.text : '',
      });
    } else if (b.type === 'system_box') {
      result.push({
        key,
        type: 'system_box',
        title: typeof b.title === 'string' ? b.title : '',
        text: typeof b.text === 'string' ? b.text : '',
      });
    } else if (b.type === 'illustration') {
      result.push({
        key,
        type: 'illustration',
        fileId: typeof b.fileId === 'string' ? b.fileId : '',
        altText: typeof b.altText === 'string' ? b.altText : '',
        width: typeof b.width === 'number' ? b.width : 100,
        previewUrl: typeof b.previewUrl === 'string' ? b.previewUrl : '',
      });
    } else if (b.type === 'separator') {
      const style = b.style === 'time' || b.style === 'pov' || b.style === 'line' ? b.style : 'scene';
      result.push({
        key,
        type: 'separator',
        style,
      });
    }
  }
  return result;
}

/**
 * Lê rascunho recente (< 24h) do localStorage e remove entradas expiradas.
 */
export function loadStoredNovelDraft(draftKey: string): RecoverableNovelDraft | null {
  try {
    const stored = localStorage.getItem(draftKey);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    const savedAtMs =
      typeof parsed?.savedAt === 'string' ? Date.parse(parsed.savedAt) : Number.NaN;
    const isRecent =
      Number.isFinite(savedAtMs) &&
      savedAtMs <= Date.now() &&
      Date.now() - savedAtMs < RECOVERABLE_DRAFT_TTL_MS;
    if (!isRecent) {
      localStorage.removeItem(draftKey);
      return null;
    }
    if (Array.isArray(parsed?.blocks) && parsed.blocks.length > 0) {
      const sanitized = sanitizeRestoredBlocks(parsed.blocks);
      if (sanitized.length > 0) {
        return {
          title: typeof parsed.title === 'string' ? parsed.title : '',
          chapterType: isValidChapterType(parsed.chapterType) ? parsed.chapterType : 'REGULAR',
          blocks: sanitized,
          authorNoteTop: typeof parsed.authorNoteTop === 'string' ? parsed.authorNoteTop : '',
          authorNoteBottom:
            typeof parsed.authorNoteBottom === 'string' ? parsed.authorNoteBottom : '',
          volumeId: typeof parsed.volumeId === 'string' ? parsed.volumeId : '',
          visibility: parsed.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
          savedAt: parsed.savedAt,
        };
      }
    }
  } catch {
    // localStorage indisponível ou payload corrompido
  }
  return null;
}

/**
 * Salva o rascunho de Light Novel no localStorage retornando se a escrita teve sucesso.
 */
export function saveStoredNovelDraft(draftKey: string, payload: StoredNovelDraftPayload): boolean {
  try {
    localStorage.setItem(draftKey, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove o rascunho armazenado no localStorage.
 */
export function clearStoredNovelDraft(draftKey: string): void {
  try {
    localStorage.removeItem(draftKey);
  } catch {
    // ignore
  }
}
