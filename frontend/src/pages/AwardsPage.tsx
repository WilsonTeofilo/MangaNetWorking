import { Award, BookOpen, CheckCircle2, ShieldCheck, Trophy } from 'lucide-react';
import { Button } from '../components/ui/Button';

export interface AwardsPageProps {
  onExploreCatalog: () => void;
  onPublishWork: () => void;
  onBackToFeed: () => void;
}

const ELIGIBILITY_RULES = [
  'Obra 100% original e autoral (conformidade integral com direitos autorais, sem pirataria ou conteúdo adulto).',
  'Mínimo de capítulos publicados ou One-Shot completo disponível publicamente dentro do semestre vigente.',
  'Métricas orgânicas auditadas manualmente pela equipe (retenção real, leituras válidas e engajamento — bots e tráfego artificial são desclassificados).',
  'Pagamento do prêmio realizado diretamente aos criadores vencedores após confirmação de identidade e titularidade.',
];

export function AwardsPage({ onExploreCatalog, onPublishWork, onBackToFeed }: AwardsPageProps) {
  return (
    <div className="mn-container py-8 sm:py-12 space-y-10 pb-24">
      {/* Cabeçalho Editorial */}
      <section className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 bg-[var(--mn-yellow)] text-[var(--mn-ink)] px-3 py-1 font-pixel text-[11px] font-bold uppercase tracking-wider">
          <Trophy size={14} />
          <span>TEMPORADA SEMESTRAL</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl text-[var(--mn-paper)] uppercase tracking-wide leading-none">
          PREMIAÇÃO SEMESTRAL MANGANETWORKING
        </h1>

        <p className="font-body text-sm sm:text-base text-[var(--mn-mute)] max-w-3xl leading-relaxed">
          Valorizamos criadores independentes sem expor leitores ou autores a repasses automáticos de risco.
          Ao final de cada semestre, as <strong className="text-[var(--mn-paper)]">3 melhores obras de Mangá</strong> e as{' '}
          <strong className="text-[var(--mn-paper)]">3 melhores Light Novels</strong> recebem premiação oficial após auditoria humana.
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

      {/* Duas Categorias Oficiais */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6" aria-label="Categorias da premiação">
        <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--mn-line)] pb-3">
            <div className="flex items-center gap-2">
              <Award size={20} className="text-[var(--mn-yellow)]" />
              <h2 className="font-display text-2xl text-[var(--mn-paper)] uppercase">
                TOP 3 MANGÁS
              </h2>
            </div>
            <span className="font-pixel text-[11px] text-[var(--mn-yellow)] uppercase">
              SÉRIES &amp; ONE-SHOTS
            </span>
          </div>
          <p className="font-body text-sm text-[var(--mn-mute)] leading-relaxed">
            Concorrem mangás serializados e One-Shots publicados em páginas na plataforma. A classificação considera
            conclusão de leitura, curtidas legítimas e consistência editorial ao longo do semestre.
          </p>
          <div className="border border-dashed border-[var(--mn-line)] p-4 text-xs font-pixel text-[var(--mn-mute)] uppercase">
            1º, 2º E 3º LUGAR — APURAÇÃO AUDITADA AO FIM DO SEMESTRE
          </div>
        </div>

        <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--mn-line)] pb-3">
            <div className="flex items-center gap-2">
              <BookOpen size={20} className="text-[var(--mn-yellow)]" />
              <h2 className="font-display text-2xl text-[var(--mn-paper)] uppercase">
                TOP 3 LIGHT NOVELS
              </h2>
            </div>
            <span className="font-pixel text-[11px] text-[var(--mn-yellow)] uppercase">
              PROSA &amp; VOLUMES
            </span>
          </div>
          <p className="font-body text-sm text-[var(--mn-mute)] leading-relaxed">
            Concorrem light novels em capítulos de prosa (incluindo volumes com aberturas ilustradas e Story Bible).
            Avaliamos retenção por capítulo, engajamento de leitores e qualidade da entrega.
          </p>
          <div className="border border-dashed border-[var(--mn-line)] p-4 text-xs font-pixel text-[var(--mn-mute)] uppercase">
            1º, 2º E 3º LUGAR — APURAÇÃO AUDITADA AO FIM DO SEMESTRE
          </div>
        </div>
      </section>

      {/* Regras de Elegibilidade & Auditoria */}
      <section className="border border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={20} className="text-[var(--mn-yellow)]" />
          <h2 className="font-display text-xl sm:text-2xl text-[var(--mn-paper)] uppercase">
            CRITÉRIOS DE ELEGIBILIDADE E AUDITORIA ANTI-FRAUDE
          </h2>
        </div>

        <ul className="space-y-3">
          {ELIGIBILITY_RULES.map((rule) => (
            <li key={rule} className="flex items-start gap-2.5 text-sm font-body text-[var(--mn-paper)]">
              <CheckCircle2 size={16} className="text-[var(--mn-yellow)] shrink-0 mt-0.5" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
