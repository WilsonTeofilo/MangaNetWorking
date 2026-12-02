import React from 'react';

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  delta?: { text: string; tone: 'up' | 'down' | 'flat' } | null;
  badge?: string;
}

export function StatCard({
  icon,
  label,
  value,
  hint,
  delta,
  badge,
}: StatCardProps) {
  return (
    <div className="min-w-0 border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-3.5 sm:p-4 hover:border-white/50 transition-colors">
      <p className="flex items-center gap-1.5 font-body text-xs font-bold uppercase tracking-wide text-[var(--mn-paper)]/90">
        {icon} <span className="min-w-0 break-words">{label}</span>
      </p>
      <p className="mt-2 break-words font-display text-2xl sm:text-3xl text-[var(--mn-paper)] tabular-nums">
        {value}
      </p>
      {badge && (
        <span className="mt-1.5 inline-block border border-[var(--mn-yellow)] px-2 py-0.5 font-body text-[11px] font-bold uppercase text-[var(--mn-yellow)]">
          {badge}
        </span>
      )}
      {delta && (
        <p
          className={`mt-1.5 font-body text-xs font-semibold ${
            delta.tone === 'up'
              ? 'text-[var(--mn-ok)]'
              : delta.tone === 'down'
                ? 'text-[var(--mn-red)]'
                : 'text-[var(--mn-mute)]'
          }`}
        >
          {delta.text}
        </p>
      )}
      {hint && <p className="mt-1.5 font-body text-xs leading-snug text-[var(--mn-mute)]">{hint}</p>}
    </div>
  );
}

export function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-body text-xs font-bold uppercase tracking-wide text-[var(--mn-mute)]">{label}</p>
      <p className="font-display text-xl text-[var(--mn-paper)] tabular-nums">{value}</p>
    </div>
  );
}

export function FinanceRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-3 border-b py-1 ${
        highlight ? 'border-[var(--mn-yellow)]' : 'border-[var(--mn-line)]'
      }`}
    >
      <dt className="text-[var(--mn-mute)]">{label}</dt>
      <dd
        className={`tabular-nums ${
          highlight ? 'text-[var(--mn-yellow)]' : 'text-[var(--mn-paper)]'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
