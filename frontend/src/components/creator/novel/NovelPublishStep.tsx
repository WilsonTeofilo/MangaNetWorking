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
}: NovelPublishStepProps) {
  const isPrivate = visibility === 'PRIVATE';

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-6 space-y-4">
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
                  : 'TUDO PRONTO PARA PUBLICAR'}
            </h3>
            <p className="text-xs font-body text-[var(--mn-mute)]">
              {isPrivate
                ? 'Este capítulo ficará restrito a você e aos links de Beta Reader até ser tornado público.'
                : isEditing
                  ? 'Os comentários, curtidas e visualizações acumuladas deste capítulo serão preservados intactos.'
                  : 'Seus seguidores receberão notificação na central interna assim que o capítulo for liberado.'}
            </p>
          </div>
        </div>

        <ChapterVisibilitySelector
          value={visibility}
          onChange={onChangeVisibility}
          disabled={busy}
          showProseRelaxedNotice
        />

        <div className="border-t border-[var(--mn-line)] pt-4 text-xs font-body text-[var(--mn-mute)] space-y-2">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            <span>Documento de blocos formatado e sanitizado pelo servidor</span>
          </p>
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--mn-ok)] shrink-0" />
            <span>Validação de caracteres e ilustrações autorizadas</span>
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
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          variant="primary"
          onClick={onPublish}
          disabled={busy || !canPublish}
          className="!text-lg !px-8 inline-flex items-center gap-2"
        >
          {busy ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>SALVANDO NO SERVIDOR...</span>
            </>
          ) : isEditing ? (
            'SALVAR ALTERAÇÕES'
          ) : isPrivate ? (
            'SALVAR PRIVADO (BETA)'
          ) : isScheduled ? (
            'AGENDAR LANÇAMENTO'
          ) : (
            'PUBLICAR AGORA'
          )}
        </Button>
      </div>

      {!canPublish && (
        <div className="p-3 bg-[var(--mn-red)]/10 border border-[var(--mn-red)] text-xs font-body text-[var(--mn-red)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Existem pendências editoriais ou de título para publicação pública. Volte às etapas anteriores para corrigir ou selecione Privado (Beta Reader).
          </span>
        </div>
      )}
    </div>
  );
}
