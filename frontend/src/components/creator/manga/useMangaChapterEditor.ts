import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageItem, ChecklistItem } from './mangaEditorTypes';
import { toBackendLocalDateTime } from '../../../utils/datetime';
import { storageApi } from '../../../api/storageApi';
import { workApi } from '../../../api/workApi';
import type { ChapterDraft } from '../LightNovelChapterWizard';
import { useAuth } from '../../../context/AuthContext';
import type { ChapterVisibility } from '../../../types';

export type MangaChapterType = 'REGULAR' | 'SPECIAL' | 'PROLOGUE';

const MAX_CHAPTER_PAGES = 300;
const DEFAULT_MAX_PAGE_FILE_SIZE_MB = 15;

function resolveMaxPageFileSizeBytes(): number {
  const configuredMegabytes = Number(import.meta.env.VITE_STORAGE_MAX_FILE_SIZE_MB);
  const megabytes = Number.isFinite(configuredMegabytes) && configuredMegabytes > 0
    ? configuredMegabytes
    : DEFAULT_MAX_PAGE_FILE_SIZE_MB;
  return megabytes * 1024 * 1024;
}

const MAX_PAGE_FILE_SIZE_BYTES = resolveMaxPageFileSizeBytes();

export interface MangaRecoverableDraft {
  chapterTitle: string;
  releaseDate: string;
  chapterType: MangaChapterType;
  visibility?: ChapterVisibility;
  savedAt: string;
}

export interface UseMangaChapterEditorProps {
  workId: string;
  workTitle: string;
  nextChapterNumber: number;
  draft?: ChapterDraft | null;
  existingChapterNumbers?: number[];
  onPublished?: () => void;
}

export function useMangaChapterEditor({
  workId,
  workTitle,
  nextChapterNumber,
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
  const [chapterType, setChapterType] = useState<MangaChapterType>(
    (draft?.chapterType as MangaChapterType) ?? 'REGULAR'
  );
  const [visibility, setVisibility] = useState<ChapterVisibility>(
    () => draft?.visibility ?? 'PUBLISHED'
  );
  const [releaseDate, setReleaseDate] = useState(() => toBackendLocalDateTime(new Date()));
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

  const pagesInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pageRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const draftKey = `mn:manga-draft:${user.uid}:${workId}`;
  const prologueTaken = (existingChapterNumbers ?? []).includes(0) && (!isEditing || draft?.chapterNumber !== 0);
  const effectiveChapterNumber = isEditing
    ? (draft?.chapterNumber ?? nextChapterNumber)
    : (chapterType === 'PROLOGUE' ? 0 : nextChapterNumber);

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
      { id: 5, label: 'Publicar', ok: uploadReady && organizeReady && reviewReady },
    ],
    [uploadReady, organizeReady, reviewReady]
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
    setDirty(true);
  };

  const updateReleaseDate = (date: string) => {
    setReleaseDate(date);
    setDirty(true);
  };

  const updateChapterType = (type: MangaChapterType) => {
    setChapterType(type);
    setDirty(true);
  };

  const updateVisibility = (next: ChapterVisibility) => {
    setVisibility(next);
    setDirty(true);
  };

  // Draft persistence: checa rascunho de metadados ao montar (< 24h)
  useEffect(() => {
    setRecoverable(null);
    if (user.uid === 'guest') return;
    if (isEditing) return;
    try {
      const stored = localStorage.getItem(draftKey);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== 'object') return;
      const savedTime = new Date(parsed.savedAt).getTime();
      const now = Date.now();
      const isRecent = !isNaN(savedTime)
        && savedTime <= now
        && now - savedTime < 24 * 60 * 60 * 1000;
      if (isRecent && typeof parsed.chapterTitle === 'string') {
        const type: MangaChapterType =
          parsed.chapterType === 'PROLOGUE' || parsed.chapterType === 'SPECIAL'
            ? parsed.chapterType
            : 'REGULAR';
        setRecoverable({
          chapterTitle: parsed.chapterTitle,
          releaseDate: typeof parsed.releaseDate === 'string' ? parsed.releaseDate : '',
          chapterType: type,
          visibility: parsed.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
          savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        });
      }
    } catch {
      // quota or JSON error
    }
  }, [user.uid, isEditing, draftKey]);

  // Draft persistence: salva debounced apenas os metadados (não as imagens)
  useEffect(() => {
    if (user.uid === 'guest') return;
    if (isEditing || !dirty) return;
    const handle = window.setTimeout(() => {
      try {
        const payload: MangaRecoverableDraft = {
          chapterTitle,
          releaseDate,
          chapterType,
          visibility,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(draftKey, JSON.stringify(payload));
        setSavedAt(new Date());
      } catch {
        // quota
      }
    }, 1000);
    return () => clearTimeout(handle);
  }, [user.uid, isEditing, dirty, chapterTitle, releaseDate, chapterType, visibility, draftKey]);

  const restoreDraft = useCallback(() => {
    if (!recoverable) return;
    setChapterTitle(recoverable.chapterTitle);
    setReleaseDate(recoverable.releaseDate);
    setChapterType(recoverable.chapterType);
    if (recoverable.visibility) setVisibility(recoverable.visibility);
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

  const addPages = (files: FileList | File[], advance = false) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const selected = Array.from(files).filter((file) => allowed.includes(file.type));
    if (selected.length === 0) {
      setError('Selecione arquivos de imagem válidos (JPG, PNG ou WebP).');
      return;
    }

    const filesWithinSizeLimit = selected.filter((file) => file.size <= MAX_PAGE_FILE_SIZE_BYTES);
    const availableSlots = Math.max(0, MAX_CHAPTER_PAGES - pages.length);
    const accepted = filesWithinSizeLimit.slice(0, availableSlots);

    if (accepted.length === 0) {
      if (availableSlots === 0) {
        setError(`Este capítulo já atingiu o limite de ${MAX_CHAPTER_PAGES} páginas.`);
      } else {
        setError(`Cada página pode ter no máximo ${MAX_PAGE_FILE_SIZE_BYTES / 1024 / 1024} MB.`);
      }
      return;
    }

    const rejectedBySize = selected.length - filesWithinSizeLimit.length;
    const rejectedByCount = Math.max(0, filesWithinSizeLimit.length - availableSlots);
    if (rejectedBySize > 0 || rejectedByCount > 0) {
      const details = [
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
      const target = current.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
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
    setChapterType((draft?.chapterType as MangaChapterType) ?? 'REGULAR');
    setVisibility(draft?.visibility ?? 'PUBLISHED');
    setCoverFile(null);
    setCoverUrl(draft?.coverUrl ?? null);
    setCoverPreview(draft?.coverUrl ?? null);
    setReleaseDate(draft?.releaseDate || toBackendLocalDateTime(new Date()));
    setError(null);
  }, [draft, nextChapterNumber]);

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const publish = async () => {
    if (!uploadReady) {
      setError('Envie pelo menos uma página do capítulo.');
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

      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setDirty(false);

      setSuccess(
        visibility === 'PRIVATE'
          ? `Capítulo salvo como privado (Beta Reader) em "${workTitle}".`
          : releaseDate
            ? `Capítulo agendado para ${new Date(releaseDate).toLocaleDateString('pt-BR')} em "${workTitle}".`
            : `Capítulo publicado em "${workTitle}".`
      );
      setPages([]);
      onPublished?.();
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
    restoreDraft,
    discardStoredDraft,
  };
}
