import { VolumeSummaryDto } from '../../../api/workApi';
import type { ChapterVisibility } from '../../../types';
import { ChapterType, countVisibleProseCharacters } from '../../../utils/proseEditorialPolicy';
import {
  ChapterDraft,
  EditorBlock,
  isValidChapterType,
  toProseBlock,
} from './novelEditorTypes';

export const RECOVERABLE_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const NOVEL_DRAFT_PREFIX = 'mn:ln-draft:';

export type RecoverableNovelDraft = StoredNovelDraftPayload;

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

/** Metadados de um rascunho local listado na biblioteca do workspace. */
export interface StoredNovelDraftSummary extends StoredNovelDraftPayload {
  key: string;
  workId: string;
  chapterNumber: number | null;
  chars: number;
  isStale: boolean;
}

export interface ParsedNovelDraftKey {
  userId: string;
  workId: string;
  slot: string;
  chapterNumber: number | null;
}

export function buildNovelDraftKey(
  userId: string,
  workId: string,
  chapterNumber?: number | null
): string {
  return `${NOVEL_DRAFT_PREFIX}${userId}:${workId}:${chapterNumber ?? 'novo'}`;
}

/** Lê o dono, a obra e o slot (capítulo, `novo`, `copy-*`, `import-*`) de uma chave de rascunho. */
export function parseNovelDraftKey(key: string): ParsedNovelDraftKey | null {
  if (!key.startsWith(NOVEL_DRAFT_PREFIX)) return null;
  const parts = key.slice(NOVEL_DRAFT_PREFIX.length).split(':');
  if (parts.length !== 3) return null;
  const [userId, workId, slot] = parts;
  if (!userId || !workId || !slot) return null;
  const chapterNumber = /^\d+$/.test(slot) ? Number(slot) : null;
  return { userId, workId, slot, chapterNumber };
}

function buildLibraryKey(userId: string, workId: string, slot: string): string {
  return `${NOVEL_DRAFT_PREFIX}${userId}:${workId}:${slot}`;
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

/** Converte um payload desconhecido do localStorage em rascunho seguro, ou null se inválido. */
function normalizeStoredDraftPayload(raw: unknown): StoredNovelDraftPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Record<string, unknown>;
  if (!Array.isArray(parsed.blocks) || parsed.blocks.length === 0) return null;
  const blocks = sanitizeRestoredBlocks(parsed.blocks);
  if (blocks.length === 0) return null;
  const savedAt =
    typeof parsed.savedAt === 'string' && Number.isFinite(Date.parse(parsed.savedAt))
      ? parsed.savedAt
      : null;
  if (!savedAt) return null;
  return {
    title: typeof parsed.title === 'string' ? parsed.title : '',
    chapterType: isValidChapterType(parsed.chapterType) ? parsed.chapterType : 'REGULAR',
    blocks,
    authorNoteTop: typeof parsed.authorNoteTop === 'string' ? parsed.authorNoteTop : '',
    authorNoteBottom: typeof parsed.authorNoteBottom === 'string' ? parsed.authorNoteBottom : '',
    volumeId: typeof parsed.volumeId === 'string' ? parsed.volumeId : '',
    visibility: parsed.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
    releaseDate: typeof parsed.releaseDate === 'string' ? parsed.releaseDate : '',
    coverUrl: typeof parsed.coverUrl === 'string' ? parsed.coverUrl : null,
    savedAt,
  };
}

function countDraftCharacters(blocks: EditorBlock[]): number {
  return blocks.reduce((total, block) => {
    if (block.type === 'text' || block.type === 'system_box') {
      return total + countVisibleProseCharacters(block.text);
    }
    return total;
  }, 0);
}

/**
 * Lê um rascunho recente (< 24h) para oferecer recuperação automática.
 *
 * A expiração vale somente para o aviso de recuperação. A biblioteca de rascunhos
 * é durável: arquivos antigos continuam disponíveis até o próprio autor excluí-los.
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
      return null;
    }
    const payload = normalizeStoredDraftPayload(parsed);
    return payload;
  } catch {
    // localStorage indisponível ou payload corrompido
  }
  return null;
}

/**
 * Lista todos os rascunhos locais do usuário (opcionalmente de uma obra), sem apagar
 * entradas antigas: a biblioteca é durável e só o autor decide quando excluir.
 */
export function listStoredNovelDrafts(
  userId: string,
  workId?: string | null
): StoredNovelDraftSummary[] {
  const results: StoredNovelDraftSummary[] = [];
  try {
    const prefix = `${NOVEL_DRAFT_PREFIX}${userId}:`;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key || !key.startsWith(prefix)) continue;
      const parsedKey = parseNovelDraftKey(key);
      if (!parsedKey || (workId && parsedKey.workId !== workId)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const payload = normalizeStoredDraftPayload(JSON.parse(raw));
        if (!payload) continue;
        const savedAtMs = Date.parse(payload.savedAt);
        results.push({
          ...payload,
          key,
          workId: parsedKey.workId,
          chapterNumber: parsedKey.chapterNumber,
          chars: countDraftCharacters(payload.blocks),
          isStale: Date.now() - savedAtMs >= RECOVERABLE_DRAFT_TTL_MS,
        });
      } catch {
        // ignora entrada corrompida e continua a varredura
      }
    }
  } catch {
    return [];
  }
  return results.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}

