import { useState, useEffect, useMemo, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, ArrowLeft, RefreshCw, Trophy } from 'lucide-react';
import { reportApi, PendingReportItem } from '../api/reportApi';
import { Button } from '../components/ui/Button';
import { ModerationStats } from '../components/moderation/ModerationStats';
import { ModerationFilterBar } from '../components/moderation/ModerationFilterBar';
import { ModerationReportsTable } from '../components/moderation/ModerationReportsTable';
import { AwardsCandidatesPanel } from '../components/owner/AwardsCandidatesPanel';
import { useAuth } from '../context/AuthContext';

type BackofficeTab = 'reports' | 'awards';

interface ModerationBackofficePageProps {
  onBack: () => void;
}

export function ModerationBackofficePage({ onBack }: ModerationBackofficePageProps) {
  const { user } = useAuth();
  const isOwner = Boolean(user?.isOwner);

  const [activeTab, setActiveTab] = useState<BackofficeTab>('reports');

  const [reports, setReports] = useState<PendingReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReason, setSelectedReason] = useState('ALL');

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await reportApi.getPendingReports();
      setReports(data || []);
    } catch (error) {
      setReports([]);
      setLoadError(
        error instanceof Error ? error.message : 'Não foi possível carregar a fila de denúncias.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleSuspend = async (
    workId: string,
    workTitle: string,
    reportId: string,
    reason?: string
  ) => {
    setActionError(false);
    try {
      const motive =
        reason ||
        `Suspensão aplicada via Backoffice após análise da denúncia ${reportId}`;
      await reportApi.suspendWork(workId, motive);
      setActionMessage(`Obra "${workTitle}" foi suspensa cautelarmente.`);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch (error) {
      setActionError(true);
      setActionMessage(
        error instanceof Error ? error.message : 'Falha ao suspender a obra.'
      );
    }
    setTimeout(() => setActionMessage(null), 4000);
  };

  const handleDismiss = async (reportId: string, notes?: string) => {
    setActionError(false);
    try {
      const note =
        notes ||
        'Denúncia considerada improcedente após verificação dos editores.';
      await reportApi.dismissReport(reportId, note);
      setActionMessage('Denúncia arquivada com sucesso.');
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch (error) {
      setActionError(true);
      setActionMessage(
        error instanceof Error ? error.message : 'Falha ao arquivar a denúncia.'
      );
    }
    setTimeout(() => setActionMessage(null), 4000);
  };

  const filteredReports = useMemo(() => {
    return reports.filter((rep) => {
      if (selectedReason !== 'ALL') {
        const matchesReason = rep.reason
          .toUpperCase()
          .includes(selectedReason.toUpperCase());
        if (!matchesReason) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesQuery =
          rep.workTitle.toLowerCase().includes(q) ||
          rep.description.toLowerCase().includes(q) ||
          rep.reason.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }
      return true;
    });
  }, [reports, selectedReason, searchQuery]);

  const piracyCount = useMemo(() => {
    return reports.filter(
      (r) => r.reason.includes('PIRACY') || r.reason.includes('COPYRIGHT')
    ).length;
  }, [reports]);

  return (
    <div className="mn-container py-8 space-y-8 select-none pb-24">
      {/* Header da Moderação */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[var(--mn-line)] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para a página anterior"
            className="p-2 bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] text-[var(--mn-mute)] hover:text-[var(--mn-yellow)] hover:border-[var(--mn-yellow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mn-yellow)] transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[12px] uppercase tracking-widest text-[var(--mn-red)] font-bold">
                CANAL RESTRITO DE INVESTIGAÇÃO
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--mn-paper)] uppercase">
              MESA DE MODERAÇÃO EDITORIAL
            </h1>
          </div>
        </div>

        {activeTab === 'reports' && (
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={loadReports}
              disabled={isLoading}
              className="flex items-center gap-2 !text-xs !py-2"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              <span>ATUALIZAR FILA</span>
            </Button>
          </div>
        )}
      </header>

      {/* Abas de navegação do backoffice — aba Premiação visível apenas para Owner */}
      {isOwner && (
        <nav
          aria-label="Seções do backoffice"
          className="flex gap-1 border-b-2 border-[var(--mn-line)]"
        >
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 font-pixel text-xs uppercase tracking-widest transition-colors ${
              activeTab === 'reports'
                ? 'text-[var(--mn-yellow)] border-b-2 border-[var(--mn-yellow)]'
                : 'text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
            aria-current={activeTab === 'reports' ? 'page' : undefined}
          >
            Denúncias
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('awards')}
            className={`flex items-center gap-1 px-4 py-2 font-pixel text-xs uppercase tracking-widest transition-colors ${
              activeTab === 'awards'
                ? 'text-[var(--mn-yellow)] border-b-2 border-[var(--mn-yellow)]'
                : 'text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
            aria-current={activeTab === 'awards' ? 'page' : undefined}
          >
            <Trophy size={12} />
            Premiação
          </button>
        </nav>
      )}

      {/* Conteúdo da aba Premiação */}
      {isOwner && activeTab === 'awards' && <AwardsCandidatesPanel />}

      {/* Conteúdo da aba Denúncias (padrão para todos com acesso) */}
      {activeTab === 'reports' && (<>

      {/* Alertas */}
      {loadError && (
        <div
          role="alert"
          className="p-4 bg-[var(--mn-red)] text-[var(--mn-paper)] border-2 border-[var(--mn-ink)] font-body text-sm"
        >
          {loadError}
        </div>
      )}

      {actionMessage && (
        <div
          role={actionError ? 'alert' : 'status'}
          className={`p-4 border-2 border-[var(--mn-ink)] shadow-[4px_4px_0_var(--mn-ink)] font-display text-sm uppercase flex items-center gap-2 ${
            actionError
              ? 'bg-[var(--mn-red)] text-[var(--mn-paper)]'
              : 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
          }`}
        >
          {actionError ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Estatísticas Rápidas */}
      <ModerationStats
        totalPending={reports.length}
        piracyCount={piracyCount}
      />

      {/* Barra de Filtros e Busca */}
      <ModerationFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedReason={selectedReason}
        onReasonChange={setSelectedReason}
        totalCount={reports.length}
        filteredCount={filteredReports.length}
      />

      {/* Tabela de Casos e Julgamento */}
      <ModerationReportsTable
        reports={filteredReports}
        isLoading={isLoading}
        loadError={loadError}
        onSuspend={handleSuspend}
        onDismiss={handleDismiss}
      />
      </>)}
    </div>
  );
}

export default ModerationBackofficePage;
