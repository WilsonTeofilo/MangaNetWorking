import { act } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { NovelDraftsPanel } from '../NovelDraftsPanel';
import { buildNovelDraftKey, saveStoredNovelDraft } from '../novelDraftStorage';

const mockAuthState = { user: { uid: 'user-drafts-panel' } };

vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

const USER_ID = 'user-drafts-panel';
const WORK_ID = 'work-drafts-panel';

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function seedDraft(title = 'Capítulo Salvo') {
  saveStoredNovelDraft(buildNovelDraftKey(USER_ID, WORK_ID, 2), {
    title,
    chapterType: 'SPECIAL',
    blocks: [{ key: 'b1', type: 'text', text: 'x'.repeat(1200) }],
    authorNoteTop: '',
    authorNoteBottom: '',
    volumeId: '',
    visibility: 'PRIVATE',
    releaseDate: '',
    coverUrl: null,
    savedAt: new Date().toISOString(),
  });
}

describe('NovelDraftsPanel', () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    localStorage.clear();
  });

  it('lista rascunhos e abre o escolhido no editor', async () => {
    seedDraft();
    const onOpenDraft = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<NovelDraftsPanel workId={WORK_ID} workTitle="Minha Novel" onOpenDraft={onOpenDraft} />);
    });
    await flush();

    expect(container.textContent).toContain('Capítulo Salvo');
    expect(container.textContent).toContain('1.200 caracteres');
    expect(container.textContent).toContain('Conteúdo especial');

    const openBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('ABRIR NO EDITOR')
    );
    await act(async () => {
      openBtn?.click();
      await Promise.resolve();
    });

    expect(onOpenDraft).toHaveBeenCalledTimes(1);
    expect(onOpenDraft.mock.calls[0][0]).toMatchObject({ chapterNumber: 2, title: 'Capítulo Salvo' });

    act(() => root.unmount());
    container.remove();
  });

  it('exclui o rascunho somente após confirmação', async () => {
    seedDraft();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<NovelDraftsPanel workId={WORK_ID} workTitle="Minha Novel" onOpenDraft={vi.fn()} />);
    });
    await flush();

    const deleteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('EXCLUIR')
    );
    act(() => {
      deleteBtn?.click();
    });

    expect(container.textContent).toContain('Excluir rascunho local');

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('EXCLUIR RASCUNHO')
    );
    await act(async () => {
      confirmBtn?.click();
      await Promise.resolve();
    });
    await flush();

    expect(container.textContent).toContain('Nenhum rascunho salvo para esta obra ainda.');
    expect(localStorage.getItem(buildNovelDraftKey(USER_ID, WORK_ID, 2))).toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
