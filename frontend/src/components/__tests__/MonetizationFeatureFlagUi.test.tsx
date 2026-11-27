// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { WorkDetailHero } from '../work/WorkDetailHero';
import { WorkCreatorSidebar } from '../work/WorkCreatorSidebar';
import { HeaderUserMenu } from '../layout/header/HeaderUserMenu';
import { Creator, Work } from '../../types';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      uid: 'u1',
      name: 'Leitor Teste',
      username: 'leitorteste',
      email: 'leitor@teste.com',
      isCreator: false,
      isVip: false,
      favorites: [],
      followingCreators: [],
    },
    isAuthenticated: true,
    logout: vi.fn(),
    toggleFavorite: vi.fn(),
    toggleFollowCreator: vi.fn(),
    isFollowingCreator: () => false,
    isMemberOf: () => false,
  }),
}));

vi.mock('../../context/ModalContext', () => ({
  useModals: () => ({
    openDonate: vi.fn(),
    openMembership: vi.fn(),
    openVip: vi.fn(),
  }),
}));

const sampleWork: Work = {
  id: 'w1',
  slug: 'obra-teste',
  title: 'Obra Teste',
  authorId: 'a1',
  authorName: 'Autor Teste',
  coverUrl: '/cover.jpg',
  bannerUrl: '',
  synopsis: 'Sinopse de teste.',
  genres: ['Ação'],
  status: 'ongoing',
  format: 'MANGA',
  publicationType: 'SERIALIZED',
  totalChapters: 1,
  totalViews: 100,
  totalLikes: 10,
  totalComments: 0,
  rating: 0,
  updatedAt: '2026-11-27T00:00:00Z',
};

const sampleCreator: Creator = {
  id: 'a1',
  name: 'Autor Teste',
  handle: 'autorteste',
  bio: 'Autor independente',
  avatarUrl: '/avatar.jpg',
  pixKey: 'autor@pix.com',
  pixKeyType: 'email',
  documentCpf: '',
  membershipPriceBrl: 19.9,
  monthlyMembersCount: 0,
  totalDonationsBrl: 100,
  walletBalanceBrl: 0,
  pendingPayoutsBrl: 0,
  worksCount: 1,
  verified: true,
  engagementBoostMul: 1,
  missions: [],
};

describe('TASK-SECURITY-005 — ocultação de monetização e VIP na UI', () => {
  it('WorkDetailHero oculta botão APOIAR AUTOR', () => {
    const html = renderToString(
      <WorkDetailHero
        work={sampleWork}
        creator={sampleCreator}
        workLikes={10}
        favoritesCount={5}
        isFavorited={false}
        onToggleFavorite={vi.fn()}
        resumePage={1}
        chapterFinished={false}
        readingProgress={null}
        onOpenWithProgress={vi.fn()}
        onChapterClick={vi.fn()}
      />
    );
    expect(html).not.toContain('APOIAR AUTOR');
  });

  it('WorkCreatorSidebar oculta VIRAR MEMBRO e DOAR QUALQUER VALOR', () => {
    const html = renderToString(
      <WorkCreatorSidebar work={sampleWork} creator={sampleCreator} />
    );
    expect(html).not.toContain('VIRAR MEMBRO');
    expect(html).not.toContain('DOAR QUALQUER VALOR');
  });

  it('HeaderUserMenu oculta Assinar VIP e Monetização & Ganhos', () => {
    const html = renderToString(
      <HeaderUserMenu
        currentTab="feed"
        onNavigate={vi.fn()}
        onOpenLogin={vi.fn()}
      />
    );
    expect(html).not.toContain('Assinar VIP');
    expect(html).not.toContain('Monetização & Ganhos');
  });
});
