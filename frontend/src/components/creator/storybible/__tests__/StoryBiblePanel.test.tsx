import { act } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { StoryBiblePanel } from '../StoryBiblePanel';
import { storyBibleApi } from '../../../../api/storyBibleApi';
import { StoryBibleNote } from '../../../../types';

vi.mock('../../../../api/storyBibleApi', () => ({
  storyBibleApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

const mockedApi = vi.mocked(storyBibleApi);

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('StoryBiblePanel', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  const cleanup = () => {
    act(() => {
      root.unmount();
    });
    container.remove();
  };

  it('lista notas com contador, filtra por categoria/busca, cria, edita e exclui com segurança', async () => {
    const initialNotes: StoryBibleNote[] = [
      {
        id: 'n1',
        title: 'Kaelen',
        content: 'Protagonista <script>alert(1)</script>',
        category: 'CHARACTER',
        createdAt: '2026-11-25T10:00:00Z',
        updatedAt: '2026-11-25T10:00:00Z',
      },
      {
        id: 'n2',
        title: 'Runas de Mana',
        content: 'Regras de conjuração arcana.',
        category: 'MAGIC_SYSTEM',
        createdAt: '2026-11-25T11:00:00Z',
        updatedAt: '2026-11-25T11:00:00Z',
      },
    ];

    mockedApi.list.mockResolvedValue(initialNotes);
    mockedApi.create.mockResolvedValue({
      id: 'n3',
      title: 'Império Solar',
      content: 'Capital ao norte.',
      category: 'WORLD',
      createdAt: '2026-11-25T12:00:00Z',
      updatedAt: '2026-11-25T12:00:00Z',
    });
    mockedApi.update.mockResolvedValue({
      ...initialNotes[0],
      title: 'Kaelen Vane',
    });
    mockedApi.remove.mockResolvedValue(undefined);

    act(() => {
      root.render(<StoryBiblePanel workId="work-1" />);
    });
    await flush();

    expect(container.textContent).toContain('2 / 200 notas');
    expect(container.textContent).toContain('Kaelen');
    expect(container.textContent).toContain('Runas de Mana');

    // Expande card de Kaelen e garante que não injeta HTML
    const kaelenToggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Kaelen')
    );
    act(() => {
      kaelenToggle?.click();
    });
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('Protagonista <script>alert(1)</script>');

    // Filtro por categoria
    const magicTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes('Sistema de Magia')
    ) as HTMLButtonElement;
    act(() => {
      magicTab.click();
    });
    expect(container.textContent).toContain('Runas de Mana');
    expect(container.textContent).not.toContain('Kaelen');

    // Volta para TODAS e testa busca local
    const allTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes('TODAS')
    ) as HTMLButtonElement;
    act(() => {
      allTab.click();
    });

    const searchInput = container.querySelector('input[type="search"]') as HTMLInputElement;
    act(() => {
      setInputValue(searchInput, 'conjuração');
    });
    expect(container.textContent).toContain('Runas de Mana');
    expect(container.textContent).not.toContain('Kaelen');

    act(() => {
      setInputValue(searchInput, '');
    });

    // Cria nova nota
    const newBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('+ Nova Nota')
    );
    act(() => {
      newBtn?.click();
    });

    const titleInput = container.querySelector('input[type="text"]') as HTMLInputElement;
    const categorySelect = container.querySelector(
      'select[aria-label="Categoria da nota"]'
    ) as HTMLSelectElement;
    const contentArea = container.querySelector('textarea') as HTMLTextAreaElement;

    act(() => {
      setInputValue(titleInput, 'Império Solar');
      categorySelect.value = 'WORLD';
      categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
      setInputValue(contentArea, 'Capital ao norte.');
    });

    const form = container.querySelector('form') as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    await flush();

    expect(mockedApi.create).toHaveBeenCalledWith('work-1', {
      title: 'Império Solar',
      category: 'WORLD',
      content: 'Capital ao norte.',
    });
    expect(container.textContent).toContain('3 / 200 notas');

    // Edita a nota Kaelen
    const kaelenCard = Array.from(container.querySelectorAll('article')).find((a) =>
      a.textContent?.includes('Kaelen')
    );
    const editBtn = Array.from(kaelenCard?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('EDITAR')
    );
    act(() => {
      editBtn?.click();
    });
    const editTitleInput = container.querySelector('input[type="text"]') as HTMLInputElement;
    act(() => {
      setInputValue(editTitleInput, 'Kaelen Vane');
    });
    const editForm = container.querySelector('form') as HTMLFormElement;
    await act(async () => {
      editForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    await flush();

    expect(mockedApi.update).toHaveBeenCalledWith('work-1', 'n1', {
      title: 'Kaelen Vane',
      category: 'CHARACTER',
      content: 'Protagonista <script>alert(1)</script>',
    });
    expect(container.textContent).toContain('Kaelen Vane');

    // Exclui com confirmação inline
    const deleteButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('EXCLUIR')
    );
    act(() => {
      deleteButtons[0]?.click();
    });
    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('CONFIRMAR')
    );
    await act(async () => {
      confirmBtn?.click();
      await Promise.resolve();
    });
    await flush();

    expect(mockedApi.remove).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('2 / 200 notas');

    cleanup();
  });
});
