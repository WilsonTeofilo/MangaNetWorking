import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  ChapterDraft,
  EditorBlock,
  initialBlocks,
  isValidChapterType,
  newIllustrationBlock,
  newTextBlock,
  toProseBlock,
} from './novelEditorTypes';
import {
  ChapterBlocksDto,
  ChapterType,
  PROSE_EDITORIAL_POLICY,
  countTotalVisibleChars,
  countTotalVisibleWords,
  validateChapterBlocks,
} from '../../../utils/proseEditorialPolicy';
import { storageApi } from '../../../api/storageApi';
import { VolumeSummaryDto, workApi } from '../../../api/workApi';
import { toBackendLocalDateTime } from '../../../utils/datetime';
import { useAuth } from '../../../context/AuthContext';
import type { ChapterVisibility } from '../../../types';

const RECOVERABLE_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export interface UseLightNovelEditorProps {
  workId: string;
  nextChapterNumber: number;
  draft?: ChapterDraft | null;
  editingNumber?: number | null;
  existingChapterNumbers?: number[];
  volumes?: VolumeSummaryDto[];
  onSaved?: () => void;
}

function pickDefaultVolumeId(volumes: VolumeSummaryDto[]): string {
  if (!volumes || volumes.length === 0) return '';
  const lastInProgress = [...volumes].reverse().find((v) => v.status === 'IN_PROGRESS');
  return lastInProgress?.id ?? volumes[volumes.length - 1]?.id ?? '';
}

