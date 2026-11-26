import { ChapterVisibility } from '../../../types';
import { ChapterVisibilitySelector } from '../ChapterVisibilitySelector';
import { Button } from '../../ui/Button';

interface MangaPublishStepProps {
  workTitle: string;
  releaseDate: string;
  isEditing?: boolean;
  visibility: ChapterVisibility;
  onChangeVisibility: (visibility: ChapterVisibility) => void;
  busy: boolean;
  publish: () => void;
}

export function MangaPublishStep({
  workTitle,
  releaseDate,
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
            {releaseDate ? ' na data escolhida.' : ' imediatamente.'}
          </>
        )}
      </p>

      <ChapterVisibilitySelector
        value={visibility}
        onChange={onChangeVisibility}
        disabled={busy}
      />

      <Button onClick={publish} disabled={busy} variant="primary" className="!px-6">
        {busy
          ? 'SALVANDO...'
          : isEditing
            ? 'SALVAR ALTERAÇÕES'
            : isPrivate
              ? 'SALVAR PRIVADO (BETA)'
              : releaseDate
                ? 'AGENDAR CAPÍTULO'
                : 'PUBLICAR CAPÍTULO'}
      </Button>
    </section>
  );
}
