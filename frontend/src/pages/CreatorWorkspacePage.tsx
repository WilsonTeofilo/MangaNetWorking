import { useEffect, useState } from 'react';
import { ShieldCheck, UserCog } from 'lucide-react';
import { CreatorMissionsPanel } from '../components/creator/CreatorMissionsPanel';
import { CreatorWorksPage } from './CreatorWorksPage';
import { CreatorChaptersPage } from './CreatorChaptersPage';
import { CreatorAnalyticsPage } from './CreatorAnalyticsPage';
import { useCreatorWorkspaceData } from '../components/creator/workspace/useCreatorWorkspaceData';
import { CreatorKpiHeader, WorkspaceTab } from '../components/creator/workspace/CreatorKpiHeader';
import { CreatorOverviewTab } from '../components/creator/workspace/CreatorOverviewTab';
import { OriginalWorkDeclarationModal } from '../components/creator/workspace/OriginalWorkDeclarationModal';
import { Button } from '../components/ui/Button';

export type CreatorWorkspaceSection =
  | 'dashboard'
  | 'missions'
  | 'works'
  | 'settings'
  | 'overview'
  | 'chapters'
  | 'analytics';

export interface CreatorWorkspacePageProps {
  section?: CreatorWorkspaceSection;
  onOpenAccountProfile?: () => void;
}

const TAB_TO_QUERY: Record<WorkspaceTab, string> = {
  overview: 'visao-geral',
  works: 'obras',
  chapters: 'capitulos',
  missions: 'missoes',
  settings: 'configuracoes',
};

function getAbaParam(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('aba');
  return raw ? raw.toLowerCase().trim() : null;
}

function resolveWorkspaceState(section?: CreatorWorkspaceSection): {
  dedicated: 'analytics' | null;
  tab: WorkspaceTab;
} {
  const aba = getAbaParam();

  // 1. Seção analítica dedicada por query param ?aba= ou pela prop section
  if (aba === 'analytics' || (!aba && section === 'analytics')) {
    return { dedicated: 'analytics', tab: 'overview' };
  }

  // 2. Abas operacionais do workspace via ?aba=
  if (aba === 'capitulos' || aba === 'chapters' || (!aba && section === 'chapters')) {
    return { dedicated: null, tab: 'chapters' };
  }
  if (aba === 'obras' || aba === 'works') {
    return { dedicated: null, tab: 'works' };
  }
  if (aba === 'missoes' || aba === 'missions') {
    return { dedicated: null, tab: 'missions' };
  }
  if (aba === 'configuracoes' || aba === 'settings') {
    return { dedicated: null, tab: 'settings' };
  }
  if (aba === 'visao-geral' || aba === 'overview') {
    return { dedicated: null, tab: 'overview' };
  }

  // 3. Respeitar a prop section se não houver ?aba=
  if (section === 'works') return { dedicated: null, tab: 'works' };
  if (section === 'chapters') return { dedicated: null, tab: 'chapters' };
  if (section === 'missions') return { dedicated: null, tab: 'missions' };
  if (section === 'settings') return { dedicated: null, tab: 'settings' };

  return { dedicated: null, tab: 'overview' };
}

/**
 * Orquestrador central e limpo do Workspace do Autor.
 * Consome useCreatorWorkspaceData, sincroniza abas via URL (?aba=...) e roteia os painéis.
 */
