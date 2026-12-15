import { useCallback } from 'react';
import { storageApi } from '../../../api/storageApi';
import {
  EditorBlock,
  illustrationSrc,
  newIllustrationBlock,
  newTextBlock,
} from './novelEditorTypes';
import { validateNovelIllustrationFile } from './novelEditorSubmit';

interface UseNovelBlockActionsParams {
  setBlocks: React.Dispatch<React.SetStateAction<EditorBlock[]>>;
  setDirty: (dirty: boolean) => void;
  setError: (error: string | null) => void;
  textareaRefs: React.MutableRefObject<Record<string, HTMLTextAreaElement | null>>;
}

export function useNovelBlockActions({
  setBlocks,
  setDirty,
  setError,
  textareaRefs,
}: UseNovelBlockActionsParams) {
  const updateBlock = useCallback(
    (key: string, updater: (b: EditorBlock) => EditorBlock) => {
      setBlocks((prev) => prev.map((b) => (b.key === key ? updater(b) : b)));
      setDirty(true);
    },
    [setBlocks, setDirty]
  );

  const addBlockAt = useCallback(
    (index: number, block: EditorBlock) => {
      setBlocks((prev) => {
        const next = [...prev];
        next.splice(index + 1, 0, block);
        return next;
      });
      setDirty(true);
      setTimeout(() => {
        if (block.type === 'text') textareaRefs.current[block.key]?.focus();
      }, 50);
    },
    [setBlocks, setDirty, textareaRefs]
  );

  const removeBlock = useCallback(
    (key: string) => {
      setBlocks((prev) => (prev.length <= 1 ? [newTextBlock()] : prev.filter((b) => b.key !== key)));
      setDirty(true);
    },
    [setBlocks, setDirty]
  );

  const moveBlock = useCallback(
    (from: number, to: number) => {
      setBlocks((prev) => {
        if (to < 0 || to >= prev.length || from === to) return prev;
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
      });
      setDirty(true);
    },
    [setBlocks, setDirty]
  );

  const handleIllustrationUpload = useCallback(
    async (file: File, targetKey?: string, insertIndex?: number) => {
      setError(null);
      const validationError = validateNovelIllustrationFile(file);
      if (validationError) {
        setError(validationError);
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
        const uploaded = await storageApi.uploadChapterImage(file);
        updateBlock(blockKey, (b) =>
          b.type === 'illustration' && b.previewUrl === localPreview
            ? { ...b, fileId: uploaded.filename, previewUrl: uploaded.url, uploading: false }
            : b
        );
      } catch (err) {
        updateBlock(blockKey, (b) =>
          b.type === 'illustration' && b.previewUrl === localPreview
            ? { ...b, previewUrl: b.fileId ? illustrationSrc(b.fileId) : undefined, uploading: false } : b
        );
        setError(err instanceof Error ? err.message : 'Falha ao enviar a ilustração.');
      } finally {
        URL.revokeObjectURL(localPreview);
      }
    },
    [addBlockAt, setBlocks, setDirty, setError, updateBlock]
  );

  return {
    updateBlock,
    addBlockAt,
    removeBlock,
    moveBlock,
    handleIllustrationUpload,
  };
}
