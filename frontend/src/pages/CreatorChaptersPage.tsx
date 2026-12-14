import { Suspense, lazy, useEffect, useState } from 'react';
import { BookMarked, FileText, Link2, Save } from 'lucide-react';
import { CreatorPublishedChaptersList } from '../components/creator/CreatorPublishedChaptersList';
import { CreatorWorkPicker } from '../components/creator/CreatorWorkPicker';
import { useCreatorChaptersData } from '../components/creator/useCreatorChaptersData';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { StoredNovelDraftSummary } from '../components/creator/novel/novelDraftStorage';

const ChapterPublishWizard = lazy(() =>
  import('../components/creator/ChapterPublishWizard').then((m) => ({ default: m.ChapterPublishWizard }))
);
const CreatorVolumesPanel = lazy(() =>
  import('../components/creator/volumes/CreatorVolumesPanel').then((m) => ({ default: m.CreatorVolumesPanel }))
);
const BetaReaderTokenPanel = lazy(() =>
  import('../components/creator/betareader/BetaReaderTokenPanel').then((m) => ({ default: m.BetaReaderTokenPanel }))
);
const StoryBiblePanel = lazy(() =>
  import('../components/creator/storybible/StoryBiblePanel').then((m) => ({ default: m.StoryBiblePanel }))
);
const NovelDraftsPanel = lazy(() =>
  import('../components/creator/novel/NovelDraftsPanel').then((m) => ({ default: m.NovelDraftsPanel }))
);

type WorkSectionTab = 'chapters' | 'drafts' | 'beta-reader' | 'story-bible';

