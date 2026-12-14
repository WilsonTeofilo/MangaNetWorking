import { chapterSchedule } from '../chapterSchedule';
import { useDraftFlush } from '../useDraftFlush';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChecklistItem,
  MANGA_PAGE_LIMITS,
  MAX_PAGE_FILE_SIZE_BYTES,
  MangaChapterType,
  MangaRecoverableDraft,
  PageItem,
  availableChapterTypes,
  naturalSort,
} from './mangaEditorTypes';
import {
  clearStoredMangaDraft,
  loadStoredMangaDraft,
  saveStoredMangaDraft,
} from './mangaDraftStorage';
import { toBackendLocalDateTime } from '../../../utils/datetime';
import { storageApi } from '../../../api/storageApi';
import { workApi } from '../../../api/workApi';
import type { ChapterDraft } from '../LightNovelChapterWizard';
import { useAuth } from '../../../context/AuthContext';
import type { ChapterVisibility, WorkPublicationType } from '../../../types';

export { MANGA_PAGE_LIMITS, availableChapterTypes, naturalSort };
export type { MangaChapterType, MangaRecoverableDraft };

export interface UseMangaChapterEditorProps {
  workId: string;
  workTitle: string;
  nextChapterNumber: number;
  publicationType?: WorkPublicationType;
  draft?: ChapterDraft | null;
  existingChapterNumbers?: number[];
  onPublished?: (message: string) => void;
}

