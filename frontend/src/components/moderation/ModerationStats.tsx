interface ModerationStatsProps {
  totalPending: number;
  piracyCount: number;
  slaText?: string;
}

export function ModerationStats({
  totalPending,
  piracyCount,
  slaText = '< 24H',
}: ModerationStatsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 shadow-[3px_3px_0_var(--mn-line)]">
        <span className="font-pixel text-[12px] text-[var(--mn-mute)] uppercase block">
          DENÚNCIAS PENDENTES
        </span>
        <span className="font-display text-3xl text-[var(--mn-yellow)]">
          {totalPending}
        </span>
      </div>

      <div className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-4 shadow-[3px_3px_0_var(--mn-red)]">
        <span className="font-pixel text-[12px] text-[var(--mn-red)] uppercase block">
          PIRATARIA & SCANLATION
        </span>
        <span className="font-display text-3xl text-[var(--mn-red)]">
          {piracyCount}
        </span>
      </div>

      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 shadow-[3px_3px_0_var(--mn-line)]">
        <span className="font-pixel text-[12px] text-[var(--mn-mute)] uppercase block">
          SLA DE RESPOSTA
        </span>
        <span className="font-display text-3xl text-[var(--mn-ok)]">
          {slaText}
        </span>
      </div>
    </div>
  );
}