export function CreatorChaptersPage() {
  const readSection = (): WorkSectionTab => {
    const section = new URLSearchParams(window.location.search).get('secao');
    return section === 'drafts' || section === 'story-bible' || section === 'beta-reader' ? section : 'chapters';
  };
  const [receipt, setReceipt] = useState<string | null>(null);
  const [section, setSection] = useState(readSection);
  const [draftStorageKey, setDraftStorageKey] = useState<string | null>(null);
  const data = useCreatorChaptersData();
  const { selectedWork, editing } = data;

  const workSection = section === 'drafts' && selectedWork?.format !== 'LIGHT_NOVEL' ? 'chapters' : section;
  const { setSelectedWorkId, setEditing, works } = data;
  useEffect(() => {
    const restore = () => {
      const id = new URLSearchParams(window.location.search).get('obra');
      setSelectedWorkId(works.find(work => work.id === id)?.id ?? works[0]?.id ?? '');
      setReceipt(null);
      setSection(readSection());
      setDraftStorageKey(null);
      setEditing(null);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [works, setSelectedWorkId, setEditing]);

  const navigate = (workId: string, next: WorkSectionTab) => {
    if (workId === selectedWork?.id && next === workSection && !editing) return;
    const url = new URL(window.location.href);
    url.searchParams.set('obra', workId);
    if (next === 'chapters') url.searchParams.delete('secao');
    else url.searchParams.set('secao', next);
    window.history.pushState({ ...window.history.state, tab: 'creator-dashboard' }, '', url);
    setReceipt(null);
    setSection(next);
    setSelectedWorkId(workId);
    closeEditing();
  };

  const openLocalDraft = async (entry: StoredNovelDraftSummary) => {
    const { restoreStoredNovelDraft, storedDraftToChapterDraft } = await import(
      '../components/creator/novel/novelDraftStorage'
    );
    const restored = restoreStoredNovelDraft(entry.key);
    if (!restored) return;
    setReceipt(null);
    setDraftStorageKey(restored.key);
    data.setEditing(storedDraftToChapterDraft(restored));
  };

  const closeEditing = () => {
    setDraftStorageKey(null);
    data.setEditing(null);
  };

  return (
    <section className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl sm:text-3xl flex items-center gap-2">
          <FileText className="text-[var(--mn-yellow)]" aria-hidden="true" /> Capítulos e volumes
        </h2>
        {selectedWork && workSection === 'chapters' && !editing && (
          <Button variant="primary" onClick={() => document.getElementById('chapter-editor')?.focus()}>
            {receipt ? 'Ver confirmação' : 'Ir ao editor'}
          </Button>
        )}
      </header>

      {data.error && (
        <p
          role="alert"
          className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          {data.error}
        </p>
      )}

      <CreatorWorkPicker
        works={data.works}
        loading={data.loading}
        selectedWork={selectedWork}
        onSelectWork={(workId) => {
          navigate(workId, 'chapters');
        }}
      />

      {selectedWork && !editing && (
        <div
          role="group"
          aria-label="Seções da obra selecionada"
          className="flex flex-wrap gap-2 border-b-2 border-[var(--mn-line)] pb-3"
        >
          {[
            { id: 'chapters' as const, label: 'Capítulos', Icon: FileText },
            ...(selectedWork.format === 'LIGHT_NOVEL'
              ? [{ id: 'drafts' as const, label: 'Rascunhos', Icon: Save }]
              : []),
            { id: 'beta-reader' as const, label: 'Beta Reader (48h)', Icon: Link2 },
            { id: 'story-bible' as const, label: 'Story Bible / Glossário', Icon: BookMarked },
          ].map(({ id, label, Icon }) => {
            const active = workSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => navigate(selectedWork.id, id)}
                className={`inline-flex items-center gap-2 px-4 py-2 border-2 font-body font-semibold text-sm uppercase transition-colors ${
                  active
                    ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                    : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {selectedWork && !editing && selectedWork.format === 'LIGHT_NOVEL' && workSection === 'drafts' && (
        <Suspense fallback={<p className="font-pixel text-xs text-[var(--mn-mute)] py-4">CARREGANDO RASCUNHOS...</p>}>
          <NovelDraftsPanel
            workId={selectedWork.id}
            workTitle={selectedWork.title}
            onOpenDraft={(entry) => void openLocalDraft(entry)}
          />
        </Suspense>
      )}

      {selectedWork && !editing && workSection === 'beta-reader' && (
        <Suspense fallback={<p className="font-pixel text-xs text-[var(--mn-mute)] py-4">CARREGANDO BETA READER...</p>}>
          <BetaReaderTokenPanel
            workId={selectedWork.id}
            chapters={data.chapters.map((c) => ({ chapterNumber: c.chapterNumber, title: c.title, visibility: c.visibility }))}
          />
        </Suspense>
      )}

      {selectedWork && !editing && workSection === 'story-bible' && (
        <Suspense fallback={<p className="font-pixel text-xs text-[var(--mn-mute)] py-4">CARREGANDO STORY BIBLE...</p>}>
          <StoryBiblePanel workId={selectedWork.id} />
        </Suspense>
      )}

      {selectedWork && !editing && workSection === 'chapters' && (
        <>
          <Suspense fallback={<p className="font-pixel text-xs text-[var(--mn-mute)] py-4">CARREGANDO VOLUMES...</p>}>
            <CreatorVolumesPanel
              workId={selectedWork.id}
              workFormat={selectedWork.format}
              volumes={data.volumes}
              loading={data.volumesLoading}
              onVolumesChanged={data.triggerReload}
            />
          </Suspense>
          <CreatorPublishedChaptersList
            workFormat={selectedWork.format}
            chapters={data.chapters}
            chaptersLoading={data.chaptersLoading}
            volumes={data.volumes}
            movingChapterId={data.movingChapterId}
            loadingChapterNumber={data.loadingChapterNumber}
            onMoveChapterVolume={(ch, volId) => void data.handleMoveChapterVolume(ch, volId)}
            onEditChapter={(ch) => {
              setReceipt(null);
              setDraftStorageKey(null);
              void data.handleEditChapter(ch);
            }}
            onDeleteChapter={(ch) => data.requestDeleteChapter(ch)}
            onToggleVisibility={(ch) => void data.handleToggleVisibility(ch)}
            togglingVisibilityId={data.togglingVisibilityId}
          />
        </>
      )}

      {selectedWork && (workSection === 'chapters' || editing) && (
        <div id="chapter-editor" tabIndex={-1} className="scroll-mt-24 space-y-4">
          {editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--mn-ok)] bg-[var(--mn-ink-2)] px-4 py-3">
              <p className="font-body font-semibold text-sm uppercase text-[var(--mn-ok)]">
                {editing.chapterNumber !== null && editing.chapterNumber !== undefined
                  ? `Editando o capítulo #${editing.chapterNumber} — “${editing.title}”`
                  : draftStorageKey
                    ? `Editando o rascunho local — “${editing.title}”`
                    : `Novo capítulo — “${editing.title}”`}
              </p>
              <Button variant="ghost" onClick={closeEditing}>
                CANCELAR EDIÇÃO
              </Button>
            </div>
          )}
          {receipt && !editing ? (
            <div className="border-2 border-[var(--mn-ok)] p-4 space-y-3">
              <p role="status">{receipt}</p>
              <Button variant="primary" disabled={data.chaptersLoading} onClick={() => setReceipt(null)}>
                Novo capítulo
              </Button>
            </div>
          ) : (
            <Suspense fallback={<p role="status">Carregando editor…</p>}>
              <ChapterPublishWizard
                key={
                  editing
                    ? `${selectedWork.id}-edicao-${editing.chapterNumber ?? 'rascunho'}-${draftStorageKey ?? 'inline'}`
                    : `${selectedWork.id}-novo`
                }
                workId={selectedWork.id}
                workTitle={selectedWork.title}
                workFormat={selectedWork.format}
                publicationType={selectedWork.publicationType ?? 'SERIALIZED'}
                nextChapterNumber={editing?.chapterNumber ?? data.suggestedNextChapterNumber}
                draft={editing}
                draftStorageKey={draftStorageKey}
                existingChapterNumbers={data.allExistingChapterNumbers}
                volumes={data.volumes}
                onPublished={(message) => {
                  if (workSection !== 'chapters') navigate(selectedWork.id, 'chapters');
                  else if (editing) closeEditing();
                  setReceipt(message);
                  data.triggerReload();
                  data.reloadWorks();
                }}
              />
            </Suspense>
          )}
        </div>
      )}

      <ConfirmModal
        open={data.chapterPendingDelete !== null}
        title="Excluir Capítulo"
        description={
          data.chapterPendingDelete
            ? `Excluir o capítulo #${data.chapterPendingDelete.chapterNumber}? As páginas dele saem do catálogo.`
            : ''
        }
        confirmLabel={data.deletingChapter ? 'EXCLUINDO...' : 'EXCLUIR CAPÍTULO'}
        tone="danger"
        busy={data.deletingChapter}
        onConfirm={() => void data.confirmDeleteChapter()}
        onCancel={data.cancelDeleteChapter}
      />
    </section>
  );
}
