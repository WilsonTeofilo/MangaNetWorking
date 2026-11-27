import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ModerationStats } from '../ModerationStats';
import { ModerationFilterBar } from '../ModerationFilterBar';
import { ModerationReportsTable } from '../ModerationReportsTable';
import { ModerationBackofficePage } from '../../../pages/ModerationBackofficePage';
import { PendingReportItem } from '../../../api/reportApi';

const mockUseAuth = vi.fn();
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockReports: PendingReportItem[] = [
  {
    id: 'rep-1',
    workId: 'work-101',
    workTitle: 'Mangá Pirata Não Autorizado',
    workCoverUrl: 'https://example.com/cover1.jpg',
    chapterId: 'chap-1',
    chapterNumber: 3,
    reason: 'COPYRIGHT_PIRACY',
    description: 'Scanlation não autorizado de obra comercial.',
    status: 'PENDING',
    createdAt: '2026-11-20T10:00:00Z',
  },
  {
    id: 'rep-2',
    workId: 'work-102',
    workTitle: 'Obra com Suspeita de Plágio',
    workCoverUrl: '',
    reason: 'PLAGIARISM',
    description: 'Cópia direta dos diálogos da obra original.',
    status: 'PENDING',
    createdAt: '2026-11-20T11:00:00Z',
  },
];

describe('ModerationStats', () => {
  it('renders pending count, piracy count and SLA', () => {
    const html = renderToString(
      <ModerationStats totalPending={15} piracyCount={8} slaText="< 24H" />
    );

    expect(html).toContain('DENÚNCIAS PENDENTES');
    expect(html).toContain('15');
    expect(html).toContain('PIRATARIA &amp; SCANLATION');
    expect(html).toContain('8');
    expect(html).toContain('SLA DE RESPOSTA');
    expect(html).toContain('&lt; 24H');
  });
});

describe('ModerationFilterBar', () => {
  it('renders search input, counts and reason filters', () => {
    const html = renderToString(
      <ModerationFilterBar
        searchQuery="pirata"
        onSearchChange={() => {}}
        selectedReason="COPYRIGHT_PIRACY"
        onReasonChange={() => {}}
        totalCount={10}
        filteredCount={3}
      />
    );

    expect(html).toContain('pirata');
    expect(html).toContain('CASOS NA FILA:');
    expect(html).toContain('3');
    expect(html).toContain('(de 10)');
    expect(html).toContain('PIRATARIA');
    expect(html).toContain('PORNOGRAFIA');
    expect(html).toContain('PLÁGIO');
  });
});

describe('ModerationReportsTable', () => {
  it('renders reports list with work title, badges and action buttons', () => {
    const html = renderToString(
      <ModerationReportsTable
        reports={mockReports}
        isLoading={false}
        onSuspend={() => {}}
        onDismiss={() => {}}
      />
    );

    expect(html).toContain('Mangá Pirata Não Autorizado');
    expect(html).toContain('COPYRIGHT_PIRACY');
    expect(html).toContain('CAP. #3');
    expect(html).toContain('Scanlation não autorizado de obra comercial.');
    expect(html).toContain('Obra com Suspeita de Plágio');
    expect(html).toContain('SEM CAPA');
    expect(html).toContain('SUSPENDER OBRA');
    expect(html).toContain('ARQUIVAR DENÚNCIA');
  });

  it('renders empty state when there are no reports', () => {
    const html = renderToString(
      <ModerationReportsTable
        reports={[]}
        isLoading={false}
        onSuspend={() => {}}
        onDismiss={() => {}}
      />
    );

    expect(html).toContain('NENHUMA DENÚNCIA PENDENTE');
    expect(html).toContain('A fila está vazia no momento');
  });

  it('renders loading indicator when isLoading is true', () => {
    const html = renderToString(
      <ModerationReportsTable
        reports={[]}
        isLoading={true}
        onSuspend={() => {}}
        onDismiss={() => {}}
      />
    );

    expect(html).toContain('Carregando a fila...');
  });
});

describe('ModerationBackofficePage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      user: { isOwner: false, isModerator: true },
    });
  });

  it('renders header, stats, filter bar and reports table', () => {
    const html = renderToString(
      <ModerationBackofficePage onBack={() => {}} />
    );

    expect(html).toContain('MESA DE MODERAÇÃO EDITORIAL');
    expect(html).toContain('CANAL RESTRITO DE INVESTIGAÇÃO');
    expect(html).toContain('ATUALIZAR FILA');
    expect(html).toContain('DENÚNCIAS PENDENTES');
    expect(html).toContain('CASOS NA FILA:');
    expect(html).toContain('FILA DE INVESTIGAÇÃO DE OBRAS');
    expect(html).not.toContain('Premiação');
  });

  it('renders Premiação tab only when user isOwner is true', () => {
    mockUseAuth.mockReturnValue({
      user: { isOwner: true, isModerator: true },
    });

    const html = renderToString(
      <ModerationBackofficePage onBack={() => {}} />
    );

    expect(html).toContain('Premiação');
    expect(html).toContain('Denúncias');
  });
});
