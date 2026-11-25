import { FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { StoryBibleCategory } from '../../../types';
import { Button } from '../../ui/Button';
import {
  STORY_BIBLE_CATEGORIES,
  STORY_BIBLE_MAX_CONTENT,
  STORY_BIBLE_MAX_TITLE,
} from './storyBibleMeta';

interface StoryBibleNoteFormProps {
  isEditing: boolean;
  title: string;
  category: StoryBibleCategory;
  content: string;
  saving: boolean;
  onChangeTitle: (value: string) => void;
  onChangeCategory: (value: StoryBibleCategory) => void;
  onChangeContent: (value: string) => void;
  onCancel: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function StoryBibleNoteForm({
  isEditing,
  title,
  category,
  content,
  saving,
  onChangeTitle,
  onChangeCategory,
  onChangeContent,
  onCancel,
  onSubmit,
}: StoryBibleNoteFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)]">
          {isEditing ? 'Editar nota' : 'Nova nota no Story Bible'}
        </p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Fechar formulário de nota"
          className="text-[var(--mn-mute)] hover:text-[var(--mn-paper)]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="sm:col-span-2 space-y-1">
          <span className="block font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
            Título ({title.length}/{STORY_BIBLE_MAX_TITLE})
          </span>
          <input
            type="text"
            required
            maxLength={STORY_BIBLE_MAX_TITLE}
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="Ex.: Sistema de Runas de Aethel"
            className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
          />
        </label>

        <label className="space-y-1">
          <span className="block font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
            Categoria
          </span>
          <select
            aria-label="Categoria da nota"
            value={category}
            onChange={(e) => onChangeCategory(e.target.value as StoryBibleCategory)}
            className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
          >
            {STORY_BIBLE_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-1">
        <span className="block font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
          Conteúdo ({content.length}/{STORY_BIBLE_MAX_CONTENT})
        </span>
        <textarea
          required
          rows={5}
          maxLength={STORY_BIBLE_MAX_CONTENT}
          value={content}
          onChange={(e) => onChangeContent(e.target.value)}
          placeholder="Escreva detalhes, regras, aparência, datas ou anotações..."
          className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)] resize-y"
        />
      </label>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          CANCELAR
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? (
            <>
              <Loader2 size={14} className="mr-1.5 animate-spin" />
              SALVANDO...
            </>
          ) : isEditing ? (
            'SALVAR ALTERAÇÕES'
          ) : (
            'SALVAR NOTA'
          )}
        </Button>
      </div>
    </form>
  );
}