/** Lê um rascunho específico ignorando o TTL e renova `savedAt` para reabri-lo no editor. */
export function restoreStoredNovelDraft(key: string): StoredNovelDraftSummary | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const payload = normalizeStoredDraftPayload(JSON.parse(raw));
    const parsedKey = parseNovelDraftKey(key);
    if (!payload || !parsedKey) return null;
    const refreshed: StoredNovelDraftPayload = { ...payload, savedAt: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify(refreshed));
    return {
      ...refreshed,
      key,
      workId: parsedKey.workId,
      chapterNumber: parsedKey.chapterNumber,
      chars: countDraftCharacters(refreshed.blocks),
      isStale: false,
    };
  } catch {
    return null;
  }
}

/** Duplica um rascunho como novo arquivo local, preservando o original. */
export function duplicateStoredNovelDraft(
  key: string,
  userId: string
): StoredNovelDraftSummary | null {
  try {
    const raw = localStorage.getItem(key);
    const parsedKey = parseNovelDraftKey(key);
    if (!raw || !parsedKey) return null;
    const payload = normalizeStoredDraftPayload(JSON.parse(raw));
    if (!payload) return null;
    const copy: StoredNovelDraftPayload = {
      ...payload,
      title: payload.title ? `${payload.title} (cópia)` : 'Rascunho (cópia)',
      savedAt: new Date().toISOString(),
    };
    const copyKey = buildLibraryKey(userId, parsedKey.workId, `copy-${Date.now()}`);
    localStorage.setItem(copyKey, JSON.stringify(copy));
    return {
      ...copy,
      key: copyKey,
      workId: parsedKey.workId,
      chapterNumber: null,
      chars: countDraftCharacters(copy.blocks),
      isStale: false,
    };
  } catch {
    return null;
  }
}

/** Serializa o rascunho em arquivo `.json` para backup/importação. */
export function exportStoredNovelDraft(entry: StoredNovelDraftSummary): string {
  return JSON.stringify(
    {
      kind: 'manganetworking-light-novel-draft',
      version: 1,
      exportedAt: new Date().toISOString(),
      draft: {
        title: entry.title,
        chapterType: entry.chapterType,
        blocks: entry.blocks,
        authorNoteTop: entry.authorNoteTop,
        authorNoteBottom: entry.authorNoteBottom,
        volumeId: entry.volumeId,
        visibility: entry.visibility,
        releaseDate: entry.releaseDate,
        coverUrl: entry.coverUrl,
        savedAt: entry.savedAt,
      },
    },
    null,
    2
  );
}

/**
 * Importa um arquivo exportado como um novo rascunho local da obra atual.
 * O conteúdo sempre entra como rascunho novo (nunca sobrescreve capítulo publicado).
 */
export function importStoredNovelDraft(
  rawText: string,
  userId: string,
  workId: string
): StoredNovelDraftSummary {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (parsed?.kind && parsed.kind !== 'manganetworking-light-novel-draft') {
    throw new Error('Este arquivo não é um rascunho de Light Novel do MangaNetWorking.');
  }
  const candidate = (parsed?.draft ?? parsed) as Record<string, unknown>;
  const payload = normalizeStoredDraftPayload({ ...candidate, savedAt: new Date().toISOString() });
  if (!payload) {
    throw new Error('O arquivo não contém blocos de texto válidos para importar.');
  }
  const importKey = buildLibraryKey(userId, workId, `import-${Date.now()}`);
  if (!saveStoredNovelDraft(importKey, payload)) {
    throw new Error('Não foi possível gravar o rascunho importado neste navegador.');
  }
  return {
    ...payload,
    key: importKey,
    workId,
    chapterNumber: null,
    chars: countDraftCharacters(payload.blocks),
    isStale: false,
  };
}

/** Converte um rascunho local no formato aceito pelo editor/wizard. */
export function storedDraftToChapterDraft(entry: StoredNovelDraftSummary): ChapterDraft {
  return {
    chapterNumber: entry.chapterNumber ?? undefined,
    title: entry.title,
    chapterType: entry.chapterType,
    blocksJson: JSON.stringify({
      version: entry.blocks.some((block) => block.type === 'system_box') ? 2 : 1,
      blocks: entry.blocks.map(toProseBlock),
    }),
    authorNoteTop: entry.authorNoteTop,
    authorNoteBottom: entry.authorNoteBottom,
    volumeId: entry.volumeId,
    visibility: entry.visibility,
    releaseDate: entry.releaseDate || null,
    coverUrl: entry.coverUrl,
  };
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
