import { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import { StoryBibleNote } from '../../../types';
import { Button } from '../../ui/Button';
import { STORY_BIBLE_CATEGORY_LABEL } from './storyBibleMeta';

interface StoryBibleNoteCardProps {
  note: StoryBibleNote;
  deleting: boolean;
  onStartEdit: (note: StoryBibleNote) => void;
  onDelete: (noteId: string) => Promise<void>;
}

export function StoryBibleNoteCard({
  note,
  deleting,
  onStartEdit,
  onDelete,
}: StoryBibleNoteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <article className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex-1 min-w-[180px] flex items-center gap-2 text-left"
        >
          <span className="border border-[var(--mn-yellow)] px-1.5 py-0.5 font-pixel text-[9px] uppercase text-[var(--mn-yellow)] shrink-0">
            {STORY_BIBLE_CATEGORY_LABEL[note.category] ?? note.category}
          </span>
          <span className="font-body font-semibold text-sm text-[var(--mn-paper)] truncate">
            {note.title}
          </span>
          <span className="ml-auto text-[var(--mn-mute)] shrink-0">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onStartEdit(note)}
            className="!min-h-[32px] !px-2 !text-xs"
          >
            <Pencil size={12} className="mr-1" />
            EDITAR
          </Button>

          {confirmDelete ? (
            <>
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                onClick={() => void onDelete(note.id)}
                className="!min-h-[32px] !px-2.5 !text-xs"
              >
                {deleting ? 'EXCLUINDO...' : 'CONFIRMAR'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="!min-h-[32px] !px-2 !text-xs"
              >
                CANCELAR
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirmDelete(true)}
              className="!min-h-[32px] !px-2 !text-xs text-[var(--mn-red)] hover:text-[var(--mn-red)]"
            >
              <Trash2 size={12} className="mr-1" />
              EXCLUIR
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-[var(--mn-line)] px-3.5 py-3 space-y-2 bg-[var(--mn-ink-2)]">
          <p className="font-body text-sm text-[var(--mn-paper)] whitespace-pre-wrap break-words leading-relaxed">
            {note.content}
          </p>
          <p className="font-body text-[11px] text-[var(--mn-mute)]">
            Atualizado em{' '}
            {new Date(note.updatedAt || note.createdAt).toLocaleString('pt-BR', {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </p>
        </div>
      )}
    </article>
  );
}
