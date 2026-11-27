import { useState, useEffect, useMemo } from 'react';
import { Trophy, RefreshCw, AlertTriangle, Eye, Heart, Star, BookOpen, Flag } from 'lucide-react';
import { ownerApi, AwardsCandidatesResponse, AwardsCandidateItem } from '../../api/ownerApi';
import { Button } from '../ui/Button';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildSemesterOptions(): { label: string; value: string }[] {
  const options: { label: string; value: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 4; i++) {
    // Cobre os últimos 2 anos × 2 semestres
    let year = now.getFullYear();
    let semester = now.getMonth() < 6 ? 1 : 2;
    // Recua `i` semestres a partir do atual
    const totalSemesters = year * 2 + semester - 1 - i;
    year = Math.floor(totalSemesters / 2);
    semester = (totalSemesters % 2) + 1;
    options.push({
      value: `${year}-S${semester}`,
      label: `${year} — ${semester === 1 ? '1º Semestre (Jan–Jun)' : '2º Semestre (Jul–Dez)'}`,
    });
  }
  return options;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function CandidateCard({ item, rank }: { item: AwardsCandidateItem; rank: number }) {
  const hasReports = item.reportCount > 0;

  return (
    <div
      className={`border-2 border-[var(--mn-ink)] p-4 shadow-[4px_4px_0_var(--mn-ink)] bg-[var(--mn-paper)] relative ${
        hasReports ? 'border-l-4 border-l-[var(--mn-red)]' : ''
      }`}
    >
      {/* Rank badge */}
      <span className="absolute -top-3 -left-3 w-7 h-7 bg-[var(--mn-yellow)] border-2 border-[var(--mn-ink)] font-pixel text-[13px] flex items-center justify-center">
        {rank}
      </span>

      <div className="flex flex-col gap-1">
        <span className="font-display text-base uppercase font-bold line-clamp-1">
          {item.title}
        </span>
        <span className="font-body text-xs text-[var(--mn-mute)]">
          @{item.authorHandle} · /{item.slug}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm font-body">
        <Metric icon={<Eye size={13} />} label="Views" value={item.totalViews} />
        <Metric icon={<Heart size={13} />} label="Curtidas" value={item.totalLikes} />
        <Metric icon={<Star size={13} />} label="Favoritos" value={item.totalFavorites} />
        <Metric icon={<BookOpen size={13} />} label="Capítulos" value={item.totalChapters} />
      </div>

      {/* Alerta de denúncias — sinaliza possível fraude */}
      {hasReports && (
        <div className="mt-3 flex items-center gap-1 text-xs text-[var(--mn-red)] font-pixel">
          <Flag size={12} />
          <span>{item.reportCount} denúncia{item.reportCount !== 1 ? 's' : ''} — verifique antes de premiar</span>
        </div>
      )}
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-1 text-[var(--mn-ink)]">
      {icon}
      <span className="text-[var(--mn-mute)]">{label}:</span>
      <strong>{value.toLocaleString('pt-BR')}</strong>
    </div>
  );
}

function FormatSection({
  title,
  items,
}: {
  title: string;
  items: AwardsCandidateItem[];
}) {
  return (
    <section>
      <h3 className="font-pixel text-sm uppercase tracking-widest mb-3 border-b-2 border-[var(--mn-ink)] pb-1">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="font-body text-sm text-[var(--mn-mute)] italic">
          Nenhuma obra encontrada para este semestre.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((item, i) => (
            <CandidateCard key={item.workId} item={item} rank={i + 1} />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AwardsCandidatesPanel() {
  const semesterOptions = useMemo(() => buildSemesterOptions(), []);
  const [semester, setSemester] = useState(semesterOptions[0]?.value ?? '');
  const [reloadToken, setReloadToken] = useState(0);
  const [data, setData] = useState<AwardsCandidatesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!semester) return;
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    ownerApi
      .getAwardsCandidates(semester, 3, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Falha ao carregar candidatos.');
        setData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [semester, reloadToken]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Trophy size={22} className="text-[var(--mn-yellow)]" />
          <h2 className="font-pixel text-base uppercase tracking-widest">
            Apuração da Premiação
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="semester-select" className="font-body text-xs text-[var(--mn-mute)] sr-only">
            Semestre
          </label>
          <select
            id="semester-select"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="border-2 border-[var(--mn-ink)] bg-[var(--mn-paper)] font-body text-sm px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[var(--mn-yellow)]"
            aria-label="Selecionar semestre"
          >
            {semesterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <Button
            variant="secondary"
            onClick={() => setReloadToken((t) => t + 1)}
            disabled={isLoading}
            className="!py-1.5 !px-2.5"
            aria-label="Atualizar dados"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Aviso de auditoria */}
      <p className="font-body text-xs text-[var(--mn-mute)] border-l-4 border-[var(--mn-yellow)] pl-3">
        Obras com denúncias pendentes estão sinalizadas em vermelho. Revise-as antes de confirmar os vencedores.
        Classificação por visualizações totais e curtidas.
      </p>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-[var(--mn-red)] text-[var(--mn-paper)] border-2 border-[var(--mn-ink)] font-body text-sm flex items-center gap-2"
        >
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && !data && (
        <div className="grid md:grid-cols-2 gap-6">
          {[0, 1].map((i) => (
            <div key={i} className="animate-pulse flex flex-col gap-3">
              {[0, 1, 2].map((j) => (
                <div key={j} className="h-24 bg-[var(--mn-line)] border-2 border-[var(--mn-ink)]" />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Results */}
      {data && !isLoading && (
        <div className="grid md:grid-cols-2 gap-8">
          <FormatSection title="🏆 Top Mangás" items={data.topManga} />
          <FormatSection title="📖 Top Light Novels" items={data.topLightNovel} />
        </div>
      )}
    </div>
  );
}
