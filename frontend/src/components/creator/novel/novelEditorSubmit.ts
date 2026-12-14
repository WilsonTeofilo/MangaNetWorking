import { chapterSchedule } from '../chapterSchedule';
import { storageApi } from '../../../api/storageApi';
import { VolumeSummaryDto, workApi } from '../../../api/workApi';
import type { ChapterVisibility } from '../../../types';
import { toBackendLocalDateTime } from '../../../utils/datetime';
import { ChapterBlocksDto, ChapterType, PROSE_EDITORIAL_POLICY } from '../../../utils/proseEditorialPolicy';
import { EditorBlock } from './novelEditorTypes';

/**
 * Consolida números de capítulo de todos os volumes da obra (numeração contínua).
 */
export function collectExistingChapterNumbers(
  existingChapterNumbers: number[],
  volumes: VolumeSummaryDto[]
): number[] {
  const nums = new Set<number>(existingChapterNumbers);
  for (const vol of volumes) {
    for (const ch of vol.chapters ?? []) {
      if (Number.isFinite(ch.chapterNumber)) {
        nums.add(ch.chapterNumber);
      }
    }
  }
  return Array.from(nums);
}

/**
 * Valida formato e tamanho de imagem para ilustração de Light Novel.
 */
export function validateNovelIllustrationFile(file: File): string | null {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Formato não suportado. Envie apenas imagens nos formatos JPEG, PNG ou WebP.';
  }
  if (file.size > 15 * 1024 * 1024) {
    return 'A imagem excede o limite de 15 MB.';
  }
  return null;
}

export interface NovelStructureValidationInput {
  blocks: EditorBlock[];
  illustrationCount: number;
  volumeQuotaExceeded: boolean;
  selectedVolume: VolumeSummaryDto | null;
  projectedVolumeIllustrations: number;
  volumeMaxIllustrations: number;
  authorNoteTop: string;
  authorNoteBottom: string;
  uploading: boolean;
}

/**
 * Valida regras estruturais do capítulo de prosa (ilustrações, cota de volume e notas do autor).
 */
export function computeNovelStructureErrors({
  blocks,
  illustrationCount,
  volumeQuotaExceeded,
  selectedVolume,
  projectedVolumeIllustrations,
  volumeMaxIllustrations,
  authorNoteTop,
  authorNoteBottom,
  uploading,
}: NovelStructureValidationInput): string[] {
  const messages: string[] = [];
  blocks.forEach((block, index) => {
    if (block.type === 'illustration' && !block.fileId && !block.uploading) {
      messages.push(`Ilustração #${index + 1}: envie o arquivo antes de publicar.`);
    }
  });
  if (illustrationCount > PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter) {
    messages.push(
      `O capítulo tem ${illustrationCount} ilustrações; o limite é ${PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter}.`
    );
  }
  if (volumeQuotaExceeded && selectedVolume) {
    messages.push(
      `Volume #${selectedVolume.volumeNumber} atingirá ${projectedVolumeIllustrations}/${volumeMaxIllustrations} ilustrações. Remova ilustrações ou selecione outro volume.`
    );
  }
  if (Array.from(authorNoteTop).length > PROSE_EDITORIAL_POLICY.authorNoteMax) {
    messages.push(
      `Nota inicial do autor excede ${PROSE_EDITORIAL_POLICY.authorNoteMax} caracteres.`
    );
  }
  if (Array.from(authorNoteBottom).length > PROSE_EDITORIAL_POLICY.authorNoteMax) {
    messages.push(
      `Nota final do autor excede ${PROSE_EDITORIAL_POLICY.authorNoteMax} caracteres.`
    );
  }
  if (uploading) {
    messages.push('Aguarde o envio das ilustrações terminar.');
  }
  return messages;
}

export interface VolumeQuotaResult {
  selectedVolume: VolumeSummaryDto | null;
  projectedVolumeIllustrations: number;
  volumeMaxIllustrations: number;
  volumeQuotaExceeded: boolean;
}

/**
 * Calcula cota projetada de ilustrações para o volume selecionado.
 */
