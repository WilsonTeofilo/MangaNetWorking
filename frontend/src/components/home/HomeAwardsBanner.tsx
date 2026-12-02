import { Trophy, ArrowRight } from 'lucide-react';

interface HomeAwardsBannerProps {
  onOpenAwards: () => void;
}

export function HomeAwardsBanner({ onOpenAwards }: HomeAwardsBannerProps) {
  return (
    <section
      aria-label="Premiação Semestral"
      className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
    >
      <div className="flex items-start sm:items-center gap-3">
        <span className="p-2 bg-[var(--mn-yellow)] text-[var(--mn-ink)] shrink-0">
          <Trophy size={18} />
        </span>
        <div>
          <p className="font-display text-lg text-[var(--mn-paper)] uppercase leading-tight">
            PREMIAÇÃO SEMESTRAL: TOP 3 MANGÁS &amp; TOP 3 LIGHT NOVELS
          </p>
          <p className="font-body text-xs text-[var(--mn-mute)]">
            Publique sua obra autoral e concorra à seleção oficial do semestre com auditoria anti-fraude.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenAwards}
        className="inline-flex items-center gap-1.5 font-pixel text-[12px] text-[var(--mn-yellow)] hover:underline shrink-0 cursor-pointer uppercase"
      >
        VER REGRAS <ArrowRight size={13} aria-hidden="true" />
      </button>
    </section>
  );
}
