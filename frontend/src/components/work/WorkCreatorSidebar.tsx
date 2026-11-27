import { Calendar } from 'lucide-react';
import { Work, Creator } from '../../types';

export interface WorkCreatorSidebarProps {
  work: Work;
  creator?: Creator;
  onOpenPublicProfile?: (username: string) => void;
}

export function WorkCreatorSidebar({ work, creator, onOpenPublicProfile }: WorkCreatorSidebarProps) {

  return (
    <aside className="space-y-6">
      {creator && (
        <div className="bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-5 space-y-4">
          <span className="font-pixel text-[12px] text-[var(--mn-yellow)] tracking-wider uppercase block font-bold">
            SOBRE O CRIADOR
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const identifier = creator.handle?.replace(/^@/, '') || work.authorName;
                onOpenPublicProfile?.(identifier);
              }}
              className="shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
              title={`Ver perfil de ${creator.name}`}
            >
              <img
                src={creator.avatarUrl}
                alt={creator.name}
                className="w-12 h-12 object-cover border-2 border-[var(--mn-ink)] shadow-[2px_2px_0_var(--mn-yellow)]"
              />
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  const identifier = creator.handle?.replace(/^@/, '') || work.authorName;
                  onOpenPublicProfile?.(identifier);
                }}
                className="text-left group cursor-pointer block truncate"
                title={`Ver perfil de ${creator.name}`}
              >
                <h4 className="font-display text-lg text-[var(--mn-paper)] uppercase group-hover:text-[var(--mn-yellow)] group-hover:underline transition-colors truncate">
                  {creator.name}
                </h4>
                <span className="font-body text-xs text-[var(--mn-mute)] group-hover:text-[var(--mn-paper)] transition-colors block">
                  @{creator.handle.replace(/^@/, '')}
                </span>
              </button>
            </div>
          </div>

          <p className="font-body text-xs text-[var(--mn-paper)] leading-relaxed">
            {creator.bio}
          </p>
        </div>
      )}

      <div className="bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-5 space-y-2">
        <span className="font-pixel text-[12px] text-[var(--mn-mute)] tracking-wider uppercase block">
          CRONOGRAMA EDITORIAL
        </span>
        <div className="flex items-center gap-2 text-xs font-body text-[var(--mn-paper)]">
          <Calendar size={14} className="text-[var(--mn-yellow)]" />
          <span>Capítulos novos toda sexta-feira às 18h.</span>
        </div>
      </div>
    </aside>
  );
}
