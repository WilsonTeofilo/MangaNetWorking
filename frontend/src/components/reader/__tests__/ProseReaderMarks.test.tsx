import { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { ProseReaderView } from '../ProseReaderView';
import { DEFAULT_PROSE_SETTINGS, ProseBlock } from '../readerTypes';
import { loadProseMarks as loadForAccount } from '../proseMarksStorage';

const auth = vi.hoisted(() => ({ user: { uid: 'reader-a' }, isAuthenticated: true }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));
const loadProseMarks = (chapter: string) => loadForAccount(chapter, 'reader-a');

const noop = () => {};

function textBlocks(count: number): ProseBlock[] {
  return Array.from({ length: count }, (_, index) => ({
    type: 'text' as const,
    content: { text: `Parágrafo número ${index + 1}` },
  }));
}

function buttonsByText(container: HTMLElement, label: string): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll('button')).filter(
    (button) => button.textContent?.trim() === label
  );
}

function click(element: Element): void {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

describe('TASK-LN-08: marcador de parágrafo no leitor de prosa', () => {
  let mounted: Array<{ root: Root; container: HTMLDivElement }> = [];

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    window.localStorage.clear();
    auth.user.uid = 'reader-a';
    auth.isAuthenticated = true;
    mounted = [];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mounted.forEach(({ root }) => {
      act(() => {
        root.unmount();
      });
    });
    mounted.forEach(({ container }) => container.remove());
  });

  function renderReader(chapterId: string, proseBlocks: ProseBlock[], reuse = false): HTMLDivElement {
    const previous = reuse ? mounted.at(-1) : undefined;
    const container = previous?.container ?? document.createElement('div');
    const root = previous?.root ?? createRoot(container);
    if (!previous) {
      document.body.appendChild(container);
      mounted.push({ root, container });
    }

    act(() => {
      root.render(
        <ProseReaderView
          chapterId={chapterId}
          chapterNumber={1}
          totalChapters={1}
          proseBlocks={proseBlocks}
          proseContent={null}
          proseSettings={DEFAULT_PROSE_SETTINGS}
          chapterFinished={false}
          chapterLiked={false}
          chapterLikes={0}
          likePending={false}
          likeNotice={null}
          onNavigateChapter={noop}
          onBack={noop}
          onReplay={noop}
          onToggleLike={noop}
        />
      );
    });

    return container;
  }

  it('exibe um botão Marcar por parágrafo e o contador inicial', () => {
    const container = renderReader('cap-1', textBlocks(3));

    expect(buttonsByText(container, 'Marcar')).toHaveLength(3);
    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
  });

  it('salva no localStorage e alterna para Marcado no mesmo parágrafo', () => {
    const container = renderReader('cap-1', textBlocks(2));

    click(buttonsByText(container, 'Marcar')[0]);

    expect(buttonsByText(container, 'Marcadores (1)')).toHaveLength(1);
    expect(buttonsByText(container, 'Marcado')).toHaveLength(1);
    expect(loadProseMarks('cap-1')).toHaveLength(1);

    click(buttonsByText(container, 'Marcado')[0]);

    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
    expect(loadProseMarks('cap-1')).toHaveLength(0);
  });

  it('abre o painel, mostra o trecho salvo e remove', () => {
    const container = renderReader('cap-1', textBlocks(2));

    click(buttonsByText(container, 'Marcar')[0]);
    click(buttonsByText(container, 'Marcadores (1)')[0]);

    expect(container.textContent).toContain('Trechos salvos (1/5)');
    expect(container.textContent).toContain('Parágrafo número 1');

    click(buttonsByText(container, 'Remover')[0]);

    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
    expect(loadProseMarks('cap-1')).toHaveLength(0);
  });

  it('bloqueia a sexta marcação com aviso inline', () => {
    const container = renderReader('cap-1', textBlocks(6));

    for (let index = 0; index < 5; index += 1) {
      click(buttonsByText(container, 'Marcar')[0]);
    }

    expect(buttonsByText(container, 'Marcadores (5)')).toHaveLength(1);
    expect(buttonsByText(container, 'Marcar')).toHaveLength(1);

    click(buttonsByText(container, 'Marcar')[0]);

    expect(container.textContent).toContain('Limite de 5 marcações por capítulo.');
    expect(buttonsByText(container, 'Marcadores (5)')).toHaveLength(1);
    expect(loadProseMarks('cap-1')).toHaveLength(5);
  });

  it('recarrega por chapterId e não mistura capítulos diferentes', () => {
    const first = renderReader('cap-1', textBlocks(2));
    click(buttonsByText(first, 'Marcar')[0]);
    expect(buttonsByText(first, 'Marcadores (1)')).toHaveLength(1);

    const second = renderReader('cap-2', textBlocks(2));
    expect(buttonsByText(second, 'Marcadores (0)')).toHaveLength(1);

    const third = renderReader('cap-1', textBlocks(2));
    expect(buttonsByText(third, 'Marcadores (1)')).toHaveLength(1);
  });

  it('troca A→B→visitante→A sem manter trechos no componente montado', () => {
    const blocks = textBlocks(2);
    const container = renderReader('cap-1', blocks);
    click(buttonsByText(container, 'Marcar')[0]);
    click(buttonsByText(container, 'Marcadores (1)')[0]);
    auth.user.uid = 'reader-b';
    renderReader('cap-1', blocks, true);
    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
    expect(container.textContent).not.toContain('Trechos salvos');
    click(buttonsByText(container, 'Marcar')[1]);
    auth.user.uid = 'guest';
    auth.isAuthenticated = false;
    renderReader('cap-1', blocks, true);
    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
    click(buttonsByText(container, 'Marcar')[0]);
    expect(buttonsByText(container, 'Marcadores (1)')).toHaveLength(1);
    auth.user.uid = 'reader-a';
    auth.isAuthenticated = true;
    renderReader('cap-1', blocks, true);
    expect(buttonsByText(container, 'Marcado')).toHaveLength(1);
    expect(loadForAccount('cap-1', 'reader-b')[0].blockIndex).toBe(1);
    expect(loadProseMarks('cap-1')[0].blockIndex).toBe(0);
  });

  it('mantém interação em memória quando o navegador recusa persistência', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    const container = renderReader('cap-1', textBlocks(2));
    click(buttonsByText(container, 'Marcar')[0]);
    expect(buttonsByText(container, 'Marcado')).toHaveLength(1);
    expect(window.localStorage.length).toBe(0);
    click(buttonsByText(container, 'Marcado')[0]);
    expect(buttonsByText(container, 'Marcadores (0)')).toHaveLength(1);
  });
});
