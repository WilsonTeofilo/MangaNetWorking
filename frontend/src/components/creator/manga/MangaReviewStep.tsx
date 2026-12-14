import { Field } from '../../ui/Field';
import type { WorkPublicationType } from '../../../types';
import { PageItem } from './mangaEditorTypes';
import { availableChapterTypes, MangaChapterType } from './useMangaChapterEditor';

const CHAPTER_TYPE_LABEL: Record<MangaChapterType, string> = {
  REGULAR: 'Capítulo regular',
  DEBUT: 'Estreia (Debut)',
  PROLOGUE: 'Prólogo (capítulo 0)',
  SPECIAL: 'Conteúdo especial',
  ONESHOT_CHAPTER: 'One-Shot',
};

const CHAPTER_TYPE_DESC: Record<MangaChapterType, string> = {
  REGULAR: 'Capítulo normal de mangá',
  DEBUT: 'Capítulo inicial de estreia',
  PROLOGUE: 'Capítulo 0 narrativo',
  SPECIAL: 'Extra, side-story ou omake',
  ONESHOT_CHAPTER: 'Capítulo único da obra',
};

interface MangaReviewStepProps {
  workTitle: string;
  nextChapterNumber: number;
  chapterTitle: string;
  setChapterTitle: (title: string) => void;
  chapterType: MangaChapterType;
  setChapterType: (type: MangaChapterType) => void;
  publicationType?: WorkPublicationType;
  prologueTaken: boolean;
  releaseDate: string;
  setReleaseDate: (date: string) => void;
  pages: PageItem[];
  coverFile: File | null;
}

export function MangaTypePicker({ chapterType, setChapterType, publicationType, prologueTaken }:
  Pick<MangaReviewStepProps, 'chapterType' | 'setChapterType' | 'publicationType' | 'prologueTaken'>) {
  const isOneShot = publicationType === 'ONE_SHOT';
  const chapterTypeOptions = availableChapterTypes(publicationType);
  return (
      <div>
        <label className="block font-body text-xs font-semibold text-[var(--mn-mute)] uppercase tracking-wider mb-2">
          TIPO DE CAPÍTULO
        </label>
        {isOneShot ? (
          <div className="p-3 border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] text-[var(--mn-paper)]">
            <div className="font-display text-sm uppercase text-[var(--mn-yellow)]">One-Shot</div>
            <div className="text-xs font-body mt-1 text-[var(--mn-mute)]">
              {CHAPTER_TYPE_DESC.ONESHOT_CHAPTER}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {chapterTypeOptions.map((t) => {
              const disabled = t === 'PROLOGUE' && prologueTaken;
              const selected = chapterType === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => setChapterType(t)}
                  className={`p-2 sm:p-3 border-2 text-left transition-all ${
                    selected
                      ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-black font-bold shadow-[2px_2px_0_var(--mn-paper)]'
                      : disabled
                        ? 'border-[var(--mn-line)] opacity-40 cursor-not-allowed bg-[var(--mn-ink-2)] text-[var(--mn-mute)]'
                        : 'border-[var(--mn-line)] bg-[var(--mn-ink)] text-[var(--mn-paper)] hover:border-[var(--mn-paper)]'
                  }`}
                >
                  <div className="font-display text-sm uppercase">{CHAPTER_TYPE_LABEL[t]}</div>
                  <div className="hidden sm:block text-xs font-body mt-1">{CHAPTER_TYPE_DESC[t]}</div>
                </button>
              );
            })}
          </div>
        )}
        {!isOneShot && prologueTaken && chapterType === 'PROLOGUE' && (
          <p className="text-xs font-body text-[var(--mn-red)] mt-1.5">Esta obra já possui um prólogo.</p>
        )}
      </div>

  );
}

export function MangaReviewStep({
  workTitle,
  nextChapterNumber,
  chapterTitle,
  setChapterTitle,
  chapterType,
  setChapterType,
  publicationType,
  prologueTaken,
  releaseDate,
  setReleaseDate,
  pages,
  coverFile,
}: MangaReviewStepProps) {
  const displayChapterNumber = chapterType === 'PROLOGUE' ? 0 : nextChapterNumber;

  return (
    <section className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-5 space-y-5">
      <h3 className="font-display text-xl text-[var(--mn-paper)] uppercase">Revise antes de publicar</h3>

      <MangaTypePicker {...{ chapterType, setChapterType, publicationType, prologueTaken }} />

      <Field
        label="TÍTULO DO CAPÍTULO"
        value={chapterTitle}
        onChange={(event) => setChapterTitle(event.target.value)}
      />

      <div className="space-y-1.5">
        <label htmlFor="release-date" className="font-body text-sm font-semibold text-[var(--mn-paper)] block">
          DATA DE LANÇAMENTO (opcional)
        </label>
        <input
          id="release-date"
          type="datetime-local"
          value={releaseDate}
          onChange={(event) => setReleaseDate(event.target.value)}
          className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:border-[var(--mn-paper)] focus:shadow-[3px_3px_0_var(--mn-yellow)] outline-none"
        />
        <p className="font-body text-sm text-[var(--mn-mute)]">
          Deixe em branco para publicar agora ou escolha uma data futura.
        </p>
      </div>

      <dl className="grid sm:grid-cols-2 gap-2 font-body text-sm">
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Obra</dt>
          <dd className="text-[var(--mn-paper)]">{workTitle}</dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Número</dt>
          <dd className="text-[var(--mn-paper)]">{displayChapterNumber}</dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Tipo</dt>
          <dd className="text-[var(--mn-yellow)] font-semibold">{CHAPTER_TYPE_LABEL[chapterType]}</dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Formato</dt>
          <dd className="text-[var(--mn-paper)]">Mangá (páginas)</dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Conteúdo</dt>
          <dd className="text-[var(--mn-paper)]">{pages.length} página(s)</dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Lançamento</dt>
          <dd className="text-[var(--mn-paper)]">
            {releaseDate ? new Date(releaseDate).toLocaleString('pt-BR') : 'imediato'}
          </dd>
        </div>
        <div className="flex justify-between border-b border-[var(--mn-line)] py-1">
          <dt className="text-[var(--mn-mute)]">Capa própria</dt>
          <dd className="text-[var(--mn-paper)]">{coverFile ? 'sim' : 'usa a capa da obra'}</dd>
        </div>
      </dl>
    </section>
  );
}
