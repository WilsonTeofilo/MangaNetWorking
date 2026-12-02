import React from 'react';
import {
  AlignCenter,
  Bold,
  Italic,
  Strikethrough,
  Underline,
} from 'lucide-react';

type InlineFormatKind = 'bold' | 'italic' | 'underline' | 'strike' | 'center';

const INLINE_FORMAT_BUTTONS: ReadonlyArray<{
  kind: InlineFormatKind;
  label: string;
  prefix: string;
  suffix: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    kind: 'bold',
    label: 'Negrito (**texto**)',
    prefix: '**',
    suffix: '**',
    placeholder: 'negrito',
    icon: Bold,
  },
  {
    kind: 'italic',
    label: 'Itálico (*texto*)',
    prefix: '*',
    suffix: '*',
    placeholder: 'itálico',
    icon: Italic,
  },
  {
    kind: 'underline',
    label: 'Sublinhado (__texto__)',
    prefix: '__',
    suffix: '__',
    placeholder: 'sublinhado',
    icon: Underline,
  },
  {
    kind: 'strike',
    label: 'Tachado (~~texto~~)',
    prefix: '~~',
    suffix: '~~',
    placeholder: 'tachado',
    icon: Strikethrough,
  },
  {
    kind: 'center',
    label: 'Centralizar ([center]...[/center])',
    prefix: '[center]',
    suffix: '[/center]',
    placeholder: 'texto centralizado',
    icon: AlignCenter,
  },
];

export function applyInlineFormatting(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  prefix: string,
  suffix: string,
  placeholder: string,
  onCommit: (nextValue: string) => void
) {
  if (!textarea) {
    onCommit(`${currentValue}${prefix}${placeholder}${suffix}`);
    return;
  }

  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? currentValue.length;
  const selected = currentValue.slice(start, end);
  const inner = selected.length > 0 ? selected : placeholder;
  const wrapped = `${prefix}${inner}${suffix}`;
  const nextValue = currentValue.slice(0, start) + wrapped + currentValue.slice(end);

  onCommit(nextValue);

  const selectionStart = start + prefix.length;
  const selectionEnd = selectionStart + inner.length;
  window.requestAnimationFrame(() => {
    textarea.focus();
    textarea.setSelectionRange(selectionStart, selectionEnd);
  });
}

interface SafeFormatToolbarProps {
  onApply: (prefix: string, suffix: string, placeholder: string) => void;
}

export function SafeFormatToolbar({ onApply }: SafeFormatToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Formatação segura de prosa"
      className="flex flex-wrap items-center gap-1 pb-2 mb-2 border-b border-[var(--mn-line)]"
    >
      {INLINE_FORMAT_BUTTONS.map((btn) => {
        const Icon = btn.icon;
        return (
          <button
            key={btn.kind}
            type="button"
            title={btn.label}
            aria-label={btn.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onApply(btn.prefix, btn.suffix, btn.placeholder)}
            className="inline-flex items-center justify-center min-w-[32px] h-8 px-2 border border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-colors"
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
      <span className="ml-2 font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
        MARCAÇÃO SEGURA (SEM HTML)
      </span>
    </div>
  );
}
