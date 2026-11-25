import { useState } from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Trash2, Gavel } from 'lucide-react';
import { PendingReportItem } from '../../api/reportApi';
import { Button } from '../ui/Button';
import { Modal } from '../common/Modal';

export interface ModerationReportsTableProps {
  reports: PendingReportItem[];
  isLoading: boolean;
  loadError?: string | null;
  onSuspend: (workId: string, workTitle: string, reportId: string, reason?: string) => Promise<void> | void;
  onDismiss: (reportId: string, notes?: string) => Promise<void> | void;
}

type JudgmentMode = 'suspend' | 'dismiss';

interface JudgmentTarget {
  mode: JudgmentMode;
  report: PendingReportItem;
}

export function ModerationReportsTable({
  reports,
  isLoading,
  loadError,
  onSuspend,
  onDismiss,
}: ModerationReportsTableProps) {
  const [judgmentTarget, setJudgmentTarget] = useState<JudgmentTarget | null>(null);
  const [judgmentReason, setJudgmentReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openSuspendModal = (report: PendingReportItem) => {
    setJudgmentTarget({ mode: 'suspend', report });
    setJudgmentReason(`Suspensão cautelar aplicada após verificação da denúncia ${report.id} (${report.reason}).`);
  };

  const openDismissModal = (report: PendingReportItem) => {
    setJudgmentTarget({ mode: 'dismiss', report });
    setJudgmentReason('Denúncia considerada improcedente após verificação do comitê editorial.');
  };

  const closeJudgmentModal = () => {
    if (isSubmitting) return;
    setJudgmentTarget(null);
    setJudgmentReason('');
  };

  const handleConfirmJudgment = async () => {
    if (!judgmentTarget) return;
    setIsSubmitting(true);
    try {
      if (judgmentTarget.mode === 'suspend') {
        await onSuspend(
          judgmentTarget.report.workId,
          judgmentTarget.report.workTitle,
          judgmentTarget.report.id,
          judgmentReason.trim()
        );
      } else {
        await onDismiss(judgmentTarget.report.id, judgmentReason.trim());
      }
      closeJudgmentModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl text-[var(--mn-paper)] uppercase flex items-center gap-2">
        <ShieldAlert size={18} className="text-[var(--mn-red)]" />
        <span>FILA DE INVESTIGAÇÃO DE OBRAS</span>
      </h2>

      {isLoading && (
        <p role="status" className="font-body text-sm text-[var(--mn-mute)]">
          Carregando a fila...
        </p>
      )}

      {reports.length === 0 && !isLoading && !loadError ? (
        <div className="p-10 border-2 border-dashed border-[var(--mn-line)] text-center space-y-2 bg-[var(--mn-ink-2)]">
          <CheckCircle2 size={32} className="text-[var(--mn-ok)] mx-auto" />
          <h4 className="font-display text-lg text-[var(--mn-paper)] uppercase">
            NENHUMA DENÚNCIA PENDENTE
          </h4>
          <p className="font-body text-xs text-[var(--mn-mute)]">
            A fila está vazia no momento; novas denúncias aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-5 shadow-[4px_4px_0_var(--mn-line)] flex flex-col md:flex-row gap-6 items-start justify-between"
            >
              <div className="flex gap-4 items-start">
                {rep.workCoverUrl ? (
                  <img
                    src={rep.workCoverUrl}
                    alt={rep.workTitle}
                    className="w-16 h-24 object-cover border-2 border-[var(--mn-ink)] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-24 bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] flex items-center justify-center shrink-0">
                    <span className="font-pixel text-[10px] text-[var(--mn-mute)] text-center px-1">
                      SEM CAPA
                    </span>
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 bg-[var(--mn-red)] text-[var(--mn-paper)] font-pixel text-[12px] uppercase font-bold">
                      {rep.reason}
                    </span>
                    {rep.chapterNumber != null && (
                      <span className="px-2 py-0.5 bg-[var(--mn-ink)] border border-[var(--mn-line)] text-[var(--mn-yellow)] font-pixel text-[12px]">
                        {`CAP. #${rep.chapterNumber}`}
                      </span>
                    )}
                    <span className="font-body text-[12px] text-[var(--mn-mute)]">
                      Recebido em {new Date(rep.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl text-[var(--mn-paper)] uppercase">
                    {rep.workTitle}
                  </h3>

                  <div className="bg-[var(--mn-ink)] border border-[var(--mn-line)] p-3 max-w-2xl">
                    <span className="font-pixel text-[12px] text-[var(--mn-mute)] uppercase block mb-1">
                      EVIDÊNCIAS APRESENTADAS PELO DENUNCIANTE:
                    </span>
                    <p className="font-body text-xs text-[var(--mn-paper)] leading-relaxed break-words">
                      {rep.description}
                    </p>
                  </div>
                </div>
              </div>

              {/* Ações da Moderação */}
              <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0 w-full md:w-auto pt-2 md:pt-0">
                <Button
                  variant="danger"
                  onClick={() => openSuspendModal(rep)}
                  className="flex items-center justify-center gap-2 !text-xs !py-2.5 !px-4"
                  aria-label={`Suspender obra ${rep.workTitle}`}
                >
                  <AlertTriangle size={14} />
                  <span>SUSPENDER OBRA</span>
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => openDismissModal(rep)}
                  className="flex items-center justify-center gap-2 !text-xs !py-2.5 !px-4"
                  aria-label={`Arquivar denúncia ${rep.id}`}
                >
                  <Trash2 size={14} />
                  <span>ARQUIVAR DENÚNCIA</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Julgamento / Deliberação Editorial */}
      {judgmentTarget && (
        <Modal
          isOpen={Boolean(judgmentTarget)}
          onClose={closeJudgmentModal}
          title={
            judgmentTarget.mode === 'suspend'
              ? 'DELIBERAÇÃO: SUSPENSÃO CAUTELAR'
              : 'DELIBERAÇÃO: ARQUIVAMENTO'
          }
          subtitle={`Obra: ${judgmentTarget.report.workTitle} (Denúncia ID: ${judgmentTarget.report.id})`}
        >
          <div className="space-y-4">
            <div
              className={`p-3 border-2 ${
                judgmentTarget.mode === 'suspend'
                  ? 'bg-[var(--mn-red)]/15 border-[var(--mn-red)] text-[var(--mn-paper)]'
                  : 'bg-[var(--mn-ink)] border-[var(--mn-line)] text-[var(--mn-paper)]'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Gavel
                  size={16}
                  className={
                    judgmentTarget.mode === 'suspend'
                      ? 'text-[var(--mn-red)]'
                      : 'text-[var(--mn-yellow)]'
                  }
                />
                <span className="font-pixel text-[12px] uppercase font-bold">
                  {judgmentTarget.mode === 'suspend'
                    ? 'AVISO DE REMOÇÃO EDITORIAL'
                    : 'PARECER CONCLUSIVO'}
                </span>
              </div>
              <p className="font-body text-xs text-[var(--mn-mute)]">
                {judgmentTarget.mode === 'suspend'
                  ? 'A obra desaparecerá imediatamente do catálogo público, busca e feed de todos os usuários. Esta ação é auditada.'
                  : 'A denúncia será movida para o histórico como improcedente. O criador não sofrerá restrições.'}
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="judgment-notes"
                className="font-pixel text-[12px] uppercase tracking-wider text-[var(--mn-mute)] block"
              >
                JUSTIFICATIVA / PARECER EDITORIAL:
              </label>
              <textarea
                id="judgment-notes"
                rows={3}
                value={judgmentReason}
                onChange={(e) => setJudgmentReason(e.target.value)}
                placeholder="Insira a motivação detalhada para o registro de auditoria..."
                className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] text-[var(--mn-paper)] p-3 text-xs font-body focus:border-[var(--mn-yellow)] outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeJudgmentModal}
                disabled={isSubmitting}
                className="px-4 py-2 font-display text-sm uppercase text-[var(--mn-mute)] hover:text-[var(--mn-paper)] transition-colors disabled:opacity-50"
              >
                CANCELAR
              </button>

              <Button
                variant={judgmentTarget.mode === 'suspend' ? 'danger' : 'primary'}
                onClick={handleConfirmJudgment}
                disabled={isSubmitting || !judgmentReason.trim()}
                className="flex items-center gap-2 !py-2.5 !text-sm"
              >
                <Gavel size={14} />
                <span>
                  {isSubmitting
                    ? 'PROCESSANDO...'
                    : judgmentTarget.mode === 'suspend'
                    ? 'CONFIRMAR SUSPENSÃO'
                    : 'CONFIRMAR ARQUIVAMENTO'}
                </span>
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
