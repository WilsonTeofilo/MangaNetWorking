import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { useLightNovelEditor, UseLightNovelEditorProps } from '../useLightNovelEditor';
import { workApi } from '../../../../api/workApi';

// Mock do contexto de autenticação com capacidade de alterar uid
const mockAuthState = {
  user: {
    uid: 'user-ln-1',
    name: 'Autor Novel Teste',
    email: 'novel@test.com',
    username: 'novelista',
    isCreator: true,
  },
  isAuthenticated: true,
};

vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../../../../api/storageApi', () => ({
  storageApi: {
    uploadBatch: vi.fn(),
    uploadFile: vi.fn(),
  },
}));

vi.mock('../../../../api/workApi', () => ({
  workApi: {
    createChapter: vi.fn().mockResolvedValue({ id: 'chap-new', chapterNumber: 1 }),
    updateChapter: vi.fn().mockResolvedValue({ id: 'chap-updated', chapterNumber: 1 }),
  },
}));

// Helper para montar hooks com React 19 em ambiente .ts sem JSX
function renderHook<TProps, TResult>(
  hook: (props: TProps) => TResult,
  options?: { initialProps?: TProps }
) {
  const result = { current: undefined as unknown as TResult };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  let currentProps = options?.initialProps;

  function HookWrapper() {
    result.current = hook(currentProps as TProps);
    return null;
  }

  act(() => {
    root.render(React.createElement(HookWrapper));
  });

  return {
    result,
    rerender: (newProps?: TProps) => {
      if (newProps !== undefined) {
        currentProps = newProps;
      }
      act(() => {
        root.render(React.createElement(HookWrapper));
      });
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe('useLightNovelEditor', () => {
  const defaultProps: UseLightNovelEditorProps = {
    workId: 'work-novel-200',
    nextChapterNumber: 1,
  };

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof URL.createObjectURL === 'undefined') {
      URL.createObjectURL = vi.fn((file: Blob | File) => `blob:mock-${(file as File).name || 'file'}`);
    }
    if (typeof URL.revokeObjectURL === 'undefined') {
      URL.revokeObjectURL = vi.fn();
    }
  });

  beforeEach(() => {
    localStorage.clear();
    mockAuthState.user.uid = 'user-ln-1';
    vi.clearAllMocks();
  });

  it('grava na saída rápida e restaura notas, capa, volume e data', () => {
    const first = renderHook(() => useLightNovelEditor(defaultProps));
    act(() => {
      first.result.current.setChapterTitle('Última versão');
      first.result.current.setAuthorNoteTop('Nota');
      first.result.current.setCoverUrl('/api/storage/capa.jpg');
      first.result.current.setSelectedVolumeId('volume');
      first.result.current.setReleaseDate('2031-01-20T12:15');
    });
    first.unmount();
    const second = renderHook(() => useLightNovelEditor(defaultProps));
    act(() => second.result.current.restoreDraft());
    expect(second.result.current).toMatchObject({
      chapterTitle: 'Última versão', authorNoteTop: 'Nota', coverPreview: '/api/storage/capa.jpg',
      selectedVolumeId: 'volume', releaseDate: '2031-01-20T12:15',
    });
    second.unmount();
  });

  it('recupera rascunho de light novel com blocos válidos (< 24h) sob mn:ln-draft:${userId}:${workId}:novo', () => {
    const draftKey = `mn:ln-draft:user-ln-1:work-novel-200:novo`;
    const savedTime = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(); // 3h atrás

    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Capítulo Rascunhado de Novel',
        chapterType: 'SPECIAL',
        blocks: [
          { key: 'blk-1', type: 'text', text: 'Parágrafo inicial restaurado.' },
          { key: 'blk-2', type: 'separator', style: 'scene' },
        ],
        savedAt: savedTime,
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.recoverable).not.toBeNull();
    expect(result.current.recoverable?.title).toBe('Capítulo Rascunhado de Novel');
    expect(result.current.recoverable?.chapterType).toBe('SPECIAL');
    expect(result.current.recoverable?.blocks).toHaveLength(2);
    const firstBlock = result.current.recoverable?.blocks[0];
    expect(firstBlock?.type).toBe('text');
    if (firstBlock?.type === 'text') {
      expect(firstBlock.text).toBe('Parágrafo inicial restaurado.');
    }

    // Restaura rascunho e valida atualização dos estados
    act(() => {
      result.current.restoreDraft();
    });

    expect(result.current.chapterTitle).toBe('Capítulo Rascunhado de Novel');
    expect(result.current.chapterType).toBe('SPECIAL');
    expect(result.current.blocks).toHaveLength(2);
    expect(result.current.recoverable).toBeNull();

    unmount();
  });

  it('ignora rascunho para guest (user.uid === "guest")', () => {
    mockAuthState.user.uid = 'guest';
    const draftKey = `mn:ln-draft:guest:work-novel-200:novo`;

    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Rascunho de Convidado',
        chapterType: 'REGULAR',
        blocks: [{ key: 'blk-g', type: 'text', text: 'Conteúdo guest' }],
        savedAt: new Date().toISOString(),
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.recoverable).toBeNull();
    unmount();
  });

  it('não mostra recuperação automática para rascunho expirado, mas preserva o arquivo local', () => {
    const draftKey = `mn:ln-draft:user-ln-1:work-novel-200:novo`;
    const expiredTime = new Date(Date.now() - 28 * 60 * 60 * 1000).toISOString(); // 28h atrás

    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Novel Antiga Expirada',
        chapterType: 'REGULAR',
        blocks: [{ key: 'blk-exp', type: 'text', text: 'Conteúdo antigo' }],
        savedAt: expiredTime,
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.recoverable).toBeNull();
    // A biblioteca de rascunhos continua sendo a fonte durável até o autor excluir.
    expect(localStorage.getItem(draftKey)).not.toBeNull();

    unmount();
  });

  it('troca de tipo mantém o rascunho e recalcula o limite: 500 caracteres válidos como PROLOGUE ficam bloqueados como REGULAR', () => {
    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    act(() => {
      result.current.setChapterTitle('Prólogo curto');
    });
    act(() => {
      result.current.updateBlock(result.current.blocks[0].key, (block) => ({
        ...block,
        text: 'x'.repeat(500),
      }));
    });

    act(() => {
      result.current.setChapterType('PROLOGUE');
    });
    expect(result.current.editorial.valid).toBe(true);
    expect(result.current.canProceedToPublish).toBe(true);
    expect(result.current.maxStep).toBe(4);

    act(() => {
      result.current.setChapterType('REGULAR');
    });

    // O texto continua no rascunho; só o limite muda.
    const textBlock = result.current.blocks[0];
    expect(textBlock.type === 'text' ? textBlock.text.length : 0).toBe(500);
    expect(result.current.editorial.valid).toBe(false);
    expect(result.current.canProceedToPublish).toBe(false);
    expect(result.current.maxStep).toBe(2);
    expect(result.current.editorial.errors.join(' ')).toMatch(/1\.000|1000/);

    unmount();
  });

  it('step lock: maxStep = 1 quando título inválido, maxStep = 2 quando sem blocos/inválido, maxStep = 4 em modo edição', () => {
    // 1. Início padrão: título "Capítulo 1" (válido), mas bloco inicial vazio (menos de 1000 chars -> editorial inválido)
    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.titleError).toBeNull();
    expect(result.current.editorial.valid).toBe(false);
    expect(result.current.maxStep).toBe(2);

    // Tentativa de navegar além de maxStep é limitada a 2
    act(() => {
      result.current.goToStep(3);
    });
    expect(result.current.step).toBe(2);

    // 2. Título inválido (vazio) -> maxStep reduz para 1
    act(() => {
      result.current.setChapterTitle('   ');
    });
    expect(result.current.titleError).toBe('Informe o título do capítulo.');
    expect(result.current.maxStep).toBe(1);

    // Tentativa de navegar para etapa 2 é barrada no step 1
    act(() => {
      result.current.goToStep(2);
    });
    expect(result.current.step).toBe(1);

    unmount();

    // 3. Modo edição: todas as etapas liberadas (maxStep = 4)
    const editProps: UseLightNovelEditorProps = {
      workId: 'work-novel-200',
      nextChapterNumber: 2,
      editingNumber: 2,
      draft: {
        chapterNumber: 2,
        title: 'Capítulo em Edição',
        content: 'Conteúdo existente',
      },
    };

    const { result: editResult, unmount: unmountEdit } = renderHook(() => useLightNovelEditor(editProps));

    expect(editResult.current.maxStep).toBe(4);

    // Consegue avançar livremente para a etapa 4
    act(() => {
      editResult.current.goToStep(4);
    });
    expect(editResult.current.step).toBe(4);

    unmountEdit();
  });

  it('contrato: ao publicar, envia payload com blocksJson estruturado e não content', async () => {
    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    // Define título válido
    act(() => {
      result.current.setChapterTitle('Capítulo Épico Oficial');
    });

    // Cria texto que satisfaz a política editorial mínima de 1.000 caracteres para REGULAR
    const proseText = 'Era uma vez uma jornada épica através dos reinos esquecidos de MangaNetWorking. '.repeat(20);
    expect(proseText.length).toBeGreaterThan(1000);

    const firstBlockKey = result.current.blocks[0]?.key;
    expect(firstBlockKey).toBeDefined();

    act(() => {
      result.current.updateBlock(firstBlockKey, (b) => ({
        ...b,
        text: proseText,
      }));
    });

    expect(result.current.editorial.valid).toBe(true);

    // Publica o capítulo
    await act(async () => {
      await result.current.handlePublish();
    });

    expect(result.current.error).toBeNull();
    expect(vi.mocked(workApi.createChapter)).toHaveBeenCalledTimes(1);

    const [calledWorkId, callPayload] = vi.mocked(workApi.createChapter).mock.calls[0];
    expect(calledWorkId).toBe('work-novel-200');

    // Validações estritas do contrato de API:
    // 1. Deve conter blocksJson como string JSON válida
    expect(callPayload.blocksJson).toBeDefined();
    expect(typeof callPayload.blocksJson).toBe('string');

    const parsedBlocks = JSON.parse(callPayload.blocksJson as string);
    expect(parsedBlocks.version).toBe(1);
    expect(Array.isArray(parsedBlocks.blocks)).toBe(true);
    expect(parsedBlocks.blocks[0].type).toBe('text');
    expect(parsedBlocks.blocks[0].content.text).toBe(proseText);

    // 2. Não deve enviar o campo legado "content"
    expect('content' in (callPayload as unknown as Record<string, unknown>)).toBe(false);

    // 3. Formato deve ser PROSE
    expect(callPayload.format).toBe('PROSE');
    expect(callPayload.title).toBe('Capítulo Épico Oficial');

    unmount();
  });

  it('descarta rascunho limpando localStorage e recoverable', () => {
    const draftKey = `mn:ln-draft:user-ln-1:work-novel-200:novo`;
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Rascunho para Descartar',
        chapterType: 'REGULAR',
        blocks: [{ key: 'b-disc', type: 'text', text: 'Descarte' }],
        savedAt: new Date().toISOString(),
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.recoverable).not.toBeNull();

    act(() => {
      result.current.discardStoredDraft();
    });

    expect(result.current.recoverable).toBeNull();
    expect(localStorage.getItem(draftKey)).toBeNull();

    unmount();
  });

  it('TASK-LN-04: envia version: 2 quando há system_box e inclui authorNoteTop/Bottom sem contar no limite editorial', async () => {
    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    const proseText = 'Texto narrativo suficiente para cumprir o mínimo editorial de capítulo regular. '.repeat(20);
    const firstKey = result.current.blocks[0].key;

    act(() => {
      result.current.setChapterTitle('Capítulo com Sistema RPG');
      result.current.updateBlock(firstKey, (b) => ({ ...b, text: proseText }));
      result.current.addBlockAt(0, {
        key: 'sys-1',
        type: 'system_box',
        title: '[SISTEMA] STATUS',
        text: 'Nível 10 · **Força +5**',
      });
      result.current.setAuthorNoteTop('Recado inicial do autor.');
      result.current.setAuthorNoteBottom('Recado final do autor.');
    });

    expect(result.current.editorial.valid).toBe(true);
    expect(result.current.systemBoxCount).toBe(1);
    expect(result.current.totalWords).toBeGreaterThan(0);

    await act(async () => {
      await result.current.handlePublish();
    });

    const [, callPayload] = vi.mocked(workApi.createChapter).mock.calls[0];
    const parsed = JSON.parse(callPayload.blocksJson as string);
    expect(parsed.version).toBe(2);
    expect(parsed.blocks[1].type).toBe('system_box');
    expect(parsed.blocks[1].content).toEqual({
      title: '[SISTEMA] STATUS',
      text: 'Nível 10 · **Força +5**',
    });
    expect(callPayload.authorNoteTop).toBe('Recado inicial do autor.');
    expect(callPayload.authorNoteBottom).toBe('Recado final do autor.');

    unmount();
  });

  it('TASK-LN-04: FRONTISPIECE aceita 0 caracteres quando possui 1+ ilustração e bloqueia se ultrapassar cota de 18 do volume', () => {
    const { result, unmount } = renderHook(() =>
      useLightNovelEditor({
        ...defaultProps,
        volumes: [
          {
            id: 'vol-1',
            volumeNumber: 1,
            title: 'Volume 1',
            status: 'IN_PROGRESS',
            illustrationCount: 17,
            maxIllustrations: 18,
            chapters: [],
          },
        ],
      })
    );

    act(() => {
      result.current.setChapterType('FRONTISPIECE');
      result.current.addBlockAt(0, {
        key: 'ill-1',
        type: 'illustration',
        fileId: 'file-front-1',
        altText: 'Abertura',
        width: 100,
      });
    });

    expect(result.current.selectedVolumeId).toBe('vol-1');
    expect(result.current.projectedVolumeIllustrations).toBe(18);
    expect(result.current.volumeQuotaExceeded).toBe(false);
    expect(result.current.editorial.valid).toBe(true);

    act(() => {
      result.current.addBlockAt(1, {
        key: 'ill-2',
        type: 'illustration',
        fileId: 'file-front-2',
        altText: 'Extra além da cota',
        width: 100,
      });
    });

    expect(result.current.projectedVolumeIllustrations).toBe(19);
    expect(result.current.volumeQuotaExceeded).toBe(true);
    expect(result.current.maxStep).toBe(2);

    unmount();
  });

  it('TASK-LN-04B: mantém numeração contínua (max + 1) entre volumes e nunca reinicia em 1 no Volume 2+', async () => {
    const { result, unmount } = renderHook(() =>
      useLightNovelEditor({
        workId: 'work-novel-200',
        nextChapterNumber: 1,
        volumes: [
          {
            id: 'vol-1',
            volumeNumber: 1,
            title: 'Volume 1',
            status: 'COMPLETED',
            illustrationCount: 3,
            maxIllustrations: 18,
            chapters: [
              { id: 'c0', chapterNumber: 0, title: 'Prólogo', isEarlyAccess: false, views: 0, likes: 0 },
              { id: 'c1', chapterNumber: 1, title: 'Cap 1', isEarlyAccess: false, views: 0, likes: 0 },
              { id: 'c2', chapterNumber: 2, title: 'Cap 2', isEarlyAccess: false, views: 0, likes: 0 },
            ],
          },
          {
            id: 'vol-2',
            volumeNumber: 2,
            title: 'Volume 2',
            status: 'IN_PROGRESS',
            illustrationCount: 0,
            maxIllustrations: 18,
            chapters: [],
          },
        ],
      })
    );

    expect(result.current.selectedVolumeId).toBe('vol-2');
    expect(result.current.nextChapterNumber).toBe(3);
    expect(result.current.chapterTitle).toBe('Capítulo 3');
    expect(result.current.prologueTaken).toBe(true);

    const proseText = 'Texto narrativo suficiente para cumprir a política editorial no Volume 2. '.repeat(20);
    const firstKey = result.current.blocks[0].key;
    act(() => {
      result.current.updateBlock(firstKey, (b) => ({ ...b, text: proseText }));
    });

    await act(async () => {
      await result.current.handlePublish();
    });

    const [, payload] = vi.mocked(workApi.createChapter).mock.calls[0];
    expect(payload.chapterNumber).toBe(3);
    expect(payload.volumeId).toBe('vol-2');

    unmount();
  });

  it('TASK-LN-04B: exibe typeError e bloqueia avanço/publicação ao tentar escolher PROLOGUE quando capítulo 0 já existe', async () => {    const { result, unmount } = renderHook(() =>
      useLightNovelEditor({
        workId: 'work-novel-200',
        nextChapterNumber: 3,
        volumes: [
          {
            id: 'vol-1',
            volumeNumber: 1,
            title: 'Volume 1',
            status: 'IN_PROGRESS',
            illustrationCount: 0,
            maxIllustrations: 18,
            chapters: [
              { id: 'c0', chapterNumber: 0, title: 'Prólogo', isEarlyAccess: false, views: 0, likes: 0 },
            ],
          },
        ],
      })
    );

    expect(result.current.prologueTaken).toBe(true);

    act(() => {
      result.current.setChapterType('PROLOGUE');
    });

    expect(result.current.typeError).toMatch(/capítulo 0/i);
    expect(result.current.maxStep).toBe(1);

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(workApi.createChapter)).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/capítulo 0/i);

    unmount();
  });

  it('autosave: grava no localStorage, zera dirty e invalida o snapshot obsoleto de restauração', () => {
    vi.useFakeTimers();
    const draftKey = `mn:ln-draft:user-ln-1:work-novel-200:novo`;
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Rascunho Antigo',
        chapterType: 'REGULAR',
        blocks: [{ key: 'b-antigo', type: 'text', text: 'conteúdo antigo' }],
        savedAt: new Date().toISOString(),
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    // Banner de restauração visível no mount.
    expect(result.current.recoverable).not.toBeNull();

    act(() => {
      result.current.setChapterTitle('Título Novo');
    });

    // Editar invalida o snapshot do mount (evita sobrescrever texto mais novo).
    expect(result.current.dirty).toBe(true);
    expect(result.current.recoverable).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1300);
    });

    expect(result.current.dirty).toBe(false);
    expect(result.current.savedAt).not.toBeNull();
    expect(result.current.autosaveError).toBeNull();

    const stored = JSON.parse(localStorage.getItem(draftKey) as string);
    expect(stored.title).toBe('Título Novo');

    unmount();
    vi.useRealTimers();
  });

  it('autosave: expõe autosaveError e mantém dirty quando o localStorage falha', () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    act(() => {
      result.current.setChapterTitle('Falha de Storage');
    });

    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    act(() => {
      vi.advanceTimersByTime(1300);
    });

    expect(result.current.autosaveError).toMatch(/rascunho local/i);
    expect(result.current.dirty).toBe(true);

    spy.mockRestore();
    unmount();
    vi.useRealTimers();
  });

  it('edição de bloco descarta imediatamente o snapshot de restauração obsoleto', () => {
    const draftKey = `mn:ln-draft:user-ln-1:work-novel-200:novo`;
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: 'Snapshot Antigo',
        chapterType: 'REGULAR',
        blocks: [{ key: 'b-old', type: 'text', text: 'conteúdo antigo' }],
        savedAt: new Date().toISOString(),
      })
    );

    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));
    expect(result.current.recoverable).not.toBeNull();

    const key = result.current.blocks[0].key;
    act(() => {
      result.current.updateBlock(key, (b) => ({ ...b, text: 'conteúdo novo digitado' }));
    });

    // Não há janela para restaurar um snapshot que já ficou para trás.
    expect(result.current.recoverable).toBeNull();
    expect(result.current.dirty).toBe(true);

    unmount();
  });

  it('setters públicos marcam dirty sem depender de markDirty manual', () => {    const { result, unmount } = renderHook(() => useLightNovelEditor(defaultProps));

    expect(result.current.dirty).toBe(false);

    act(() => {
      result.current.setAuthorNoteTop('Nota de abertura.');
    });
    expect(result.current.dirty).toBe(true);

    unmount();
  });
});