function sanitizeRestoredBlocks(rawBlocks: unknown[]): EditorBlock[] {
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

export function useLightNovelEditor({
  workId,
  nextChapterNumber,
  draft,
  editingNumber,
  existingChapterNumbers = [],
  volumes = [],
  onSaved,
}: UseLightNovelEditorProps) {
  const { user } = useAuth();
  const isEditing = editingNumber !== null && editingNumber !== undefined;

  // Consolida números de capítulo de TODOS os volumes da obra (numeração contínua)
  const allExistingNumbers = useMemo(() => {
    const nums = new Set<number>(existingChapterNumbers);
    for (const vol of volumes) {
      for (const ch of vol.chapters ?? []) {
        if (Number.isFinite(ch.chapterNumber)) {
          nums.add(ch.chapterNumber);
        }
      }
    }
    return Array.from(nums);
  }, [existingChapterNumbers, volumes]);

  const resolvedNextChapterNumber = useMemo(() => {
    if (isEditing) return editingNumber ?? nextChapterNumber;
    const maxExisting = allExistingNumbers.length > 0 ? Math.max(0, ...allExistingNumbers) : 0;
    return Math.max(nextChapterNumber, maxExisting + 1, 1);
  }, [isEditing, editingNumber, nextChapterNumber, allExistingNumbers]);

  // No modo edição com conteúdo gravado, inicia direto na etapa 2 (Editor de texto/blocos)
  const [step, setStep] = useState(() => {
    if (
      draft &&
      ((draft.blocksJson && draft.blocksJson.trim().length > 0) ||
        (draft.content && draft.content.trim().length > 0))
    ) {
      return 2;
    }
    return 1;
  });
  const [chapterType, setChapterType] = useState<ChapterType>(draft?.chapterType ?? 'REGULAR');
  const [chapterTitle, setChapterTitle] = useState(
    draft?.title ??
      (resolvedNextChapterNumber === 1 ? 'Capítulo 1' : `Capítulo ${resolvedNextChapterNumber}`)
  );
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => initialBlocks(draft));
  const [authorNoteTop, setAuthorNoteTop] = useState(draft?.authorNoteTop ?? '');
  const [authorNoteBottom, setAuthorNoteBottom] = useState(draft?.authorNoteBottom ?? '');
  const [selectedVolumeId, setSelectedVolumeId] = useState<string>(
    () => draft?.volumeId ?? pickDefaultVolumeId(volumes)
  );
  const [visibility, setVisibility] = useState<ChapterVisibility>(
    () => draft?.visibility ?? 'PUBLISHED'
  );
  const [releaseDate, setReleaseDate] = useState(
    draft?.releaseDate
      ? draft.releaseDate.slice(0, 16)
      : toBackendLocalDateTime(new Date()).slice(0, 16)
  );

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(draft?.coverUrl ?? null);
  const [coverPreview, setCoverPreview] = useState<string | null>(draft?.coverUrl ?? null);
  const [coverCropOpen, setCoverCropOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [recoverable, setRecoverable] = useState<{
    title: string;
    chapterType: ChapterType;
    blocks: EditorBlock[];
    authorNoteTop: string;
    authorNoteBottom: string;
    volumeId: string;
    visibility: ChapterVisibility;
    savedAt: string;
  } | null>(null);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const blockInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const draftKey = `mn:ln-draft:${user.uid}:${workId}:${draft?.chapterNumber ?? 'novo'}`;
  const prologueTaken = allExistingNumbers.includes(0) && editingNumber !== 0;

  // Atualiza sugestão automática de título quando volumes/capítulos chegam assincronamente
  const prevSuggestedNumberRef = useRef(resolvedNextChapterNumber);
  useEffect(() => {
    if (isEditing) return;
    const prevNum = prevSuggestedNumberRef.current;
    if (prevNum !== resolvedNextChapterNumber) {
      prevSuggestedNumberRef.current = resolvedNextChapterNumber;
      if (!dirty && chapterTitle === `Capítulo ${prevNum}`) {
        setChapterTitle(`Capítulo ${resolvedNextChapterNumber}`);
      }
    }
  }, [isEditing, resolvedNextChapterNumber, dirty, chapterTitle]);

  // Sincroniza o volume padrão caso a lista chegue assincronamente
  useEffect(() => {
    if (!selectedVolumeId && volumes.length > 0 && !draft?.volumeId) {
      setSelectedVolumeId(pickDefaultVolumeId(volumes));
    }
  }, [volumes, selectedVolumeId, draft?.volumeId]);

  // Esc fecha o Modo Foco (Zen Mode) quando o modal de prévia não estiver aberto
  useEffect(() => {
    if (!zenMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showPreview) {
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode, showPreview]);

  const scheduledDate = () => (releaseDate ? new Date(releaseDate) : new Date());
  const isScheduled = Boolean(releaseDate) && scheduledDate().getTime() > Date.now();

  const blocksDto: ChapterBlocksDto = useMemo(
    () => ({
      version: blocks.some((b) => b.type === 'system_box') ? 2 : 1,
      blocks: blocks.map(toProseBlock),
    }),
    [blocks]
  );

  const totalChars = useMemo(() => countTotalVisibleChars(blocksDto), [blocksDto]);
  const totalWords = useMemo(() => countTotalVisibleWords(blocksDto), [blocksDto]);

  const illustrationCount = blocks.filter((block) => block.type === 'illustration').length;
  const textBlockCount = blocks.filter((block) => block.type === 'text').length;
  const systemBoxCount = blocks.filter((block) => block.type === 'system_box').length;
  const uploading = blocks.some((block) => block.type === 'illustration' && block.uploading);

  const initialIllustrationCount = useMemo(
    () => initialBlocks(draft).filter((b) => b.type === 'illustration').length,
    [draft]
  );

  const selectedVolume = useMemo(
    () => volumes.find((v) => v.id === selectedVolumeId) ?? null,
    [volumes, selectedVolumeId]
  );

  const chapterBelongsToSelectedVolume = useMemo(
    () =>
      isEditing &&
      Boolean(selectedVolume?.chapters?.some((c) => c.chapterNumber === editingNumber)),
    [isEditing, selectedVolume, editingNumber]
  );

  const volumeOtherIllustrations = useMemo(() => {
    if (!selectedVolume) return 0;
    return Math.max(
      0,
      selectedVolume.illustrationCount -
        (chapterBelongsToSelectedVolume ? initialIllustrationCount : 0)
    );
  }, [selectedVolume, chapterBelongsToSelectedVolume, initialIllustrationCount]);

  const projectedVolumeIllustrations = volumeOtherIllustrations + illustrationCount;
  const volumeMaxIllustrations =
    selectedVolume?.maxIllustrations ?? PROSE_EDITORIAL_POLICY.maxIllustrationsPerVolume;
  const volumeQuotaExceeded = Boolean(
    selectedVolume && projectedVolumeIllustrations > volumeMaxIllustrations
  );

  const structureErrors = useMemo(() => {
    const messages: string[] = [];
    blocks.forEach((block, index) => {
      if (block.type === 'illustration') {
        if (!block.fileId && !block.uploading) {
          messages.push(`Ilustração #${index + 1}: envie o arquivo antes de publicar.`);
        }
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
  }, [
    blocks,
    illustrationCount,
    volumeQuotaExceeded,
    selectedVolume,
    projectedVolumeIllustrations,
    volumeMaxIllustrations,
    authorNoteTop,
    authorNoteBottom,
    uploading,
  ]);

  const editorial = useMemo(
    () => validateChapterBlocks(blocksDto, chapterType),
    [blocksDto, chapterType]
  );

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
  const canProceedToPublish =
    blocks.length > 0 &&
    !volumeQuotaExceeded &&
    structureErrors.length === 0 &&
    (visibility === 'PRIVATE' || editorial.valid || hasAnyContent);

  const maxStep = useMemo(() => {
    if (isEditing) return 4;
    if (!titleValid) return 1;
    if (!canProceedToPublish) return 2;
    return 4;
  }, [isEditing, titleValid, canProceedToPublish]);

  const goToStep = useCallback(
    (target: number) => {
      setStep(Math.min(Math.max(1, target), maxStep));
      setError(null);
    },
    [maxStep]
  );

  // Autosave
  useEffect(() => {
    if (user.uid === 'guest') return;
    if (!dirty) return;
    const handle = window.setTimeout(() => {
      try {
        const payload = {
          title: chapterTitle,
          chapterType,
          blocks,
          authorNoteTop,
          authorNoteBottom,
          volumeId: selectedVolumeId,
          visibility,
          releaseDate,
          coverUrl,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(draftKey, JSON.stringify(payload));
        setSavedAt(new Date());
      } catch {
        // quota
      }
    }, 1200);
    return () => clearTimeout(handle);
  }, [
    user.uid,
    dirty,
    chapterTitle,
    chapterType,
    blocks,
    authorNoteTop,
    authorNoteBottom,
    selectedVolumeId,
    visibility,
    releaseDate,
    coverUrl,
    draftKey,
  ]);

  // Checa rascunho recuperável
  useEffect(() => {
    setRecoverable(null);
    if (user.uid === 'guest') return;
    try {
      const stored = localStorage.getItem(draftKey);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      const savedAtMs =
        typeof parsed?.savedAt === 'string' ? Date.parse(parsed.savedAt) : Number.NaN;
      const isRecent =
        Number.isFinite(savedAtMs) &&
        savedAtMs <= Date.now() &&
        Date.now() - savedAtMs < RECOVERABLE_DRAFT_TTL_MS;
      if (!isRecent) {
        localStorage.removeItem(draftKey);
        return;
      }
      if (Array.isArray(parsed?.blocks) && parsed.blocks.length > 0) {
        const sanitized = sanitizeRestoredBlocks(parsed.blocks);
        if (sanitized.length > 0) {
          setRecoverable({
            title: typeof parsed.title === 'string' ? parsed.title : '',
            chapterType: isValidChapterType(parsed.chapterType) ? parsed.chapterType : 'REGULAR',
            blocks: sanitized,
            authorNoteTop: typeof parsed.authorNoteTop === 'string' ? parsed.authorNoteTop : '',
            authorNoteBottom:
              typeof parsed.authorNoteBottom === 'string' ? parsed.authorNoteBottom : '',
            volumeId: typeof parsed.volumeId === 'string' ? parsed.volumeId : '',
            visibility: parsed.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
            savedAt: parsed.savedAt,
          });
        }
      }
    } catch {
      // ignore
    }
  }, [user.uid, draftKey]);

  const restoreDraft = useCallback(() => {
    if (!recoverable) return;
    setChapterTitle(recoverable.title);
    setChapterType(recoverable.chapterType);
    setBlocks(recoverable.blocks);
    if (recoverable.authorNoteTop) setAuthorNoteTop(recoverable.authorNoteTop);
    if (recoverable.authorNoteBottom) setAuthorNoteBottom(recoverable.authorNoteBottom);
    if (recoverable.volumeId) setSelectedVolumeId(recoverable.volumeId);
    setVisibility(recoverable.visibility);
    setDirty(true);
    setRecoverable(null);
  }, [recoverable]);

  const discardStoredDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setRecoverable(null);
  }, [draftKey]);

  const markDirty = useCallback(() => setDirty(true), []);

  const updateBlock = useCallback((key: string, updater: (b: EditorBlock) => EditorBlock) => {
    setBlocks((prev) => prev.map((b) => (b.key === key ? updater(b) : b)));
    setDirty(true);
  }, []);

  const addBlockAt = useCallback((index: number, block: EditorBlock) => {
    setBlocks((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, block);
      return next;
    });
    setDirty(true);
    setTimeout(() => {
      if (block.type === 'text') {
        const el = textareaRefs.current[block.key];
        el?.focus();
      }
    }, 50);
  }, []);

  const removeBlock = useCallback((key: string) => {
    setBlocks((prev) => {
      if (prev.length <= 1) {
        return [newTextBlock()];
      }
      return prev.filter((b) => b.key !== key);
    });
    setDirty(true);
  }, []);

  const moveBlock = useCallback((from: number, to: number) => {
    setBlocks((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setDirty(true);
  }, []);

  const handleIllustrationUpload = useCallback(
    async (file: File, targetKey?: string, insertIndex?: number) => {
      setError(null);
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        setError('Formato não suportado. Envie apenas imagens nos formatos JPEG, PNG ou WebP.');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        setError('A imagem excede o limite de 15 MB.');
        return;
      }

      const localPreview = URL.createObjectURL(file);
      let blockKey = targetKey;

      if (!blockKey) {
        const placeholder = newIllustrationBlock('', localPreview, file.name);
        placeholder.uploading = true;
        blockKey = placeholder.key;
        if (typeof insertIndex === 'number') {
          addBlockAt(insertIndex, placeholder);
        } else {
          setBlocks((prev) => [...prev, placeholder]);
          setDirty(true);
        }
      } else {
        updateBlock(blockKey, (b) =>
          b.type === 'illustration'
            ? { ...b, previewUrl: localPreview, uploading: true, fileName: file.name }
            : b
        );
      }

      try {
        const uploaded = await storageApi.uploadFile(file);
        updateBlock(blockKey, (b) =>
          b.type === 'illustration'
            ? {
                ...b,
                fileId: uploaded.filename,
                previewUrl: uploaded.url,
                uploading: false,
              }
            : b
        );
      } catch (err) {
        updateBlock(blockKey, (b) =>
          b.type === 'illustration' ? { ...b, uploading: false } : b
        );
        setError(err instanceof Error ? err.message : 'Falha ao enviar a ilustração.');
      }
    },
    [addBlockAt, updateBlock]
  );

  const handlePublish = useCallback(async () => {
    setError(null);
    setSuccess(null);

    if (titleError) {
      setError(titleError);
      setStep(1);
      return;
    }
    if (typeError) {
      setError(typeError);
      setStep(1);
      return;
    }
    if (structureErrors.length > 0) {
      setError(structureErrors[0]);
      setStep(2);
      return;
    }
    if (visibility !== 'PRIVATE' && !editorial.valid) {
      setError(editorial.errors[0] ?? 'O capítulo não cumpre a política editorial.');
      setStep(2);
      return;
    }

    setBusy(true);
    try {
      let finalCover = coverUrl;
      if (coverFile) {
        const uploaded = await storageApi.uploadFile(coverFile);
        finalCover = uploaded.url;
        setCoverUrl(uploaded.url);
      }

      const blocksPayload = JSON.stringify(blocksDto);
      const effectiveReleaseAt = releaseDate ? releaseDate : toBackendLocalDateTime();
      const trimmedNoteTop = authorNoteTop.trim();
      const trimmedNoteBottom = authorNoteBottom.trim();

      if (isEditing && editingNumber !== null && editingNumber !== undefined) {
        await workApi.updateChapter(workId, editingNumber, {
          title: chapterTitle.trim(),
          coverUrl: finalCover ?? undefined,
          blocksJson: blocksPayload,
          format: 'PROSE',
          publicReleaseAt: effectiveReleaseAt,
          chapterType,
          authorNoteTop: trimmedNoteTop,
          authorNoteBottom: trimmedNoteBottom,
          visibility,
        });
        if (draft?.id && selectedVolumeId && selectedVolumeId !== (draft.volumeId ?? '')) {
          await workApi.moveChapterToVolume(workId, draft.id, selectedVolumeId);
        }
        setSuccess(
          visibility === 'PRIVATE'
            ? 'Capítulo salvo como privado (Beta Reader)!'
            : 'Capítulo atualizado com sucesso!'
        );
      } else {
        const assignedNumber = chapterType === 'PROLOGUE' ? 0 : resolvedNextChapterNumber;
        await workApi.createChapter(workId, {
          chapterNumber: assignedNumber,
          title: chapterTitle.trim(),
          coverUrl: finalCover ?? undefined,
          blocksJson: blocksPayload,
          format: 'PROSE',
          publicReleaseAt: effectiveReleaseAt,
          chapterType,
          visibility,
          ...(trimmedNoteTop ? { authorNoteTop: trimmedNoteTop } : {}),
          ...(trimmedNoteBottom ? { authorNoteBottom: trimmedNoteBottom } : {}),
          ...(selectedVolumeId ? { volumeId: selectedVolumeId } : {}),
        });
        setSuccess(
          visibility === 'PRIVATE'
            ? chapterType === 'PROLOGUE'
              ? 'Prólogo salvo como privado (Beta Reader)!'
              : `Capítulo ${assignedNumber} salvo como privado (Beta Reader)!`
            : chapterType === 'PROLOGUE'
              ? 'Prólogo publicado com sucesso!'
              : `Capítulo ${assignedNumber} publicado com sucesso!`
        );
      }

      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setDirty(false);
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar o capítulo.');
    } finally {
      setBusy(false);
    }
  }, [
    titleError,
    typeError,
    structureErrors,
    editorial,
    coverUrl,
    coverFile,
    blocksDto,
    isEditing,
    editingNumber,
    workId,
    chapterTitle,
    releaseDate,
    chapterType,
    authorNoteTop,
    authorNoteBottom,
    selectedVolumeId,
    visibility,
    draft?.id,
    draft?.volumeId,
    resolvedNextChapterNumber,
    draftKey,
    onSaved,
  ]);

  const updateVisibility = useCallback((next: ChapterVisibility) => {
    setVisibility(next);
    setDirty(true);
  }, []);

  const selectCoverFile = useCallback((file: File) => {
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setDirty(true);
  }, []);

  const removeCover = useCallback(() => {
    setCoverFile(null);
    setCoverPreview(null);
    setCoverUrl(null);
    setDirty(true);
  }, []);

  const cropConfirmed = useCallback((file: File, previewUrl: string) => {
    setCoverFile(file);
    setCoverPreview(previewUrl);
    setDirty(true);
  }, []);

  return {
    step,
    setStep,
    maxStep,
    goToStep,
    chapterType,
    setChapterType,
    chapterTitle,
    setChapterTitle,
    blocks,
    authorNoteTop,
    setAuthorNoteTop,
    authorNoteBottom,
    setAuthorNoteBottom,
    selectedVolumeId,
    setSelectedVolumeId,
    visibility,
    setVisibility: updateVisibility,
    selectedVolume,
    projectedVolumeIllustrations,
    volumeMaxIllustrations,
    volumeQuotaExceeded,
    releaseDate,
    setReleaseDate,
    coverFile,
    setCoverFile,
    coverUrl,
    setCoverUrl,
    coverPreview,
    setCoverPreview,
    coverCropOpen,
    setCoverCropOpen,
    busy,
    error,
    setError,
    success,
    dirty,
    savedAt,
    recoverable,
    dragIndex,
    setDragIndex,
    overIndex,
    setOverIndex,
    fileDropActive,
    setFileDropActive,
    showPreview,
    setShowPreview,
    zenMode,
    setZenMode,
    coverInputRef,
    blockInputRefs,
    textareaRefs,
    prologueTaken,
    nextChapterNumber: resolvedNextChapterNumber,
    selectCoverFile,
    removeCover,
    cropConfirmed,
    isScheduled,
    scheduledDate,
    blocksDto,
    totalChars,
    totalWords,
    illustrationCount,
    textBlockCount,
    systemBoxCount,
    uploading,
    structureErrors,
    editorial,
    titleError,
    typeError,
    restoreDraft,
    discardStoredDraft,
    markDirty,
    updateBlock,
    addBlockAt,
    removeBlock,
    moveBlock,
    handleIllustrationUpload,
    handlePublish,
  };
}
