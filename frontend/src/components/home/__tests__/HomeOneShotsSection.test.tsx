import React, { act } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { HomeOneShotsSection } from '../HomeOneShotsSection';
import { Work } from '../../../types';

function makeWork(overrides: Partial<Work> & { id: string; title: string }): Work {
  return {
    slug: overrides.id,
    authorId: 'author-1',
    authorName: 'Autor',
    coverUrl: 'https://example.com/cover.jpg',
    bannerUrl: 'https://example.com/banner.jpg',
    synopsis: 'Sinopse',
    genres: ['Ação'],
    status: 'ongoing',
    format: 'MANGA',
    publicationType: 'SERIALIZED',
    totalChapters: 1,
    totalViews: 50,
    totalLikes: 5,
    totalFavorites: 2,
    totalComments: 0,
    rating: 0,
    updatedAt: '2026-11-26T00:00:00Z',
    ...overrides,
  };
}

function renderSection(props: React.ComponentProps<typeof HomeOneShotsSection>) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(<HomeOneShotsSection {...props} />);
  });

  return {
    container,
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe('HomeOneShotsSection', () => {
  it('retorna null quando não há obras ONE_SHOT', () => {
    const { container, cleanup } = renderSection({
      works: [makeWork({ id: 's-1', title: 'Série 1', publicationType: 'SERIALIZED' })],
      onSelectWork: vi.fn(),
    });

    expect(container.innerHTML).toBe('');
    cleanup();
  });

  it('renderiza apenas obras ONE_SHOT deduplicadas por id e chama onNavigateToCatalog', () => {
    const onNavigateToCatalog = vi.fn();
    const works: Work[] = [
      makeWork({ id: 's-1', title: 'Série Ignorada', publicationType: 'SERIALIZED' }),
      makeWork({ id: 'o-1', title: 'One-Shot Alpha', publicationType: 'ONE_SHOT' }),
      makeWork({ id: 'o-1', title: 'One-Shot Alpha Duplicado', publicationType: 'ONE_SHOT' }),
      makeWork({ id: 'o-2', title: 'One-Shot Beta', publicationType: 'ONE_SHOT' }),
    ];

    const { container, cleanup } = renderSection({
      works,
      onSelectWork: vi.fn(),
      onNavigateToCatalog,
    });

    expect(container.textContent).toContain('ONE-SHOTS INDEPENDENTES');
    expect(container.textContent).toContain('One-Shot Alpha');
    expect(container.textContent).toContain('One-Shot Beta');
    expect(container.textContent).not.toContain('Série Ignorada');
    expect(container.textContent).not.toContain('One-Shot Alpha Duplicado');

    const verTodosBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('VER TODOS')
    );
    expect(verTodosBtn).toBeDefined();

    act(() => {
      verTodosBtn?.click();
    });
    expect(onNavigateToCatalog).toHaveBeenCalledTimes(1);

    cleanup();
  });
});
