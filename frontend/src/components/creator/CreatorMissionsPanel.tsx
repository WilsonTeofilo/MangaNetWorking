import { Check, Trophy } from 'lucide-react';
import { Win } from '../ui/Win';
import { CreatorMissionDto } from '../../api/creatorApi';

/**
 * Painel de Missões & Engajamento do criador (bloco apresentacional).
 *
 * Recebe os dados já calculados pelo servidor e exibe o progresso das missões
 * da banca e o multiplicador de descoberta no feed (sem repasses/monetização direta).
 */
export interface CreatorMissionsPanelProps {
  missions: CreatorMissionDto[];
  boostMultiplier: number;
}

const DEV_PREVIEW_MISSIONS: CreatorMissionDto[] = [
  {
    id: 'preview-1',
    title: '1. CONSISTÊNCIA DE LANÇAMENTO',
    description: 'Publicar ao menos 1 capítulo novo nesta semana.',
    currentProgress: 1,
    targetGoal: 1,
    completed: true,
    boostRewardMultiplier: 1.15,
    boostDurationHours: 48,
  },
  {
    id: 'preview-2',
    title: '2. DIÁLOGO COM A COMUNIDADE',
    description: 'Responder 5 comentários de leitores nas suas obras.',
    currentProgress: 3,
    targetGoal: 5,
    completed: false,
  },
  {
    id: 'preview-3',
    title: '3. RETENÇÃO DO LEITOR',
    description: 'Alcançar 1.000 leituras completas em capítulos gratuitos.',
    currentProgress: 0,
    targetGoal: 1000,
    completed: false,
  },
];

export function CreatorMissionsPanel({
  missions,
  boostMultiplier,
}: CreatorMissionsPanelProps) {
  const visibleMissions =
    missions.length > 0 ? missions : import.meta.env.DEV ? DEV_PREVIEW_MISSIONS : [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
      {/* Janela de Missões Semanais */}
      <Win title="MISSÕES DA BANCA">
        <div className="space-y-4">
          <div className="border-b border-[var(--mn-line)] pb-2">
            <span className="font-pixel text-[12px] text-[var(--mn-yellow)]">
              MISSÕES DA BANCA
            </span>
          </div>

          {visibleMissions.length === 0 ? (
            <p className="font-body text-xs text-[var(--mn-mute)] py-4">
              Nenhuma missão ativa no momento. Continue publicando para ganhar destaque orgânico no feed!
            </p>
          ) : (
            <div className="space-y-3">
              {visibleMissions.map((mission) => (
                <div
                  key={mission.id}
                  className={`p-3 border-2 space-y-1 ${
                    mission.completed
                      ? 'border-[var(--mn-ink)] bg-[var(--mn-ink)]'
                      : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm text-[var(--mn-paper)] uppercase">
                      {mission.title}
                    </span>
                    {mission.completed ? (
                      <Check size={16} className="text-[var(--mn-yellow)]" />
                    ) : (
                      <span className="font-pixel text-[12px] text-[var(--mn-mute)]">EM PROGRESSO</span>
                    )}
                  </div>
                  {mission.description && (
                    <p className="font-body text-xs text-[var(--mn-mute)]">{mission.description}</p>
                  )}
                  <span className="font-pixel text-[12px] text-[var(--mn-yellow)] block mt-1">
                    PROGRESSO: {mission.currentProgress}/{mission.targetGoal}
                  </span>
                  {mission.boostRewardMultiplier ? (
                    <span className="font-pixel text-[12px] text-[var(--mn-yellow)] block">
                      RECOMPENSA: +{Math.round((mission.boostRewardMultiplier - 1) * 100)}% DESCOBERTA
                      NO FEED POR {mission.boostDurationHours ?? 48}H
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </Win>

      {/* Janela de Descoberta & Premiação Semestral */}
      <Win title="IMPULSO & PREMIAÇÃO SEMESTRAL">
        <div className="space-y-4">
          <div className="border-b border-[var(--mn-line)] pb-2 flex items-center gap-2">
            <Trophy size={16} className="text-[var(--mn-yellow)]" aria-hidden="true" />
            <span className="font-pixel text-[12px] text-[var(--mn-yellow)]">
              DESCOBERTA NO FEED & PREMIAÇÃO
            </span>
          </div>

          <div className="p-3 bg-[var(--mn-ink)] border border-[var(--mn-line)] flex justify-between items-center">
            <span className="font-body text-xs text-[var(--mn-mute)]">
              MULTIPLICADOR DE DESCOBERTA NO FEED
            </span>
            <span className="font-display text-lg text-[var(--mn-yellow)] tabular-nums">
              {boostMultiplier > 1 ? `${boostMultiplier.toFixed(1)}x` : '1.0x (BASE)'}
            </span>
          </div>

          {boostMultiplier > 1 && (
            <span className="font-pixel text-[12px] text-[var(--mn-ok)] block">
              BOOST ATIVO: {boostMultiplier.toFixed(1)}x NO FEED DE DESCOBERTA
            </span>
          )}

          <p className="font-body text-xs text-[var(--mn-mute)] leading-relaxed">
            Conclua missões para ganhar destaque orgânico no feed de descoberta e aumentar as
            leituras e conclusões da sua obra rumo ao Top 3 da Premiação Semestral.
          </p>
        </div>
      </Win>
    </div>
  );
}
