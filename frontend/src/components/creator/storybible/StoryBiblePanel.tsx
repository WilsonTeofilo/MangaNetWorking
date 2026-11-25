import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BookMarked, Plus, Search, ShieldAlert } from 'lucide-react';
import { storyBibleApi } from '../../../api/storyBibleApi';
import { StoryBibleCategory, StoryBibleNote } from '../../../types';
import { Button } from '../../ui/Button';
import { StoryBibleNoteCard } from './StoryBibleNoteCard';
import { StoryBibleNoteForm } from './StoryBibleNoteForm';
import { STORY_BIBLE_CATEGORIES } from './storyBibleMeta';

interface StoryBiblePanelProps {
  workId: string;
}

type FilterCategory = 'ALL' | StoryBibleCategory;

export function StoryBiblePanel({ workId }: StoryBiblePanelProps) {
  const [notes, setNotes] = useState<StoryBibleNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StoryBibleCategory>('CHARACTER');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setFormOpen(false);
    setEditingNoteId(null);

    storyBibleApi
      .list(workId)
      .then((data) => {
        if (active) setNotes(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Não foi possível carregar o Story Bible.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workId]);

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (categoryFilter !== 'ALL' && note.category !== categoryFilter) return false;
      if (!query) return true;
      return (
        note.title.toLowerCase().includes(query) ||
        note.content.toLowerCase().includes(query)
      );
    });
  }, [notes, categoryFilter, searchQuery]);

  const openCreateForm = () => {
    setEditingNoteId(null);
    setTitle('');
    setCategory(categoryFilter === 'ALL' ? 'CHARACTER' : categoryFilter);
    setContent('');
    setError(null);
    setFormOpen(true);
  };

  const openEditForm = (note: StoryBibleNote) => {
    setEditingNoteId(note.id);
    setTitle(note.title);
    setCategory(note.category);
    setContent(note.content);
    setError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingNoteId(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      if (editingNoteId) {
        const updated = await storyBibleApi.update(workId, editingNoteId, {
          title: title.trim(),
          category,
          content: content.trim(),
        });
        setNotes((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await storyBibleApi.create(workId, {
          title: title.trim(),
          category,
          content: content.trim(),
        });
        setNotes((current) => [created, ...current]);
      }
      closeForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a nota.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    setDeletingId(noteId);
    setError(null);
    try {
      await storyBibleApi.remove(workId, noteId);
      setNotes((current) => current.filter((item) => item.id !== noteId));
      if (editingNoteId === noteId) closeForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir a nota.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="Story Bible e Glossário"
      className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-pixel text-[11px] uppercase tracking-wider text-[var(--mn-yellow)] flex items-center gap-2">
            <BookMarked size={14} aria-hidden="true" />
            Story Bible / Glossário
          </p>
          <p className="font-body text-sm text-[var(--mn-mute)] mt-1">
            Fichas privadas de personagens, regras do mundo, sistema de magia e linha do tempo para manter consistência entre capítulos.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-pixel text-[10px] uppercase text-[var(--mn-mute)] tabular-nums">
            {notes.length} / 200 notas
          </span>
          <Button type="button" variant="primary" onClick={openCreateForm}>
            <Plus size={15} className="mr-1.5" />
            + Nova Nota
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border-2 border-[var(--mn-red)] bg-[var(--mn-ink)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          <ShieldAlert size={16} className="text-[var(--mn-red)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {formOpen && (
        <StoryBibleNoteForm
          isEditing={Boolean(editingNoteId)}
          title={title}
          category={category}
          content={content}
          saving={saving}
          onChangeTitle={setTitle}
          onChangeCategory={setCategory}
          onChangeContent={setContent}
          onCancel={closeForm}
          onSubmit={(e) => void handleSubmit(e)}
        />
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar notas por categoria">
          <button
            type="button"
            role="tab"
            aria-selected={categoryFilter === 'ALL'}
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1.5 border font-pixel text-[10px] uppercase transition-colors ${
              categoryFilter === 'ALL'
                ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                : 'border-[var(--mn-line)] bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
            }`}
          >
            TODAS
          </button>
          {STORY_BIBLE_CATEGORIES.map((item) => {
            const active = categoryFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryFilter(item.value)}
                className={`px-2.5 py-1.5 border font-pixel text-[10px] uppercase transition-colors ${
                  active
                    ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                    : 'border-[var(--mn-line)] bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="relative block">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mn-mute)]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título ou conteúdo..."
            aria-label="Buscar notas do Story Bible"
            className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] pl-9 pr-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
          />
        </label>
      </div>

      {loading ? (
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
          Carregando anotações...
        </p>
      ) : filteredNotes.length === 0 ? (
        <p className="font-body text-sm text-[var(--mn-mute)] border border-[var(--mn-line)] bg-[var(--mn-ink)] p-4">
          {notes.length === 0
            ? 'Nenhuma nota cadastrada ainda. Clique em "+ Nova Nota" para começar seu glossário.'
            : 'Nenhuma nota corresponde ao filtro ou busca atual.'}
        </p>
      ) : (
        <div className="space-y-2">
          {filteredNotes.map((note) => (
            <StoryBibleNoteCard
              key={note.id}
              note={note}
              deleting={deletingId === note.id}
              onStartEdit={openEditForm}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
