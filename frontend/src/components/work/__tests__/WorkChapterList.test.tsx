import { act } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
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
    expect(html).toContain('2 / 10 ilustrações');
    expect(html).toContain('1 / 10 ilustrações');
  });

  it('expande o volume do resumeChapter e alterna sanfona via VolumeAccordionItem', () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const onChapterClick = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <WorkChapterList
          work={mockWork}
          chapters={[ch0, ch1]}
          volumes={volumes}
          resumeChapter={ch1}
          chapterFinished={false}
          chaptersError={false}
          sortOrder="asc"
          onToggleSortOrder={vi.fn()}
          onChapterClick={onChapterClick}
          offlineChapterIds={new Set()}
          downloadingChapterId={null}
          onDownloadOffline={vi.fn()}
        />
      );
    });

    // Volume 1 deve estar expandido automaticamente porque contém resumeChapter (ch1)
    expect(container.textContent).toContain('O Despertar');
    expect(container.textContent).toContain('A Jornada');
    expect(container.textContent).toContain('Continuar de onde parou');

    // Clicar no botão do Volume 2 expande o painel vazio do Volume 2
    const vol2Btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volume 2 — Novo Horizonte')
    );
    expect(vol2Btn).toBeDefined();

    act(() => {
      vol2Btn?.click();
    });

    expect(container.textContent).toContain('Nenhum capítulo publicado neste volume ainda.');

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('exibe medidor de páginas 140–250 para volumes de mangá (TASK-LN-09)', () => {
    const mangaWork: Work = { ...mockWork, format: 'MANGA', title: 'Obra Mangá' };
    const mangaVolumes: VolumeSummary[] = [
      {
        id: 'mv1',
        volumeNumber: 1,
        title: 'Tankobon 1',
        status: 'IN_PROGRESS',
        illustrationCount: 0,
        maxIllustrations: 0,
        chapters: [{ ...ch0, format: 'IMAGE_PAGES' }],
        pageCount: 180,
        minPagesToComplete: 140,
        maxPages: 250,
      },
    ];

    const html = renderToString(
      <WorkChapterList
        work={mangaWork}
        chapters={[ch0]}
        volumes={mangaVolumes}
        chaptersError={false}
        sortOrder="asc"
        onToggleSortOrder={vi.fn()}
        onChapterClick={vi.fn()}
        offlineChapterIds={new Set()}
        downloadingChapterId={null}
        onDownloadOffline={vi.fn()}
      />
    );

    expect(html).toContain('180 / 250 páginas · mín. 140');
    expect(html).toContain('aria-valuenow="180"');
  });
});