export function CreatorWorkspacePage({
  section = 'dashboard',
  onOpenAccountProfile,
}: CreatorWorkspacePageProps = {}) {
  const initial = resolveWorkspaceState(section);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initial.tab);
  const [declarationModalOpen, setDeclarationModalOpen] = useState(false);

  const data = useCreatorWorkspaceData();

  // Sincroniza a aba ativa quando a navegação do histórico (popstate) ocorrer
  useEffect(() => {
    const handlePopState = () => {
      const current = resolveWorkspaceState(section);
      if (!current.dedicated) {
        setActiveTab(current.tab);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [section]);

  // Na montagem, sincroniza silenciosamente a URL com a aba inicial (sem criar
  // entrada de histórico) para que o estado inicial seja navegável via popstate.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initial = resolveWorkspaceState(section);
    if (!initial.dedicated) {
      const querySlug = TAB_TO_QUERY[initial.tab] || 'visao-geral';
      const url = new URL(window.location.href);
      if (url.searchParams.get('aba') !== querySlug) {
        url.searchParams.set('aba', querySlug);
        window.history.replaceState({ tab: 'creator-dashboard', workspaceTab: initial.tab }, '', url.pathname + url.search);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Troca de aba acionada pelo usuário (clique em aba ou atalho interno).
   * Usa pushState para registrar a transição no histórico do browser,
   * permitindo que o botão Voltar retorne à aba anterior dentro do workspace
   * em vez de saltar diretamente para o feed.
   */
  const handleTabChange = (nextTab: WorkspaceTab) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const querySlug = TAB_TO_QUERY[nextTab] || 'visao-geral';
      const url = new URL(window.location.href);
      url.searchParams.set('aba', querySlug);
      url.searchParams.delete('secao');
      window.history.pushState({ tab: 'creator-dashboard', workspaceTab: nextTab }, '', url.pathname + url.search);
    }
  };

  /**
   * Sincronização silenciosa da URL sem criar entrada no histórico.
   * Usado somente para parâmetros extras (ex: ?obra=) que não são tabs.
   */
  const syncUrlParam = (key: string, value: string) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set(key, value);
      window.history.replaceState(window.history.state, '', url.pathname + url.search);
    }
  };

  if (data.loading) {
    return (
      <div role="status" className="mn-container py-16 text-center space-y-4 select-none">
        <h1 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase">
          CARREGANDO BANCADA DO AUTOR…
        </h1>
        <p className="font-body text-xs text-[var(--mn-mute)]">Sincronizando métricas com o servidor.</p>
      </div>
    );
  }

  if (!data.workspace) {
    return (
      <div role="status" className="mn-container py-16 text-center space-y-4 select-none">
        <h1 className="font-display text-3xl text-[var(--mn-paper)] uppercase">BANCADA DO AUTOR</h1>
        <p className="font-body text-xs sm:text-sm text-[var(--mn-mute)]">
          {data.error ?? 'Entre com uma conta de autor independente para acessar esta bancada.'}
        </p>
      </div>
    );
  }

  const { workspace } = data;
  const currentResolved = resolveWorkspaceState(section);

  // Seção dedicada sem a UI de WorkspaceTab interna
  if (currentResolved.dedicated === 'analytics') return <CreatorAnalyticsPage />;

  return (
    <div className="mn-container py-8 space-y-8 select-none pb-24">
      <CreatorKpiHeader
        avatarUrl={data.avatarPreview}
        profileName={data.profileName}
        displayHandle={workspace.handle}
        monetizationLevel={workspace.monetizationLevel}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onPrimaryCtaClick={() => handleTabChange('works')}
      />

      {activeTab === 'overview' && (
        <CreatorOverviewTab
          onNavigateTab={handleTabChange}
          onManageWorkChapters={(workId) => {
            handleTabChange('chapters');
            if (workId) syncUrlParam('obra', workId);
          }}
          onOpenDeclarationModal={() => setDeclarationModalOpen(true)}
          onOpenAccountProfile={onOpenAccountProfile}
        />
      )}

      {activeTab === 'works' && (
        <CreatorWorksPage
          onNavigateToChapters={(workId) => {
            handleTabChange('chapters');
            if (workId) syncUrlParam('obra', workId);
          }}
        />
      )}

      {activeTab === 'chapters' && <CreatorChaptersPage />}

      {activeTab === 'missions' && (
        <CreatorMissionsPanel
          missions={workspace.missions || []}
          boostMultiplier={workspace.engagementBoostMul || 1}
        />
      )}

      {activeTab === 'settings' && (
        <section
          data-testid="creator-settings-redirect"
          className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-xl text-[var(--mn-paper)] uppercase tracking-wide">
            PERFIL &amp; REDES SOCIAIS CENTRALIZADOS EM MINHA CONTA
          </h2>
          <p className="font-body text-sm text-[var(--mn-mute)] max-w-2xl leading-relaxed">
            Para evitar cadastros duplicados, seu nome artístico, avatar, biografia e links sociais
            (YouTube, Instagram e portfólio) agora são editados diretamente em{' '}
            <strong className="text-[var(--mn-paper)]">Minha Conta &rarr; Editar Perfil</strong>.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {onOpenAccountProfile && (
              <Button
                type="button"
                variant="primary"
                onClick={onOpenAccountProfile}
                className="inline-flex items-center gap-2"
              >
                <UserCog size={15} aria-hidden="true" />
                <span>ABRIR MINHA CONTA</span>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDeclarationModalOpen(true)}
              className="inline-flex items-center gap-2"
            >
              <ShieldCheck size={15} aria-hidden="true" />
              <span>TERMOS DE AUTORIA (ART. 184 CP)</span>
            </Button>
          </div>
        </section>
      )}

      <OriginalWorkDeclarationModal
        isOpen={declarationModalOpen}
        onClose={() => setDeclarationModalOpen(false)}
        onAccept={() => data.setDeclaredOriginal(true)}
        accepted={data.declaredOriginal}
      />
    </div>
  );
}
