import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { ProseThemePalette } from './readerTypes';
import { ProseInlineRenderer } from './ProseInlineRenderer';

export interface AuthorNoteCardProps {
  label: string;
  text: string;
  palette: ProseThemePalette;
}

/**
 * Cartão expansível para notas do autor no início ou fim do capítulo de prosa.
 */
export function AuthorNoteCard({ label, text, palette }: AuthorNoteCardProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <aside
      aria-label={label}
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.text,
      }}
      className="w-full border-2 mb-8"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        style={{ borderColor: palette.border }}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-left ${
          expanded ? 'border-b' : ''
        }`}
      >
        <span
          style={{ color: palette.muted }}
          className="inline-flex items-center gap-2 font-pixel text-[11px] uppercase tracking-wider"
        >
          <MessageSquare size={13} aria-hidden="true" />
          <span>{label}</span>
        </span>
        <span style={{ color: palette.muted }}>
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {expanded && (
        <div className="px-4 py-3.5 font-body text-sm leading-relaxed whitespace-pre-wrap select-text">
          <ProseInlineRenderer text={text} />
        </div>
      )}
    </aside>
  );
}
