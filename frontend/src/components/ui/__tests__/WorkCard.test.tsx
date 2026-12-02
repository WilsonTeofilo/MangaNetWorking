import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { WorkCard } from '../WorkCard';
import { Work } from '../../../types';

const baseWork: Work = {
  id: 'work-1',
  slug: 'obra-teste',
  title: 'Obra Teste',
  authorId: 'author-1',
  authorName: 'Autor Teste',
  coverUrl: 'https://example.com/cover.jpg',
  bannerUrl: 'https://example.com/banner.jpg',
  synopsis: 'Sinopse',
  genres: ['Ação'],
  status: 'ongoing',
  format: 'MANGA',
  publicationType: 'SERIALIZED',
  totalChapters: 1,
  totalViews: 100,
  totalLikes: 10,
  totalFavorites: 5,
  totalComments: 0,
  rating: 0,
  updatedAt: '2026-11-26T00:00:00Z',
};

describe('WorkCard', () => {
  it('renderiza badge ONE-SHOT quando publicationType é ONE_SHOT', () => {
    const html = renderToString(
      <WorkCard
        work={{ ...baseWork, publicationType: 'ONE_SHOT' }}
        onSelect={vi.fn()}
      />
    );

    expect(html).toContain('ONE-SHOT');
  });

  it('não renderiza badge ONE-SHOT quando publicationType é SERIALIZED', () => {
    const html = renderToString(
      <WorkCard
        work={{ ...baseWork, publicationType: 'SERIALIZED' }}
        onSelect={vi.fn()}
      />
    );

    expect(html).not.toContain('ONE-SHOT');
  });
});
