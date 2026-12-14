import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildNovelDraftKey,
  clearStoredNovelDraft,
  duplicateStoredNovelDraft,
  exportStoredNovelDraft,
  importStoredNovelDraft,
  listStoredNovelDrafts,
  loadStoredNovelDraft,
  RECOVERABLE_DRAFT_TTL_MS,
  restoreStoredNovelDraft,
  saveStoredNovelDraft,
  StoredNovelDraftPayload,
  storedDraftToChapterDraft,
} from '../novelDraftStorage';

const USER_ID = 'user-drafts-1';
const WORK_ID = 'work-drafts-1';

function payload(overrides: Partial<StoredNovelDraftPayload> = {}): StoredNovelDraftPayload {
  return {
    title: 'Capítulo do Rascunho',
    chapterType: 'SPECIAL',
    blocks: [
      { key: 'b1', type: 'text', text: 'a'.repeat(1200) },
      { key: 'b2', type: 'illustration', fileId: 'file-1', altText: 'Cena', width: 75, previewUrl: '/api/storage/file-1' },
    ],
    authorNoteTop: '',
    authorNoteBottom: '',
    volumeId: '',
    visibility: 'PRIVATE',
    releaseDate: '',
    coverUrl: null,
    savedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('novelDraftStorage — biblioteca de rascunhos', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lista rascunhos do usuário/obra com tipo, número, contagem de caracteres e visibilidade', () => {
    saveStoredNovelDraft(buildNovelDraftKey(USER_ID, WORK_ID, 2), payload());
    saveStoredNovelDraft(
      buildNovelDraftKey(USER_ID, WORK_ID, null),
      payload({ title: 'Novo', chapterType: 'REGULAR', visibility: 'PUBLISHED' })
    );
    saveStoredNovelDraft(buildNovelDraftKey(USER_ID, 'outra-obra', 1), payload());

    const drafts = listStoredNovelDrafts(USER_ID, WORK_ID);
    expect(drafts).toHaveLength(2);
    const chapterDraft = drafts.find((draft) => draft.chapterNumber === 2);
    expect(chapterDraft).toBeDefined();
    expect(chapterDraft?.chapterType).toBe('SPECIAL');
    expect(chapterDraft?.visibility).toBe('PRIVATE');
    expect(chapterDraft?.chars).toBe(1200);
    expect(drafts.some((draft) => draft.workId === 'outra-obra')).toBe(false);
  });

  it('não oferece recuperação automática para rascunho antigo, mas o preserva na biblioteca', () => {
    const oldSavedAt = new Date(Date.now() - RECOVERABLE_DRAFT_TTL_MS - 60_000).toISOString();
    const key = buildNovelDraftKey(USER_ID, WORK_ID, null);
    saveStoredNovelDraft(key, payload({ savedAt: oldSavedAt }));

    // Após 24h, não interrompe o editor com o aviso de recuperação...
    expect(loadStoredNovelDraft(key)).toBeNull();
    // ...mas não apaga o arquivo local que o autor pode reabrir na biblioteca.
    expect(localStorage.getItem(key)).not.toBeNull();
    expect(listStoredNovelDrafts(USER_ID, WORK_ID)).toHaveLength(1);

    // Ao reabrir pela biblioteca, o horário é renovado.
    const restored = restoreStoredNovelDraft(key);
    expect(restored).not.toBeNull();
    expect(restored?.isStale).toBe(false);
    expect(Date.parse(restored!.savedAt)).toBeGreaterThan(Date.parse(oldSavedAt));
  });

  it('duplica um rascunho como cópia independente e permite excluir só a cópia', () => {
    const key = buildNovelDraftKey(USER_ID, WORK_ID, 1);
    saveStoredNovelDraft(key, payload({ title: 'Original' }));

    const copy = duplicateStoredNovelDraft(key, USER_ID);
    expect(copy).not.toBeNull();
    expect(copy?.title).toContain('(cópia)');
    expect(copy?.key).not.toBe(key);
    expect(listStoredNovelDrafts(USER_ID, WORK_ID)).toHaveLength(2);

    clearStoredNovelDraft(copy!.key);
    const remaining = listStoredNovelDrafts(USER_ID, WORK_ID);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].title).toBe('Original');
  });

  it('exporta e importa um rascunho como novo arquivo local da obra', () => {
    const key = buildNovelDraftKey(USER_ID, WORK_ID, 3);
    saveStoredNovelDraft(key, payload());
    const [entry] = listStoredNovelDrafts(USER_ID, WORK_ID);

    const exported = exportStoredNovelDraft(entry);
    const imported = importStoredNovelDraft(exported, USER_ID, WORK_ID);

    expect(imported.key).not.toBe(key);
    expect(imported.chapterNumber).toBeNull();
    expect(imported.blocks).toHaveLength(2);
    expect(imported.blocks[1]).toMatchObject({ type: 'illustration', width: 75 });
    expect(listStoredNovelDrafts(USER_ID, WORK_ID)).toHaveLength(2);
  });

  it('rejeita arquivo importado sem blocos válidos', () => {
    expect(() =>
      importStoredNovelDraft(JSON.stringify({ kind: 'outro-app', draft: { blocks: [] } }), USER_ID, WORK_ID)
    ).toThrow(/não é um rascunho de Light Novel/i);
  });

  it('converte o rascunho local no ChapterDraft do wizard preservando blocos e largura', () => {
    const key = buildNovelDraftKey(USER_ID, WORK_ID, 4);
    saveStoredNovelDraft(key, payload());
    const [entry] = listStoredNovelDrafts(USER_ID, WORK_ID);

    const chapterDraft = storedDraftToChapterDraft(entry);
    expect(chapterDraft.chapterNumber).toBe(4);
    expect(chapterDraft.visibility).toBe('PRIVATE');
    const blocksJson = JSON.parse(chapterDraft.blocksJson ?? '{}');
    expect(blocksJson.version).toBe(1);
    expect(blocksJson.blocks[1].content.width).toBe(75);
  });
});
