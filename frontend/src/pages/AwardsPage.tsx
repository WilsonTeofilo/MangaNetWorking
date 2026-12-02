import { Award, BookOpen, CheckCircle2, Medal, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { Button } from '../components/ui/Button';

export interface AwardsPageProps {
  onExploreCatalog: () => void;
  onPublishWork: () => void;
  onBackToFeed: () => void;
}

const PODIUM_SLOTS = [
  { rank: '1º Lugar', accent: 'border-[var(--mn-yellow)] text-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10' },
  { rank: '2º Lugar', accent: 'border-white text-white bg-white/5' },
  { rank: '3º Lugar', accent: 'border-[var(--mn-mute)] text-[var(--mn-paper)] bg-white/5' },
];

const ELIGIBILITY_RULES = [
  {
    title: 'Obra 100% original',
    detail: 'Precisa ser de autoria própria. Pirataria, traduções não autorizadas ou conteúdo adulto não participam.',
  },
  {
    title: 'Publicada no semestre',
    detail: 'Tenha capítulos públicos ativos (ou um One-Shot completo) disponíveis para leitura durante a temporada.',
  },
  {
    title: 'Audiência real, zero trapaça',
    detail: 'Contamos leitura de verdade e engajamento legítimo — bots, flood e cliques artificiais são barrados na auditoria humana.',
  },
  {
    title: 'Prêmio direto ao vencedor',
    detail: 'Ao final de cada semestre, confirmamos a identidade dos autores vencedores e fazemos a entrega direta do prêmio.',
  },
];

export function AwardsPage({ onExploreCatalog, onPublishWork, onBackToFeed }: AwardsPageProps) {
  return (
    <div className="mn-container py-8 sm:py-12 space-y-10 pb-24">
      {/* Cabeçalho Principal */}
      <section className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-6 sm:p-10 shadow-[6px_6px_0_var(--mn-yellow)] space-y-5">
        <div className="inline-flex items-center gap-2 bg-[var(--mn-yellow)] text-[var(--mn-ink)] px-3 py-1.5 font-body text-xs font-extrabold uppercase tracking-wider">
          <Trophy size={15} aria-hidden="true" />
          <span>Temporada Semestral Oficial</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl text-[var(--mn-paper)] uppercase tracking-wide leading-tight">
          PREMIAÇÃO SEMESTRAL MANGANETWORKING
        </h1>

        <p className="font-body text-base sm:text-lg text-[var(--mn-paper)]/90 max-w-3xl leading-relaxed">
          Aqui quem produz conteúdo original de qualidade é recompensado direto no fim de cada semestre.
          As <strong className="text-[var(--mn-yellow)]">3 melhores obras de Mangá</strong> e as{' '}
          <strong className="text-[var(--mn-yellow)]">3 melhores Light Novels</strong> sobem ao pódio após
          avaliação justa e auditoria humana.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="button" variant="primary" onClick={onPublishWork}>
            PUBLICAR MINHA OBRA
          </Button>
          <Button type="button" variant="secondary" onClick={onExploreCatalog}>
            EXPLORAR CATÁLOGO
          </Button>
          <Button type="button" variant="ghost" onClick={onBackToFeed}>
            VOLTAR AO FEED
          </Button>
        </div>
      </section>

      {/* Duas Categorias Oficiais com Pódio Visual */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6" aria-label="Categorias da premiação">
        <div className="border-2 border-white/80 bg-[var(--mn-ink-2)] p-6 sm:p-7 space-y-5 shadow-[4px_4px_0_var(--mn-ink)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--mn-line)] pb-3">
            <div className="flex items-center gap-2.5">
              <Award size={22} className="text-[var(--mn-yellow)]" aria-hidden="true" />
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase">
                TOP 3 MANGÁS
              </h2>
            </div>
            <span className="border border-white/60 bg-black px-2.5 py-1 font-body text-xs font-bold text-white uppercase tracking-wide">
              Séries &amp; One-Shots
            </span>
          </div>

          <p className="font-body text-sm sm:text-base text-[var(--mn-paper)]/85 leading-relaxed">
            Valem mangás seriados e One-Shots ilustrados publicados na plataforma. Avaliamos quantos leitores
            chegam até o fim dos capítulos, curtidas reais e regularidade ao longo do semestre.
          </p>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {PODIUM_SLOTS.map((slot) => (
              <div
                key={`manga-${slot.rank}`}
                className={`border-2 p-3 text-center space-y-1 ${slot.accent}`}
              >
                <Medal size={16} className="mx-auto" aria-hidden="true" />
                <p className="font-body text-xs sm:text-sm font-extrabold uppercase">{slot.rank}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="border-2 border-white/80 bg-[var(--mn-ink-2)] p-6 sm:p-7 space-y-5 shadow-[4px_4px_0_var(--mn-ink)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--mn-line)] pb-3">
            <div className="flex items-center gap-2.5">
              <BookOpen size={22} className="text-[var(--mn-yellow)]" aria-hidden="true" />
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase">
                TOP 3 LIGHT NOVELS
              </h2>
            </div>
            <span className="border border-white bg-black px-2.5 py-1 font-body text-xs font-bold text-white uppercase tracking-wide">
              Prosa &amp; Volumes
            </span>
          </div>

          <p className="font-body text-sm sm:text-base text-[var(--mn-paper)]/85 leading-relaxed">
            Participam light novels escritas em capítulos de prosa (com ou sem ilustrações e volumes organizados).
            Olhamos retenção de leitura, participação dos leitores e cuidado com a obra.
          </p>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {PODIUM_SLOTS.map((slot) => (
              <div
                key={`ln-${slot.rank}`}
                className={`border-2 p-3 text-center space-y-1 ${slot.accent}`}
              >
                <Medal size={16} className="mx-auto" aria-hidden="true" />
                <p className="font-body text-xs sm:text-sm font-extrabold uppercase">{slot.rank}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Regras Simples e Diretas */}
      <section className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-[var(--mn-line)] pb-3">
          <ShieldCheck size={22} className="text-[var(--mn-yellow)]" aria-hidden="true" />
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase">
            COMO FUNCIONA NA PRÁTICA
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ELIGIBILITY_RULES.map((rule) => (
            <div
              key={rule.title}
              className="border border-[var(--mn-line)] bg-[var(--mn-ink)] p-4 flex items-start gap-3"
            >
              <CheckCircle2 size={18} className="text-[var(--mn-yellow)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="font-body text-sm sm:text-base font-bold text-[var(--mn-paper)]">
                  {rule.title}
                </h3>
                <p className="font-body text-xs sm:text-sm text-[var(--mn-mute)] leading-relaxed">
                  {rule.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="flex items-center gap-2 font-body text-xs sm:text-sm text-[var(--mn-mute)] pt-1">
          <Sparkles size={15} className="text-[var(--mn-yellow)] shrink-0" aria-hidden="true" />
          <span>Sem inscrições extras: toda obra elegível publicada na temporada concorre automaticamente.</span>
        </p>
      </section>
    </div>
  );
}