export function computeVolumeIllustrationQuota(
  volumes: VolumeSummaryDto[],
  selectedVolumeId: string,
  isEditing: boolean,
  editingNumber: number | null | undefined,
  initialIllustrationCount: number,
  illustrationCount: number
): VolumeQuotaResult {
  const selectedVolume = volumes.find((v) => v.id === selectedVolumeId) ?? null;
  const chapterBelongsToSelectedVolume =
    isEditing && Boolean(selectedVolume?.chapters?.some((c) => c.chapterNumber === editingNumber));
  const volumeOtherIllustrations = selectedVolume
    ? Math.max(
        0,
        selectedVolume.illustrationCount -
          (chapterBelongsToSelectedVolume ? initialIllustrationCount : 0)
      )
    : 0;
  const projectedVolumeIllustrations = volumeOtherIllustrations + illustrationCount;
  const volumeMaxIllustrations =
    selectedVolume?.maxIllustrations ?? PROSE_EDITORIAL_POLICY.maxIllustrationsPerVolume;
  const volumeQuotaExceeded = Boolean(
    selectedVolume && projectedVolumeIllustrations > volumeMaxIllustrations
  );
  return {
    selectedVolume,
    projectedVolumeIllustrations,
    volumeMaxIllustrations,
    volumeQuotaExceeded,
  };
}

export interface SubmitLightNovelChapterParams {
  workId: string;
  isEditing: boolean;
  editingNumber?: number | null;
  resolvedNextChapterNumber: number;
  chapterTitle: string;
  chapterType: ChapterType;
  blocksDto: ChapterBlocksDto;
  releaseDate: string;
  originalDate?: string | null;
  authorNoteTop: string;
  authorNoteBottom: string;
  visibility: ChapterVisibility;
  selectedVolumeId: string;
  draftId?: string;
  draftVolumeId?: string | null;
  coverUrl: string | null;
  coverFile: File | null;
  onCoverUploaded: (url: string) => void;
}

/**
 * Executa upload opcional de capa e cria ou atualiza o capítulo de Light Novel na API.
 */
export async function submitLightNovelChapter(
  params: SubmitLightNovelChapterParams
): Promise<string> {
  let finalCover = params.coverUrl;
  if (params.coverFile) {
    const uploaded = await storageApi.uploadFile(params.coverFile);
    finalCover = uploaded.url;
    params.onCoverUploaded(uploaded.url);
  }

  const timing = chapterSchedule(params.releaseDate, params.visibility, params.originalDate);
  if (timing.error) throw new Error(timing.error);
  const blocksPayload = JSON.stringify(params.blocksDto);
  const effectiveReleaseAt = params.releaseDate ? params.releaseDate : toBackendLocalDateTime();
  const trimmedNoteTop = params.authorNoteTop.trim();
  const trimmedNoteBottom = params.authorNoteBottom.trim();

  if (params.isEditing && params.editingNumber !== null && params.editingNumber !== undefined) {
    await workApi.updateChapter(params.workId, params.editingNumber, {
      title: params.chapterTitle.trim(),
      coverUrl: finalCover ?? undefined,
      blocksJson: blocksPayload,
      format: 'PROSE',
      publicReleaseAt: effectiveReleaseAt,
      chapterType: params.chapterType,
      authorNoteTop: trimmedNoteTop,
      authorNoteBottom: trimmedNoteBottom,
      visibility: params.visibility,
    });
    if (
      params.draftId &&
      params.selectedVolumeId &&
      params.selectedVolumeId !== (params.draftVolumeId ?? '')
    ) {
      await workApi.moveChapterToVolume(params.workId, params.draftId, params.selectedVolumeId);
    }
    return params.visibility === 'PRIVATE'
      ? 'Capítulo salvo como privado (Beta Reader)!'
      : 'Capítulo atualizado com sucesso!';
  }

  const assignedNumber =
    params.chapterType === 'PROLOGUE' ? 0 : params.resolvedNextChapterNumber;
  await workApi.createChapter(params.workId, {
    chapterNumber: assignedNumber,
    title: params.chapterTitle.trim(),
    coverUrl: finalCover ?? undefined,
    blocksJson: blocksPayload,
    format: 'PROSE',
    publicReleaseAt: effectiveReleaseAt,
    chapterType: params.chapterType,
    visibility: params.visibility,
    ...(trimmedNoteTop ? { authorNoteTop: trimmedNoteTop } : {}),
    ...(trimmedNoteBottom ? { authorNoteBottom: trimmedNoteBottom } : {}),
    ...(params.selectedVolumeId ? { volumeId: params.selectedVolumeId } : {}),
  });

  if (params.visibility === 'PRIVATE') {
    return params.chapterType === 'PROLOGUE'
      ? 'Prólogo salvo como privado (Beta Reader)!'
      : `Capítulo ${assignedNumber} salvo como privado (Beta Reader)!`;
  }
  return params.chapterType === 'PROLOGUE'
    ? 'Prólogo publicado com sucesso!'
    : `Capítulo ${assignedNumber} publicado com sucesso!`;
}
