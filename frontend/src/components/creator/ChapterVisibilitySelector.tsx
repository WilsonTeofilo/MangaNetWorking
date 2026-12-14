import { Globe, Info, Lock } from 'lucide-react';
import { ChapterVisibility } from '../../types';

interface ChapterVisibilitySelectorProps {
  value: ChapterVisibility;
  onChange: (value: ChapterVisibility) => void;
  disabled?: boolean;
  showProseRelaxedNotice?: boolean;
}

const VISIBILITY_OPTIONS: ReadonlyArray<{
  value: ChapterVisibility;
  title: string;
  badge: string;
  description: string;
  Icon: typeof Lock;
}> = [
  {
    value: 'PUBLISHED',
    title: 'Público',
    badge: 'CATÁLOGO',
    description: 'Visível na obra (ou agendado conforme data escolhida).',
    Icon: Globe,
  },
  {
    value: 'PRIVATE',
    title: 'Privado (Beta Reader)',
    badge: 'BETA / RASCUNHO',
    description:
      'Salvo apenas para você e para links Beta Reader. Não aparece para o público nem conta como capítulo lançado.',
    Icon: Lock,
  },
];

export function ChapterVisibilitySelector({
  value,
  onChange,
  disabled = false,
  showProseRelaxedNotice = false,
}: ChapterVisibilitySelectorProps) {
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="font-body text-sm font-semibold uppercase tracking-wider text-[var(--mn-yellow)]">
        Visibilidade do capítulo
      </legend>

      <div className="grid sm:grid-cols-2 gap-3">
        {VISIBILITY_OPTIONS.map((option) => {
          const selected = value === option.value;
          const Icon = option.Icon;
          return (
            <label
              key={option.value}
              className={`cursor-pointer border-2 p-3.5 transition-all flex items-start gap-3 ${
                selected
                  ? 'border-[var(--mn-yellow)] bg-[var(--mn-ink)] shadow-[3px_3px_0_var(--mn-yellow)]'
                  : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)] hover:border-[var(--mn-paper)]'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input
                type="radio"
                name="chapter-visibility"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="mt-1 accent-[var(--mn-yellow)]"
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Icon
                    size={14}
                    aria-hidden="true"
                    className={selected ? 'text-[var(--mn-yellow)]' : 'text-[var(--mn-mute)]'}
                  />
                  <span className="font-display text-sm uppercase text-[var(--mn-paper)]">
                    {option.title}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 border font-body text-xs uppercase ${
                      selected
                        ? 'border-[var(--mn-yellow)] text-[var(--mn-yellow)]'
                        : 'border-[var(--mn-line)] text-[var(--mn-mute)]'
                    }`}
                  >
                    {option.badge}
                  </span>
                </div>
                <p className="font-body text-sm text-[var(--mn-mute)] leading-relaxed">
                  {option.description}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      {showProseRelaxedNotice && value === 'PRIVATE' && (
        <div
          role="note"
          className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10 p-3 flex items-start gap-2.5 text-xs font-body text-[var(--mn-paper)]"
        >
          <Info size={16} className="text-[var(--mn-yellow)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Em <strong>Privado (Beta Reader)</strong>, você pode salvar o capítulo mesmo que ele
            ainda esteja abaixo do tamanho mínimo. Ele só aparece no catálogo quando você escolher
            Público e o capítulo estiver completo.
          </span>
        </div>
      )}
    </fieldset>
  );
}
