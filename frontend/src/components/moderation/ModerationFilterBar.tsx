import { Search, X } from 'lucide-react';

export interface ModerationFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedReason: string;
  onReasonChange: (reason: string) => void;
  totalCount: number;
  filteredCount: number;
}

const REASON_OPTIONS = [
  { value: 'ALL', label: 'TODAS' },
  { value: 'COPYRIGHT_PIRACY', label: 'PIRATARIA' },
  { value: 'PORNOGRAPHY_HENTAI', label: 'PORNOGRAFIA' },
  { value: 'PLAGIARISM', label: 'PLÁGIO' },
  { value: 'ABUSIVE_CONTENT', label: 'ABUSIVO' },
  { value: 'OTHER', label: 'OUTROS' },
];

export function ModerationFilterBar({
  searchQuery,
  onSearchChange,
  selectedReason,
  onReasonChange,
  totalCount,
  filteredCount,
}: ModerationFilterBarProps) {
  return (
    <div className="bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] p-4 shadow-[4px_4px_0_var(--mn-line)] space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Campo de Busca */}
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mn-mute)]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por título da obra, evidência ou motivo..."
            className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] text-[var(--mn-paper)] pl-9 pr-8 py-2 text-xs font-body focus:border-[var(--mn-yellow)] outline-none"
            aria-label="Filtrar denúncias"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--mn-mute)] hover:text-[var(--mn-yellow)]"
              aria-label="Limpar busca"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Contador */}
        <div className="shrink-0 text-right">
          <span className="font-pixel text-[11px] text-[var(--mn-mute)] uppercase">
            CASOS NA FILA:{' '}
            <strong className="text-[var(--mn-yellow)]">
              {filteredCount}
            </strong>
            {filteredCount !== totalCount && ` (de ${totalCount})`}
          </span>
        </div>
      </div>

      {/* Filtros de Categoria / Motivo */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--mn-line)]/50">
        <span className="font-pixel text-[11px] text-[var(--mn-mute)] uppercase mr-1">
          MOTIVO:
        </span>
        {REASON_OPTIONS.map((opt) => {
          const isActive = selectedReason === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onReasonChange(opt.value)}
              className={`px-2.5 py-1 text-[11px] font-pixel uppercase transition-colors border ${
                isActive
                  ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)] border-[var(--mn-yellow)] font-bold shadow-[2px_2px_0_var(--mn-ink)]'
                  : 'bg-[var(--mn-ink)] text-[var(--mn-paper)] border-[var(--mn-line)] hover:border-[var(--mn-yellow)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
