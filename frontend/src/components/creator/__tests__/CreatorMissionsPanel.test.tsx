import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { CreatorMissionsPanel } from '../CreatorMissionsPanel';

describe('CreatorMissionsPanel', () => {
  it('não exibe termos financeiros antigos (doações, membros, saque ou 17%) e renderiza descoberta orgânica', () => {
    const html = renderToString(
      <CreatorMissionsPanel
        missions={[
          {
            id: 'm-1',
            title: 'Publicar Capítulo',
            description: 'Publique 1 capítulo esta semana',
            currentProgress: 1,
            targetGoal: 1,
            completed: true,
            boostRewardMultiplier: 1.2,
            boostDurationHours: 48,
          },
        ]}
        boostMultiplier={1.2}
      />
    );

    expect(html).toContain('MISSÕES DA BANCA');
    expect(html).toContain('IMPULSO &amp; PREMIAÇÃO SEMESTRAL');
    expect(html).toContain('1.2x');
    expect(html).not.toContain('DOAÇÕES DIRETAS');
    expect(html).not.toContain('MEMBROS ATIVOS');
    expect(html).not.toContain('SALDO DISPONÍVEL PARA SAQUE');
    expect(html).not.toContain('17%');
    expect(html).not.toContain('R$');
  });
});
