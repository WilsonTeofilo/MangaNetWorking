import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ProseReaderView } from '../ProseReaderView';
import { ChapterEndPanel } from '../ChapterEndPanel';
import { ReaderNavigationFooter } from '../ReaderNavigationFooter';
import { ReaderProseSettingsBar } from '../ReaderProseSettingsBar';
import { DEFAULT_PROSE_SETTINGS, ProseBlock } from '../readerTypes';
import { Work, Chapter } from '../../../types';

const noop = () => {};

const mockWork: Work = {
  id: 'w1',
  slug: 'novel-1',
  title: 'Crônicas de Teste',
  authorId: 'a1',
  authorName: 'Autor Teste',
  coverUrl: '',
  bannerUrl: '',
  synopsis: '',
  genres: ['Fantasia'],
  status: 'ongoing',
  format: 'LIGHT_NOVEL',
  totalChapters: 2,
  totalViews: 10,
  totalLikes: 1,
  totalComments: 0,
  rating: 0,
  updatedAt: '',
};

const mockChapter: Chapter = {
  id: 'c2',
  workId: 'w1',
  number: 2,
  title: 'Capítulo Final',
  pages: [],
  createdAt: '',
  publicReleaseAt: '',
  views: 0,
  likes: 0,
  commentsCount: 0,
  format: 'PROSE',
};

describe('ProseReaderView & Reader Controls (TASK-LN-03)', () => {
  it('renderiza cabeçalho de ritmo, notas do autor, system_box e ilustração clicável', () => {
    const blocks: ProseBlock[] = [
      { type: 'text', content: { text: 'Era uma vez **um herói**.' } },
      { type: 'system_box', content: { title: 'AVISO DO SISTEMA', text: '__Missão iniciada__' } },
      { type: 'illustration', content: { fileId: 'file-123', altText: 'Espada Lendária', width: 60 } },
    ];

    const html = renderToString(
      <ProseReaderView
        chapterId="c1"
        chapterNumber={1}
        totalChapters={2}
        hasNextChapter={true}
        nextChapterNumber={2}
        proseBlocks={blocks}
        proseContent={null}
        authorNoteTop="Obrigado por ler!"
        authorNoteBottom="Até o próximo capítulo."
        proseSettings={{ ...DEFAULT_PROSE_SETTINGS, theme: 'sepia' }}
        chapterFinished={false}
        chapterLiked={false}
        chapterLikes={0}
        likePending={false}
        likeNotice={null}
        supportEnabled={false}
        membershipPriceBrl={null}
        authorId="a1"
        authorName="Autor Teste"
        workId="w1"
        workTitle="Crônicas de Teste"
        onNavigateChapter={noop}
        onBack={noop}
        onReplay={noop}
        onToggleLike={noop}
        onOpenDonate={vi.fn()}
      />
    );

    expect(html).toContain('10 palavras · ~1 min de leitura');
    expect(html).toContain('Nota do autor (início)');
    expect(html).toContain('Obrigado por ler!');
    expect(html).toContain('AVISO DO SISTEMA');
    expect(html).toContain('underline underline-offset-4">Missão iniciada');
    expect(html).toContain('Espada Lendária');
    expect(html).toContain('Ampliar');
    expect(html).toContain('Nota do autor (final)');
    expect(html).toContain('Até o próximo capítulo.');
  });

  it('exibe botão PRÓXIMO CAP. desabilitado no último capítulo em ChapterEndPanel e ReaderNavigationFooter', () => {
    const endHtml = renderToString(
      <ChapterEndPanel
        chapterNumber={2}
        totalChapters={2}
        hasNextChapter={false}
        nextChapterNumber={null}
        chapterLiked={false}
        chapterLikes={5}
        likePending={false}
        likeNotice={null}
        supportEnabled={false}
        membershipPriceBrl={null}
        authorId="a1"
        authorName="Autor Teste"
        workId="w1"
        workTitle="Crônicas de Teste"
        onNavigateChapter={noop}
        onBack={noop}
        onReplay={noop}
        onToggleLike={noop}
        onOpenDonate={vi.fn()}
      />
    );

    expect(endHtml).toContain('opacity-40 cursor-not-allowed');
    expect(endHtml).toContain('PRÓXIMO CAP.');
    expect(endHtml).toContain('VOLTAR À OBRA');

    const footerHtml = renderToString(
      <ReaderNavigationFooter
        work={mockWork}
        chapter={mockChapter}
        isFavorited={false}
        hasPrevChapter={true}
        prevChapterNumber={1}
        hasNextChapter={false}
        nextChapterNumber={null}
        onToggleFavorite={noop}
        onNavigateChapter={noop}
      />
    );

    expect(footerHtml).toContain('opacity-40 cursor-not-allowed');
    expect(footerHtml).toContain('disabled=""');
  });

  it('renderiza botão de configurações de leitura', () => {
    const html = renderToString(
      <ReaderProseSettingsBar settings={DEFAULT_PROSE_SETTINGS} onUpdate={noop} />
    );
    expect(html).toContain('Configuração de leitura');
  });
});
