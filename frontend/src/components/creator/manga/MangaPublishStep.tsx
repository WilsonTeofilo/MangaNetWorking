import { ChapterVisibility } from '../../../types';
import { ChapterVisibilitySelector } from '../ChapterVisibilitySelector';
import { Button } from '../../ui/Button';

interface MangaPublishStepProps {
  workTitle: string;
  releaseDate: string;
  scheduled?: boolean;
  issue?: string | null;
  isEditing?: boolean;
  visibility: ChapterVisibility;
  onChangeVisibility: (visibility: ChapterVisibility) => void;
  busy: boolean;
  publish: () => void;
}

export function MangaPublishStep({
  workTitle,
  releaseDate,
  scheduled, issue,
  isEditing = false,
  visibility,
  onChangeVisibility,
  busy,
  publish,
}: MangaPublishStepProps) {
  const isPrivate = visibility === 'PRIVATE';

  return (
    <section className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-5 space-y-4">
      <h3 className="font-display text-xl text-[var(--mn-paper)] uppercase">
        {isEditing
          ? 'Salvar capítulo'
          : isPrivate
            ? 'Salvar capítulo privado (Beta)'
            : 'Publicar capítulo'}
      </h3>
      <p className="font-body text-xs text-[var(--mn-mute)]">
        {isPrivate ? (
          <>
            O capítulo fica salvo em <strong className="text-[var(--mn-paper)]">{workTitle}</strong> apenas para
            você e links Beta Reader.
          </>
        ) : (
          <>
            O capítulo entra na obra <strong className="text-[var(--mn-paper)]">{workTitle}</strong> e fica
            disponível no catálogo
            {issue ? ' após validação.' : scheduled ? ' em ' + new Date(releaseDate).toLocaleString('pt-BR') : ' imediatamente.'}
          </>
        )}
      </p>

      <ChapterVisibilitySelector
        value={visibility}
        onChange={onChangeVisibility}
        disabled={busy}
      />

      {issue && <p role="alert" className="text-sm text-[var(--mn-yellow)]">{issue}</p>}
      <Button onClick={publish} disabled={busy || Boolean(issue)} variant="primary" className="!px-6">
        {busy
          ? 'SALVANDO...'
          : isPrivate ? 'SALVAR PRIVADO (BETA)'
          : scheduled ? 'AGENDAR CAPÍTULO'
          : isEditing ? 'SALVAR ALTERAÇÕES PÚBLICAS' : 'PUBLICAR CAPÍTULO'}
      </Button>
    </section>
  );
}