export function useMangaChapterEditor({
  workId,
  workTitle,
  nextChapterNumber,
  publicationType,
  draft,
  existingChapterNumbers,
  onPublished,
}: UseMangaChapterEditorProps) {
  const { user } = useAuth();
  const isEditing = Boolean(draft);

  // No modo edição com páginas já carregadas, inicia direto na etapa 2 ("Organizar páginas")
  // para deixar evidente que o mangaká está editando e evitar tela de upload vazia.
  const [step, setStep] = useState<number>(() => {
    if (draft && Array.isArray(draft.pages) && draft.pages.length > 0) {
      return 2;
    }
    return 1;
  });
  const [pages, setPages] = useState<PageItem[]>(() =>
    (draft?.pages ?? []).map((url, index) => ({
      key: `existente-${index}-${url}`,
      url,
      previewUrl: url,
    }))
  );
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<PageItem | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(draft?.coverUrl ?? null);
  const [coverPreview, setCoverPreview] = useState<string | null>(draft?.coverUrl ?? null);
  const [chapterTitle, setChapterTitle] = useState(`Capítulo ${nextChapterNumber}`);
  const [chapterType, setChapterType] = useState<MangaChapterType>(() => {
    if (publicationType === 'ONE_SHOT') return 'ONESHOT_CHAPTER';
    return (draft?.chapterType as MangaChapterType) ?? 'REGULAR';
  });
  const [visibility, setVisibility] = useState<ChapterVisibility>(
    () => draft?.visibility ?? 'PUBLISHED'
  );
  const [releaseDate, setReleaseDate] = useState('');
  const [chapterCoverCropOpen, setChapterCoverCropOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const [dirty, setDirty] = useState(false);
  const [recoverable, setRecoverable] = useState<MangaRecoverableDraft | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [autosaveError, setAutosaveError] = useState<string | null>(null);

  const markDirty = useCallback(() => {
    setDirty(true);
    // Editar invalida o snapshot do mount: o estado em tela é mais novo.
    setRecoverable(null);
    setAutosaveError(null);
  }, []);

  const pagesInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pageRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const draftKey = `mn:manga-draft:${user.uid}:${workId}`;
  const pending = useDraftFlush(draftKey);
  const prologueTaken = (existingChapterNumbers ?? []).includes(0) && (!isEditing || draft?.chapterNumber !== 0);
  const effectiveChapterNumber = isEditing
    ? (draft?.chapterNumber ?? nextChapterNumber)
    : (chapterType === 'PROLOGUE' ? 0 : nextChapterNumber);

  const { min, max } = MANGA_PAGE_LIMITS[chapterType];
  const required = visibility === 'PRIVATE' ? 1 : min;
  const { scheduled, error: dateError } = chapterSchedule(releaseDate, visibility, draft?.releaseDate);
  const pageError = pages.length < required || pages.length > max
    ? 'Você selecionou ' + pages.length + ' página(s). Envie de ' + required + ' a ' + max +
      (pages.length < min && visibility !== 'PRIVATE' ? ' ou salve como privado para continuar depois.' : '.')
    : null;
  const issue = !chapterTitle.trim() ? 'Informe o título.' :
    chapterType === 'PROLOGUE' && prologueTaken ? 'Esta obra já possui um prólogo.' : pageError ?? dateError;
  const uploadReady = pages.length > 0;
  const organizeReady = uploadReady;
  const coverReady = true;
  const reviewReady = chapterTitle.trim().length > 0 && uploadReady;

  const checklist: ChecklistItem[] = useMemo(
    () => [
      { id: 1, label: 'Upload', ok: uploadReady },
      { id: 2, label: 'Organizar páginas', ok: organizeReady },
      { id: 3, label: 'Capa do capítulo', ok: coverReady },
      { id: 4, label: 'Revisar', ok: reviewReady },
      { id: 5, label: 'Publicar', ok: !issue },
    ],
    [uploadReady, organizeReady, reviewReady, issue]
  );

  const maxStep = useMemo(() => {
    if (isEditing) return 5;
    if (!uploadReady) return 1;
    if (!organizeReady) return 2;
    if (!reviewReady) return 4;
    return 5;
  }, [uploadReady, organizeReady, reviewReady, isEditing]);

  const goToStep = (target: number) => {
    setStep(Math.min(Math.max(1, target), maxStep));
    setError(null);
  };

  const updateChapterTitle = (title: string) => {
    setChapterTitle(title);
    markDirty();
  };

  const updateReleaseDate = (date: string) => {
    setReleaseDate(date);
    markDirty();
  };

  const updateChapterType = (type: MangaChapterType) => {
    if (!availableChapterTypes(publicationType).includes(type)) {
      return;
    }
    if (pages.length > MANGA_PAGE_LIMITS[type].max) {
      setError('Remova páginas antes de trocar o tipo. Limite de ' + MANGA_PAGE_LIMITS[type].max + ' páginas.');
      return;
    }
    setError(null);
    setChapterType(type);
    markDirty();
  };

  const updateVisibility = (next: ChapterVisibility) => {
    setVisibility(next);
    markDirty();
  };

  // Draft persistence: checa rascunho de metadados ao montar (< 24h)
  useEffect(() => {
    setRecoverable(null);
    if (user.uid === 'guest' || isEditing) return;
    setRecoverable(loadStoredMangaDraft(draftKey, publicationType));
  }, [user.uid, isEditing, draftKey, publicationType]);

  // Draft persistence: salva debounced apenas os metadados (não as imagens)
  useEffect(() => {
    if (user.uid === 'guest' || isEditing || !dirty) return;
    const persist = () => {
      const saved = saveStoredMangaDraft(draftKey, {
        chapterTitle,
        releaseDate,
        chapterType,
        visibility,
      });
      if (saved) {
        pending.current = null;
        setSavedAt(saved);
        setAutosaveError(null);
        setDirty(false);
        setRecoverable(null);
      } else {
        setAutosaveError(
          'Falha ao salvar o rascunho local de metadados (armazenamento cheio ou bloqueado). As páginas só são gravadas ao publicar.'
        );
      }
    };
    pending.current = persist;
    const handle = window.setTimeout(persist, 1000);
    return () => clearTimeout(handle);
  }, [user.uid, isEditing, dirty, chapterTitle, releaseDate, chapterType, visibility, draftKey]);

  const restoreDraft = useCallback(() => {
    if (!recoverable) return;
    setChapterTitle(recoverable.chapterTitle);
    setReleaseDate(recoverable.releaseDate);
    setChapterType(
      publicationType === 'ONE_SHOT' ? 'ONESHOT_CHAPTER' : recoverable.chapterType
    );
    if (recoverable.visibility) setVisibility(recoverable.visibility);
    setDirty(true);
    setRecoverable(null);
  }, [recoverable, publicationType]);

  const discardStoredDraft = useCallback(() => {
    clearStoredMangaDraft(draftKey);
    setRecoverable(null);
  }, [draftKey]);

  const addPages = (files: FileList | File[], advance = false) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const sorted = naturalSort(Array.from(files));
    const selected = sorted.filter((file) => allowed.includes(file.type));
    if (selected.length === 0) {
      setError('Selecione arquivos de imagem válidos (JPG, PNG ou WebP).');
      return;
    }

    const maxPages = MANGA_PAGE_LIMITS[chapterType].max;
    const filesWithinSizeLimit = selected.filter((file) => file.size <= MAX_PAGE_FILE_SIZE_BYTES);
    const availableSlots = Math.max(0, maxPages - pages.length);
    const accepted = filesWithinSizeLimit.slice(0, availableSlots);

    if (accepted.length === 0) {
      if (availableSlots === 0) {
        setError(`Este capítulo já atingiu o limite de ${maxPages} páginas.`);
      } else {
        setError(`Cada página pode ter no máximo ${MAX_PAGE_FILE_SIZE_BYTES / 1024 / 1024} MB.`);
      }
      return;
    }

    const rejectedBySize = selected.length - filesWithinSizeLimit.length;
    const rejectedByCount = Math.max(0, filesWithinSizeLimit.length - availableSlots);
    const rejectedByFormat = sorted.length - selected.length;
    if (rejectedByFormat || rejectedBySize > 0 || rejectedByCount > 0) {
      const details = [
        rejectedByFormat ? rejectedByFormat + ' em formato incompatível' : null,
        rejectedBySize > 0 ? `${rejectedBySize} acima do tamanho permitido` : null,
        rejectedByCount > 0 ? `${rejectedByCount} acima do limite de páginas` : null,
      ].filter(Boolean).join(' e ');
      setError(`Algumas imagens não foram adicionadas: ${details}.`);
    } else {
      setError(null);
    }
    setPages((current) => [
      ...current,
      ...accepted.map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
    if (advance) {
      setStep(2);
    }
  };

  const removePage = (key: string) => {
    setPages((current) => {
      return current.filter((item) => item.key !== key);
    });
  };

  const movePage = (index: number, direction: -1 | 1) => {
    setPages((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const reorderByDrag = (from: number, to: number) => {
    setPages((current) => {
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const jumpToPage = () => {
    const target = Number(jumpTo);
    if (!Number.isInteger(target) || target < 1 || target > pages.length) {
      setError('Digite um número de página existente.');
      return;
    }
    setError(null);
    const key = pages[target - 1]?.key;
    if (key && pageRefs.current[key]) {
      pageRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setJumpTo('');
  };

  const previews = useRef(new Set<string>());
  useEffect(() => {
    const next = new Set(pages.map(page => page.previewUrl).concat(coverPreview ?? '').filter(url => url.startsWith('blob:')));
    previews.current.forEach(url => { if (!next.has(url)) URL.revokeObjectURL(url); });
    previews.current = next;
  }, [pages, coverPreview]);
  useEffect(() => () => previews.current.forEach(url => URL.revokeObjectURL(url)), []);

  const appliedDraftKey = useRef<string | null>(null);
  useEffect(() => {
    const key = draft ? `edicao-${draft.chapterNumber}` : 'novo';
    if (appliedDraftKey.current === key) return;
    appliedDraftKey.current = key;
    setPages(
      (draft?.pages ?? []).map((url, index) => ({
        key: `existente-${index}-${url}`,
        url,
        previewUrl: url,
      }))
    );
    setChapterTitle(draft?.title ?? `Capítulo ${nextChapterNumber}`);
    setChapterType(
      publicationType === 'ONE_SHOT'
        ? 'ONESHOT_CHAPTER'
        : ((draft?.chapterType as MangaChapterType) ?? 'REGULAR')
    );
    setVisibility(draft?.visibility ?? 'PUBLISHED');
    setCoverFile(null);
    setCoverUrl(draft?.coverUrl ?? null);
    setCoverPreview(draft?.coverUrl ?? null);
    setReleaseDate(draft?.releaseDate?.slice(0, 16) ?? '');
    setError(null);
  }, [draft, nextChapterNumber, publicationType]);

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setCoverUrl(null);
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const publish = async () => {
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const newPageFiles = pages.flatMap((page) => page.url || !page.file ? [] : [page.file]);
      const newlyUploadedPages = await storageApi.uploadBatch(newPageFiles);
      let uploadedPageIndex = 0;
      const uploaded = pages.map((page) => {
        if (page.url) return page.url;
        const stored = newlyUploadedPages[uploadedPageIndex++];
        if (!stored) {
          throw new Error('Não foi possível preparar todas as páginas do capítulo para publicação.');
        }
        return stored.url;
      });

      let chapterCoverUrl: string | undefined = coverUrl ?? undefined;
      if (!chapterCoverUrl && coverFile) {
        const storedCover = await storageApi.uploadFile(coverFile);
        chapterCoverUrl = storedCover.url;
      }

      const timing = chapterSchedule(releaseDate, visibility, draft?.releaseDate);
      if (timing.error) throw new Error(timing.error);
      const chapterNumber = effectiveChapterNumber;
      if (isEditing) {
        await workApi.updateChapter(workId, chapterNumber, {
          title: chapterTitle.trim(),
          coverUrl: chapterCoverUrl,
          pages: uploaded,
          format: 'IMAGE_PAGES',
          chapterType,
          visibility,
          publicReleaseAt: releaseDate ? toBackendLocalDateTime(new Date(releaseDate)) : toBackendLocalDateTime(new Date()),
        });
      } else {
        await workApi.createChapter(workId, {
          chapterNumber,
          title: chapterTitle.trim(),
          coverUrl: chapterCoverUrl,
          pages: uploaded,
          format: 'IMAGE_PAGES',
          chapterType,
          visibility,
          publicReleaseAt: releaseDate ? toBackendLocalDateTime(new Date(releaseDate)) : toBackendLocalDateTime(new Date()),
        });
      }

      pending.current = null;
      if (!isEditing) clearStoredMangaDraft(draftKey);
      setSavedAt(null);
      setDirty(false);

      const message = visibility === 'PRIVATE'
          ? `Capítulo salvo como privado (Beta Reader) em "${workTitle}".`
          : timing.scheduled
            ? `Capítulo agendado para ${new Date(releaseDate).toLocaleDateString('pt-BR')} em "${workTitle}".`
            : `Capítulo publicado em "${workTitle}".`;
      setSuccess(message);
      setPages([]);
      setStep(1);
      onPublished?.(message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err ?? '');
      if (msg.toLowerCase().includes('prólogo') || msg.toLowerCase().includes('prologue')) {
        setError('Esta obra já possui um prólogo.');
      } else {
        setError(msg || 'Não foi possível publicar o capítulo. As páginas permanecem no editor; tente novamente.');
      }
    } finally {
      setBusy(false);
    }
  };

  return {
    isEditing,
    issue, scheduled, dirty,
    step,
    goToStep,
    checklist,
    maxStep,
    pages,
    dragging,
    setDragging,
    preview,
    setPreview,
    coverFile,
    coverUrl,
    setCoverUrl,
    coverPreview,
    setCoverPreview,
    chapterTitle,
    setChapterTitle: updateChapterTitle,
    chapterType,
    setChapterType: updateChapterType,
    visibility,
    setVisibility: updateVisibility,
    prologueTaken,
    effectiveChapterNumber,
    releaseDate,
    setReleaseDate: updateReleaseDate,
    chapterCoverCropOpen,
    setChapterCoverCropOpen,
    busy,
    error,
    setError,
    success,
    jumpTo,
    setJumpTo,
    dragIndex,
    setDragIndex,
    overIndex,
    setOverIndex,
    pagesInputRef,
    coverInputRef,
    pageRefs,
    addPages,
    removePage,
    movePage,
    reorderByDrag,
    jumpToPage,
    pickCover,
    publish,
    recoverable,
    savedAt,
    autosaveError,
    restoreDraft,
    discardStoredDraft,
  };
}
