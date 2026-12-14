import { chapterSchedule } from '../chapterSchedule';
import { useDraftFlush } from '../useDraftFlush';
﻿import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChapterDraft,
  EditorBlock,
  initialBlocks,
} from './novelEditorTypes';
import { ChapterType } from '../../../utils/proseEditorialPolicy';
import { VolumeSummaryDto } from '../../../api/workApi';
import { useAuth } from '../../../context/AuthContext';
import type { ChapterVisibility } from '../../../types';
import {
  RecoverableNovelDraft,
  buildNovelDraftKey,
  clearStoredNovelDraft,
  loadStoredNovelDraft,
  pickDefaultVolumeId,
  saveStoredNovelDraft,
} from './novelDraftStorage';
import {
  collectExistingChapterNumbers,
  submitLightNovelChapter,
} from './novelEditorSubmit';
import { computeNovelEditorDerived } from './novelEditorDerived';
import { useNovelBlockActions } from './useNovelBlockActions';

export type { RecoverableNovelDraft };

export interface UseLightNovelEditorProps {
  workId: string;
  nextChapterNumber: number;
  draft?: ChapterDraft | null;
  editingNumber?: number | null;
  existingChapterNumbers?: number[];
  volumes?: VolumeSummaryDto[];
  onSaved?: (message: string) => void;
  /** Chave de um rascunho aberto pela biblioteca local; o autosave grava nela. */
  storageKeyOverride?: string | null;
}

