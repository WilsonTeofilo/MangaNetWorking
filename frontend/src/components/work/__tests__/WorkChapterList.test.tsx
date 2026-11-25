import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { WorkChapterList } from '../WorkChapterList';
import { Work, VolumeSummary, Chapter } from '../../../types';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1', isVip: false, favorites: [] },
    isMemberOf: () => false,
  }),
}));

vi.mock('../../../context/ModalContext', () => ({
  useModals: () => ({
    openReport: vi.fn(),
  }),
}));

const ch0: Chapter = {
  id: 'c0',
  workId: 'w1',
  number: 0,
  title: 'O Despertar',
  pages: [],
  createdAt: '2026-01-01T00:00:00Z',
  publicReleaseAt: '2026-01-01T00:00:00Z',
  views: 100,
  likes: 10,
  commentsCount: 0,
  format: 'PROSE',
  chapterType: 'PROLOGUE',
  volumeId: 'v1',
};

const ch1: Chapter = {
  id: 'c1',
  workId: 'w1',
  number: 1,
  title: 'A Jornada',
  pages: [],
  createdAt: '2026-01-02T00:00:00Z',
  publicReleaseAt: '2026-01-02T00:00:00Z',
  views: 90,
  likes: 8,
  commentsCount: 0,
  format: 'PROSE',
  chapterType: 'REGULAR',
  volumeId: 'v1',
};

const volumes: VolumeSummary[] = [
  {
    id: 'v1',
    volumeNumber: 1,
    title: 'Arco Inicial',
    coverUrl: '/vol1.jpg',
    status: 'COMPLETED',
    illustrationCount: 2,
    maxIllustrations: 10,
    chapters: [ch0, ch1],
  },
  {
    id: 'v2',
    volumeNumber: 2,
    title: 'Novo Horizonte',
    coverUrl: '/vol2.jpg',
    status: 'IN_PROGRESS',
    illustrationCount: 1,
    maxIllustrations: 10,
    chapters: [],
  },
];

const mockWork: Work = {
  id: 'w1',
  slug: 'obra-ln',
  title: 'Obra Light Novel',
  authorId: 'a1',
  authorName: 'Autor',
  coverUrl: '/cover.jpg',
  bannerUrl: '',
  synopsis: '',
  genres: ['Fantasia'],
  status: 'ongoing',
  format: 'LIGHT_NOVEL',
  totalChapters: 2,
  totalViews: 190,
  totalLikes: 18,
  totalComments: 0,
  rating: 0,
  updatedAt: '',
};

describe('WorkChapterList (Estante de Volumes)', () => {
  it('renderiza volumes com capa, contagem de capítulos e badges FINALIZADO / EM ANDAMENTO', () => {
    const html = renderToString(
      <WorkChapterList
        work={mockWork}
        chapters={[ch0, ch1]}
        volumes={volumes}
        resumeChapter={ch1}
        chapterFinished={false}
        chaptersError={false}
        sortOrder="asc"
        onToggleSortOrder={vi.fn()}
        onChapterClick={vi.fn()}
        offlineChapterIds={new Set()}
        downloadingChapterId={null}
        onDownloadOffline={vi.fn()}
      />
    );

    expect(html).toContain('Volume 1 — Arco Inicial');
    expect(html).toContain('FINALIZADO');
    expect(html).toContain('2 capítulos');
    expect(html).toContain('Volume 2 — Novo Horizonte');
    expect(html).toContain('EM ANDAMENTO');
    expect(html).toContain('0 capítulos');
  });
});
