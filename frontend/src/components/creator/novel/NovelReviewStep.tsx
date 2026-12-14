import { AlertTriangle, Check, Eye } from 'lucide-react';
import { Button } from '../../ui/Button';
import {
  ChapterType,
  PROSE_EDITORIAL_POLICY,
  ValidationResult,
} from '../../../utils/proseEditorialPolicy';
import { CHAPTER_TYPE_LABEL, EditorBlock } from './novelEditorTypes';
import { VolumeSummaryDto } from '../../../api/workApi';

interface NovelReviewStepProps {
  chapterTitle: string;
  chapterType: ChapterType;
  totalChars: number;
  totalWords: number;
  illustrationCount: number;
  textBlockCount: number;
  systemBoxCount: number;
  authorNoteTop: string;
  authorNoteBottom: string;
  selectedVolume: VolumeSummaryDto | null;
  projectedVolumeIllustrations: number;
  volumeMaxIllustrations: number;
  volumeQuotaExceeded: boolean;
  blocks: EditorBlock[];
  editorial: ValidationResult;
  structureErrors: string[];
  privateChapter?: boolean;
  scheduleError?: string | null;
  isScheduled: boolean;
  scheduledDate: () => Date;
  onOpenPreview: () => void;
}

export function NovelReviewStep({
  chapterTitle,
  chapterType,
  totalChars,
  totalWords,
  illustrationCount,
  textBlockCount,
  systemBoxCount,
  authorNoteTop,
  authorNoteBottom,
  selectedVolume,
  projectedVolumeIllustrations,
  volumeMaxIllustrations,
  volumeQuotaExceeded,
  blocks,
  editorial,
  structureErrors,
  privateChapter,
  scheduleError,
  isScheduled,
  scheduledDate,
  onOpenPreview,
}: NovelReviewStepProps) {
  const isFrontispiece = chapterType === 'FRONTISPIECE';
  const minChars = isFrontispiece
    ? 0
    : chapterType === 'REGULAR'
      ? PROSE_EDITORIAL_POLICY.minimum
      : PROSE_EDITORIAL_POLICY.specialMinimum;
  const targetMin =
    chapterType === 'REGULAR' ? PROSE_EDITORIAL_POLICY.recommendedMinimum : minChars;
  const targetMax =
    chapterType === 'REGULAR'
      ? PROSE_EDITORIAL_POLICY.recommendedMaximum
      : PROSE_EDITORIAL_POLICY.maximum;
  const maxChars = PROSE_EDITORIAL_POLICY.maximum;

  return (
    <div className="space-y-6 max-w-2xl">
      {/* 1. Sumário do Capítulo */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-5 space-y-4">
        <h3 className="font-display text-lg text-[var(--mn-paper)] uppercase">
          SUMÁRIO DO CAPÍTULO
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-body">
          <div>
            <span className="text-[var(--mn-mute)] block">TÍTULO:</span>
            <span className="font-bold text-[var(--mn-paper)] text-sm">{chapterTitle}</span>
          </div>
          <div>
            <span className="text-[var(--mn-mute)] block">TIPO:</span>
            <span className="font-bold text-[var(--mn-yellow)]">
              {CHAPTER_TYPE_LABEL[chapterType]}
            </span>
          </div>
          <div>
            <span className="text-[var(--mn-mute)] block">PALAVRAS:</span>
            <span className="font-display text-lg text-[var(--mn-yellow)] tabular-nums">
              {totalWords.toLocaleString('pt-BR')}
            </span>
          </div>
          <div>
            <span className="text-[var(--mn-mute)] block">CARACTERES VISÍVEIS:</span>
            <span className="font-bold text-[var(--mn-paper)] tabular-nums">
              {totalChars.toLocaleString('pt-BR')}
            </span>{' '}
            {!isFrontispiece && (
              <span className="text-[var(--mn-mute)] tabular-nums">
                ({chapterType === 'REGULAR' ? 'recomendado' : 'permitido'}:{' '}
                {targetMin.toLocaleString('pt-BR')}–{targetMax.toLocaleString('pt-BR')})
              </span>
            )}
          </div>
          <div>
            <span className="text-[var(--mn-mute)] block">ILUSTRAÇÕES (CAPÍTULO):</span>
            <span className="font-bold text-[var(--mn-paper)] tabular-nums">
              {illustrationCount} de {PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter}
            </span>
          </div>
          <div>
            <span className="text-[var(--mn-mute)] block">BLOCOS:</span>
            <span className="text-[var(--mn-paper)] tabular-nums">
              {textBlockCount} textos, {systemBoxCount} caixas RPG ({blocks.length} total)
            </span>
          </div>
          {selectedVolume && (
            <div>
              <span className="text-[var(--mn-mute)] block">VOLUME:</span>
              <span className="text-[var(--mn-paper)] tabular-nums">
                Vol. #{selectedVolume.volumeNumber} — {selectedVolume.title} (
                {projectedVolumeIllustrations}/{volumeMaxIllustrations} ilustrações)
              </span>
            </div>
          )}
          <div>
            <span className="text-[var(--mn-mute)] block">NOTAS DO AUTOR:</span>
            <span className="text-[var(--mn-paper)]">
              {[
                authorNoteTop.trim() ? 'Inicial' : null,
                authorNoteBottom.trim() ? 'Final' : null,
              ]
                .filter(Boolean)
                .join(' + ') || 'Nenhuma'}
            </span>
          </div>
          <div className="sm:col-span-2">
            <span className="text-[var(--mn-mute)] block">LANÇAMENTO:</span>
            <span className="text-[var(--mn-paper)]">
              {privateChapter ? 'Privado · acesso por link beta' : scheduleError ? scheduleError : isScheduled
                ? `Agendado para ${scheduledDate().toLocaleString('pt-BR')}`
                : 'Imediato (ao clicar em publicar)'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Checklist da Política Editorial */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-5 space-y-3">
        <h3 className="font-display text-base text-[var(--mn-paper)] uppercase">
          CONFORMIDADE COM A POLÍTICA EDITORIAL
        </h3>

        <ul className="space-y-2 text-xs font-body">
          {isFrontispiece ? (
            <li className="flex items-center gap-2">
              {illustrationCount >= 1 && illustrationCount <= 6 ? (
                <Check className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[var(--mn-red)] shrink-0" />
              )}
              <span>
                Frontispício exige 1 a 6 ilustrações (atual:{' '}
                <strong className="tabular-nums font-body">{illustrationCount}</strong> · texto opcional)
              </span>
            </li>
          ) : (
            <li className="flex items-center gap-2">
              {totalChars >= minChars && totalChars <= maxChars ? (
                <Check className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[var(--mn-red)] shrink-0" />
              )}
              <span>
                Mínimo técnico de {minChars.toLocaleString('pt-BR')} caracteres (atual:{' '}
                <strong className="tabular-nums font-body">
                  {totalChars.toLocaleString('pt-BR')}
                </strong>
                )
              </span>
            </li>
          )}

          <li className="flex items-center gap-2">
            {illustrationCount <= PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter ? (
              <Check className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[var(--mn-red)] shrink-0" />
            )}
            <span>
              Limite de até {PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter} ilustrações por capítulo (atual:{' '}
              <strong className="tabular-nums font-body">{illustrationCount}</strong>)
            </span>
          </li>

          {selectedVolume && (
            <li className="flex items-center gap-2">
              {!volumeQuotaExceeded ? (
                <Check className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[var(--mn-red)] shrink-0" />
              )}
              <span>
                Cota do Volume #{selectedVolume.volumeNumber}:{' '}
                <strong className="tabular-nums font-body">
                  {projectedVolumeIllustrations} / {volumeMaxIllustrations}
                </strong>{' '}
                ilustrações
              </span>
            </li>
          )}

          <li className="flex items-center gap-2">
            {structureErrors.length === 0 ? (
              <Check className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[var(--mn-red)] shrink-0" />
            )}
            <span>Estrutura do capítulo, notas e ilustrações</span>
          </li>
        </ul>

        {!editorial.valid && editorial.errors.length > 0 && (
          <div className="mt-3 p-3 bg-[var(--mn-red)]/10 border border-[var(--mn-red)] text-sm font-body text-[var(--mn-paper)] space-y-1">
            {privateChapter && <p>Para publicar em público mais tarde</p>}
            {editorial.errors.map((err: string, idx: number) => (
              <p key={idx}>• {err}</p>
            ))}
          </div>
        )}
      </div>

      {/* 3. Botão de Prévia Fiel */}
      <div className="p-4 border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-sm text-[var(--mn-paper)] uppercase">
            PRÉVIA DO LEITOR
          </h4>
          <p className="text-xs font-body text-[var(--mn-mute)]">
            Confira texto, ilustrações e notas em diferentes larguras.
          </p>
        </div>
        <Button variant="ghost" onClick={onOpenPreview} className="inline-flex items-center gap-1.5 shrink-0">
          <Eye className="w-4 h-4" /> ABRIR PRÉVIA
        </Button>
      </div>
    </div>
  );
}
