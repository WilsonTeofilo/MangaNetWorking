import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { ChapterVisibility } from '../../../types';
import { ChapterVisibilitySelector } from '../ChapterVisibilitySelector';
import { Button } from '../../ui/Button';

interface NovelPublishStepProps {
  busy: boolean;
  isEditing: boolean;
  isScheduled: boolean;
  scheduledDate: () => Date;
  visibility: ChapterVisibility;
  onChangeVisibility: (visibility: ChapterVisibility) => void;
  onPublish: () => void;
  canPublish: boolean;
  blockingReasons?: string[];
}

export function NovelPublishStep({
  busy,
  isEditing,
  isScheduled,
  scheduledDate,
  visibility,
  onChangeVisibility,
  onPublish,
  canPublish,
  blockingReasons = [],
}: NovelPublishStepProps) {
  const isPrivate = visibility === 'PRIVATE';

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-3 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 border-2 border-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10 flex items-center justify-center text-[var(--mn-yellow)]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg text-[var(--mn-paper)] uppercase">
              {isEditing
                ? 'SALVAR ATUALIZAÇÕES DO CAPÍTULO'
                : isPrivate
                  ? 'SALVAR CAPÍTULO PRIVADO (BETA)'
                  : 'CONFIRMAR PUBLICAÇÃO'}
            </h3>
            <p className="text-sm font-body text-[var(--mn-mute)]">
              {isPrivate
                ? 'Este capítulo ficará restrito a você e aos links de Beta Reader até ser tornado público.'
                : isEditing
                  ? 'Os comentários, curtidas e visualizações acumuladas deste capítulo serão preservados intactos.'
                  : 'Confira a visibilidade e o horário antes de confirmar.'}
            </p>
          </div>
        </div>

        <ChapterVisibilitySelector
          value={visibility}
          onChange={onChangeVisibility}
          disabled={busy}
          showProseRelaxedNotice
        />

        {canPublish && <div className="border-t border-[var(--mn-line)] pt-4 text-sm font-body text-[var(--mn-mute)] space-y-2">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            <span>Seu texto chega ao leitor com a formatação que você escreveu</span>
          </p>
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            <span>{isPrivate ? 'Estrutura validada para revisão privada' : 'Texto e ilustrações dentro dos limites de publicação'}</span>
          </p>
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            <span>
              {isPrivate ? (
                'Oculto do catálogo público e pronto para links de Beta Reader'
              ) : isScheduled ? (
                <>
                  Disponível para leitura pública a partir de{' '}
                  <strong className="text-[var(--mn-paper)] tabular-nums font-body">
                    {scheduledDate().toLocaleString('pt-BR')}
                  </strong>
                </>
              ) : (
                'Disponível para leitura imediatamente'
              )}
            </span>
          </p>
        </div>}
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          variant="primary"
          onClick={onPublish}
          disabled={busy || !canPublish}
          className="!text-base !px-4 inline-flex items-center gap-2"
        >
          {busy ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>SALVANDO NO SERVIDOR...</span>
            </>

          ) : isPrivate ? (
            'SALVAR PRIVADO (BETA)'
          ) : isScheduled ? (
            'AGENDAR LANÇAMENTO'
          ) : (
            isEditing ? 'SALVAR ALTERAÇÕES PÚBLICAS' : 'PUBLICAR AGORA'
          )}
        </Button>
      </div>

      {!canPublish && (
        <div
          role="alert"
          className="p-3 bg-[var(--mn-red)]/10 border-2 border-[var(--mn-red)] text-sm font-body text-[var(--mn-red)] space-y-1.5"
        >
          <p className="flex items-center gap-2 font-bold uppercase tracking-wide">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Antes de salvar, revise os itens abaixo
          </p>
          <ul className="space-y-1 pl-6 list-disc">
            {blockingReasons.length > 0 ? (
              blockingReasons.map((reason) => <li key={reason}>{reason}</li>)
            ) : (
              <li>Volte às etapas anteriores e revise os dados do capítulo.</li>
            )}
          </ul>
          {!isPrivate && <p className="pt-1 text-[var(--mn-paper)]">
            Você também pode salvar como <strong>Privado (Beta Reader)</strong> para continuar
            revisando sem publicar.
          </p>}
        </div>
      )}
    </div>
  );
}
