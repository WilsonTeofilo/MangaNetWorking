import { MessageSquare } from 'lucide-react';
import { PROSE_EDITORIAL_POLICY } from '../../../utils/proseEditorialPolicy';

interface NovelAuthorNoteFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  helperText: React.ReactNode;
}

export function NovelAuthorNoteField({
  id,
  label,
  value,
  onChange,
  placeholder,
  helperText,
}: NovelAuthorNoteFieldProps) {
  return (
    <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 font-pixel text-[11px] uppercase text-[var(--mn-paper)]"
        >
          <MessageSquare className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
          {label}
        </label>
        <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
          {Array.from(value).length} / {PROSE_EDITORIAL_POLICY.authorNoteMax.toLocaleString('pt-BR')}
        </span>
      </div>
      <textarea
        id={id}
        maxLength={PROSE_EDITORIAL_POLICY.authorNoteMax}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] placeholder:text-[var(--mn-mute)] focus:outline-none focus:border-[var(--mn-yellow)] resize-y"
      />
      <p className="text-[11px] font-body text-[var(--mn-mute)]">{helperText}</p>
    </div>
  );
}
