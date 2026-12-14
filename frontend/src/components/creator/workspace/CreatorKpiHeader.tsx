import { Crown } from 'lucide-react';
import { Button } from '../../ui/Button';

export type WorkspaceTab = 'overview' | 'works' | 'chapters' | 'missions' | 'settings';

export interface CreatorKpiHeaderProps {
  avatarUrl?: string | null;
  profileName: string;
  displayHandle: string;
  monetizationLevel: number;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onPrimaryCtaClick: () => void;
}

const TABS: { key: WorkspaceTab; label: string }[] = [
  { key: 'overview', label: 'VISÃO GERAL' },
  { key: 'works', label: 'OBRAS' },
  { key: 'chapters', label: 'CAPÍTULOS' },
  { key: 'missions', label: 'MISSÕES & XP' },
];

/**
 * Topo sóbrio e elegante do Workspace do Autor.
 * Edição de perfil, avatar e links sociais fica centralizada em "Minha Conta".
 */
export function CreatorKpiHeader({
  avatarUrl,
  profileName,
  displayHandle,
  monetizationLevel,
  activeTab,
  onTabChange,
  onPrimaryCtaClick,
}: CreatorKpiHeaderProps) {
  const cleanHandle = displayHandle?.replace(/^@/, '') || '-';
  const displayedName = profileName || 'CRIADOR';

  return (
    <header className="bg-[var(--mn-ink-2)] border-b-2 border-[var(--mn-line)] p-3 sm:p-5 space-y-4 select-none">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        {/* Identidade do Autor: Avatar e Nomes */}
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] overflow-hidden shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayedName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-display text-2xl text-[var(--mn-yellow)] bg-[var(--mn-ink-2)]">
                {displayedName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-pixel text-[12px] text-[var(--mn-yellow)] tracking-wider uppercase font-bold">
                PAINEL DO AUTOR
              </span>
              <span className="inline-flex items-center gap-1 border border-[var(--mn-line)] bg-[var(--mn-ink)] px-2 py-0.5 font-pixel text-[12px] text-[var(--mn-paper)]">
                <Crown size={10} className="text-[var(--mn-yellow)]" />
                LV.{monetizationLevel || 1}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase tracking-wide leading-none">
              {displayedName}
            </h1>

            <p className="font-body text-xs text-[var(--mn-mute)] pt-0.5">
              @{cleanHandle}
            </p>
          </div>
        </div>

        {/* 1 ÚNICO CTA Primário no Topo */}
        {activeTab === 'overview' && <div className="w-full md:w-auto shrink-0">
          <Button
            type="button"
            variant="primary"
            onClick={onPrimaryCtaClick}
            className="w-full md:w-auto !px-6 !py-3 font-display text-sm tracking-wider uppercase"
          >
            + NOVA OBRA
          </Button>
        </div>}
      </div>

      {/* Barra de Abas Internas */}
      <nav
        aria-label="Abas do workspace"
        className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 border-t-2 border-[var(--mn-line)] pt-4"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-11 px-2 sm:px-4 py-2 font-body text-xs sm:text-sm tracking-wide uppercase transition-colors border-2 font-extrabold ${
                isActive
                  ? 'border-white bg-[var(--mn-yellow)] text-black shadow-[2px_2px_0_var(--mn-ink)]'
                  : 'border-[var(--mn-line)] text-[var(--mn-paper)]/80 hover:text-[var(--mn-paper)] hover:border-white/70 bg-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
