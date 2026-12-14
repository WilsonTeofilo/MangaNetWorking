import {
  ChapterBlocksDto,
  ChapterType,
  countTotalVisibleChars,
  countTotalVisibleWords,
  validateChapterBlocks,
} from '../../../utils/proseEditorialPolicy';
import { VolumeSummaryDto } from '../../../api/workApi';
import type { ChapterVisibility } from '../../../types';
import { ChapterDraft, EditorBlock, initialBlocks, toProseBlock } from './novelEditorTypes';
import {
  computeNovelStructureErrors,
  computeVolumeIllustrationQuota,
} from './novelEditorSubmit';

interface ComputeNovelEditorDerivedParams {
  blocks: EditorBlock[];
  draft?: ChapterDraft | null;
  volumes: VolumeSummaryDto[];
  selectedVolumeId: string | null;
  isEditing: boolean;
  editingNumber?: number | null;
  authorNoteTop: string;
  authorNoteBottom: string;
  chapterTitle: string;
  chapterType: ChapterType;
  prologueTaken: boolean;
  visibility: ChapterVisibility;
}

export function computeNovelEditorDerived({
  blocks,
  draft,
  volumes,
  selectedVolumeId,
  isEditing,
  editingNumber,
  authorNoteTop,
  authorNoteBottom,
  chapterTitle,
  chapterType,
  prologueTaken,
  visibility,
}: ComputeNovelEditorDerivedParams) {
  const blocksDto: ChapterBlocksDto = {
    version: blocks.some((b) => b.type === 'system_box') ? 2 : 1,
    blocks: blocks.map(toProseBlock),
  };

  const totalChars = countTotalVisibleChars(blocksDto);
  const totalWords = countTotalVisibleWords(blocksDto);
  const illustrationCount = blocks.filter((b) => b.type === 'illustration').length;
  const textBlockCount = blocks.filter((b) => b.type === 'text').length;
  const systemBoxCount = blocks.filter((b) => b.type === 'system_box').length;
  const uploading = blocks.some((b) => b.type === 'illustration' && b.uploading);

  const initialIllustrationCount = initialBlocks(draft).filter(
    (b) => b.type === 'illustration'
  ).length;

  const volumeQuota = computeVolumeIllustrationQuota(
    volumes,
    selectedVolumeId ?? '',
    isEditing,
    editingNumber,
    initialIllustrationCount,
    illustrationCount
  );

  const structureErrors = computeNovelStructureErrors({
    blocks,
    illustrationCount,
    volumeQuotaExceeded: volumeQuota.volumeQuotaExceeded,
    selectedVolume: volumeQuota.selectedVolume,
    projectedVolumeIllustrations: volumeQuota.projectedVolumeIllustrations,
    volumeMaxIllustrations: volumeQuota.volumeMaxIllustrations,
    authorNoteTop,
    authorNoteBottom,
    uploading,
  });

  const editorial = validateChapterBlocks(blocksDto, chapterType);

  const titleError =
    chapterTitle.trim().length === 0
      ? 'Informe o título do capítulo.'
      : chapterTitle.trim().length > 120
        ? 'Use no máximo 120 caracteres no título.'
        : null;

  const typeError =
    chapterType === 'PROLOGUE' && prologueTaken
      ? 'Esta obra já possui um capítulo 0 (Prólogo). Apenas um capítulo 0 é permitido por obra — edite o prólogo existente ou escolha outro tipo.'
      : null;

  const titleValid = !titleError && !typeError;
  const hasAnyContent = totalChars > 0 || illustrationCount > 0;
  // Rascunho privado pode ficar abaixo do mínimo público; publicação exige a
  // política editorial do tipo escolhido (o servidor revalida na publicação).
  const canProceedToPublish =
    blocks.length > 0 &&
    !volumeQuota.volumeQuotaExceeded &&
    structureErrors.length === 0 &&
    (visibility === 'PRIVATE' ? hasAnyContent : editorial.valid);

  const maxStep = isEditing ? 4 : !titleValid ? 1 : !canProceedToPublish ? 2 : 4;

  return {
    blocksDto,
    totalChars,
    totalWords,
    illustrationCount,
    textBlockCount,
    systemBoxCount,
    uploading,
    ...volumeQuota,
    structureErrors,
    editorial,
    titleError,
    typeError,
    titleValid,
    canProceedToPublish,
    maxStep,
  };
}