export function useLightNovelEditor({
  workId,
  nextChapterNumber,
  draft,
  editingNumber,
  existingChapterNumbers = [],
  volumes = [],
  onSaved,
  storageKeyOverride,
}: UseLightNovelEditorProps) {
  const { user } = useAuth();
  const isEditing = editingNumber !== null && editingNumber !== undefined;

  // Consolida números de capítulo de TODOS os volumes da obra (numeração contínua)
  const allExistingNumbers = useMemo(
    () => collectExistingChapterNumbers(existingChapterNumbers, volumes),
    [existingChapterNumbers, volumes]
  );

  const resolvedNextChapterNumber = useMemo(() => {
    if (isEditing) return editingNumber ?? nextChapterNumber;
    const maxExisting = allExistingNumbers.length > 0 ? Math.max(0, ...allExistingNumbers) : 0;
    return Math.max(nextChapterNumber, maxExisting + 1, 1);
  }, [isEditing, editingNumber, nextChapterNumber, allExistingNumbers]);

  // No modo edição com conteúdo gravado, inicia direto na etapa 2 (Editor de texto/blocos)
  const [step, setStep] = useState(() => {
    const hasDraftBody =
      Boolean(draft?.blocksJson?.trim()) || Boolean(draft?.content?.trim());
    return hasDraftBody ? 2 : 1;
  });
  const [chapterType, setChapterType] = useState<ChapterType>(draft?.chapterType ?? 'REGULAR');
  const [chapterTitle, setChapterTitleState] = useState(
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
      : ''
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
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const [recoverable, setRecoverable] = useState<RecoverableNovelDraft | null>(null);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const blockInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const draftKey =
    storageKeyOverride ?? buildNovelDraftKey(user.uid, workId, draft?.chapterNumber);
  const pending = useDraftFlush(draftKey);
  const prologueTaken = allExistingNumbers.includes(0) && editingNumber !== 0;

  // Marca alteração pendente de autosave. Qualquer edição também invalida o
  // snapshot capturado no mount: o conteúdo em tela é mais novo que ele.
  const markDirty = useCallback(() => {
    setDirty(true);
    setRecoverable(null);
    setAutosaveError(null);
  }, []);

  // Atualiza sugestão automática de título quando volumes/capítulos chegam assincronamente
  const prevSuggestedNumberRef = useRef(resolvedNextChapterNumber);
  const titleTouchedRef = useRef(false);
  useEffect(() => {
    if (isEditing) return;
    const prevNum = prevSuggestedNumberRef.current;
    if (prevNum !== resolvedNextChapterNumber) {
      prevSuggestedNumberRef.current = resolvedNextChapterNumber;
      if (!titleTouchedRef.current && chapterTitle === `Capítulo ${prevNum}`) {
        setChapterTitleState(`Capítulo ${resolvedNextChapterNumber}`);
      }
    }
  }, [isEditing, resolvedNextChapterNumber, chapterTitle]);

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
      if (event.key === 'Escape' && !showPreview) setZenMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode, showPreview]);

  const scheduledDate = () => (releaseDate ? new Date(releaseDate) : new Date());
  const originalDate = isEditing ? draft?.releaseDate : null;
  const { scheduled: isScheduled, error: scheduleError } = chapterSchedule(releaseDate, visibility, originalDate);

  const derived = useMemo(
    () =>
      computeNovelEditorDerived({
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
      }),
    [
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
    ]
  );
  const { blocksDto, structureErrors, editorial, titleError, typeError, maxStep } = derived;

  const goToStep = useCallback(
    (target: number) => {
      setStep(Math.min(Math.max(1, target), maxStep));
      setError(null);
    },
    [maxStep]
  );

  // Autosave local (localStorage): grava 1,2s após a última alteração.
  useEffect(() => {
    if (user.uid === 'guest' || !dirty) return;
    const persist = () => {
      const saved = saveStoredNovelDraft(draftKey, {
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
      });
      if (saved) {
        pending.current = null;
        setSavedAt(new Date());
        setAutosaveError(null);
        setDirty(false);
        // O localStorage agora tem a versão mais recente; o aviso de restauração
        // (capturado no mount) não pode mais sobrescrever o que está na tela.
        setRecoverable(null);
      } else {
        setAutosaveError(
          'Falha ao salvar o rascunho local (armazenamento cheio ou bloqueado). Copie o texto antes de sair.'
        );
      }
    };
    pending.current = persist;
    const handle = window.setTimeout(persist, 1200);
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

  // Checa rascunho recuperável (um rascunho aberto pela biblioteca já vem no `draft`).
  useEffect(() => {
    if (storageKeyOverride) {
      setRecoverable(null);
      return;
    }
    setRecoverable(user.uid === 'guest' ? null : loadStoredNovelDraft(draftKey));
  }, [user.uid, draftKey, storageKeyOverride]);

  const restoreDraft = useCallback(() => {
    if (!recoverable) return;
    titleTouchedRef.current = true;
    setChapterTitleState(recoverable.title);
    setChapterType(recoverable.chapterType);
    setBlocks(recoverable.blocks);
    setAuthorNoteTop(recoverable.authorNoteTop);
    setAuthorNoteBottom(recoverable.authorNoteBottom);
    setSelectedVolumeId(recoverable.volumeId);
    setReleaseDate(recoverable.releaseDate);
    setCoverUrl(recoverable.coverUrl);
    setCoverPreview(recoverable.coverUrl);
    setCoverFile(null);
    setVisibility(recoverable.visibility);
    setDirty(true);
    setRecoverable(null);
  }, [recoverable]);

  const discardStoredDraft = useCallback(() => {
    clearStoredNovelDraft(draftKey);
    setRecoverable(null);
  }, [draftKey]);

  const {
    updateBlock,
    addBlockAt,
    removeBlock,
    moveBlock,
    handleIllustrationUpload,
  } = useNovelBlockActions({
    setBlocks,
    setDirty: markDirty,
    setError,
    textareaRefs,
  });

  // Setters públicos: toda alteração marca o editor como pendente de autosave e
  // invalida o snapshot de restauração capturado no mount.
  const updateChapterTitle = useCallback(
    (value: string) => {
      titleTouchedRef.current = true;
      setChapterTitleState(value);
      markDirty();
    },
    [markDirty]
  );

  const updateChapterType = useCallback(
    (value: ChapterType) => {
      setChapterType(value);
      markDirty();
    },
    [markDirty]
  );

  const updateAuthorNoteTop = useCallback(
    (value: string) => {
      setAuthorNoteTop(value);
      markDirty();
    },
    [markDirty]
  );

  const updateAuthorNoteBottom = useCallback(
    (value: string) => {
      setAuthorNoteBottom(value);
      markDirty();
    },
    [markDirty]
  );

  const updateSelectedVolumeId = useCallback(
    (value: string) => {
      setSelectedVolumeId(value);
      markDirty();
    },
    [markDirty]
  );

  const updateReleaseDate = useCallback(
    (value: string) => {
      setReleaseDate(value);
      markDirty();
    },
    [markDirty]
  );

  const handlePublish = useCallback(async () => {
    setError(null);
    setSuccess(null);

    const timing = chapterSchedule(releaseDate, visibility, originalDate);
    if (timing.error) {
      setError(timing.error);
      setStep(1);
      return;
    }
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
      const successMessage = await submitLightNovelChapter({
        workId,
        isEditing,
        editingNumber,
        resolvedNextChapterNumber,
        chapterTitle,
        chapterType,
        blocksDto,
        releaseDate,
        authorNoteTop,
        authorNoteBottom,
        visibility,
        selectedVolumeId,
        draftId: draft?.id,
        draftVolumeId: draft?.volumeId ?? undefined,
        coverUrl,
        coverFile,
        originalDate,
        onCoverUploaded: setCoverUrl,
      });
      const message = timing.scheduled ? 'Capítulo agendado para ' + new Date(releaseDate).toLocaleString('pt-BR') : successMessage;
      setSuccess(message);
      pending.current = null;
      clearStoredNovelDraft(draftKey);
      setDirty(false);
      setSavedAt(null);
      onSaved?.(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar o capítulo.');
    } finally {
      setBusy(false);
    }
  }, [
    originalDate,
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

  const updateVisibility = useCallback(
    (next: ChapterVisibility) => {
      setVisibility(next);
      markDirty();
    },
    [markDirty]
  );

  const selectCoverFile = useCallback((file: File) => {
    setCoverUrl(null);
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setDirty(true);
  }, []);

  useEffect(() => () => {
    if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  const removeCover = useCallback(() => {
    setCoverFile(null);
    setCoverPreview(null);
    setCoverUrl(null);
    setDirty(true);
  }, []);

  const cropConfirmed = useCallback((file: File, previewUrl: string) => {
    setCoverUrl(null);
    setCoverFile(file);
    setCoverPreview(previewUrl);
    setDirty(true);
  }, []);

  return {
    ...derived,
    step,
    setStep,
    goToStep,
    chapterType,
    setChapterType: updateChapterType,
    chapterTitle,
    setChapterTitle: updateChapterTitle,
    blocks,
    authorNoteTop,
    setAuthorNoteTop: updateAuthorNoteTop,
    authorNoteBottom,
    setAuthorNoteBottom: updateAuthorNoteBottom,
    selectedVolumeId,
    setSelectedVolumeId: updateSelectedVolumeId,
    visibility,
    setVisibility: updateVisibility,
    releaseDate,
    setReleaseDate: updateReleaseDate,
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
    autosaveError,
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
    scheduleError,
    isScheduled,
    scheduledDate,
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
