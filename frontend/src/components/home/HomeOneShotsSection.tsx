import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Work } from '../../types';
import { WorkCard } from '../ui/WorkCard';

export interface HomeOneShotsSectionProps {
  works: Work[];
  onSelectWork: (work: Work) => void;
  onNavigateToCatalog?: () => void;
  favorites?: string[];
  onToggleFavorite?: (workId: string) => void;
  isAuthenticated?: boolean;
}

const MAX_ONESHOTS = 6;

export function HomeOneShotsSection({
  works,
  onSelectWork,
  onNavigateToCatalog,
  favorites = [],
  onToggleFavorite,
  isAuthenticated = false,
}: HomeOneShotsSectionProps) {
  const oneShots = useMemo(() => {
    const seen = new Set<string>();
    const result: Work[] = [];
    for (const work of works) {
      if (work.publicationType !== 'ONE_SHOT') continue;
      if (seen.has(work.id)) continue;
      seen.add(work.id);
      result.push(work);
      if (result.length >= MAX_ONESHOTS) break;
    }
    return result;
  }, [works]);

  if (oneShots.length === 0) {
    return null;
  }

  return (
    <section className="space-y-5" aria-label="One-Shots Independentes">
      <div className="flex items-end justify-between border-b-2 border-[var(--mn-line)] pb-3 gap-4">
        <div className="space-y-1">
          <span className="font-pixel text-[11px] tracking-widest text-[var(--mn-yellow)] uppercase block">
            HISTÓRIAS FECHADAS
          </span>
          <h2 className="font-display text-3xl sm:text-4xl text-[var(--mn-paper)] uppercase tracking-wide leading-none">
            ONE-SHOTS INDEPENDENTES
          </h2>
        </div>

        {onNavigateToCatalog && (
          <button
            type="button"
            onClick={onNavigateToCatalog}
            className="flex items-center gap-1 font-pixel text-[12px] text-[var(--mn-yellow)] hover:underline shrink-0 cursor-pointer"
          >
            VER TODOS <ArrowRight size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
        {oneShots.map((work) => (
          <WorkCard
            key={work.id}
            work={work}
            onSelect={onSelectWork}
            isFavorite={favorites.includes(work.id)}
            onToggleFavorite={onToggleFavorite}
            analyticsSurface="FEED"
            analyticsEnabled={isAuthenticated}
          />
        ))}
      </div>
    </section>
  );
}
